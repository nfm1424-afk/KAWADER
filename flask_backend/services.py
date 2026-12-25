"""
Service layer: glue between the HTTP routes and the AI engine (apps/ai_engine).
The six pipeline steps of the report live in the engine; this module stores their output —
structured data in PostgreSQL (SQLAlchemy); CV text / skills / embeddings in PostgreSQL too,
or in MongoDB when MONGO_URI is set (see cv_store.py).
"""
import re
from datetime import datetime, timezone

from apps.ai_engine import matcher
from .cv_store import get_store
from .models import Job
from apps.ai_engine.extractor import extract_cv_info, extract_skills
from apps.ai_engine.normalizer import normalize_skills
from apps.ai_engine.preprocessor import preprocess_text


def process_cv(path: str) -> dict | None:
    """Run extraction -> anonymisation -> preprocessing -> embedding on a CV file.
    Returns the fields to store, or None if no text could be read."""
    info = extract_cv_info(path)
    if not info['text']:
        return None
    cleaned = preprocess_text(info['anonymized_text'])
    return {
        'name': info['name'],
        'email': info['email'],
        'phone': info['phone'],
        'raw_text': info['text'],
        'anonymized_text': info['anonymized_text'],
        'cleaned_text': cleaned,
        'skills': info['skills'],
        'gpa': info['gpa'],
        'experience_years': info['experience_years'],
        'embedding': matcher.compute_embedding(cleaned),
        'created_at': datetime.now(timezone.utc),
    }


def build_job_fields(description: str, required_skills_text: str = '') -> dict:
    """Required skills = extracted from the description + the employer's explicit list."""
    explicit = [s for s in re.split(r'[,\n;]+', required_skills_text or '') if s.strip()]
    skills = normalize_skills(extract_skills(description) + explicit)
    return {
        'required_skills': skills,
        'embedding': matcher.compute_embedding(preprocess_text(description)),
    }


def score_pair(cv: dict, job) -> dict:
    """Hybrid score of one CV against one job, on a 0-1 scale, with the skill gap."""
    if cv.get('embedding') and job.embedding:
        cosine = matcher.cosine_from_embeddings(cv['embedding'], job.embedding)
    else:  # embedding model unavailable -> TF-IDF fallback on the cleaned texts
        cosine = matcher.semantic_similarity(cv['cleaned_text'], preprocess_text(job.description))

    job_skills = job.required_skills or []
    cand_skills = normalize_skills(cv['skills'])
    coverage = matcher.skill_coverage(cand_skills, job_skills)
    pct, matched, missing = matcher.calculate_skills_overlap(cand_skills, job_skills)
    return {
        'score': round(matcher.hybrid_score(coverage, cosine), 4),
        'skills': round(coverage, 4),
        'cosine': round(cosine, 4),
        'matched_skills': matched,
        'missing_skills': missing,
        'match_percentage': pct,
    }


def recommendation(score_pct: float) -> str:
    """AI suggestion shown to recruiters (never an automatic decision): hire >= 60, interview >= 40."""
    return 'hire' if score_pct >= 60 else 'interview' if score_pct >= 40 else 'reject'


def full_score(cv: dict, job) -> dict:
    """All scores of one CV against one job on the 0-100 scale used by the dashboard pages."""
    base = score_pair(cv, job)
    required = job.required_skills or []
    ratio = len(base['matched_skills']) / max(len(required), 1)
    pct = round(base['score'] * 100, 1)
    return {
        'match_score': pct,
        'semantic_score': round(base['cosine'] * 100, 1),
        'skills_score': round(base['skills'] * 100, 1),
        # informational sub-scores: GPA / experience requirements are not part of the final score
        'gpa_score': matcher.calculate_gpa_score(cv.get('gpa'), job.required_gpa),
        'experience_score': matcher.calculate_experience_score(cv.get('experience_years'), job.min_experience),
        'ai_confidence': round((base['cosine'] * 0.65 + ratio * 0.35) * 100, 1),
        'matched_skills': base['matched_skills'],
        'missing_skills': base['missing_skills'],
        'recommendation': recommendation(pct),
    }


def job_cvs(job, cache=None) -> list:
    """CVs that count as applicants of this job: public CVs plus private CVs uploaded/applied for it."""
    cache = cache if cache is not None else {}
    if job.employer_id not in cache:
        cache[job.employer_id] = get_store().latest_per_candidate(job.employer_id)
    return [cv for cv in cache[job.employer_id] if cv.get('owner_employer_id') is None or cv.get('job_id') == job.id]


def candidate_row(cv: dict, job, employer_id=None) -> dict:
    return {
        'key': f"{job.id}-{cv['id']}", 'job_id': job.id, 'job_title': job.title, 'cv_id': cv['id'],
        'candidate_id': cv['user_id'], 'name': cv.get('name') or '', 'email': cv.get('email') or '',
        'phone': cv.get('phone') or '', 'skills': cv.get('skills') or [], 'skills_count': len(cv.get('skills') or []),
        'gpa': cv.get('gpa'), 'experience_years': cv.get('experience_years'),
        'created_at': cv['created_at'].isoformat() if cv.get('created_at') else None,
        'deletable': employer_id is not None and cv.get('owner_employer_id') == employer_id,
        **full_score(cv, job),
    }


def employer_rows(employer_id) -> list:
    """Every (job, CV) pair this employer can see, best score first."""
    rows, cache = [], {}
    for job in Job.query.filter_by(employer_id=employer_id).order_by(Job.created_at.desc()):
        rows.extend(candidate_row(cv, job, employer_id) for cv in job_cvs(job, cache))
    rows.sort(key=lambda r: r['match_score'], reverse=True)
    return rows
