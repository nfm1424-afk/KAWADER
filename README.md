# Kawader AI — Smart Recruitment

AI-based CV analysis and job matching. Candidates upload a CV (PDF/DOCX) and get a skill-gap report; employers post jobs and get a ranked shortlist. Employers see each applicant's name, email and phone from the CV (they are removed from the text before scoring).

Matching score: `0.4 × required-skill coverage + 0.6 × Cosine(SBERT embeddings)`.

## Requirements

- Python 3.11 and [uv](https://docs.astral.sh/uv/)
- Node.js 24, and pnpm 12 (`npm install -g pnpm`) to install JavaScript dependencies. `pnpm-lock.yaml` is written by pnpm 12.
- PostgreSQL 16 or later (MongoDB is optional)

## Setup (Windows)

1. Copy `.env.example` to `.env` and fill in `DATABASE_URL`, `SECRET_KEY` and `JWT_SECRET` (use long random values). The API loads the root `.env` on startup, and its values take precedence over existing environment variables.
2. Python dependencies, from the project root: `uv sync` (creates `.venv`, including the spaCy English model).
3. JavaScript dependencies: `pnpm install`
4. Create the PostgreSQL role and database named in `DATABASE_URL`: `.venv\Scripts\python.exe scripts\create_db.py` (asks for the password of the PostgreSQL admin user `postgres`; safe to re-run). Tables are created automatically on the first API start.

**Quick try without any configuration:** skip step 1 and 4. Without `DATABASE_URL` the API uses a local SQLite file, and without `SECRET_KEY`/`JWT_SECRET` it generates random keys at every start (you are simply logged out on restart). Use a real `.env` for anything beyond a demo.

## Run in VS Code

1. Open the project folder (**File → Open Folder**) and accept the recommended extensions (Python, Pylance).
2. Run the one-time tasks from **Terminal → Run Task…**: `1. Install Python packages`, `2. Install web packages`, then `3. Create database (once)` if you use PostgreSQL.
3. **Terminal → Run Task… → `Run API + Web`** starts both servers in their own terminals. Open http://127.0.0.1:5174/.
4. To debug the API with breakpoints, open **Run and Debug** (Ctrl+Shift+D) and start `Debug API (Flask, 8081)`, then run only the `Run Web (5174)` task.
5. Tests: `Test: backend` task, or the Testing panel (pytest is pre-configured); `Test: browser` runs the end-to-end test.

If VS Code does not pick the interpreter automatically: **Ctrl+Shift+P → Python: Select Interpreter → `.venv`**.

## Run locally

Double-click, in this order:

1. `start-api.cmd`: API on http://127.0.0.1:8081
2. `start-web.cmd`: website on http://127.0.0.1:5174, which forwards `/api` to the API

Then open http://127.0.0.1:5174/. The first CV upload or job post downloads the Sentence-BERT model (about 90 MB).

### Run with Docker

```bat
docker compose up --build
```

Then open http://localhost:8081. This runs PostgreSQL and the app (API and built website on one port). Add `--profile mongo` and set `MONGO_URI=mongodb://mongo:27017` in `.env` to keep CV text/embeddings in MongoDB instead of PostgreSQL.

## Verify

| What | Command (from the project root) |
|---|---|
| Backend tests (SQL and MongoDB stores, in-memory SQLite; the Claude endpoint uses a fake client, no key needed) | `.venv\Scripts\python.exe -m pytest -q` |
| Same tests on PostgreSQL (drops all tables, so use an empty database whose name contains `test`) | `set TEST_DATABASE_URL=postgresql://user:pass@127.0.0.1:5432/kawader_test` then the pytest command |
| Browser test of the whole flow (uses installed Edge, throw-away SQLite DB; `set E2E_DATABASE_URL=...` to use PostgreSQL) | `pnpm run build` then `node_modules\.bin\playwright test` |

## Stack

- **Web:** React/Vite with React Router, with the Kawader interface (English / Arabic with RTL, dark / light theme; the switches are on every page). Public pages: home, open jobs, apply without an account (CV upload, instant AI result page). Company pages: dashboard with charts, jobs (create/edit/delete), ranked candidates with filters, side-by-side comparison, CV upload, candidate detail with score breakdown and CSV export. Admin panel.
- **API:** Python 3.11, Flask, Flask-SQLAlchemy, JWT, served by waitress. In production the same server also serves the built website. All endpoints are under `/api` (see [flask_backend/README.md](flask_backend/README.md)).
- **AI engine** (`apps/ai_engine/`): text extraction (pdfplumber, python-docx), anonymisation, preprocessing (spaCy lemmatisation, stopwords), skill extraction (dictionary, or a fine-tuned spaCy NER model if present in `apps/ai_engine/models/skill_ner`), skill normalisation (synonym dictionary + Levenshtein), SBERT `all-MiniLM-L6-v2` embeddings, hybrid matching.
- **Claude (optional):** with `ANTHROPIC_API_KEY` in `.env`, an employer can ask Claude to explain a candidate's score (strengths, gaps, two interview questions) from the ranking page. Only the anonymised CV text is sent (never the name, e-mail or phone); without a key the button reports `KEY_MISSING` and everything else works. The model defaults to `claude-opus-5-5`; set `ANTHROPIC_MODEL` (for example `claude-haiku-4-5`) to change it.
- **Data:** PostgreSQL stores users, jobs, matches and (by default) CV text, skills and embeddings. With `MONGO_URI` set, CV documents go to MongoDB instead.

## Operations

- `SECRET_KEY` and `JWT_SECRET` stay on the server (`.env` is never committed or shipped). Passwords are hashed (werkzeug); tokens are JWT (24 h). Admin accounts cannot self-register: set `role = 'admin'` on a user row in the database.
- `/api/admin/retrain` returns 501: the NER training pipeline needs an annotated CV dataset that this repository does not include.
- Without `DATABASE_URL` the API falls back to a local SQLite file (development only).
