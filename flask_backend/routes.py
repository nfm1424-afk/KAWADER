"""REST endpoints: CV upload and public applications, jobs, matching/ranking, employer dashboard, feedback, admin."""
import csv
import io
import os
import secrets
import time
from collections import Counter
from datetime import datetime, timedelta, timezone
from pathlib import Path

import jwt
from flask import Blueprint, Response, current_app, g, jsonify, request, send_file
from werkzeug.security import generate_password_hash

from apps.ai_engine.matcher import get_course_suggestions

from . import advisor, services
from .auth import auth_required, error
from .cv_store import get_store
from .models import Job, Match, User, db

cv_bp = Blueprint('cv', __name__)
job_bp = Blueprint('job', __name__)
candidate_bp = Blueprint('candidate', __name__)
employer_bp = Blueprint('employer', __name__)
admin_bp = Blueprint('admin', __name__)


# ---------------------------------------------------------------- helpers
def _save_and_process(user_id: int, file, extra: dict):
    """Validate + store an uploaded CV file, run the AI pipeline and insert it. Returns (cv_id, fields, None) or (None, None, error response)."""
    if file is None or not file.filename:
        return None, None, error("A CV file is required (multipart field 'file')", 400)
    ext = Path(file.filename).suffix.lower()
    if ext not in current_app.config['ALLOWED_EXTENSIONS']:
        return None, None, error('Only PDF or DOCX files are accepted', 400)
    # uploads/{user_id}/{timestamp}.ext — the client-supplied name is never used on disk
    folder = Path(current_app.config['UPLOAD_DIR']) / str(user_id)
    folder.mkdir(parents=True, exist_ok=True)
    path = folder / f'{time.time_ns()}{ext}'
    file.save(path)
    fields = services.process_cv(str(path))
    if fields is None:
        os.remove(path)
        return None, None, error('Could not read any text from this file (scanned/image CVs are not supported)', 422)
    fields.update(extra)
    fields['public_token'] = secrets.token_urlsafe(18)
    return get_store().insert(user_id, str(path), fields), fields, None


def _placeholder_user() -> User:
    """Account-less applicant (public application or company upload): cannot log in."""
    user = User(email=f'applicant-{secrets.token_hex(8)}@applicants.invalid',
                password_hash=generate_password_hash(secrets.token_urlsafe(24)), role='candidate')
    db.session.add(user)
    db.session.commit()
    return user


def _optional_user():
    """The signed-in user if a valid Bearer token is present, else None."""
    header = request.headers.get('Authorization', '')
    if not header.startswith('Bearer '):
        return None
    try:
        payload = jwt.decode(header[7:], current_app.config['JWT_SECRET'], algorithms=['HS256'])
    except jwt.PyJWTError:
        return None
    return db.session.get(User, int(payload['sub']))


def _job_json(job: Job, cache=None) -> dict:
    return {
        'job_id': job.id, 'title': job.title, 'description': job.description,
        'required_skills': job.required_skills, 'required_gpa': job.required_gpa,
        'min_experience': job.min_experience, 'english_required': job.english_required,
        'is_active': job.is_active, 'created_at': job.created_at.isoformat(),
        'candidate_count': len(services.job_cvs(job, cache)),
    }


def _job_fields_from(data: dict):
    """Validated optional job requirements, or an error response."""
    try:
        gpa = float(data.get('required_gpa') or 0)
        exp = int(data.get('min_experience') or 0)
    except (TypeError, ValueError):
        return error('required_gpa must be a number and min_experience a whole number', 400)
    if not 0 <= gpa <= 5 or not 0 <= exp <= 60:
        return error('required_gpa must be 0-5 and min_experience 0-60', 400)
    return {'required_gpa': gpa, 'min_experience': exp, 'english_required': bool(data.get('english_required')),
            'is_active': bool(data.get('is_active', True))}


def _own_job(job_id):
    job = db.get_or_404(Job, job_id)
    if g.user.role != 'admin' and job.employer_id != g.user.id:
        return None, error('Not your job posting', 403)
    return job, None


# ---------------------------------------------------------------- CV upload (registered job seekers)
@cv_bp.post('/cv/upload')
@auth_required('candidate')
def upload_cv():
    result = _save_and_process(g.user.id, request.files.get('file'), {})
    cv_id, fields, err = result
    if err:
        return err
    return jsonify({'cv_id': cv_id, 'extracted_skills': fields['skills'], 'token': fields['public_token']}), 201


