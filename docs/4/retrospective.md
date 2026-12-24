# Issue 4: Retrospective

## Blockers and lessons

- No blockers. Only requirements needed a second draft.
- **The key choice was asked too late.** How the app reaches the track files was one of ten open questions, and the criteria assumed the recommended folder picker. The user chose a fixed folder served by Vite, so eight criteria were rewritten.
- **An out-of-date profile row skewed the recommendation.** "No server" was never confirmed by the user, yet it counted against the option they chose.
- **"Approved, but..." has no rule.** The approval came with changes; redoing the draft and asking again worked.
- **Two implementer rules conflict** about fixing a warning in a file outside the task.
- **The try-out steps were not self-contained.** The user had to ask for an example sidecar.
- **Review was worth its cost.** It found three small problems after the browser tests passed, including a `tracks` symlink that could have been committed.

## Proposed skill changes

Paths are inside `.claude/skills/react-issue-sdlc/` unless they start with `.claude/`.

| # | File | Change | Rationale | Disposition |
|---|------|--------|-----------|-------------|
| 1 | `references/phase1-requirements.md`, `.claude/agents/react-requirements-analyst.md` | If most criteria depend on a choice the user has not made (where data lives, how the app reaches files or devices), ask that one question before writing criteria | Avoids rewriting them | applied |
| 2 | `SKILL.md` Step 3 | An approval that also asks for changes counts as "Change something"; gate again listing only what changed or is unseen | No rule exists | applied |
| 3 | `references/project.md`, `references/phase5-review.md` | Persistence: no remote server, but the app's own Vite server may read local files; the review check allows calls to it | Out of date and contradicts the new endpoint | applied |
| 4 | `references/phase3-implementation.md` | A human-task message shows the content of any text file the user must create or copy | The user had to ask | applied |
| 5 | `.claude/agents/react-tdd-implementer.md` | May make a small fix outside the listed files for a failure or warning its own change caused, in its own commit and reported; not when sharing a parallel wave | Resolves the conflict with the phase 3 fix rules | applied |

## Skill changes applied

All five proposals, as described above, on 2026-12-24.

## Status: APPROVED
