# Issue 3: Testing

## End-to-end coverage

The app has no UI that calls the loader, so the browser tests (`e2e/sidecar.spec.ts`) fill an injected file input with real files and import `src/data/sidecarLoader.ts` from the dev server. "Stand-in" below means that, and it is not a pass for any user action.

| AC | Test | Reachable by the user via | Result |
|----|------|---------------------------|--------|
| 1 | `src/data/sidecarSchema.test.ts` (unit; the prose of `docs/sidecar-format.md` has no automated test) | Reading the repository | pass |
| 2 | `issue 3 AC2: each audio file name gets the values of its own sidecar` | Stand-in | pass |
| 3 | `issue 3 AC3: errors name the file, field, value found and expectation` | Stand-in | pass |
| 4 | `src/lib/sidecar.test.ts` (unit: valid file, missing field, malformed value) | `npm test` | pass |
| 5 | `issue 3 AC5: the committed example, picked from disk, loads with its chords`; no audio file is in `git ls-files` | Stand-in, with the real file from `examples/` | pass |
| 6 | `issue 3 AC6: absent or empty chords give an empty list` | Stand-in | pass |
| 7 | `issue 3 AC7: a missing sidecar names the expected file` | Stand-in | pass |
| 8 | `issue 3 AC8: empty, non-JSON, non-object and oversized files fail by name`; `issue 3 AC8: a file deleted after it was picked is unreadable, without throwing` | Stand-in; the second uses a real browser read error | pass |
| 9 | `issue 3 AC9: the kind alone tells the four failures apart` | Stand-in | pass |
| 10 | `issue 3 AC10: every invalid field is reported in one result` | Stand-in | pass |
| 11 | `issue 3 AC11: an undefined field is rejected and named at each level` | Stand-in | pass |
| 12 | `issue 3 AC12: negative, repeated and out-of-order times name the entry` | Stand-in | pass |
| 13 | `issue 3 AC13: a file with a byte-order mark loads like one without` | Stand-in | pass |
| 14 | `src/data/sidecarSchema.test.ts` (unit: fixture agreement and limits) | `npm test` | pass |

The new specs ran three times (`--repeat-each=3`): 36 passed, 36 skipped (the built-app project).

Review round 1 added unit tests for AC3 (long and odd strings), AC8 (never rejects), AC11 (unknown names quoted and escaped), AC14 (documented exception) and every chord quality and tonic (AC1, AC14). The browser specs are unchanged and still pass; see `review.md`.

## Finding

**A UTF-16 sidecar with a byte-order mark loads successfully in Chromium.** The design's edge-case table says a non-UTF-8 file normally ends as `invalid-json`, and `docs/sidecar-format.md` says to save as UTF-8. Chromium's `Blob.text()` decodes UTF-16 when a mark is present (reproduced); Node does not, so the unit tests cannot see it. No acceptance criterion covers it, and no committed test asserts this case. UTF-16 without a mark is rejected as expected.

Decision (user, 2026-12-23): accept and document. `docs/sidecar-format.md` and the design (amendment) are corrected.

## Human verification

None needed: nothing visible or audible changed.

## Gaps

- No user action reaches the loader; issue #4 needs its own end-to-end coverage.
- The built app is not covered: nothing imports the loader, so it is not in the build. The 12 tests skip on `chromium-built`.
- Only Chromium was run, not Edge.
- Of the unreadable-file causes, only deletion after selection was tried, not locked or permission-denied files.

## Verification

```
RESULT step=lint exit=0
RESULT step=typecheck exit=0
RESULT step=test exit=0      (239 passed)
RESULT step=build exit=0
RESULT step=test:e2e exit=0  (114 passed, 12 skipped)
RESULT commit=f0ad9d9 dirty=0
```

## Status: APPROVED
