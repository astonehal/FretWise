# Issue 4: Testing

## End-to-end coverage

All tests are in `e2e/library.spec.ts` (`issue 4 ...`). "Pass" means the dev server and the built app.

| AC | Test | Reachable by the user via | Result |
|----|------|---------------------------|--------|
| 1 | Listing with AC2, AC5, AC15, AC16; shared sidecar; awkward names and uppercase extensions | Open Library | Pass |
| 2 | Title or file name, two keys, whole and fractional tempo | Open Library | Pass |
| 3 | Mouse and keyboard, no reload; awkward names | Click a row, or Tab and Enter | Pass |
| 4 | Empty state and bad rows; exactly 3 problems, 4 ("and 1 more"), sidecar over 1 MiB | Open Library | Pass |
| 5 | Folder links; awkward folder name; late reply ignored | Click a folder, or Tab and Enter | Pass |
| 6 | Up by mouse, root by keyboard, neither at root | Folder controls | Pass |
| 7 | Reload, Back, Forward; awkward names; late reply | F5, browser Back and Forward | Pass |
| 8 | Add, edit, remove, then reload | Change files, F5 | Pass |
| 9 | Loading status, no empty state | Open Library | Pass (request held by the test) |
| 10 | Missing folder, then created | Open Library with no folder | Pass (own server and folder) |
| 11 | Stopped server; "Try again"; unreadable folder | Stop the server, click Try again | Pass (see stand-ins) |
| 12 | Unknown name, wrong case, `..` | Type or bookmark an address | Pass |
| 13 | Missing sidecar row | Open Library | Pass |
| 14 | Click and Tab on bad rows, good row as positive control | Click or Tab | Pass |
| 15 | Hidden entries, non-audio files, lone `.json` | Open Library | Pass |
| 16 | Natural order, shared name ordered by file name | Open Library | Pass |
| 17 | Nav link and logo; nested folder, keyboard on the nav link | Nav links | Pass |
| 18 | Reload and nav link; latest of two tracks; awkward names | F5, Practice link | Pass |
| 19 | No track, by address and by nav link | Practice with nothing selected | Pass |
| 20 | Missing and broken sidecar, missing track, folder, wrong case, hidden file, `..`, backslashes, bad encoding | Type or bookmark an address | Pass |
| 12 | Added in review: focus goes to the heading when an unknown folder removes "Up one level" or "Root" | Rename a folder on disk, then press Enter on "Up one level" | Pass |
| 21 | Raw traversal requests with a positive control | Not reachable from the UI; sent with `node:http` | Pass |
| Speed | 200 tracks | Open a large folder | Pass, 251-891 ms (limit 2 s) |

"Awkward names" are apostrophes, `#`, `&`, `%`, literal `%20`, `%41` and `%2F`, `+`, `=`, `;`, brackets, accented letters, Japanese text and an emoji.

Stand-ins:

- AC9: the reply is held in the browser to imitate a slow server.
- AC11: "Try again" recovery uses an aborted request. The unreadable folder is a junction pointing at itself, not a permission denial. The stopped server is real.
- AC10 and AC11 start their own Vite server without the project's `vite.config.ts`.
- AC21 uses raw requests, because a browser normalises `..` before sending.
- Tracks are placeholder bytes; this issue has no playback.

## Human verification

The user tried the app in the browser on 2026-12-24, on the code of commit `9ccc52f`, and said: "Ok all looking very good". `src/`, `server/` and `vite.config.ts` had not changed at the time of testing. Code review later changed them (see `review.md`); the user has not tried those changes.

## Gaps

- The Practice view's failed-request state and its "Try again" have no browser test. No AC asks for it.
- AC21 covers the track endpoint only, as the design scopes it. What Vite's dev server serves from the project under its own rules is unchanged and untested.
- The six tests added in this phase passed on first run and were not run against deliberately broken code.
- Not tried: whether cloud-only files (for example OneDrive) would be skipped as shortcuts if `tracks/` were a junction to a synced folder.

- Added in review: a listing that cannot be serialised gives the AC11 error state. It has a server test only, since no realistic folder reaches it.
- The `.gitignore` change for a symlinked `tracks` was checked by hand, with a plain file standing in for a symlink.

## Verification

`library.spec.ts` with `--repeat-each=3`: 156 passed. `verify.sh` on a clean tree, re-run by the orchestrator:

```
RESULT step=lint exit=0
RESULT step=typecheck exit=0
RESULT step=test exit=0        (502 tests)
RESULT step=build exit=0
RESULT step=test:e2e exit=0    (166 passed, 12 skipped)
RESULT commit=bfca0a7 dirty=0
```

The 12 skips are the issue #3 sidecar-loader tests on the built app.

## Status: APPROVED
