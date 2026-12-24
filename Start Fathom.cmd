@echo off
cd /d "%~dp0"
where node >nul 2>&1 || goto offline
node --env-file-if-exists=.env.local --env-file-if-exists=.env server.mjs --open
if errorlevel 1 pause
exit /b
:offline
start "" "public\index.html"
