# Issue 4: Design

## Architecture notes

**One read-only endpoint, no file route.** A local Vite plugin answers `GET /api/tracks?folder=<relative path>` in dev and preview. The reply lists one folder (subfolders, audio files, `.json` files) and carries the text of each sidecar that pairs exactly with an audio file. Both views use it: Practice lists the track's parent folder. The client wraps each entry as a `SidecarFile` and calls the existing `loadSidecar`, so the issue #3 rules and messages apply unchanged. There are no per-sidecar requests (200 tracks is one request) and no URL that maps to a file path.

**Modules**

```
server/trackLibrary.ts            Node: resolve a folder safely, read one listing
server/trackPlugin.ts             Vite plugin: middleware for dev and preview, watcher ignore
src/lib/trackPath.ts              pure: path-segment rules, parent, Library and Practice URLs
src/lib/library.ts                pure: listing types, audio extensions, names, sort, formatting
src/data/trackLibrary.ts          fetches a listing, builds rows with loadSidecar
src/components/useTrackListing.ts loading, result, error, retry
src/components/LibraryView.tsx    PracticeView.tsx
src/components/navigation.ts      useLocation (path and query), navigate
src/App.tsx                       remembers the last folder and track for the nav links
```

`server/` is new. Add it to `tsconfig.json` `include` and to the Vitest `include` (with `// @vitest-environment node` in its tests). `eslint .` already covers it. `vite.config.ts` imports the plugin.

**Path safety (AC21).** User input is never joined onto the root.

1. Split `folder` on `/`. Reject a segment that is empty, is `.` or `..`, starts with `.`, ends with `.` or a space, or contains `\`, `:` or a control character.
2. From the root, run `readdir(withFileTypes)` for each segment and descend only into an entry with exactly that name for which `isDirectory()` is true.

Step 2 also covers Windows case folding, trailing dots and spaces, short names, device names and alternate streams, because none of those is a name `readdir` returns. Checked on Windows with Node 26.7.0: `existsSync` accepts `root/sub` for `Sub`, and a junction reports `isSymbolicLink()` true and `isDirectory()` false. So symlinks and junctions inside the folder are neither listed nor entered. The root is checked with `stat`, so `tracks` itself may be a junction.

`URLSearchParams` decodes once: `%2e%2e` becomes `..` and is rejected, and `%252e%252e` is a literal name that is not found. The handler splits `req.url` at `?` itself, because `new URL` can throw on `//`. It matches the path `/api/tracks` exactly and allows only GET and HEAD (otherwise 405).

**Host check and CORS (read in the installed Vite 8.4.5).** In both servers the CORS and host-validation middlewares are installed before `configureServer` / `configurePreviewServer` hooks run. So a middleware added directly in the hook, not in the returned function, sits behind both and ahead of static files and the SPA fallback. The default `allowedHosts: []` blocks DNS rebinding (IP addresses and `localhost` are allowed). The default CORS origin allows only localhost origins, and preview inherits it. Keep both defaults. The reply adds `Cross-Origin-Resource-Policy: same-origin` and `X-Content-Type-Options: nosniff`. Running with `--host` would let other devices on the network read the listing.

**AC21 scope.** It covers the track endpoint. The Vite dev server already serves project files under its own `server.fs` rules, and this issue does not change that.

**Freshness and watching.** Every request reads the disk. The reply has `Cache-Control: no-store` and the client fetches with `cache: 'no-store'`. The plugin's `config` hook sets:

- `server.watch.ignored` to a function matching the track folder and everything in it (function matchers are in the installed `AnymatchMatcher` type). Without this, an `.html` or `tsconfig.json` file added there could reload the page, and the watcher could hold handles on folders.
- `optimizeDeps.entries: ['index.html']`, because the default scan is `**/*.html` and would read HTML files in `tracks/`.

**Text decoding.** The server applies `MAX_SIDECAR_BYTES` to the size in bytes, then decodes by byte-order mark: UTF-16 LE or BE, else UTF-8, with the mark removed. This keeps the behaviour accepted in issue #3, where Chromium's `Blob.text()` did this. An oversized sidecar is sent without text, and `loadSidecar` rejects it by size. A read error is sent as `error`, which makes `text()` reject and gives `unreadable-file`.

**Outcomes and HTTP codes.** Missing root (AC10), unknown or unsafe folder (AC12) and success are all HTTP 200 with a `status` field, so expected states do not put a failed request in the console. An unreadable folder is 500. A network error, a non-200 reply or a body of the wrong shape gives the error state (AC11).

**Routing.** `useLocation` snapshots `pathname + search` through `useSyncExternalStore`. `navigate` accepts a query. It does nothing for the same address, replaces when only a trailing slash differs, and otherwise pushes. Queries are compared after `new URLSearchParams(q).toString()`. `matchRoute` is unchanged.

