# Issue 3: Pause state (2026-12-23)

Paused at the Phase 5 (Code Review) gate, at the user's request. Phases 1 to 4 are approved. `docs/3/review.md` is a draft. No PR is open. No subagents or servers are running.

## Resume here

1. `git fetch origin --prune`, check out `issue-3`, and run `check-phase-state.sh 3`. Expect `review:DRAFT` and `retrospective:MISSING`.
2. Present the Phase 5 gate for `docs/3/review.md`. There are no open findings or decisions. Say that approving opens a PR, and that no human try-out is needed because nothing visible or audible changed.
3. On approval: set the footer to APPROVED, delete this file, commit (`docs(issue-3): approve review`) and push.
4. `gh pr create --base main --head issue-3 --title "Backing track sidecar metadata schema + loader"`, with `Closes #3`, a summary, how it was verified, and these known gaps from `testing.md`: nothing in the app calls the loader yet (#4), so it is not in the production build and browser tests load it from the dev server; only Chromium was run.
5. Continue to Phase 6 (Retrospective). Do not merge and do not close the issue.
