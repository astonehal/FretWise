#!/usr/bin/env bash
# Reports tools and repo state the SDLC skill depends on. Installs nothing.
set -u

echo "--- tools ---"
for t in git gh node npm; do
  if command -v "$t" >/dev/null 2>&1; then
    echo "OK: $t $("$t" --version 2>&1 | head -1)"
  else
    echo "MISSING: $t"
  fi
done
command -v gh >/dev/null 2>&1 && { gh auth status >/dev/null 2>&1 && echo "OK: gh authenticated" || echo "MISSING: gh login (run: gh auth login)"; }
git config user.email >/dev/null 2>&1 || echo "MISSING: git commit identity (ask the user; on a public repo suggest their GitHub noreply address, set for this repo only)"

echo "--- repo ---"
if [ "$(git rev-parse --is-inside-work-tree 2>/dev/null)" != "true" ]; then
  echo "NOT A GIT REPO"
else
  git rev-parse --verify -q HEAD >/dev/null || echo "NO COMMITS"
  git remote get-url origin >/dev/null 2>&1 && echo "OK: origin $(git remote get-url origin)" || echo "NO REMOTE"
  echo "branch: $(git branch --show-current)"
fi

echo "--- project ---"
if [ -f package.json ]; then
  [ -d node_modules ] && echo "OK: dependencies installed" || echo "MISSING: node_modules (run: npm ci)"
  if grep -q '"@playwright/test"' package.json; then
    npx --no-install playwright --version >/dev/null 2>&1 && echo "OK: playwright (browsers: npx playwright install chromium)" || echo "MISSING: playwright"
  fi
else
  echo "NOTE: no package.json yet (app not scaffolded)"
fi