**State**

| State | Lives in |
|---|---|
| Current folder, open track | the address (`/library?folder=a/b`, `/practice?track=a/b/song.mp3`) |
| Last folder and last track (AC17, Practice link) | `useState` in `App`, updated during render by a pure `remember()`; lost on reload |
| Listing | `useTrackListing` in the view; refetched on each visit |

**Fetching and cleanup.** The only new resource is the `fetch`, released by `AbortController.abort()` in the effect's cleanup, which covers StrictMode's double mount and fast folder changes. The hook stores `{key, result}` with key = folder plus retry count, and ignores a reply whose signal is aborted. When the key does not match, it returns "loading" in the same render, so an old folder is never shown under a new address. The existing two `window` listeners are released as before.

**Focus.** `useHeadingFocus` is keyed on route plus canonical query instead of route only. When a folder link removes itself, focus moves to the view heading. The `h2` stays "Library" or "Practice" and is present while loading. The folder path and track name go below it.

**UI**

- Library, inside the existing `ViewPanel`: the path, "Up one level" and "Root" links (not at root), folder links, then track rows. A good row is one link containing name, file name, key and tempo.
- Error and "no metadata" rows are plain, non-focusable elements, so neither mouse nor keyboard can open them (AC14).
- Long names and messages wrap (`overflow-wrap: anywhere`).
- Loading uses `role="status"`. The error state has a "Try again" button.
- The empty state shows only when there are no folders and no audio, and names `tracks/` or `tracks/<folder>`.

**Performance.** The server reads sidecars one after another, which avoids running out of file handles. 200 small files and 200 `loadSidecar` calls should be well inside 2 s. T8 measures it.

**Tooling.** `.gitignore` already has `/tracks/`, so it does not change. `npx prettier --file-info tracks/x/y.json` reports it as ignored. ESLint does not read `.gitignore`, so add `tracks` to `globalIgnores`.

**E2E isolation**

- `vite.config.ts` uses `OFFTAB_TRACKS_DIR`, else `<root>/tracks`.
- Playwright passes a folder under `os.tmpdir()` to both `webServer`s through `env`, and `globalSetup` empties it. The user's `tracks/` is never read or written.
- `reuseExistingServer` becomes `false` for dev too, so a leftover server cannot serve the real folder. The `workers: 1` setting for `chromium-dev` stays.
- Each test writes only inside its own subfolder, named from project, `testId`, repeat index and retry.
- Tests that need a particular root (missing, empty, server stopped) start their own Vite server on port 0 with their own folder and, for dev, their own `cacheDir`. A programmatic Vite server beside the two running ones is not checked. The fallback is to spawn the CLI.

**Existing tests that change**

- `App.test.tsx` must stub `fetch`.
- `shell.spec.ts` counts 4 links on `/practice`, but AC19 adds a fifth.
- `sidecar.spec.ts` has a skip reason that says nothing imports the loader, which becomes false.

### Choices

| Choice | Recommendation | Alternative |
|---|---|---|
| Shortcuts (symlinks, junctions) inside `tracks/` | Skip them. Nothing outside the folder can be reached. `tracks` itself can still be a junction to a music folder | Follow them. Convenient for linking collections, but the server would read outside `tracks/` |
| How sidecars reach the page | Text inside the listing reply | A second route per file: more requests and another path to secure |
| OffTab logo while in a subfolder | Goes to the Library root; only the nav link remembers the folder (AC17) | Logo also returns to the folder |

## Interfaces

```ts
// src/lib/library.ts
export const AUDIO_EXTENSIONS: readonly string[]; // .mp3 .wav .flac .ogg .opus .m4a .aac
export function isAudioName(name: string): boolean; // ignores case
export interface ListedFile { name: string; size: number; text?: string; error?: string }
export type TrackListing =
  | { status: 'ok'; root: string; folder: string; folders: string[]; files: ListedFile[] }
  | { status: 'no-root'; root: string }
  | { status: 'not-found'; root: string };
export function compareNames(a: string, b: string): number; // Intl.Collator numeric, sensitivity 'accent'
export function formatKey(key: TrackKey): string;           // "A major"
export function formatTempo(tempo: number): string;         // "92.5 BPM"
export function errorLines(message: string): { lines: string[]; more: number }; // at most 3

// src/lib/trackPath.ts
export function isSafeSegment(segment: string): boolean;
export function splitTrackPath(path: string): { folder: string; fileName: string };
export function parentFolder(folder: string): string;
export function libraryUrl(folder: string): string;   // '' -> '/library'
export function practiceUrl(track: string | null): string;

// server/trackLibrary.ts
export function readListing(rootDir: string, rootLabel: string, folder: string): Promise<TrackListing>;
// server/trackPlugin.ts
export function trackLibrary(options: { dir?: string }): Plugin;

// src/data/trackLibrary.ts
export interface Track {
  path: string;      // for later playback issues
  fileName: string;
  name: string;      // sidecar title, else file name without extension
  sidecar: SidecarResult;
}
export interface FolderContents { folders: string[]; tracks: Track[] } // both sorted
export function fetchListing(folder: string, signal: AbortSignal): Promise<TrackListing>;
export function buildContents(listing: Extract<TrackListing, { status: 'ok' }>): Promise<FolderContents>;

// src/components/navigation.ts
export function useLocation(): { pathname: string; search: string };
export function navigate(to: string, options?: { replace?: boolean }): void;
```

