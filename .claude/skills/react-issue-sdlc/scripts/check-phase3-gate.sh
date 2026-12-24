#!/usr/bin/env bash
# Phase 3 gate check. Prints one line per blocker; prints nothing and exits 0 when clean.
# Usage: check-phase3-gate.sh <issue_number>   (run from the repo root)
set -u
n="${1:?usage: check-phase3-gate.sh <issue_number>}"
impl="docs/$n/implementation.md"; des="docs/$n/design.md"
[ -f "$impl" ] && [ -f "$des" ] || { echo "MISSING: $impl or $des"; exit 2; }
rc=0

# (a) every design task has a row that is done or deferred by the user
for id in $(tr -d '\r' < "$des" | grep -oE '^[[:space:]]*-[[:space:]]*id:[[:space:]]*[A-Za-z]+[0-9]+' | sed -E 's/.*id:[[:space:]]*//' | sort -u); do
  row=$(grep -E "^\|[[:space:]]*$id[[:space:]]*\|" "$impl" | head -1)
  if [ -z "$row" ]; then echo "(a) $id: no row in implementation.md"; rc=1
  elif ! echo "$row" | cut -d'|' -f4 | grep -qiE '^[[:space:]]*(done|deferred by user|owner-accepted)'; then echo "(a) $id: not done"; rc=1; fi
done

# (b) no decision left open (last table cell)
if grep -qE '^\|.*\|[[:space:]]*open\b[^|]*\|[[:space:]]*$' <(tr -d '\r' < "$impl"); then
  echo "(b) open decision or finding in implementation.md"; rc=1
fi

# (c) no leftover diagnostics, focused tests or unconditional skips
dirs=""; for d in src e2e; do [ -d "$d" ] && dirs="$dirs $d"; done
if [ -n "$dirs" ]; then
  hits=$(grep -rnE "DIAG-$n\b|\b(describe|it|test)\.(only\(|skip\(['\"\`)])" $dirs | head -20)
  [ -n "$hits" ] && { echo "$hits" | sed 's/^/(c) /'; rc=1; }
fi

# (d) nothing uncommitted
if [ -n "$(git status --porcelain 2>/dev/null)" ]; then echo "(d) uncommitted changes"; rc=1; fi
exit $rc
