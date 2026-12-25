@echo off
rem Starts the website on http://127.0.0.1:5174 and forwards /api to the local API server.
rem Runs Vite straight from node_modules, so pnpm is not required.
cd /d "%~dp0frontend"
set LOCAL_API_PROXY=http://127.0.0.1:8081
call "node_modules\.bin\vite.cmd" --host 127.0.0.1 --port 5174
pause
