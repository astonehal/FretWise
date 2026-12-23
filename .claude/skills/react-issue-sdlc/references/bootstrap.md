# Bootstrap: empty repo or unlinked folder

Needed once. A PR needs a base branch, and the FretWise repo started with no commits.

1. Show the user what the first commit will contain and that the repo is public, then confirm.
   Pushing publishes these files. Contents: `.gitignore`, `.claude/skills/react-issue-sdlc/`,
   `.claude/agents/react-*.md`, `docs/requirements-overview.md`.
2. `.gitignore` before anything is staged:

```
node_modules/
dist/
coverage/
test-results/
playwright-report/
*.log
.env*
.claude/settings.local.json
/tracks/
/takes/
*.mp3
*.wav
*.flac
*.ogg
*.m4a
*.webm
```

   A generated or licensed test fixture is added later by an explicit `!e2e/fixtures/<file>` line.
3. Folder is not a repo: `git init -b main`, `git remote add origin
   https://github.com/astonehal/FretWise.git`, `git fetch origin`. If `origin/main` now exists,
   do not commit over it: check it out and stop bootstrapping.
4. `git add` the listed paths by name, `git commit -m "chore: add SDLC skill and requirements"`,
   `git push -u origin main`.

Then continue with Step 1. Scaffolding the app is issue #1's work, not part of bootstrap. If
another issue is requested while there is no app yet, say that issue #1 (scaffold) comes first
and ask.