@cv_bp.get('/cv/<cv_id>/file')
@auth_required('employer', 'admin', 'candidate')
def download_cv(cv_id):
    cv = get_store().get(cv_id)
    if cv is None:
        return error('CV not found', 404)
    allowed = (g.user.role == 'admin' or cv['user_id'] == g.user.id
               or (g.user.role == 'employer' and cv.get('owner_employer_id') in (None, g.user.id)))
    root = Path(current_app.config['UPLOAD_DIR']).resolve()
    path = Path(cv['file_path']).resolve()
    if not allowed or root not in path.parents or not path.exists():
        return error('CV not found', 404)
    return send_file(path, as_attachment=True, download_name=f'cv{path.suffix}')


# ---------------------------------------------------------------- public: browse, apply (no account), result
@job_bp.get('/jobs')
def list_jobs():
    q = request.args.get('q', '').strip().lower()
    cache = {}
    jobs = Job.query.filter_by(is_active=True).order_by(Job.created_at.desc()).all()
    if q:
        jobs = [j for j in jobs if q in j.title.lower() or q in j.description.lower() or any(q in s for s in (j.required_skills or []))]
    return jsonify([_job_json(j, cache) for j in jobs])


@job_bp.get('/job/<int:job_id>')
def get_job(job_id):
    return jsonify(_job_json(db.get_or_404(Job, job_id)))


@job_bp.post('/job/<int:job_id>/apply')
def apply_to_job(job_id):
    """Apply with a CV — no account needed. A signed-in job seeker's CV joins the public pool instead."""
    job = db.get_or_404(Job, job_id)
    if not job.is_active:
        return error('This position is closed', 409)
    user = _optional_user()
    if user is not None and user.role == 'candidate':
        extra = {}
        owner = user
    else:
        owner = _placeholder_user()
        extra = {'owner_employer_id': job.employer_id, 'job_id': job.id}
    result = _save_and_process(owner.id, request.files.get('file'), extra)
    cv_id, fields, err = result
    if err:
        return err
    return jsonify({'token': fields['public_token'], 'job_id': job.id, 'cv_id': cv_id}), 201


@job_bp.get('/result/<token>')
def application_result(token):
    cv = get_store().get_by_token(token)
    if cv is None:
        return error('Result not found', 404)
    job_id = request.args.get('job', type=int) or cv.get('job_id')
    job = db.session.get(Job, job_id) if job_id else None
    if job is None or (cv.get('owner_employer_id') not in (None, job.employer_id)):
        return error('Result not found', 404)
    scores = services.full_score(cv, job)
    return jsonify({
        'job': {'job_id': job.id, 'title': job.title}, 'name': cv.get('name') or '', 'gpa': cv.get('gpa'),
        'experience_years': cv.get('experience_years'), **scores,
        'suggestions': get_course_suggestions(scores['missing_skills']),
    })


# ---------------------------------------------------------------- employer: jobs
@job_bp.post('/job/create')
@auth_required('employer')
def create_job():
    data = request.get_json(silent=True) or {}
    title = str(data.get('title', '')).strip()
    description = str(data.get('description', '')).strip()
    if not title or not description:
        return error('title and description are required', 400)
    if len(title) > 200:
        return error('title must be at most 200 characters', 400)
    extra = _job_fields_from(data)
    if not isinstance(extra, dict):
        return extra
    fields = services.build_job_fields(description, str(data.get('required_skills_text', '')))
    job = Job(employer_id=g.user.id, title=title, description=description, **fields, **extra)
    db.session.add(job)
    db.session.commit()
    return jsonify({'job_id': job.id, 'required_skills': job.required_skills}), 201


@job_bp.put('/job/<int:job_id>')
@auth_required('employer', 'admin')
def update_job(job_id):
    job, err = _own_job(job_id)
    if err:
        return err
    data = request.get_json(silent=True) or {}
    title = str(data.get('title', job.title)).strip()
    description = str(data.get('description', job.description)).strip()
    if not title or not description or len(title) > 200:
        return error('title and description are required (title max 200 characters)', 400)
    extra = _job_fields_from({**_job_json(job), **data})
    if not isinstance(extra, dict):
        return extra
    fields = services.build_job_fields(description, str(data.get('required_skills_text', '')))
    job.title, job.description = title, description
    job.required_skills, job.embedding = fields['required_skills'], fields['embedding']
    for key, value in extra.items():
        setattr(job, key, value)
    db.session.commit()
    return jsonify(_job_json(job))


@job_bp.delete('/job/<int:job_id>')
@auth_required('employer', 'admin')
def delete_job(job_id):
    job, err = _own_job(job_id)
    if err:
        return err
    Match.query.filter_by(job_id=job.id).delete()
    get_store().delete_for_job(job.id)
    db.session.delete(job)
    db.session.commit()
    return jsonify({'deleted': job_id})


