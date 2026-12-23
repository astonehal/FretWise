# Issue 2: Implementation

## Tasks

| ID | Type | Result | Notes |
|----|------|--------|-------|
| T1 | claude-code | done | Route matching, layout, stub views; 5181d23 |
| T6 | claude-code | done | Designed look (AC10); b2e8072, fretboard decoration removed in aede853 |
| T2 | claude-code | done | In-app navigation and `/` redirect; d3bc414 |
| T3 | claude-code | done | `e2e/shell.spec.ts`, dev server and built app; 5fb8145 |
| T4 | claude-code | done | README; c166d5f |
| T5 | human | done | User on c166d5f: "All passed" |
| T7 | claude-code | done | Logo links to Library, new mark (AC11); 836f0b0 |
| T8 | human | done | User on 836f0b0: "the new logo and the click on the title are working as expected" |
| Rename | claude-code | done | FretWise to OffTab in app and project files, repository renamed; ea918e9 |

T6 to T8 and the rename were added by amendments after approval (see `requirements.md` and `design.md`).

The browser tests for T3 and the visual changes (T6) did not start from a failing test: T3 checks behaviour T1 and T2 had already built, and the look was judged by the user from screenshots.

## Blockers encountered

None.

## Open decisions and deferred findings

| Item | Raised | Decider | State |
|------|--------|---------|-------|
| Minimal styling was too basic | T1 early look, 2026-12-23 | user | done (T6) |
| Logo should link to Library and not read as crosses | T5, 2026-12-23 | user | done (T7, T8) |
| Name already used by other guitar products | after T7, 2026-12-23 | user | done (renamed to OffTab) |
| Rename the local `Documents\FretWise` folder | rename, 2026-12-23 | user | done: the working folder is now `Documents\OffTab` |

The try-outs for T5 and T8 were on commits before the rename. At the Phase 3 gate the user confirmed seeing "OffTab" in the header and the browser tab.

## Verification

`verify.sh` on a clean tree at 8a15c2d, run from the renamed folder:

```
RESULT step=lint exit=0
RESULT step=typecheck exit=0
RESULT step=test exit=0   (45 passed)
RESULT step=build exit=0
RESULT step=test:e2e exit=0   (50 passed)
```

## Status: APPROVED
