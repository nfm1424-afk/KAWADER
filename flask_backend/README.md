# Kawader Flask backend (REST API)

Flask + JWT, PostgreSQL (users, jobs, matches and, by default, CV documents), optional MongoDB for CV documents (`MONGO_URI`), AI engine in `apps/ai_engine`. Setup and run instructions are in the root [README](../README.md).

## Endpoints (all under `/api`)
| Endpoint | Method | Role | Notes |
|---|---|---|---|
| /api/health | GET | – | liveness check |
| /api/auth/register | POST | – | `{email, password, role: candidate\|employer}` -> `{user_id, token}` |
| /api/auth/login | POST | – | -> `{token, role}` |
| /api/cv/upload | POST | candidate | multipart field `file` (PDF/DOCX) -> `{cv_id, extracted_skills}` |
| /api/job/create | POST | employer | `{title, description, required_skills_text}` -> `{job_id}` |
| /api/jobs, /api/job/<id> | GET | – | browse postings |
| /api/employer/jobs | GET | employer | own postings |
| /api/job/<id>/match | GET | owner employer / admin | `?mode=threshold&threshold=0.6` or `?mode=topk&k=20`, `&format=csv`; returns `{mode, warning, results}` with applicant name, email and phone |
| /api/job/<id>/match/<candidate_id>/explain | GET | owner employer / admin | optional Claude explanation `{explanation, model}`; `?lang=ar`; 503 `KEY_MISSING` without `ANTHROPIC_API_KEY`; only anonymised CV text is sent |
| /api/advisor/status | GET | – | `{configured}` |
| /api/candidate/<id>/feedback/<job_id> | GET | that candidate / admin | matched, missing, match_percentage, course suggestions |
| /api/admin/retrain | POST | admin | 501 until an annotated NER dataset exists |

Scores are on a 0–1 scale: `0.4·skill coverage + 0.6·cosine`, where coverage = share of the job's required skills found in the CV. Results include `name`, `email`, `phone`. Admin users cannot self-register; set the role in the database.

## Layout
- `cv_store.py`: CV document store (PostgreSQL table by default, MongoDB when `MONGO_URI` is set); both are covered by the same tests.
- `services.py`: glue to the AI engine. `routes.py` / `auth.py`: HTTP layer. `models.py`: SQLAlchemy models. `config.py`: settings from environment/`.env`.
