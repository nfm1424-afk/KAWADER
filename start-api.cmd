@echo off
rem Starts the Flask API on http://127.0.0.1:8081 (reads .env automatically).
cd /d "%~dp0"
".venv\Scripts\python.exe" -m waitress --host=127.0.0.1 --port=8081 --threads=4 --call flask_backend:create_app
pause
