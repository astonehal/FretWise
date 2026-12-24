# Issue 3: Code Review

## Review rounds

### Round 1
Reviewer model: opus  |  Commit: `ac61fbf`

| Finding | Severity | Outcome | Verified by |
|---------|----------|---------|-------------|
| F1: most chord qualities and tonics had no independent test, so one missing from both the schema and the constants would pass | medium (test gap) | fixed `59235f3`: every quality and tonic written out literally in the fixtures | mutation run failed with four entries removed |
| F2: an empty unknown field name was reported as the top level; odd names were not escaped | low | fixed `b92dc1f`; same fix for string values and the invalid-JSON reason | tests failed first |
| F3: `loadSidecar` could reject although documented as never rejecting | low (defensive; no user action reaches it) | fixed `3c875d9`: the body is inside one `try` | tests failed first; the oversized-message `RangeError` case is code-reading only |
| F4: the app-only rejection of a non-finite chord time was not documented (AC14) | low | fixed `42ff02e` | test failed first |
| F5: cutting a long value could split an emoji | low (cosmetic) | fixed `6230d10`: cut by code point | tests failed first |

### Round 2
Reviewer model: opus  |  Range: `ac61fbf..6230d10`

No findings that need a fix. Two optional notes, not changed:

| Note | Outcome |
|---|---|
| A few blank-looking letters (such as U+3164) count as plain names, so such an unknown field is not quoted; it is still rejected and `field` holds the exact name | left as is |
| The comment about the string limit describes a case a real file cannot reach (it needs a file name of about 680 characters) | left as is; the `try` is still sound |

## Final state

Clean. No user action reaches the loader yet, since nothing in the app imports it (issue #4 will).

Left unchanged on purpose: file names and the browser's own read-error text go into messages unescaped. They are not text from inside a sidecar.

No human try-out: nothing visible or audible changed.

## Verification

Run on a clean tree at `6230d10` by the main thread:

```
RESULT step=lint exit=0
RESULT step=typecheck exit=0
RESULT step=test exit=0      (287 passed)
RESULT step=build exit=0
RESULT step=test:e2e exit=0  (114 passed, 12 skipped)
RESULT commit=6230d10 dirty=0
```

## Status: APPROVED
