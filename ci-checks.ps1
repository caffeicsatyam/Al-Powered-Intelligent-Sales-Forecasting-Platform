# ci-checks.ps1 — Strict CI Verification Script (Tests, Lint/Syntax, Type Check, Security)
$ErrorActionPreference = "Stop"

Write-Host "=== [1/4] Auto Tests (pytest) ===" -ForegroundColor Cyan
$env:PYTHONPATH = "."
& .\.venv\Scripts\python.exe -m pytest tests/ -q
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "`n=== [2/4] Lint & Syntax (Python compileall + Astryx doctor) ===" -ForegroundColor Cyan
& .\.venv\Scripts\python.exe -m compileall -q app tests
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Push-Location frontend
npx astryx doctor
$astryxCode = $LASTEXITCODE
Pop-Location
if ($astryxCode -ne 0) { exit $astryxCode }

Write-Host "`n=== [3/4] Type Check & Build (tsc -b && vite build) ===" -ForegroundColor Cyan
npm --prefix frontend run build
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "`n=== [4/4] Security Checks ===" -ForegroundColor Cyan
$trackedEnv = git ls-files .env
if ($trackedEnv) {
    Write-Error "SECURITY FAIL: .env is tracked by git!"
    exit 1
}
Write-Host "[ok] .env is not tracked in git"

Write-Host "`nALL STRICT CI CHECKS PASSED." -ForegroundColor Green
