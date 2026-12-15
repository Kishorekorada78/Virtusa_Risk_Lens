$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $RepoRoot

Write-Host "=== RiskLens Full-Stack Startup (Neon + FastAPI + Spring Boot + Vite) ===" -ForegroundColor Cyan

$pyExe = Join-Path $RepoRoot "ml-service\.venv\Scripts\python.exe"
if (-not (Test-Path $pyExe)) {
    throw "Python venv not found at $pyExe. Run 'python -m venv ml-service\.venv' and install ml-service\requirements.txt first."
}

$modelArtifact = Join-Path $RepoRoot "ml-service\artifacts\risklens_pipeline.joblib"
if (-not (Test-Path $modelArtifact)) {
    Write-Host "Training ML artifacts..."
    & $pyExe (Join-Path $RepoRoot "ml-service\train.py")
}

Write-Host "Starting Python FastAPI ML service on http://127.0.0.1:8000 ..." -ForegroundColor Green
$mlProc = Start-Process -FilePath $pyExe `
    -ArgumentList "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8000" `
    -WorkingDirectory (Join-Path $RepoRoot "ml-service") `
    -PassThru

Write-Host "Starting Java Spring Boot backend on http://localhost:8080 ..." -ForegroundColor Green
$mvnw = Join-Path $RepoRoot "backend\mvnw.cmd"
$beProc = Start-Process -FilePath $mvnw `
    -ArgumentList "spring-boot:run" `
    -WorkingDirectory (Join-Path $RepoRoot "backend") `
    -PassThru

Write-Host "Starting React Vite frontend on http://localhost:5173 ..." -ForegroundColor Green
$feProc = Start-Process -FilePath "npm.cmd" `
    -ArgumentList "run", "dev", "--", "--port", "5173" `
    -WorkingDirectory (Join-Path $RepoRoot "frontend") `
    -PassThru

Write-Host ""
Write-Host "Services started:" -ForegroundColor Cyan
Write-Host "  Frontend : http://localhost:5173"
Write-Host "  Backend  : http://localhost:8080/api/health"
Write-Host "  ML Ready : http://127.0.0.1:8000/ready"
Write-Host "PIDs -> ML=$($mlProc.Id), Backend=$($beProc.Id), Frontend=$($feProc.Id)"
