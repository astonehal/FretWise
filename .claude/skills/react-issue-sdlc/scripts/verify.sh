#!/usr/bin/env bash
# Runs lint, typecheck, unit tests, build and e2e. Prints "RESULT step=<name> exit=<code>".
# A missing npm script is a failure (exit=missing). Run from the repo root.
# Usage: verify.sh [--no-e2e]
set -u
[ -f package.json ] || { echo "RESULT step=package.json exit=missing"; exit 1; }
steps="lint typecheck test build test:e2e"
[ "${1:-}" = "--no-e2e" ] && steps="lint typecheck test build"
rc=0
for s in $steps; do
  if ! node -e "process.exit(require('./package.json').scripts?.[process.argv[1]] ? 0 : 1)" "$s"; then
    echo "RESULT step=$s exit=missing"; rc=1; continue
  fi
  CI=1 npm run --silent "$s"
  code=$?
  echo "RESULT step=$s exit=$code"
  [ "$code" -ne 0 ] && rc=1
done
echo "RESULT commit=$(git rev-parse --short HEAD 2>/dev/null) dirty=$(git status --porcelain 2>/dev/null | wc -l | tr -d ' ')"
exit $rc
