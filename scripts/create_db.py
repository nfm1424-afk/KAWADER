"""
Create the PostgreSQL role and database named in DATABASE_URL (.env). Safe to re-run.

Run from the project root:   .venv\Scripts\python.exe scripts\create_db.py
It asks for the password of the PostgreSQL admin user (default: postgres); the password is typed
in your terminal only and is not stored. Tables are created later by the API on first start.
"""
import getpass
import os
import sys
from pathlib import Path
from urllib.parse import unquote, urlparse

import psycopg
from dotenv import load_dotenv
from psycopg import sql

if not os.environ.get('KAWADER_SKIP_DOTENV'):
    load_dotenv(Path(__file__).resolve().parent.parent / '.env', override=True)

url = urlparse(os.environ.get('DATABASE_URL', ''))
if url.scheme not in ('postgresql', 'postgres') or not (url.username and url.password and url.path.strip('/')):
    sys.exit('DATABASE_URL in .env must look like postgresql://user:password@127.0.0.1:5432/dbname')

role, password, dbname = unquote(url.username), unquote(url.password), url.path.strip('/')
host, port = url.hostname or '127.0.0.1', url.port or 5432
admin = sys.argv[1] if len(sys.argv) > 1 else 'postgres'

# PGADMIN_PASSWORD allows non-interactive use (CI); otherwise the password is typed at the prompt.
admin_password = os.environ.get('PGADMIN_PASSWORD') or getpass.getpass(
    f"Password of PostgreSQL user '{admin}' on {host}:{port}: ")
with psycopg.connect(host=host, port=port, user=admin, password=admin_password,
                     dbname='postgres', autocommit=True) as conn:
    exists = conn.execute('SELECT 1 FROM pg_roles WHERE rolname = %s', (role,)).fetchone()
    # CREATE/ALTER ROLE cannot take bind parameters, so the values are quoted as SQL literals.
    verb = 'ALTER' if exists else 'CREATE'
    conn.execute(sql.SQL('{} ROLE {} WITH LOGIN PASSWORD {}').format(
        sql.SQL(verb), sql.Identifier(role), sql.Literal(password)))
    print(f"{'Updated' if exists else 'Created'} role '{role}'.")

    if conn.execute('SELECT 1 FROM pg_database WHERE datname = %s', (dbname,)).fetchone():
        print(f"Database '{dbname}' already exists.")
    else:
        conn.execute(sql.SQL('CREATE DATABASE {} OWNER {}').format(sql.Identifier(dbname), sql.Identifier(role)))
        print(f"Created database '{dbname}'.")
print('Done. Start the API; it creates the tables on first start.')
