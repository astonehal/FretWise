# Issue 2: Retrospective

## Blockers and lessons

- Phase 4 was blocked once, by a rare Windows port error. The first write-up guessed a cause and recommended a remedy that would not have worked. **Get the evidence before offering options, and say when a cause is unknown.**
- "Minimal styling" was agreed in words and rejected on sight. The early screenshot caught it, but the preference was not recorded for later issues.
- The focus fix drew a ring the question had not mentioned. **Say what the user will see change.**
- `testing.md` went stale after the review fixes, and the same verification block was updated by hand in two files.
- `check-phase3-gate.sh` reads only the yaml task block, so the tasks added by amendment (T6 to T8) were never checked. They were all done.
- A browser test pressed Tab before React had drawn the page; only repeat runs showed it.
- Worked well: separate tester, implementer and reviewer agents; quoting the user in amendments; `pause-state.md`.

## Proposed skill changes

Paths are inside `.claude/skills/react-issue-sdlc/`.

| # | File | Change | Rationale | Disposition |
|---|------|--------|-----------|-------------|
| 1 | `references/project.md` | Record the look: designed dark theme with amber accent; new views match it | later UI issues | |
| 2 | `references/phase2-design.md` | Add amendment tasks to the yaml block too | the gate script reads only yaml | |
| 3 | `references/phase3-implementation.md` | In Playwright, wait for a rendered element before `page.keyboard` | test race | |
| 4 | `references/phase4-testing.md` | Call a cause known only if reproducible or shown; investigate before offering a workaround; size repeat runs to the failure rate | rejected gate | |
| 5 | `references/project.md` | Note the known Windows port error and why `chromium-dev` has `workers: 1` | avoid repeating the investigation | |
| 6 | `references/phase5-review.md` | A question about a fix says what the user will see or hear change | unwanted ring | |
| 7 | `references/phase5-review.md` | Behaviour fixes update `testing.md` coverage and gaps; later verification runs go only in `review.md` | stale doc | |
| 8 | `references/phase5-review.md` | Add a Verification section to the template | needed by 7 | |
| 9 | `references/phase5-review.md` | A code change after the try-out is re-reviewed, or `review.md` says it was not | the ring removal was not re-reviewed | |

## Skill changes applied

## Status: DRAFT
