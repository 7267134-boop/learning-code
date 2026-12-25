#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PY="$ROOT/.venv/bin/python"
RUFF="$ROOT/.venv/bin/ruff"

if [ ! -x "$PY" ]; then
  echo "Virtual environment Python not found at $PY" >&2
  exit 1
fi

echo "=== [1/3] Python Syntax Check (py_compile + ruff) ==="
find "$ROOT/_qa_scripts" -name "*.py" -print0 | xargs -0 "$PY" -m py_compile
if [ -x "$RUFF" ]; then
  "$RUFF" check --select E9,F63,F7,F82 "$ROOT/_qa_scripts"
fi

echo "=== [2/3] Static Integrity Gate (verify_integrity.py) ==="
"$PY" "$ROOT/_qa_scripts/verify_integrity.py"

echo "=== [3/3] Full Playwright E2E + Contact Sheets (run_full_qa_suite.py) ==="
"$PY" "$ROOT/_qa_scripts/run_full_qa_suite.py" "$@"

echo "=== ALL CI GATES PASSED 100% ==="
