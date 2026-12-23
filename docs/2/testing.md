# Issue 2: Testing

## End-to-end coverage

All tests are in `e2e/shell.spec.ts`, named `issue 2 AC<k>: ...`, and run on the dev server and the built app.

| AC | Test | Reachable by the user via | Result |
|----|------|---------------------------|--------|
| AC1 | One nav with three links above the content, on five addresses | opening each address | pass |
| AC2 | Each view's heading is visible after direct open and reload | address bar, F5 | pass |
| AC3 | Click and Enter on each link; one `aria-current` with heavier weight and filled background; none on not-found; Ctrl, Shift and middle click open elsewhere | mouse, Tab and Enter | pass |
| AC4 | `/nope` and `/library/nope` kept as typed; the not-found link and all three nav links work from both | address bar, links | pass |
| AC5 | `/` becomes `/library`; one Back returns to the empty tab | address bar, Back | pass |
| AC6 | Direct open and reload of five addresses with no console errors | address bar, F5 | pass |
| AC7 | Back and Forward match view, address and marked link | browser Back and Forward | pass |
| AC8 | Nav and not-found links keep the same document, by click and by Enter | click, Enter | pass |
| AC9 | One level 1 heading and tab title "OffTab", also after link clicks, Back and Forward | links, Back, Forward | pass |
| AC10 | Same header, mark, nav and panel styles on every view; keyboard focus visibly changes every link; no sideways scroll at 1024, 1280 and 1920 px | Tab, window width | pass for these clauses; the look is the user's judgement |
| AC11 | Logo mark and name go to Library by click and Enter without reload; never marked current; on `/library` adds no history entry | click, Tab and Enter | pass |
| AC12 | Enter on the not-found link puts focus on the new heading; nav and logo links keep focus; opening a page moves nothing | Tab and Enter | pass (added in review) |

No stand-ins: every action is done through the browser UI.

The new assertions were checked by breaking the source one change at a time and seeing the matching tests fail. The exceptions are the view heading's visibility, the 1280 and 1920 px widths and the logo background, which were not broken separately.

## Intermittent failures

| Failure | Cause | State |
|---------|-------|-------|
| AC10 keyboard focus test, 1 in 294 | Test bug: Tab was pressed before React had drawn the links. A 500 ms delay added to the first render made 6 tests fail every time | fixed in 287a227; all 98 passed with the delay still in |
| `net::ERR_ADDRESS_IN_USE` load failure, 3 in about 2,000 test runs, in different tests | Windows refuses the browser's `connect()` to the local server (error 10048). Why Windows does so is not known; see below | mitigated: dev-server tests run one at a time; not proven gone |

### Port error investigation

User at the first Phase 4 gate: "are the test runs overlapping? Investigate further".

- Separate test runs did not overlap: they ran one after another, and no server or test browser was left behind.
- Tests inside one run do overlap (4 workers on 2 servers). Stress loads with 4 workers hit the error (2 in 72,000 requests); 1 worker did not (0 in 15,000). The 1-worker sample is too small to show that overlap is the cause.
- The browser's network log shows the operating system refusing the connection within 1 ms, before the server is involved.
- 36,000 plain Node connections to a local server, up to 32 at once, gave no errors.
- Not Chromium's Windows port randomisation (a known cause of similar errors): Playwright 1.66.1 turns it off, and the observed source ports count upwards.
- Not explained by the port counter wrapping round: one failure was nowhere near a wrap.
- When the failed file is one the page needs (`src/main.tsx`), the page stays blank, so ignoring the console message alone would not stop the test failing.

Decision, from the user: "Is there a way to only have tests in parallel that do not exhibit the problem and run the others one at a time".

The failures hit different tests, so they cannot be split test by test. They are split by server: `chromium-dev` has `workers: 1` in `playwright.config.ts` (about 22 connections per page load, against 3 for the built app), and `chromium-built` stays parallel. Built-app tests still run alongside the one dev-server test.

Result: `--repeat-each=10` gave 980 passed with no port error, and the normal run still takes about 40 seconds. At the earlier rate only one or two failures were expected in 980 runs, so this does not prove the error is gone. If it comes back, it is this known fault, to be reported and looked at again.

## Human verification

- T5, on `c166d5f`: "All passed".
- T8, on `836f0b0`: "the new logo and the click on the title are working as expected".
- Phase 3 gate: the user confirmed seeing "OffTab" in the header and browser tab.

The try-outs above predate the code review fixes (`36af1e2` focus, `ee50927` trailing slash), which changed app source. The user tried both afterwards, at the Phase 5 gate: "They work, however, when go to the library is selected by tab and enter the word library in the main body text is surrounded by a yellow rounded edge border until tab is hit again." The ring was then removed, and the user approved with "Looks right, open the PR".

## Gaps

- Whether the look is good enough (AC10) and whether the mark reads as crosses (AC11) are the user's judgement.
- Chromium only, which covers the Chrome/Edge target; Edge itself was not run.
- Meta-click and Alt-click are covered by unit tests only.
- No screen reader check.

## Verification

`verify.sh` on the clean tree at 7ea9803 (after the review fixes):

```
RESULT step=lint exit=0
RESULT step=typecheck exit=0
RESULT step=test exit=0   (56 passed)
RESULT step=build exit=0
RESULT step=test:e2e exit=0   (102 passed)
```

## Status: APPROVED
