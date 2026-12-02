# Starts the FastAPI backend locally with the repository virtual environment.
# Configuration is read from backend/.env (see backend/.env.example).
Set-Location (Join-Path $PSScriptRoot "backend")
& (Join-Path $PSScriptRoot "venv\Scripts\python.exe") -m uvicorn main:app --reload --host 127.0.0.1 --port 8000
