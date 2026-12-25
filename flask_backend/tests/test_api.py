import io
import os

import docx
import pytest
from werkzeug.security import generate_password_hash

from flask_backend import create_app
from flask_backend.config import TestConfig
from flask_backend.models import User, db


def _test_database_uri():
    """In-memory SQLite by default. TEST_DATABASE_URL runs the suite on PostgreSQL instead;
    the tests drop all tables afterwards, so the database name must contain 'test'."""
    url = os.environ.get('TEST_DATABASE_URL')
    if not url:
        return TestConfig.SQLALCHEMY_DATABASE_URI
    assert 'test' in url.rsplit('/', 1)[-1], "TEST_DATABASE_URL must point to a database whose name contains 'test'"
    return url.replace('postgresql://', 'postgresql+psycopg://', 1)


@pytest.fixture(params=['sql', 'mongo'])
def app(tmp_path, request):
    """Every test runs against both CV stores: PostgreSQL/SQL (default) and MongoDB (mongomock)."""
    class Cfg(TestConfig):
        UPLOAD_DIR = str(tmp_path / 'uploads')
        MONGO_URI = 'mongomock://' if request.param == 'mongo' else ''
        SQLALCHEMY_DATABASE_URI = _test_database_uri()

    app = create_app(Cfg)
    yield app
    with app.app_context():
        db.session.remove()
        db.drop_all()


@pytest.fixture()
def client(app):
    return app.test_client()


def register_full(client, email, role, password='password123'):
    r = client.post('/api/auth/register', json={'email': email, 'password': password, 'role': role})
    assert r.status_code == 201, r.get_json()
    return r.get_json()


def register(client, email, role, password='password123'):
    return register_full(client, email, role, password)['token']


def bearer(token):
    return {'Authorization': f'Bearer {token}'}


def cv_docx(text: str):
    d = docx.Document()
    for line in text.split('\n'):
        d.add_paragraph(line)
    buf = io.BytesIO()
    d.save(buf)
    buf.seek(0)
    return buf


PY_CV = ('Jane Doe\njane@example.com\nPhone: +966 55 123 4567\nGender: Female\n'
         'Backend engineer with Python3, Django, PostgreSQL, Docker and REST APIs. 4 years of experience.')
JS_CV = 'John Smith\nFrontend developer using JavaScript, React, CSS and Figma.'
JOB = {'title': 'Backend Developer',
       'description': 'We need a backend developer with Python, Django, PostgreSQL, Docker and AWS.',
       'required_skills_text': 'Kubernetes'}


def upload(client, token, text, name='cv.docx'):
    return client.post('/api/cv/upload', headers=bearer(token),
                       data={'file': (cv_docx(text), name)}, content_type='multipart/form-data')


def test_register_login_and_validation(client):
    register(client, 'a@x.com', 'candidate')
    assert client.post('/api/auth/register', json={'email': 'a@x.com', 'password': 'password123',
                                               'role': 'candidate'}).status_code == 409
    assert client.post('/api/auth/register', json={'email': 'b@x.com', 'password': 'short',
                                               'role': 'candidate'}).status_code == 400
    assert client.post('/api/auth/register', json={'email': 'c@x.com', 'password': 'password123',
                                               'role': 'admin'}).status_code == 400  # no self-service admin
    ok = client.post('/api/auth/login', json={'email': 'a@x.com', 'password': 'password123'})
    assert ok.status_code == 200 and ok.get_json()['role'] == 'candidate'
    assert client.post('/api/auth/login', json={'email': 'a@x.com', 'password': 'wrong'}).status_code == 401


def test_auth_and_roles_enforced(client):
    cand = register(client, 'cand@x.com', 'candidate')
    assert client.post('/api/job/create', json=JOB).status_code == 401
    assert client.post('/api/job/create', json=JOB, headers=bearer(cand)).status_code == 403
    assert client.post('/api/job/create', json=JOB, headers={'Authorization': 'Bearer junk'}).status_code == 401


def test_upload_rejects_bad_files(client):
    cand = register(client, 'cand@x.com', 'candidate')
    r = client.post('/api/cv/upload', headers=bearer(cand),
                    data={'file': (io.BytesIO(b'x'), 'cv.exe')}, content_type='multipart/form-data')
    assert r.status_code == 400
    assert client.post('/api/cv/upload', headers=bearer(cand)).status_code == 400