`root` is the track folder relative to the project root, used in messages. The server omits dot entries, folders whose names fail `isSafeSegment`, and anything that is not a regular file or folder. Name ties between tracks are broken by `compareNames(fileName)`, then code-unit order. Folder names match exactly, including case.

## Dependencies added

None.

## Task graph

| ID | Task | Type | Depends on | Files | ACs |
|----|------|------|------------|-------|-----|
| T1 | Pure path and library rules | claude-code | none | `src/lib/trackPath.ts`, `src/lib/trackPath.test.ts`, `src/lib/library.ts`, `src/lib/library.test.ts` | 2, 4, 6, 15, 16, 21 |
| T2 | Server plugin, tool config, e2e fixture folder | claude-code | T1 | `server/trackLibrary.ts`, `server/trackPlugin.ts`, `server/trackLibrary.test.ts`, `server/trackPlugin.test.ts`, `vite.config.ts`, `tsconfig.json`, `eslint.config.js`, `playwright.config.ts`, `e2e/global-setup.ts`, `e2e/trackDir.ts` | 1, 8, 10, 12, 15, 21 |
| T3 | Client listing and rows | claude-code | T1 | `src/data/trackLibrary.ts`, `src/data/trackLibrary.test.ts` | 1, 2, 4, 11, 13, 16 |
| T4 | Query routing, link memory, focus | claude-code | T1 | `src/components/navigation.ts`, `src/components/AppLayout.tsx`, `src/components/useHeadingFocus.ts`, `src/App.tsx`, `src/App.test.tsx` | 7, 17 |
| T5 | Library view | claude-code | T2, T3, T4 | `src/components/LibraryView.tsx`, `src/components/LibraryView.test.tsx`, `src/components/useTrackListing.ts`, `src/components/icons.tsx`, `src/app.css`, `src/App.test.tsx` | 1-7, 9-14 |
| T6 | Early look at the Library | human | T5 | none | 2, 4, 5, 13 |
| T7 | Practice view | claude-code | T6 | `src/components/PracticeView.tsx`, `src/components/PracticeView.test.tsx`, `src/app.css`, `src/App.test.tsx`, `e2e/shell.spec.ts` | 3, 18, 19, 20 |
| T8 | Browser tests | claude-code | T7 | `e2e/library.spec.ts`, `e2e/trackFixtures.ts`, `e2e/sidecar.spec.ts` | 1-21 |
| T9 | Documentation | claude-code | T7 | `README.md`, `docs/sidecar-format.md`, `.claude/skills/react-issue-sdlc/references/project.md` | 8, 10 |
| T10 | Try-out | human | T8, T9 | none | 1-20 |

T2, T3 and T4 share no files and can run in parallel, as can T8 and T9.

