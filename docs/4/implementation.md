# Issue 4: Implementation

## Tasks

| ID | Type | Result | Notes |
|----|------|--------|-------|
| T1 | claude-code | done | Path and library rules in `src/lib/`; `9f3aaff` |
| T2 | claude-code | done | Listing endpoint in `server/`, e2e track folder; `f4b1047` |
| T3 | claude-code | done | Client listing and rows; `2c2f44c` |
| T4 | claude-code | done | Query routing, link memory, focus; `38d8d96` |
| T5 | claude-code | done | Library view; `bf2190b` |
| T6 | human | done | User saw the screenshots, 2026-12-24: "Yes all looks good" |
| T7 | claude-code | done | Practice view; `1b9dc41` |
| T8 | claude-code | done | `e2e/library.spec.ts`, AC1-AC21 on dev and built app; `227255e` |
| T9 | claude-code | done | README, sidecar page, project layout; documentation only; `9ccc52f` |
| T10 | human | done | User's try-out, 2026-12-24: "Ok all looking very good" |

Follow-ups after T5: `163e7aa` fixes a Vite `configLoader` warning (adds `.ts` to imports, including one in `src/data/sidecarLoader.ts`); `6862f98` keeps focus on the view heading after "Try again".

## Differences from the design

- The unknown-folder state (AC12) shows "Go to the root" without the "Up one level" and "Root" links.
- Rows that cannot be opened carry an "Error" or "No metadata" badge.
- `useTrackListing` also drops its stored result when the folder changes, so a quick return never shows old contents.
- An issue #2 test now checks that each address listener is removed once, not the order of removal.
- The issue #2 keyboard-focus browser test expects 5 links on `/practice` and uses an empty listing.
- The "Try again" button and its focus handling are repeated in the Library and Practice views.

## Blockers encountered

None.

## Open decisions and deferred findings

| Item | Raised | Decider | State |
|------|--------|---------|-------|
| Vite warning needed an import change outside T2's files | T5, 2026-12-24 | orchestrator | done |

## Verification

`verify.sh` on a clean tree, re-run by the orchestrator:

```
RESULT step=lint exit=0
RESULT step=typecheck exit=0
RESULT step=test exit=0        (502 tests)
RESULT step=build exit=0
RESULT step=test:e2e exit=0    (154 passed, 12 skipped)
RESULT commit=9ccc52f dirty=0
```

The 12 skips are the issue #3 sidecar-loader browser tests on the built app. 200 tracks listed in 237-953 ms (limit 2 s).

## Status: APPROVED