@job_bp.get('/employer/jobs')
@auth_required('employer')
def my_jobs():
    cache, out = {}, []
    for job in Job.query.filter_by(employer_id=g.user.id).order_by(Job.created_at.desc()).all():
        item = _job_json(job, cache)
        scored = [services.full_score(cv, job) for cv in services.job_cvs(job, cache)]
        counts = Counter(s['recommendation'] for s in scored)
        item.update({
            'hire_count': counts['hire'], 'interview_count': counts['interview'], 'reject_count': counts['reject'],
            'avg_score': round(sum(s['match_score'] for s in scored) / len(scored), 1) if scored else 0.0,
        })
        out.append(item)
    return jsonify(out)


def _csv_cell(value):
    """Neutralise spreadsheet formula injection."""
    text = str(value)
    return "'" + text if text[:1] in ('=', '+', '-', '@') else text


@job_bp.get('/job/<int:job_id>/match')
@auth_required('employer', 'admin')
def match_job(job_id):
    job, err = _own_job(job_id)
    if err:
        return err
    cfg = current_app.config
    scored = []
    for cv in services.job_cvs(job):
        result = services.score_pair(cv, job)
        scored.append({
            'candidate_id': cv['user_id'], 'cv_id': cv['id'],
            'name': cv.get('name') or '', 'email': cv.get('email') or '', 'phone': cv.get('phone') or '',
            **result,
        })
    scored.sort(key=lambda r: r['score'], reverse=True)
    for rank, row in enumerate(scored, 1):
        row['rank'] = rank

    # store the top matches for fast retrieval (replaces the previous run)
    Match.query.filter_by(job_id=job.id).delete()
    for row in scored[:cfg['MAX_STORED_MATCHES']]:
        db.session.add(Match(
            job_id=job.id, candidate_id=row['candidate_id'], cv_id=row['cv_id'],
            final_score=row['score'], skills_score=row['skills'],
            cosine_score=row['cosine'], rank=row['rank'],
        ))
    db.session.commit()

    mode = request.args.get('mode', 'threshold')
    warning = None
    if mode == 'topk':
        k = request.args.get('k', default=cfg['TOP_K'], type=int)
        shown = scored[:max(1, min(k, cfg['MAX_RETURNED_MATCHES']))]
        if shown and shown[0]['score'] < cfg['SCORE_THRESHOLD']:
            warning = f"Best score is below the {cfg['SCORE_THRESHOLD']} threshold"
    elif mode == 'threshold':
        threshold = request.args.get('threshold', default=cfg['SCORE_THRESHOLD'], type=float)
        shown = [r for r in scored if r['score'] >= threshold][:cfg['MAX_RETURNED_MATCHES']]
    else:
        return error("mode must be 'threshold' or 'topk'", 400)

    if request.args.get('format') == 'csv':
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow(['rank', 'candidate_id', 'name', 'email', 'phone', 'score', 'skills', 'cosine',
                         'matched_skills', 'missing_skills'])
        for r in shown:
            writer.writerow([r['rank'], r['candidate_id'], _csv_cell(r['name']), _csv_cell(r['email']),
                             _csv_cell(r['phone']), r['score'], r['skills'], r['cosine'],
                             _csv_cell('; '.join(r['matched_skills'])),
                             _csv_cell('; '.join(r['missing_skills']))])
        return Response(buf.getvalue(), mimetype='text/csv',
                        headers={'Content-Disposition': f'attachment; filename=job_{job.id}_matches.csv'})

    return jsonify({'mode': mode, 'warning': warning, 'results': shown})


# ---------------------------------------------------------------- employer dashboard pages
@employer_bp.get('/employer/overview')
@auth_required('employer')
def overview():
    rows = services.employer_rows(g.user.id)
    jobs = Job.query.filter_by(employer_id=g.user.id).order_by(Job.created_at.desc()).all()
    counts = Counter(r['recommendation'] for r in rows)
    today = datetime.now(timezone.utc).date()
    days = [today - timedelta(days=i) for i in range(6, -1, -1)]
    cv_dates = {r['cv_id']: (r['created_at'] or '')[:10] for r in rows}  # one count per CV, not per job pair
    per_day = Counter(cv_dates.values())
    return jsonify({
        'total_jobs': len(jobs), 'active_jobs': sum(1 for j in jobs if j.is_active),
        'total_candidates': len(rows), 'hired': counts['hire'], 'interview': counts['interview'], 'rejected': counts['reject'],
        'avg_score': round(sum(r['match_score'] for r in rows) / len(rows), 1) if rows else 0.0,
        'daily': [{'label': d.strftime('%b %d'), 'count': per_day.get(d.isoformat(), 0)} for d in days],
        'per_job': [{'title': j.title, 'count': sum(1 for r in rows if r['job_id'] == j.id)} for j in jobs],
        'top_candidates': rows[:5],
        'recent': sorted(rows, key=lambda r: r['created_at'] or '', reverse=True)[:5],
    })


