#!/usr/bin/env bash
# Prints "<phase>:<STATUS>" per SDLC phase. STATUS: MISSING, DRAFT, APPROVED or UNKNOWN.
# Usage: check-phase-state.sh <issue_number>   (run from the repo root)
set -u
issue="${1:?usage: check-phase-state.sh <issue_number>}"

for p in requirements design implementation testing review retrospective; do
  f="docs/${issue}/${p}.md"
  if [ ! -f "$f" ]; then
    echo "${p}:MISSING"
    continue
  fi
  status=$(tr -d '\r' < "$f" | grep -E '^(##[[:space:]]*)?Status:[[:space:]]*[A-Z_]+[[:space:]]*$' | tail -1 | grep -oE '[A-Z_]+[[:space:]]*$' | tr -d '[:space:]')
  echo "${p}:${status:-UNKNOWN}"
done