def test_full_flow_match_and_feedback(client):
    emp = register(client, 'emp@x.com', 'employer')
    other_emp = register(client, 'emp2@x.com', 'employer')
    jane = register_full(client, 'jane@x.com', 'candidate')
    john = register_full(client, 'john@x.com', 'candidate')
    c1, c2, jane_id = jane['token'], john['token'], jane['user_id']

    up = upload(client, c1, PY_CV)
    assert up.status_code == 201
    skills = up.get_json()['extracted_skills']
    assert {'python', 'django', 'postgresql', 'docker', 'rest api'} <= set(skills)
    assert upload(client, c2, JS_CV).status_code == 201

    job = client.post('/api/job/create', json=JOB, headers=bearer(emp))
    assert job.status_code == 201
    job_id = job.get_json()['job_id']
    assert 'kubernetes' in job.get_json()['required_skills']  # explicit skill merged in

    # ranking: the Python candidate must come first; ids only, no personal data
    r = client.get(f'/api/job/{job_id}/match?mode=topk', headers=bearer(emp))
    assert r.status_code == 200
    results = r.get_json()['results']
    assert [x['rank'] for x in results] == [1, 2]
    assert results[0]['candidate_id'] == jane_id and results[0]['score'] > results[1]['score']
    assert all(set(x) >= {'candidate_id', 'score', 'matched_skills'} for x in results)
    # employers see who the applicant is: name, e-mail and phone from the CV
    assert 'Jane' in results[0]['name']
    assert results[0]['email'] == 'jane@example.com' and results[0]['phone'] == '+966 55 123 4567'

    mine = client.get('/api/employer/jobs', headers=bearer(emp)).get_json()
    assert [j['job_id'] for j in mine] == [job_id]
    assert client.get('/api/employer/jobs', headers=bearer(other_emp)).get_json() == []

    # another employer cannot see this job's ranking
    assert client.get(f'/api/job/{job_id}/match', headers=bearer(other_emp)).status_code == 403

    csv_resp = client.get(f'/api/job/{job_id}/match?mode=topk&format=csv', headers=bearer(emp))
    assert csv_resp.mimetype == 'text/csv' and 'candidate_id' in csv_resp.get_data(as_text=True)
    assert client.get(f'/api/job/{job_id}/match?mode=bogus', headers=bearer(emp)).status_code == 400

    # skill-gap feedback: candidate sees own report, not someone else's
    fb = client.get(f'/api/candidate/{jane_id}/feedback/{job_id}', headers=bearer(c1))
    assert fb.status_code == 200
    body = fb.get_json()
    assert 'aws' in body['missing_skills'] and 'python' in body['matched_skills']
    assert any(s['skill'] == 'aws' for s in body['suggestions'])
    assert client.get(f'/api/candidate/{jane_id}/feedback/{job_id}', headers=bearer(c2)).status_code == 403


def test_cv_with_every_requirement_scores_high(client):
    """Extra skills on the CV must not drag a fully qualified candidate's score down."""
    emp = register(client, 'emp@x.com', 'employer')
    cand = register_full(client, 'full@x.com', 'candidate')
    job = {'title': 'Backend Developer',
           'description': 'We need a backend developer with Python, Django, PostgreSQL, Docker and AWS.'}
    job_id = client.post('/api/job/create', json=job, headers=bearer(emp)).get_json()['job_id']
    cv = ('Sam Lee\nsam@example.com\nBackend developer: Python, Django, PostgreSQL, Docker, AWS, Java, SQL, '
          'Git, React, Linux, Excel, Jira, Agile, Leadership, Communication, MySQL, Redis, Kubernetes.')
    assert upload(client, cand['token'], cv).status_code == 201
    row = client.get(f'/api/job/{job_id}/match?mode=topk', headers=bearer(emp)).get_json()['results'][0]
    assert row['missing_skills'] == [] and row['skills'] == 1.0
    assert row['score'] >= 0.6


def test_feedback_without_cv_and_admin_retrain(client, app):
    emp = register(client, 'emp@x.com', 'employer')
    cand = register_full(client, 'cand@x.com', 'candidate')
    job_id = client.post('/api/job/create', json=JOB, headers=bearer(emp)).get_json()['job_id']
    assert client.get(f"/api/candidate/{cand['user_id']}/feedback/{job_id}",
                      headers=bearer(cand['token'])).status_code == 404
    cand = cand['token']

    with app.app_context():
        db.session.add(User(email='admin@x.com', password_hash=generate_password_hash('password123'),
                            role='admin'))
        db.session.commit()
    admin = client.post('/api/auth/login', json={'email': 'admin@x.com', 'password': 'password123'}).get_json()['token']
    assert client.post('/api/admin/retrain', headers=bearer(cand)).status_code == 403
    assert client.post('/api/admin/retrain', headers=bearer(admin)).status_code == 501
