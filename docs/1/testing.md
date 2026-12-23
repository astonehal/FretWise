# Issue 1: Testing

## End-to-end coverage

| AC | Test | Reachable by the user via | Result |
|----|------|---------------------------|--------|
| 1 | `issue 1 AC1: the placeholder page is rendered by React with no console errors`, in `chromium-dev` and `chromium-built` | `npm run dev`, then the printed URL | Pass |
| 2 | Command: `git ls-files src` lists a `.gitkeep` in each folder | Source tree | Pass |
| 3 | Command: `lint` and `format:check` pass; temporary lint, hooks-rule and format violations failed; `format` fixed the file | npm scripts | Pass |
| 4 | Command: each README command run in a fresh clone | README | Pass (see Gaps) |
| 5 | Command: `git check-ignore` on all listed paths, with `src/App.tsx` as a not-ignored control | git | Pass |
| 6 | Command: `typecheck` passes; type errors in app, unit test and e2e files each failed it | `npm run typecheck` | Pass |
| 7 | Command: one test, runs once; a wrong expectation failed it | `npm run test` | Pass |
| 8 | Command: build wrote `dist/` after deleting it | `npm run build` | Pass |
| 9 | Command: with no server running, `test:e2e` started its own | `npm run test:e2e` | Pass |
| 10 | Command: `verify.sh` and `format:check`; no CRLF files | `verify.sh` | Pass |
| 11 | Command: decision rows dated 2026-12-23 with issue #1 | `references/project.md` | Pass (see Gaps) |

The AC1 spec was shown to fail on a wrong heading, a console error, a render crash, static HTML in place of React, a removed favicon link, a wrong title and a build-only console error (temporary changes, all reverted). A one-off script also opened the dev and built app in Chromium, Chrome and Edge with no console errors or warnings.

## Human verification

2026-12-23, on commit `b06a945` with `npm run dev`. The user's words: "No errors but I don't see a tab just a H1 header with FretWise" and, after "tab title" was explained, "Yes, the browser tab says FretWise and the README is fine". Later commits changed only the e2e config and spec, the README's `test:e2e` row and docs; no app code.

## Gaps

- Node 24 was not tried; everything ran on Node 26.7.0.
- A first-time Playwright browser download was not exercised (already cached), and the fresh clone was made from the local repository, not GitHub.
- The committed specs run Chromium only, on fixed ports. Chrome, Edge and the plain `npm run dev` URL were checked once by script.
- Ctrl+C to stop the dev server was not tested by automation.
- AC11: the Node floor went into `package.json` (`72cd7b9`) before the decision table was updated (`b06a945`), not in the same commit as the profile asks. AC11 itself does not list Node.

## Verification

Run by the main thread on the committed tree. New specs also passed with `--repeat-each=3` (6 passed), and `npm run format:check` passed.

```
RESULT step=lint exit=0
RESULT step=typecheck exit=0
RESULT step=test exit=0
RESULT step=build exit=0
RESULT step=test:e2e exit=0
RESULT commit=5520efc dirty=0
```

## Status: APPROVED
