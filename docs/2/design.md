# Issue 2: Design

## Architecture notes

**Routing is hand-written on the History API, with no new dependency.** The app has three fixed paths, a not-found case and one redirect, with no parameters, nesting or data loading. That is about 40 lines of code using React's `useSyncExternalStore`.

| Option (`npm view`, 2026-12-23) | Cost | Verdict |
|---|---|---|
| Hand-written | We own link-click handling and history listeners, and their tests | **Chosen** |
| `react-router` 8.5.5, MIT | New runtime dependency (2 dependencies of its own, about 3.1 MB unpacked); peers `react >=19.2.7` and Node `>=22.22.0` are both met. `BrowserRouter`, `Routes`, `NavLink` and `Navigate replace` cover every AC | Best alternative; worth it once routes need parameters or nesting |
| `wouter` 3.13.0, Unlicense | Small (about 80 KB unpacked); patches `history.pushState` and `replaceState` globally | Little gain over our own code |
| `@tanstack/react-router` 1.172.0, MIT | Typed route tree and loaders | More than this app needs |

Bundle size impact was not measured. If a later issue needs more, the change stays within `navigation.ts`, `Link.tsx` and `App.tsx`, and the paths stay the same.

**Modules**

```
src/lib/routes.ts                 pure: view list and pathname -> route
src/components/navigation.ts      usePathname(), navigate()
src/components/Link.tsx           <a href> that navigates without a reload
src/components/AppLayout.tsx      header (h1 + nav) and <main>
src/components/LibraryView.tsx  PracticeView.tsx  ReviewView.tsx  NotFoundView.tsx
src/app.css                       minimal nav styling
src/App.tsx                       picks the view; redirects "/"
```

**Data flow and state.** The address bar is the only state. `App` reads `location.pathname` through `useSyncExternalStore`, derives the route with `matchRoute` and renders that view inside `AppLayout`. There is no context, store or persisted data. `main.tsx` is unchanged.

**Layout (AC1, AC9).** `<header>` holds `<h1>FretWise</h1>` and `<nav aria-label="Main">`; `<main>` holds the view. Each view has an `<h2>`: "Library", "Practice", "Review" or "Page not found", plus one line of stub text. The not-found view has a "Go to the Library" link. `index.html` keeps the title and nothing changes it.

**Matching (AC2, AC4).** Matching is exact and case-sensitive, except that one trailing slash is ignored, so `/library/` shows Library. `/library/nope` and `/Library` are not found. The unknown address is left as typed.

**Current link (AC3).** The matching nav link gets `aria-current="page"`; not-found gets none. CSS selects on `nav a[aria-current='page']` (bold and underline, not colour alone), so the look and the attribute cannot disagree.

**Redirect (AC5).** `matchRoute('/')` returns `library`, so the first render is already correct. An effect in `App` then calls `navigate('/library', { replace: true })`. Because it replaces the entry, no `/` entry is left for Back to return to. Under StrictMode a second run replaces the same address with itself, which is harmless.

**Navigation (AC7, AC8)**
- `pushState` fires no event, so `navigate` dispatches its own `fretwise:navigate` event. Back and Forward arrive as `popstate`.
- `navigate` does nothing if the path is already current, so clicking the current link adds no history entry that would make Back appear dead.
- `Link` renders a real `<a href>`. It intercepts only an unmodified primary click that nothing else has prevented. Enter on a focused link fires that click. Ctrl, Shift, Meta, Alt and middle clicks keep the browser's behaviour.

**Resources and cleanup.** The only resources are the two `window` listeners (`popstate`, `fretwise:navigate`). The unsubscribe function that `useSyncExternalStore` calls removes both, including during the StrictMode double mount. There are no timers or audio resources.

**Deep links (AC6).** No config change is needed. In the installed Vite 8.4.5, the default `appType: 'spa'` applies `htmlFallbackMiddleware` to both the dev server and `preview` (`node_modules/vite/dist/node/chunks/node.js`), serving `index.html` for unknown paths. The new e2e spec proves this in both existing Playwright projects, so `playwright.config.ts` is unchanged.

**Existing tests (AC9).** `e2e/placeholder.spec.ts` stays unchanged: it opens `/`, is redirected and still finds the heading. The heading test in `src/App.test.tsx` keeps its assertion. Since `App` now reads and writes the address, and jsdom keeps it between tests in a file, that file resets it with `history.replaceState(null, '', '/')` in `beforeEach`.

**README.** "the app currently shows a placeholder page" becomes a sentence saying the app has Library, Practice and Review views that are still empty.

## Interfaces

