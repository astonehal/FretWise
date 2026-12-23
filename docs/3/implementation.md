# Issue 3: Implementation

## Tasks

| ID | Type | Result | Notes |
|----|------|--------|-------|
| T1 | claude-code | done | 106 test cases; `src/lib/sidecar.ts`, its test and fixtures; `64c8d2f` |
| T2 | claude-code | done | 61 test cases; `ajv` 8.20.0, `src/data/sidecar.schema.json`, agreement and drift tests; `65d3fd8` |
| T3 | claude-code | done | 16 test cases; `src/data/sidecarLoader.ts`, `examples/slow-blues.json`; `5556c0c` |
| T4 | claude-code | done | `docs/sidecar-format.md`, README link, decision record; documentation only, so no failing test first; `6bd7251` |

T1 to T3 each saw their tests fail by assertion against a stub before the code was written.

Notes:

- The schema expresses the title rule as `"pattern": "\\S"` and the validator as `trim()`. No constant is exported for it, so the drift test asserts the literal.
- A chord `time` of `1e400` is rejected by the schema only because `ajv` strict mode refuses `Infinity`. Another draft-07 validator could accept it, as `time` has no `maximum`. The app's own validator rejects it either way.
- `fast-uri`, a dependency of `ajv`, is BSD-3-Clause (permissive); the design had stated only `ajv`'s MIT licence. It is development-only.
- As the design expected, the lock file moved `ajv` 6.15.0 under `node_modules/eslint/`.

## Blockers encountered

None.

## Open decisions and deferred findings

None.

## Verification

Run on a clean tree at `6bd7251` by the main thread:

```
RESULT step=lint exit=0
RESULT step=typecheck exit=0
RESULT step=test exit=0      (239 passed)
RESULT step=build exit=0
RESULT step=test:e2e exit=0  (102 passed)
RESULT commit=6bd7251 dirty=0
```

## Status: APPROVED
