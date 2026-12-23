# Issue 2: pause state (2026-12-23)

Paused so the user can rename the local folder from `Documents\FretWise` to `Documents\OffTab`.

## Resume here

1. Confirm the working folder ends in `OffTab`, `git remote -v` shows `astonehal/OffTab`, and
   `verify.sh` passes (run `npm install` first if it fails on missing tools).
2. In `implementation.md`, mark the folder-rename row done (or ask the user if it is not).
3. Present the Phase 3 gate again. The user has not approved it. Ask whether they have seen
   "OffTab" in the header and browser tab.
4. Delete this file in the same commit as the Phase 3 approval.
