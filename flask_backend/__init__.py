"""Kawader Flask backend (application factory)."""
import os
import sys
from pathlib import Path

# The AI engine (apps/ai_engine) lives in the project root, outside this package.
_ROOT = Path(__file__).resolve().parent.parent
if str(_ROOT) not in sys.path:
    sys.path.insert(0, str(_ROOT))

# Load the root .env before the config is read; its values take precedence over the environment.
from dotenv import load_dotenv  # noqa: E402

if not os.environ.get('KAWADER_SKIP_DOTENV'):  # set by e2e/Docker so a real .env is never read
    load_dotenv(_ROOT / '.env', override=True)

from flask import Flask, jsonify, send_from_directory  # noqa: E402
from flask_cors import CORS  # noqa: E402

from .config import Config  # noqa: E402
from .cv_store import MongoCvStore, SqlCvStore  # noqa: E402
from .models import db  # noqa: E402

API_PREFIX = '/api'


def _make_mongo(uri: str, db_name: str):
    if uri.startswith('mongomock'):
        import mongomock
        return mongomock.MongoClient()[db_name]
    import pymongo
    return pymongo.MongoClient(uri, serverSelectionTimeoutMS=5000)[db_name]


def create_app(config_object=Config) -> Flask:
    app = Flask(__name__)
    app.config.from_object(config_object)

    db.init_app(app)
    CORS(app, origins=[o.strip() for o in app.config['CORS_ORIGINS'].split(',')])

    # CV documents: PostgreSQL by default, MongoDB when MONGO_URI is set.
    if app.config['MONGO_URI']:
        app.extensions['cv_store'] = MongoCvStore(_make_mongo(app.config['MONGO_URI'], app.config['MONGO_DB']))
    else:
        app.extensions['cv_store'] = SqlCvStore()

    from . import auth, routes
    for bp in (auth.bp, routes.cv_bp, routes.job_bp, routes.candidate_bp, routes.employer_bp, routes.admin_bp):
        app.register_blueprint(bp, url_prefix=API_PREFIX + (bp.url_prefix or ''))

    @app.get(API_PREFIX + '/health')
    def health():
        return jsonify({'status': 'ok'})

    @app.errorhandler(413)
    def too_large(_):
        return jsonify({'error': 'File too large (max 10 MB)'}), 413

    # Built website (Docker image / `pnpm build`): served from the same port, SPA routing included.
    static_dir = app.config['STATIC_DIR']

    @app.errorhandler(404)
    def not_found(_):
        from flask import request
        if static_dir and not request.path.startswith(API_PREFIX + '/'):
            return send_from_directory(static_dir, 'index.html')
        return jsonify({'error': 'Not found'}), 404

    if static_dir:
        @app.get('/assets/<path:name>')
        def assets(name):
            return send_from_directory(Path(static_dir) / 'assets', name)

    with app.app_context():
        db.create_all()
    return app
