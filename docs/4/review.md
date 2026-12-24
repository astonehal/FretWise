# Issue 4: Code Review

## Review rounds

### Round 1
Reviewer model: claude-opus-5-6  |  Commit: `75f5759`

| Finding | Severity | Outcome | Verified by |
|---------|----------|---------|-------------|
| 1. `/tracks/` did not ignore a `tracks` symlink, which the README allows, so its target path could be committed to the public repo | medium | Fixed in `55c7424`; `/takes/` fixed the same way. Differs from the design, which said `.gitignore` would not change | `git check-ignore` by hand, plain file standing in for a symlink |
| 2. A listing too large to serialise ended the server process. No realistic folder reaches this | low, hardening | Fixed in `be29e62` | Server test on dev and preview |
| 3. Keyboard focus was lost when "Up one level" led to a folder that had gone | low | Fixed in `c5727e4` | Unit and browser tests |

### Round 2
Reviewer model: claude-opus-5-6  |  Commits: `75f5759..c5727e4`

No confirmed findings.

## Final state

Clean. AC6 asks for "Up one level" and "Root" in any subfolder, while an unknown folder shows only "Go to the root" (AC12). The user approved this difference with the implementation.

The user tried the app before these three fixes, not after.

## Verification

`verify.sh`, re-run by the orchestrator:

```
RESULT step=lint exit=0
RESULT step=typecheck exit=0
RESULT step=test exit=0        (509 tests)
RESULT step=build exit=0
RESULT step=test:e2e exit=0    (168 passed, 12 skipped)
RESULT commit=c5727e4 dirty=0
```

## Status: APPROVED
