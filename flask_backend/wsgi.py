"""WSGI entry point: gunicorn flask_backend.wsgi:app"""
from . import create_app

app = create_app()