```ts
// src/lib/routes.ts
export type ViewId = 'library' | 'practice' | 'review';
export type Route = ViewId | 'not-found';
export const VIEWS: readonly { id: ViewId; path: `/${ViewId}`; label: string }[];
export function matchRoute(pathname: string): Route; // '/' -> 'library'

// src/components/navigation.ts
export function usePathname(): string;
export function navigate(path: string, options?: { replace?: boolean }): void;

// src/components/Link.tsx
export function Link(props: { to: string; current?: boolean; children: ReactNode }): JSX.Element;

// src/components/AppLayout.tsx
export function AppLayout(props: { route: Route; children: ReactNode }): JSX.Element;
```

For #4: opening a track in Practice can use a query string (`/practice?track=...`) without changing `matchRoute`. `navigate` and `usePathname` look only at the pathname, so #4 would have to extend them to include the query.

## Dependencies added

None.

## Task graph

| ID | Task | Type | Depends on | Files | ACs |
|----|------|------|------------|-------|-----|
| T1 | Layout, views, route matching and styling, test first; screenshots for an early look | claude-code | none | `src/lib/routes.ts`, `src/lib/routes.test.ts`, `src/components/AppLayout.tsx`, `src/components/*View.tsx`, `src/app.css`, `src/App.tsx`, `src/App.test.tsx` | 1, 2, 3, 4, 9 |
| T2 | In-app navigation and the `/` redirect, test first | claude-code | T1 | `src/components/navigation.ts`, `src/components/Link.tsx`, `src/components/AppLayout.tsx`, `src/components/NotFoundView.tsx`, `src/App.tsx`, `src/App.test.tsx` | 3, 4, 5, 7, 8 |
| T3 | Browser tests on the dev server and the built app | claude-code | T2 | `e2e/shell.spec.ts` | 1-9 |
| T4 | README sentence | claude-code | T2 | `README.md` | none (requirements note) |
| T5 | Try-out in the browser | human | T3, T4 | none | 1-9 |

```yaml
tasks:
  - id: T1
    type: claude-code
    depends_on: []
    files: [src/lib/routes.ts, src/lib/routes.test.ts, src/components/AppLayout.tsx,
            src/components/LibraryView.tsx, src/components/PracticeView.tsx,
            src/components/ReviewView.tsx, src/components/NotFoundView.tsx,
            src/app.css, src/App.tsx, src/App.test.tsx]
    summary: >
      Unit-test matchRoute ('/', the three paths, a trailing slash, '/nope', '/library/nope',
      '/Library'). Render the layout and the view for the current pathname, with plain <a href>
      links for now (each click reloads). Test headings, the single h1, the nav labels and
      aria-current per route. Before T2, show the user screenshots of /library and /nope and
      ask whether the nav and current link are readable.
  - id: T2
    type: claude-code
    depends_on: [T1]
    files: [src/components/navigation.ts, src/components/Link.tsx, src/components/AppLayout.tsx,
            src/components/NotFoundView.tsx, src/App.tsx, src/App.test.tsx]
    summary: >
      Add usePathname, navigate and Link, use Link in the nav and the not-found view, and add
      the redirect effect. Test under StrictMode: link clicks, the redirect using replace
      (history.length unchanged), popstate after history.back()/forward() (use waitFor), no new
      entry on the current link, a ctrl-click left alone, and listeners removed on unmount.
  - id: T3
    type: claude-code
    depends_on: [T2]
    files: [e2e/shell.spec.ts]
    summary: >
      Every test fails on console errors and page errors.
      AC1/AC9: on all four views, one nav with the three links, exactly one h1 "FretWise" and
      the title "FretWise".
      AC2/AC6: open and reload /library, /practice, /review, /nope and /library/nope.
      AC3: click each link; also Tab to a link and press Enter; check address, heading,
      aria-current on exactly one link and a font weight that differs from the others; none
      current on not-found.
      AC4: the not-found link and nav links work from there, address kept as typed.
      AC5: from about:blank open /, expect /library, then one Back returns to about:blank.
      AC7: Back and Forward across several views, checking view, address and current link.
      AC8: set a window marker, use the nav and the not-found link, expect the marker to survive.
      Use exact link names, so "Library" does not also match "Go to the Library".
  - id: T4
    type: claude-code
    depends_on: [T2]
    files: [README.md]
    summary: >
      Replace the placeholder-page sentence. Run verify.sh after T3 and T4; its lint step
      includes the Prettier check.
  - id: T5
    type: human
    depends_on: [T3, T4]
    files: []
    summary: See "Try-out" below.
```

### Try-out (T5)

In the project folder run `npm run dev`. Open a new, empty browser tab in Chrome or Edge.