@employer_bp.get('/employer/candidates')
@auth_required('employer')
def candidates():
    rows = services.employer_rows(g.user.id)
    q = request.args.get('q', '').strip().lower()
    if q:
        rows = [r for r in rows if q in r['name'].lower() or q in r['email'].lower() or q in r['job_title'].lower()]
    if request.args.get('recommendation'):
        rows = [r for r in rows if r['recommendation'] == request.args['recommendation']]
    if request.args.get('job', type=int):
        rows = [r for r in rows if r['job_id'] == request.args.get('job', type=int)]
    return jsonify(rows)


@employer_bp.get('/employer/candidates/<int:job_id>/<cv_id>')
@auth_required('employer')
def candidate_detail(job_id, cv_id):
    job = db.get_or_404(Job, job_id)
    cv = get_store().get(cv_id)
    visible = cv is not None and job.employer_id == g.user.id and any(c['id'] == cv['id'] for c in services.job_cvs(job))
    if not visible:
        return error('Candidate not found', 404)
    row = services.candidate_row(cv, job, g.user.id)
    row.update({
        'extracted_text': (cv.get('raw_text') or '')[:2000], 'file_name': Path(cv['file_path']).name,
        'job': {'job_id': job.id, 'title': job.title, 'required_gpa': job.required_gpa, 'min_experience': job.min_experience},
    })
    return jsonify(row)


@employer_bp.delete('/employer/candidates/<cv_id>')
@auth_required('employer')
def delete_candidate(cv_id):
    cv = get_store().get(cv_id)
    if cv is None or cv.get('owner_employer_id') != g.user.id:
        return error('Only CVs uploaded by your company can be deleted', 403)
    get_store().delete(cv_id)
    try:
        os.remove(cv['file_path'])
    except OSError:
        pass
    return jsonify({'deleted': cv_id})


@employer_bp.post('/employer/upload')
@auth_required('employer')
def employer_upload():
    """A company uploads a candidate's CV for one of its jobs; the CV stays private to the company."""
    job = db.session.get(Job, request.form.get('job_id', type=int) or 0)
    if job is None or job.employer_id != g.user.id:
        return error('Choose one of your jobs', 400)
    result = _save_and_process(_placeholder_user().id, request.files.get('file'),
                               {'owner_employer_id': g.user.id, 'job_id': job.id})
    cv_id, fields, err = result
    if err:
        return err
    return jsonify({'cv_id': cv_id, 'job_id': job.id}), 201


# ---------------------------------------------------------------- Claude explanation (optional)
@job_bp.get('/advisor/status')
def advisor_status():
    return jsonify({'configured': advisor.is_configured()})


@job_bp.get('/job/<int:job_id>/match/<int:candidate_id>/explain')
@auth_required('employer', 'admin')
def explain_match(job_id, candidate_id):
    """Claude's short explanation of one candidate's score (owner employer / admin only)."""
    job, err = _own_job(job_id)
    if err:
        return err
    cv = next((c for c in services.job_cvs(job) if c['user_id'] == candidate_id), None)
    if cv is None:
        return error('No CV for this candidate', 404)
    language = 'ar' if request.args.get('lang') == 'ar' else 'en'
    try:
        return jsonify(advisor.explain(job, cv, services.score_pair(cv, job), language))
    except advisor.AdvisorError as e:
        return jsonify({'error': e.message, 'code': e.code}), e.status


# ---------------------------------------------------------------- feedback
@candidate_bp.get('/candidate/<int:candidate_id>/feedback/<int:job_id>')
@auth_required('candidate', 'admin')
def feedback(candidate_id, job_id):
    if g.user.role != 'admin' and g.user.id != candidate_id:
        return error('You can only view your own feedback', 403)
    job = db.get_or_404(Job, job_id)
    cv = get_store().latest_for_user(candidate_id)
    if cv is None:
        return error('No CV uploaded yet', 404)

    result = services.score_pair(cv, job)
    return jsonify({
        'matched_skills': result['matched_skills'],
        'missing_skills': result['missing_skills'],
        'match_percentage': result['match_percentage'],
        'suggestions': get_course_suggestions(result['missing_skills']),
    })


# ---------------------------------------------------------------- admin
@admin_bp.post('/admin/retrain')
@auth_required('admin')
def retrain():
    # The NER training pipeline needs an annotated corpus, which this repository does not ship.
    return jsonify({'status': 'not_implemented',
                    'detail': 'No annotated dataset / training pipeline is available yet.'}), 501
