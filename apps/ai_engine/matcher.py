"""
AI Hybrid Matching Engine.

    FinalScore = 0.4 * Coverage(C, J) + 0.6 * Cosine(e_c, e_j)

C / J are the normalised skill sets of the candidate / job, Coverage = |C ∩ J| / |J| is the share
of the REQUIRED skills the candidate has (extra skills are not penalised; plain Jaccard divides by
|C ∪ J| and scored a CV with every requirement + many other skills very low), and e_c / e_j are
Sentence-BERT (all-MiniLM-L6-v2) embeddings of the preprocessed texts.
Falls back to TF-IDF cosine similarity if the model is unavailable.
GPA and experience are reported as informational sub-scores, not part of the final score.
"""
import json
import logging
import hashlib
from pathlib import Path

logger = logging.getLogger(__name__)

# Hybrid weight: alpha for Jaccard, (1 - alpha) for cosine
ALPHA = 0.4

# Module-level model cache — loaded once, reused on every request
_st_model = None
# Job embeddings are computed once per distinct requirements text
_embedding_cache = {}

_COURSES_FILE = Path(__file__).parent / 'data' / 'courses.json'


def _get_st_model():
    """Lazy-load and cache the sentence-transformers model."""
    global _st_model
    if _st_model is None:
        try:
            from sentence_transformers import SentenceTransformer
            _st_model = SentenceTransformer('all-MiniLM-L6-v2')
            logger.info("Sentence-transformers model loaded: all-MiniLM-L6-v2")
        except Exception as e:
            logger.warning(f"Could not load sentence-transformers model: {e}")
            _st_model = False  # Mark as unavailable so we don't retry
    return _st_model if _st_model else None


def _embed(text: str):
    """384-dim SBERT embedding of the text (cached by content hash), or None if unavailable."""
    model = _get_st_model()
    if model is None:
        return None
    key = hashlib.sha1(text.encode('utf-8')).hexdigest()
    if key not in _embedding_cache:
        import torch
        with torch.no_grad():
            _embedding_cache[key] = model.encode(text[:2000], convert_to_tensor=True)
    return _embedding_cache[key]


def _tfidf_similarity(text1: str, text2: str) -> float:
    """TF-IDF cosine similarity fallback."""
    try:
        from sklearn.feature_extraction.text import TfidfVectorizer
        from sklearn.metrics.pairwise import cosine_similarity as sk_cosine

        t1, t2 = text1[:1500], text2[:1500]
        vectorizer = TfidfVectorizer(
            stop_words='english',
            ngram_range=(1, 2),
            max_features=5000,
            sublinear_tf=True,
        )
        tfidf = vectorizer.fit_transform([t1, t2])
        score = sk_cosine(tfidf[0], tfidf[1])[0][0]
        return float(max(0.0, min(1.0, score)))
    except Exception as e:
        logger.error(f"TF-IDF fallback error: {e}")
        return 0.4


def semantic_similarity(text1: str, text2: str) -> float:
    """
    Cosine similarity between SBERT embeddings of two texts (0.0 - 1.0).
    Texts should be preprocessed first (see preprocessor.py).
    """
    try:
        e1, e2 = _embed(text1), _embed(text2)
        if e1 is not None and e2 is not None:
            from sentence_transformers import util as st_util
            return max(0.0, min(1.0, float(st_util.cos_sim(e1, e2)[0][0])))
    except Exception as e:
        logger.warning(f"Sentence-transformers inference failed, falling back to TF-IDF: {e}")
    return _tfidf_similarity(text1, text2)


def compute_embedding(text: str):
    """384-dim SBERT embedding as a plain list (storable in a database), or None if unavailable."""
    e = _embed(text)
    return e.tolist() if e is not None else None


def cosine_from_embeddings(a, b) -> float:
    """Cosine similarity of two stored embeddings, clipped to 0.0 - 1.0."""
    import numpy as np
    a, b = np.asarray(a, dtype=float), np.asarray(b, dtype=float)
    denom = np.linalg.norm(a) * np.linalg.norm(b)
    return max(0.0, min(1.0, float(a @ b / denom))) if denom else 0.0


def skill_coverage(candidate_skills, job_skills) -> float:
    """|C ∩ J| / |J|: share of the required skills the candidate has (0 if the job lists none)."""
    j = set(job_skills)
    return len(set(candidate_skills) & j) / len(j) if j else 0.0


def hybrid_score(skills: float, cosine: float) -> float:
    """FinalScore = ALPHA * skill coverage + (1 - ALPHA) * Cosine, all on a 0-1 scale."""
    return ALPHA * skills + (1 - ALPHA) * cosine


