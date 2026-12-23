# Issue 2: Basic app shell & routing

Source: https://github.com/astonehal/FretWise/issues/2  |  Milestone: Phase 0: Project Setup

## Summary (in our own words)

Replace the placeholder page with the app's frame: one layout with a navigation bar that stays on screen, and three views (Library, Practice, Review) reachable from it, each with its own address. The views hold stub content only. The nav shows which view is current, and an unrecognised address leads to something sensible instead of a blank page.

## Overview cross-references

- Section 3, milestone 0 (Project Setup): this issue covers "Basic app shell, routing". The scaffold (#1) is done; the sidecar schema and loader (#3) and the track library view (#4) are separate issues.
- Section 3, milestones 1 to 3: the Practice and Review views are where the fretboard, playback, recording and take review are expected to go later. None of that is built here.
- Section 1 (target platform): a local React web app, consistent with the issue.
- Conflicts with the issue: none.

## Prerequisites

- Issue #1 (scaffold): merged to `main` via PR #45. React, Vite, Vitest and Playwright are set up, and `src/App.tsx` renders the "FretWise" level 1 heading.
- No router library is installed. Whether to add one is a design decision.
- Nothing else is needed: the stubs load no data, so #3 and #4 are not prerequisites.

## Acceptance criteria

1. (AC1) Given the running app, when any of the Library, Practice, Review or not-found views is shown, then the same top-level layout is rendered, containing one navigation landmark with links labelled "Library", "Practice" and "Review", above or beside the view's content.
2. (AC2) Given the running app, when `/library`, `/practice` or `/review` is opened, then that view's content is shown, including a heading that names the view. Stub text is enough.
3. (AC3) Given any view, when a nav link is activated by mouse or keyboard, then the matching view is shown and the address changes to its path. Exactly that link is visibly distinguished from the others and carries `aria-current="page"`. On the not-found view, no link is marked current.
4. (AC4) Given the running app, when an unknown path is opened (for example `/nope` or `/library/nope`), then a not-found view inside the layout says the page was not found and offers a link to the Library view. The nav links also work from there.
5. (added) Given the running app, when `/` is opened, then the Library view is shown, the address becomes `/library` and the Library link is marked current. Pressing Back afterwards does not bounce the user between `/` and `/library`.
6. (added) Given the dev server or the built app served by `vite preview`, when `/library`, `/practice`, `/review` or an unknown path is opened directly or reloaded, then the same view is shown as when reached through the app, with the correct nav state and no console errors.
7. (added) Given the user has moved between views, when the browser's Back or Forward button is pressed, then the view, address and marked nav link all match the history entry.
8. (added) Given any view, when a nav link or the not-found view's link is activated, then the view changes without a full page reload.
9. (added) Given any view, when it is shown, then "FretWise" remains visible in the layout as the page's only level 1 heading, and the browser tab title stays "FretWise".

Notes:

- AC9 keeps the issue #1 unit and e2e tests of the "FretWise" heading meaningful. View headings from AC2 therefore sit below level 1.
- The README says the app "currently shows a placeholder page". Update that sentence with this change.

## Out of scope

- Any real content in the three views: track list, empty state and load errors (#4), fretboard and scales (milestone 1), playback (milestone 2), recording and take management (milestone 3).
- Sidecar schema and loader (#3).
- Selecting a track and passing it to the Practice view, including any per-track or per-take address (#4 and later).
- Nav entries for later views, such as the session stats dashboard (#39).
- Visual design beyond making the nav and its current link readable: theming, a component library, a mobile or narrow-screen layout and the polish pass (#42).
- Keyboard shortcuts (#41). Ordinary keyboard use of links is covered by AC3.
- Remembering the last visited view between sessions.
- Hosting configuration for serving deep links from anything other than the dev server and `vite preview`.
- Loading, error, microphone, unsupported-file and audio-playing-while-navigating states: the stubs load no data, audio or devices.

## Open questions

1. Should opening `/` go to the Library view (AC5), with no separate home page? Recommended: yes. Choosing a track is the natural starting point, and the issue asks for only three views.
2. Should an unknown address show a not-found view and keep the address as typed (AC4), rather than silently redirecting to Library? Recommended: yes. A mistyped or broken link stays visible instead of being hidden.
3. Should the views have ordinary path addresses (`/library`, `/practice`, `/review`) rather than hash addresses (`/#/library`)? Recommended: yes. Both the dev server and `vite preview` can serve them directly. Any other host added later would need to be configured for this.
4. Is minimal styling enough for now: a readable nav with a clearly marked current link, and no theme or component library? Recommended: yes. Visual polish belongs to #42.

## Amendment 2026-12-23: designed look

From the user at the early look after T1:

> "This is far too basic a look.  It needs far better styling"

This replaces the accepted recommendation of open question 4 (minimal styling) and narrows the "Visual design" line under Out of scope: the shell gets a designed look now. Still out of scope: a light theme or theme switch, a component library, a narrow-screen layout and the polish pass (#42).

10. (added) Given any of the four views, when it is shown, then it uses one consistent designed style (header with brand mark, navigation, content panel); the current nav link is distinguished by more than colour; a link focused by keyboard has a visible outline; and the page does not scroll sideways at 1024 px wide or more. Whether it looks good enough is judged by the user.

## Amendment 2026-12-23: logo link and new mark

From the user after the T5 try-out:

> "All passed, however, I now want clicking on the FretWise logo or the name to go to the library page.  I'd also like the fretwise logo to be changed so it looks less like 3 christian crosses inside the pic"

11. (added) Given any view, when the FretWise logo or name is activated, then the Library view is shown without a full page reload. The logo is not marked as the current page.

The logo mark must not read as crosses; the user judges the new one.

## Amendment 2026-12-23: project renamed to OffTab

From the user:

> "We also need to rename the project.  FretWise is already used by several similar guitar apps and services."
>
> "yes, rename the app and the GitHub repository to OffTab.  I've also checked the new logo and the click on the title are working as expected."

Where this document says "FretWise" above, read "OffTab": the heading, browser tab title, logo link name and repository (`astonehal/OffTab`). The internal navigation event is `offtab:navigate`. The `docs/1/` records keep the old name, and the local folder is renamed by the user afterwards. The second quote also completes T8 (logo link and new mark checked by the user on commit `836f0b0`).

## Amendment 2026-12-23: focus after a removed link (AC12)

Review finding, put to the user, who chose "Fix it now".

12. (added) Given keyboard focus on a link that disappears when activated (the not-found view's "Go to the Library"), when the new view is shown, then focus is on that view's heading, not lost. Focus is left alone on first load, on the "/" redirect, and when the focused element is still on the page (nav and logo links).

## Amendment 2026-12-23: no ring on the focused heading

From the user after trying the review fixes:

> "They work, however, when go to the library is selected by tab and enter the word library in the main body text is surrounded by a yellow rounded edge border until tab is hit again."

AC12 is unchanged: focus still moves to the heading. The heading draws no focus ring. Links keep theirs (AC10).

## Status: APPROVED