1. Type `localhost:5173` (or the address the terminal printed) in the address bar at the top and press Enter. The address should change to end in `/library`. The page shows "FretWise", the links Library, Practice and Review with Library marked, and a "Library" heading.
2. Press the browser's Back arrow (top left) once. You should be back on the empty tab, not bouncing to FretWise. Press Forward.
3. Click Practice, then Review. Each time the heading, the address and the marked link should change, without the page flashing as it reloads.
4. Press Back twice (Practice, then Library), then Forward once (Practice).
5. Press F5. You should still be on Practice.
6. Click an empty part of the page, press Tab until the Review link has an outline, then press Enter.
7. Hold Ctrl and click Library. It should open in a new browser tab.
8. In the address bar, change the end to `/nope` and press Enter. You should see "Page not found", no marked link and the address unchanged. Click "Go to the Library".
9. Repeat with `/library/nope`, then click Practice.
10. Look at the name on the browser tab at the very top of the window. It should say "FretWise".
11. Press F12, click "Console", reload, and check there are no red errors (try a private window if an extension adds some).
12. Stop the server with Ctrl+C. Run `npm run build`, then `npx vite preview`, open the printed address with `/review` on the end, and reload. Review should show. Stop with Ctrl+C.

Then say whether the links and the current-page marking are easy to read.

## Amendment 2026-12-23: designed look (AC10)

> "This is far too basic a look.  It needs far better styling"

- Dark theme with an amber accent, system fonts only, plain CSS in `src/app.css`. No new dependency.
- New decorative components: `src/components/icons.tsx` (inline SVG icons and brand mark) and `ViewPanel.tsx` (used by all four views). All SVG is `aria-hidden`, so headings and link names are unchanged.
- **Current link:** a filled pill with heavier text replaces the bold-and-underline rule above.
- A decorative fretboard under each panel was tried and removed at the user's request (2026-12-23: "Good but remove the fretboard at the bottom of each tab").
- The not-found link is styled as a button. In T2, `Link` must accept a `className` so it keeps that style, and must render the icon inside nav links.

| ID | Task | Type | Depends on | Files | ACs |
|----|------|------|------------|-------|-----|
| T6 | Restyle the shell | claude-code | T1 | `src/app.css`, `src/components/` | 10 |

T3 also checks AC10's keyboard outline and no sideways scroll at 1024 px. T5 also asks whether the look is good enough.

## Amendment 2026-12-23: logo link and new mark (AC11)

> "All passed, however, I now want clicking on the FretWise logo or the name to go to the library page.  I'd also like the fretwise logo to be changed so it looks less like 3 christian crosses inside the pic"

- The brand is `<h1><Link to="/library" className="brand">`, so the heading is still named "FretWise". It is now the first stop in the tab order.
- The mark inside the pick is five upright sound-wave bars, with no crossbar.

| ID | Task | Type | Depends on | Files | ACs |
|----|------|------|------------|-------|-----|
| T7 | Logo link and new mark | claude-code | T2 | `src/components/AppLayout.tsx`, `src/components/icons.tsx`, `src/app.css`, tests | 11 |
| T8 | Try the logo click and judge the new mark | human | T7 | none | 11 |

## Amendment 2026-12-23: project renamed to OffTab

From the user:

> "We also need to rename the project.  FretWise is already used by several similar guitar apps and services."
>
> "yes, rename the app and the GitHub repository to OffTab.  I've also checked the new logo and the click on the title are working as expected."

Where this document says "FretWise" above, read "OffTab": the heading, browser tab title, logo link name and repository (`astonehal/OffTab`). The internal navigation event is `offtab:navigate`. The `docs/1/` records keep the old name, and the local folder is renamed by the user afterwards. The second quote also completes T8 (logo link and new mark checked by the user on commit `836f0b0`).

## Amendment 2026-12-23: review round 1

- **Focus (AC12).** The view heading (`h2`) gets `tabIndex={-1}`. When the route changes and the focused element has been removed (`document.activeElement` is `body`), the new heading is focused. Nothing happens on first load or the "/" redirect, where the route does not change. No new dependency. The hook is `src/components/useHeadingFocus.ts`. A view change with nothing focused, such as Back after clicking empty space, also focuses the heading; this is intended. The browser usually shows no ring after mouse use, but does after a reload followed by Back.
- **Trailing slash.** `/library/` and `/library` are the same view, so navigating between them replaces the history entry instead of adding one.
- **Playwright config.** The "Deep links (AC6)" note that `playwright.config.ts` is unchanged no longer holds: `chromium-dev` now has `workers: 1` (see `testing.md`).

## Amendment 2026-12-23: no ring on the focused heading

From the user after trying the review fixes:

> "They work, however, when go to the library is selected by tab and enter the word library in the main body text is surrounded by a yellow rounded edge border until tab is hit again."

`.panel h2:focus` has no outline. Screen readers still get the focus move; a sighted keyboard user sees the view change but no focus marker until the next Tab.

## Status: APPROVED
