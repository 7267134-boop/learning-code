$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$Py = Join-Path $Root ".venv\Scripts\python.exe"
$Ruff = Join-Path $Root ".venv\Scripts\ruff.exe"

if (-not (Test-Path $Py)) {
    Write-Error "Virtual environment Python not found at $Py"
    exit 1
}

Write-Host "=== [1/3] Python Syntax Check (py_compile + ruff) ===" -ForegroundColor Cyan
$pyFiles = Get-ChildItem -Path (Join-Path $Root "_qa_scripts") -Recurse -Filter "*.py" | ForEach-Object { $_.FullName }
if ($pyFiles.Count -gt 0) {
    & $Py -m py_compile $pyFiles
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}
if (Test-Path $Ruff) {
    & $Ruff check --select E9,F63,F7,F82 (Join-Path $Root "_qa_scripts")
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}

Write-Host "=== [2/3] Static Integrity Gate (verify_integrity.py) ===" -ForegroundColor Cyan
& $Py (Join-Path $Root "_qa_scripts\verify_integrity.py")
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "=== [3/3] Full Playwright E2E + Contact Sheets (run_full_qa_suite.py) ===" -ForegroundColor Cyan
& $Py (Join-Path $Root "_qa_scripts\run_full_qa_suite.py") @args
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "=== ALL CI GATES PASSED 100% ===" -ForegroundColor Green
exit 0