def extract_required_skills_from_job(job_requirements: str) -> list:
    """Extract normalised skill keywords from job requirements text."""
    from apps.ai_engine.extractor import extract_skills
    return extract_skills(job_requirements)


def jaccard_similarity(candidate_skills, job_skills) -> float:
    """|C ∩ J| / |C ∪ J| on normalised skill sets. 0 if both sets are empty."""
    c, j = set(candidate_skills), set(job_skills)
    union = c | j
    return len(c & j) / len(union) if union else 0.0


def calculate_skills_overlap(candidate_skills: list, job_skills: list) -> tuple:
    """
    Skill-gap analysis: matched = C ∩ J, missing = J \\ C.
    Returns (match percentage |C∩J|/|J| * 100, matched list, missing list).
    """
    if not job_skills:
        return (50.0, [], [])

    candidate_set = set(candidate_skills)
    matched = [s for s in job_skills if s in candidate_set]
    missing = [s for s in job_skills if s not in candidate_set]

    score = (len(matched) / len(job_skills)) * 100
    return (round(score, 1), matched, missing)


def get_course_suggestions(missing_skills: list) -> list:
    """Map missing skills to online course links (local database). Skills without a course are skipped."""
    try:
        with open(_COURSES_FILE, encoding='utf-8') as f:
            courses = json.load(f)
    except Exception:
        return []
    return [{'skill': s, 'url': courses[s]} for s in missing_skills if s in courses]


def calculate_gpa_score(candidate_gpa, required_gpa: float) -> float:
    """Score GPA match. Returns 0-100."""
    if not required_gpa or required_gpa == 0.0:
        return 100.0
    if candidate_gpa is None:
        return 50.0
    if candidate_gpa >= required_gpa:
        return 100.0
    return round((candidate_gpa / required_gpa) * 100, 1)


def calculate_experience_score(candidate_exp, min_experience: int) -> float:
    """Score experience match. Returns 0-100."""
    if not min_experience or min_experience == 0:
        return 100.0
    if candidate_exp is None:
        return 50.0
    if candidate_exp >= min_experience:
        return 100.0
    return round((candidate_exp / min_experience) * 100, 1)


def get_recommendation(score: float) -> str:
    """Map match score to hiring recommendation (shortlist threshold 0.6)."""
    if score >= 60:
        return 'hire'
    elif score >= 40:
        return 'interview'
    return 'reject'


def calculate_match(candidate_text: str, candidate_skills: list,
                    candidate_gpa, candidate_experience,
                    job) -> dict:
    """
    Full hybrid matching pipeline.

    candidate_text should already be anonymised (extract_cv_info()['anonymized_text']).
    Returns a dict with all scores, the skill gap and the recommendation.
    """
    from apps.ai_engine.preprocessor import preprocess_text
    from apps.ai_engine.normalizer import normalize_skills

    # 1. Semantic similarity (cosine) between preprocessed CV and job texts
    cosine = semantic_similarity(
        preprocess_text(candidate_text), preprocess_text(job.requirements)
    )

    # 2. Skill sets, normalised, and their Jaccard similarity
    candidate_set = normalize_skills(candidate_skills)
    job_skills = extract_required_skills_from_job(job.requirements)
    jaccard = jaccard_similarity(candidate_set, job_skills)  # informational only
    coverage = skill_coverage(candidate_set, job_skills)

    # 3. Skill gap (matched / missing / match percentage)
    skills_pct, matched_skills, missing_skills = calculate_skills_overlap(
        candidate_set, job_skills
    )

    # 4. Informational sub-scores
    gpa_score = calculate_gpa_score(candidate_gpa, job.required_gpa)
    exp_score = calculate_experience_score(candidate_experience, job.min_experience)

    # Hybrid final score (0-100)
    final_score = round(100 * hybrid_score(coverage, cosine), 1)

    # AI confidence: blend of semantic strength and skills coverage
    skills_ratio = len(matched_skills) / max(len(job_skills), 1)
    confidence = round((cosine * 0.65 + skills_ratio * 0.35) * 100, 1)

    return {
        'match_score': final_score,
        'ai_confidence': confidence,
        'semantic_score': round(cosine * 100, 1),
        'jaccard_score': round(jaccard * 100, 1),
        'skills_score': skills_pct,
        'gpa_score': gpa_score,
        'experience_score': exp_score,
        'matched_skills': matched_skills,
        'missing_skills': missing_skills,
        'course_suggestions': get_course_suggestions(missing_skills),
        'recommendation': get_recommendation(final_score),
    }
