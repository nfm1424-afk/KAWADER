"""Endpoints behind the company dashboard pages, public applications, and private CV visibility."""
import io

from .test_api import JOB, PY_CV, JS_CV, app, bearer, client, cv_docx, register, register_full, upload  # noqa: F401


def post_job(client, token, **extra):
    r = client.post('/api/job/create', json={**JOB, **extra}, headers=bearer(token))
    assert r.status_code == 201, r.get_json()
    return r.get_json()['job_id']


def apply(client, job_id, text, token=None):
    headers = bearer(token) if token else {}
    return client.post(f'/api/job/{job_id}/apply', headers=headers, content_type='multipart/form-data',
                       data={'file': (cv_docx(text), 'cv.docx')})


def test_job_requirements_edit_and_delete(client):
    emp = register(client, 'emp@x.com', 'employer')
    other = register(client, 'emp2@x.com', 'employer')
    job_id = post_job(client, emp, required_gpa=3.5, min_experience=2, english_required=True)
    job = client.get(f'/api/job/{job_id}').get_json()
    assert (job['required_gpa'], job['min_experience'], job['english_required'], job['is_active']) == (3.5, 2, True, True)
    assert client.post('/api/job/create', json={**JOB, 'required_gpa': 9}, headers=bearer(emp)).status_code == 400

    r = client.put(f'/api/job/{job_id}', json={'title': 'Senior Dev', 'description': JOB['description'], 'is_active': False},
                   headers=bearer(emp))
    assert r.status_code == 200 and r.get_json()['title'] == 'Senior Dev' and r.get_json()['is_active'] is False
    assert client.get('/api/jobs').get_json() == []                                    # closed jobs leave the public board
    assert client.put(f'/api/job/{job_id}', json={'title': 'x'}, headers=bearer(other)).status_code == 403
    assert client.delete(f'/api/job/{job_id}', headers=bearer(other)).status_code == 403
    assert client.delete(f'/api/job/{job_id}', headers=bearer(emp)).status_code == 200
    assert client.get(f'/api/job/{job_id}').status_code == 404


def test_public_application_result_and_privacy(client):
    emp = register(client, 'emp@x.com', 'employer')
    rival = register(client, 'rival@x.com', 'employer')
    job_id = post_job(client, emp)
    rival_job = post_job(client, rival)

    r = apply(client, job_id, PY_CV)                         # no account needed
    assert r.status_code == 201
    token = r.get_json()['token']
    res = client.get(f'/api/result/{token}').get_json()
    assert res['job']['job_id'] == job_id and 'Jane' in res['name']
    assert res['match_score'] > 50 and 'python' in res['matched_skills'] and res['recommendation'] in ('hire', 'interview')
    assert {'email', 'phone'}.isdisjoint(res)                # the applicant's result page never shows contact data
    assert client.get('/api/result/not-a-token').status_code == 404
    assert client.get(f'/api/result/{token}?job={rival_job}').status_code == 404   # a rival's job cannot read it

    # the CV is private to the employer it was sent to
    mine = client.get('/api/employer/candidates', headers=bearer(emp)).get_json()
    assert len(mine) == 1 and mine[0]['email'] == 'jane@example.com'
    assert client.get('/api/employer/candidates', headers=bearer(rival)).get_json() == []
    assert client.get(f'/api/job/{rival_job}/match?mode=topk', headers=bearer(rival)).get_json()['results'] == []
    assert client.get('/api/jobs').get_json()[0]['candidate_count'] in (0, 1)


def test_signed_in_candidate_joins_public_pool_and_company_upload_is_private(client):
    emp = register(client, 'emp@x.com', 'employer')
    rival = register(client, 'rival@x.com', 'employer')
    job_id = post_job(client, emp)
    post_job(client, rival)
    cand = register_full(client, 'jane@x.com', 'candidate')
    assert apply(client, job_id, PY_CV, cand['token']).status_code == 201     # public pool: every employer sees it
    for token in (emp, rival):
        assert len(client.get('/api/employer/candidates', headers=bearer(token)).get_json()) == 1

    r = client.post('/api/employer/upload', headers=bearer(emp), content_type='multipart/form-data',
                    data={'job_id': str(job_id), 'file': (cv_docx(JS_CV), 'x.docx')})
    assert r.status_code == 201
    cv_id = r.get_json()['cv_id']
    assert len(client.get('/api/employer/candidates', headers=bearer(emp)).get_json()) == 2
    assert len(client.get('/api/employer/candidates', headers=bearer(rival)).get_json()) == 1   # upload stays private
    assert client.get(f'/api/cv/{cv_id}/file', headers=bearer(rival)).status_code == 404
    assert client.get(f'/api/cv/{cv_id}/file', headers=bearer(emp)).status_code == 200
    assert client.post('/api/employer/upload', headers=bearer(rival), content_type='multipart/form-data',
                       data={'job_id': str(job_id), 'file': (cv_docx(JS_CV), 'x.docx')}).status_code == 400


def test_overview_filters_detail_and_delete(client):
    emp = register(client, 'emp@x.com', 'employer')
    job_id = post_job(client, emp)
    assert client.get('/api/employer/overview', headers=bearer(emp)).get_json()['total_candidates'] == 0
    for text in (PY_CV, JS_CV):
        assert client.post('/api/employer/upload', headers=bearer(emp), content_type='multipart/form-data',
                           data={'job_id': str(job_id), 'file': (cv_docx(text), 'cv.docx')}).status_code == 201

    ov = client.get('/api/employer/overview', headers=bearer(emp)).get_json()
    assert ov['total_jobs'] == 1 and ov['total_candidates'] == 2 and len(ov['daily']) == 7
    assert sum(d['count'] for d in ov['daily']) == 2 and ov['per_job'] == [{'title': 'Backend Developer', 'count': 2}]
    assert ov['hired'] + ov['interview'] + ov['rejected'] == 2 and ov['top_candidates'][0]['match_score'] >= ov['top_candidates'][1]['match_score']

    rows = client.get('/api/employer/candidates?q=jane', headers=bearer(emp)).get_json()
    assert len(rows) == 1 and rows[0]['deletable']
    assert len(client.get(f'/api/employer/candidates?recommendation={rows[0]["recommendation"]}', headers=bearer(emp)).get_json()) >= 1
    mine = client.get('/api/employer/jobs', headers=bearer(emp)).get_json()[0]
    assert mine['candidate_count'] == 2 and mine['avg_score'] > 0

    d = client.get(f"/api/employer/candidates/{job_id}/{rows[0]['cv_id']}", headers=bearer(emp)).get_json()
    assert 'python' in d['skills'] and d['extracted_text'].startswith('Jane Doe') and d['job']['job_id'] == job_id
    assert {'semantic_score', 'skills_score', 'gpa_score', 'experience_score', 'ai_confidence'} <= set(d)
    assert client.delete(f"/api/employer/candidates/{rows[0]['cv_id']}", headers=bearer(emp)).status_code == 200
    assert len(client.get('/api/employer/candidates', headers=bearer(emp)).get_json()) == 1
