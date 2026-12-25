"""Authentication: password hashing, JWT issue/verify, role-based access decorator."""
import re
from datetime import datetime, timedelta, timezone
from functools import wraps

import jwt
from flask import Blueprint, current_app, g, jsonify, request
from werkzeug.security import check_password_hash, generate_password_hash

from .models import User, db

bp = Blueprint('auth', __name__, url_prefix='/auth')

# "admin" can never be self-registered
SELF_REGISTER_ROLES = {'candidate', 'employer'}
_EMAIL_RE = re.compile(r'^[^@\s]+@[^@\s]+\.[^@\s]+$')


def error(message, status):
    return jsonify({'error': message}), status


def issue_token(user: User) -> str:
    cfg = current_app.config
    payload = {
        'sub': str(user.id),
        'role': user.role,
        'exp': datetime.now(timezone.utc) + timedelta(hours=cfg['JWT_EXPIRES_HOURS']),
    }
    return jwt.encode(payload, cfg['JWT_SECRET'], algorithm='HS256')


def auth_required(*roles):
    """Require a valid Bearer token; optionally restrict to the given roles."""
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            header = request.headers.get('Authorization', '')
            if not header.startswith('Bearer '):
                return error('Missing bearer token', 401)
            try:
                payload = jwt.decode(
                    header[7:], current_app.config['JWT_SECRET'], algorithms=['HS256']
                )
            except jwt.PyJWTError:
                return error('Invalid or expired token', 401)
            user = db.session.get(User, int(payload['sub']))
            if user is None:
                return error('User no longer exists', 401)
            if roles and user.role not in roles:
                return error('Forbidden for this role', 403)
            g.user = user
            return fn(*args, **kwargs)
        return wrapper
    return decorator


@bp.post('/register')
def register():
    data = request.get_json(silent=True) or {}
    email = str(data.get('email', '')).strip().lower()
    password = str(data.get('password', ''))
    role = data.get('role')
    company = str(data.get('company_name', '')).strip()[:200]
    industry = str(data.get('industry', '')).strip()[:120]

    if not _EMAIL_RE.match(email):
        return error('A valid email is required', 400)
    if len(password) < 8:
        return error('Password must be at least 8 characters', 400)
    if role not in SELF_REGISTER_ROLES:
        return error("Role must be 'candidate' or 'employer'", 400)
    if User.query.filter_by(email=email).first():
        return error('Email already registered', 409)

    user = User(email=email, password_hash=generate_password_hash(password), role=role,
                company_name=company or None, industry=industry or None)
    db.session.add(user)
    db.session.commit()
    return jsonify({'user_id': user.id, 'token': issue_token(user)}), 201


@bp.post('/login')
def login():
    data = request.get_json(silent=True) or {}
    email = str(data.get('email', '')).strip().lower()
    user = User.query.filter_by(email=email).first()
    if user is None or not check_password_hash(user.password_hash, str(data.get('password', ''))):
        return error('Invalid email or password', 401)
    return jsonify({'token': issue_token(user), 'role': user.role})


@bp.get('/me')
@auth_required()
def me():
    u = g.user
    return jsonify({'user_id': u.id, 'email': u.email, 'role': u.role,
                    'company_name': u.company_name, 'industry': u.industry})