```yaml
tasks:
  - id: T1
    type: claude-code
    depends_on: []
    files: [src/lib/trackPath.ts, src/lib/trackPath.test.ts, src/lib/library.ts, src/lib/library.test.ts]
    summary: >
      Test-first. Segment rules (.., ., dot names, backslash, colon, drive letter, trailing dot
      and space, control characters), URL builders with spaces, &, #, + and non-ASCII names,
      audio extensions in any case, natural sort ("Track 2" before "Track 10"), ties, key and
      tempo text (two values each), errorLines with 3 and more than 3 lines.
  - id: T2
    type: claude-code
    depends_on: [T1]
    files: [server/trackLibrary.ts, server/trackPlugin.ts, server/trackLibrary.test.ts,
            server/trackPlugin.test.ts, vite.config.ts, tsconfig.json, eslint.config.js,
            playwright.config.ts, e2e/global-setup.ts, e2e/trackDir.ts]
    summary: >
      Test-first against temp folders. Listing, dot and non-audio files, sidecar text only for
      exact pairs, size limit, UTF-8 and UTF-16 marks, read error, no-root, not-found,
      unreadable folder (500), junction skipped, wrong case, and every traversal form both raw
      and percent-encoded. Plugin test with a real dev and preview server: endpoint answers, a
      foreign Host header gets 403, a foreign Origin gets no Access-Control-Allow-Origin, and
      server.watcher.getWatched() omits the track folder. Point both Playwright servers at the
      temp folder, set reuseExistingServer false, add server/ to the Vitest include.
  - id: T3
    type: claude-code
    depends_on: [T1]
    files: [src/data/trackLibrary.ts, src/data/trackLibrary.test.ts]
    summary: >
      Test-first. fetchListing (no-store, signal, rejects on non-200 and bad shape) and
      buildContents using loadSidecar: title fallback, missing, invalid, unreadable and
      oversized sidecars, shared sidecar for .mp3 and .wav, sort order.
  - id: T4
    type: claude-code
    depends_on: [T1]
    files: [src/components/navigation.ts, src/components/AppLayout.tsx,
            src/components/useHeadingFocus.ts, src/App.tsx, src/App.test.tsx]
    summary: >
      Test-first under StrictMode. useLocation and navigate with queries, Back and Forward
      between two folders, nav link hrefs from the remembered folder and track, logo to root,
      focus moving to the heading when the folder changes. Existing tests stay passing.
  - id: T5
    type: claude-code
    depends_on: [T2, T3, T4]
    files: [src/components/LibraryView.tsx, src/components/LibraryView.test.tsx,
            src/components/useTrackListing.ts, src/components/icons.tsx, src/app.css,
            src/App.test.tsx]
    summary: >
      Test-first with a stubbed fetch. All states (loading, list, empty, no folder, unknown
      folder, error with Try again), rows, folder and up and root links, non-opening rows,
      abort on unmount and on folder change, a late old reply ignored. Screenshots for T6.
  - id: T6
    type: human
    depends_on: [T5]
    files: []
    summary: >
      The user looks at screenshots of /library (folders, a good row, an error row with more
      than 3 lines, a no-metadata row) and of a subfolder, and says whether the layout reads well.
  - id: T7
    type: claude-code
    depends_on: [T6]
    files: [src/components/PracticeView.tsx, src/components/PracticeView.test.tsx, src/app.css,
            src/App.test.tsx, e2e/shell.spec.ts]
    summary: >
      Test-first. No track (also an empty parameter), loading, name, key and tempo with the
      playback note, missing track, failed sidecar, request error with Try again, each with its
      Library link. Update the shell spec's link count for /practice.
  - id: T8
    type: claude-code
    depends_on: [T7]
    files: [e2e/library.spec.ts, e2e/trackFixtures.ts, e2e/sidecar.spec.ts]
    summary: >
      Both projects, fixtures written per test. Cover every AC, including add, edit and remove
      then reload; reload and Back/Forward in subfolders; keyboard and mouse; a held request for
      loading; a stopped own server and route abort plus retry for errors (allow only those
      expected console errors); traversal requests sent raw with node:http; 200 tracks within
      2 s. Screenshots opened and checked. Correct the sidecar spec's skip reason.
  - id: T9
    type: claude-code
    depends_on: [T7]
    files: [README.md, docs/sidecar-format.md, .claude/skills/react-issue-sdlc/references/project.md]
    summary: >
      README says where to put tracks, that refresh shows changes, that only dev and preview
      servers work and that shortcuts are skipped. Note the folder in the sidecar page and
      server/ in the project layout. Run verify.sh.
  - id: T10
    type: human
    depends_on: [T8, T9]
    files: []
    summary: See "Try-out" below.
```

### Try-out (T10)

In the project folder run `npm run dev`, then open `localhost:5173/library` (or the printed address).

1. With no `tracks` folder, the page should say where to create it.
2. Create `tracks`, press F5. The page should say the folder is empty.
3. In `tracks`, make a folder `Blues`. Put any audio file in it, renamed `slow-blues.mp3`, and a copy of `examples/slow-blues.json`. Press F5.
4. Click `Blues`. You should see "Slow blues in A", A major and 96 BPM. Try "Up one level", go back in, then try "Root".
5. In `Blues`, press F5, then the browser's Back and Forward.
6. Click the track. Practice should show name, key and tempo. Press F5.
7. Click Library in the top bar (you should be back in `Blues`), then Practice (same track). Click the OffTab logo (root).
8. Add a second audio file with no `.json`, and a third with a `.json` containing only `{}`. Press F5. Click both rows. Neither should open.
9. Using only Tab and Enter, open a folder and then a track.
10. Stop the server (Ctrl+C), then click Review and Library. You should see an error with "Try again". Start the server again and reload.

Then say whether the list is easy to read.

## Status: APPROVED
