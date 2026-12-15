@echo off
cd /d "%~dp0"
echo Starting First Year Guide at http://localhost:8000
echo Keep this window open. Close it to stop the app.
start "" http://localhost:8000
python -m http.server 8000
