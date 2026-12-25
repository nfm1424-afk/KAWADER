"""Flask backend configuration — everything comes from environment variables."""
import os
import secrets
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent


class Config:
    # Set both in .env for real use. If missing, a random key is generated at every start
    # (safe, but logins are lost on restart and multiple server processes would not agree).
    SECRET_KEY = os.environ.get('SECRET_KEY') or secrets.token_urlsafe(48)
    JWT_SECRET = os.environ.get('JWT_SECRET') or SECRET_KEY
    JWT_EXPIRES_HOURS = int(os.environ.get('JWT_EXPIRES_HOURS', '24'))

    # PostgreSQL in production (postgresql://user:pass@host:5432/db); SQLite for local dev.
    SQLALCHEMY_DATABASE_URI = os.environ.get(
        'DATABASE_URL', f"sqlite:///{BASE_DIR / 'kawader.sqlite3'}"
    ).replace('postgresql://', 'postgresql+psycopg://', 1).replace('postgres://', 'postgresql+psycopg://', 1)
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    # Optional MongoDB for raw CV text, skills and embeddings. Empty = store them in PostgreSQL.
    # "mongomock://" uses an in-memory fake (tests).
    MONGO_URI = os.environ.get('MONGO_URI', '')
    MONGO_DB = os.environ.get('MONGO_DB', 'kawader')

    UPLOAD_DIR = os.environ.get('UPLOAD_DIR', str(BASE_DIR / 'uploads'))
    MAX_CONTENT_LENGTH = 10 * 1024 * 1024  # 10 MB
    ALLOWED_EXTENSIONS = {'.pdf', '.docx'}

    # Folder with the built website; when set, the API also serves it (single-port deployment).
    STATIC_DIR = os.environ.get('STATIC_DIR', '')
    # Optional Claude explanations (see advisor.py). Without a key the feature reports KEY_MISSING.
    ANTHROPIC_API_KEY = os.environ.get('ANTHROPIC_API_KEY', '')
    ANTHROPIC_MODEL = os.environ.get('ANTHROPIC_MODEL', 'claude-opus-5-5')
    CORS_ORIGINS = os.environ.get('CORS_ORIGINS', 'http://127.0.0.1:5174')

    # Ranking
    SCORE_THRESHOLD = 0.6   # absolute-threshold mode
    TOP_K = 20              # top-k mode
    MAX_STORED_MATCHES = 100
    MAX_RETURNED_MATCHES = 50


class TestConfig(Config):
    TESTING = True
    SQLALCHEMY_DATABASE_URI = 'sqlite:///:memory:'
    ANTHROPIC_API_KEY = ''  # the Claude tests set a fake key and a fake client
    MONGO_URI = ''  # PostgreSQL/SQL store; the Mongo path is tested with MONGO_URI='mongomock://'
    STATIC_DIR = ''
    SECRET_KEY = 'test-secret-key-0123456789abcdef0123'
    JWT_SECRET = SECRET_KEY
