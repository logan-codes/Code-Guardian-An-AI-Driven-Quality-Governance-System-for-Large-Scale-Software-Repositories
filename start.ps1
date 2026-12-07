# CodeGuardian - Start Script
# Run FastAPI backend and React frontend in separate terminals.
# Paths are resolved from this script's location so it works from any CWD.

$root = $PSScriptRoot
$python = Join-Path $root ".venv\Scripts\python.exe"
$frontend = Join-Path $root "frontend"

Write-Host ""
Write-Host "============================================" -ForegroundColor Cyan
Write-Host "  CodeGuardian - Quality Governance System" -ForegroundColor Cyan
Write-Host "============================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "1. FastAPI Backend  -> http://127.0.0.1:8000" -ForegroundColor Green
Write-Host "   (Swagger UI)     -> http://127.0.0.1:8000/docs" -ForegroundColor Gray
Write-Host ""
Write-Host "2. React Frontend   -> http://localhost:5173" -ForegroundColor Yellow
Write-Host ""

if (-not (Test-Path $python)) {
    Write-Host "Python virtualenv not found at $python" -ForegroundColor Red
    Write-Host "Create it first: python -m venv .venv; .\.venv\Scripts\pip install -r requirements.txt" -ForegroundColor Gray
    exit 1
}

# Stop any stale backend already holding port 8000 before starting a new one.
$stale = Get-NetTCPConnection -LocalPort 8000 -State Listen -ErrorAction SilentlyContinue |
    Select-Object -ExpandProperty OwningProcess -Unique
foreach ($pidToStop in $stale) {
    try {
        Write-Host "Stopping stale backend process (PID $pidToStop)..." -ForegroundColor DarkYellow
        Stop-Process -Id $pidToStop -Force -ErrorAction Stop
    } catch {
        Write-Host "Could not stop PID $pidToStop (it may already be gone)." -ForegroundColor DarkGray
    }
}

# Start backend in its own window, rooted at the project directory.
Write-Host "Starting FastAPI backend..." -ForegroundColor Green
Start-Process -FilePath $python `
    -ArgumentList "run.py" `
    -WorkingDirectory $root

Start-Sleep -Seconds 2

# Start React frontend
Write-Host "Starting React frontend..." -ForegroundColor Yellow
Write-Host ""
Write-Host "Open http://localhost:5173 in your browser" -ForegroundColor Cyan
Write-Host ""

Set-Location $frontend
npm run dev
