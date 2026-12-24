# Issue 4: Track library view

Source: https://github.com/astonehal/OffTab/issues/4  |  Milestone: Phase 0: Project Setup

## Summary (in our own words)

The Library view, now a stub, browses one fixed track folder that the app's own Vite server reads. The user moves in and out of its subfolders and sees each track with the key and tempo from its sidecar file. Choosing a track opens it in the Practice view. Refreshing the page shows files added since. An empty folder or bad metadata is shown clearly. There is no audio playback yet.

## Overview cross-references

- Section 3, milestone 0 (Project Setup): covers "Track library view (list of loaded backing tracks)" and the file-picking half of "Backing track import flow". Issue #3 delivered the sidecar half.
- Section 2, persistence: local only, "flat files / browser storage". The overview does not say how the app reaches a folder. The user chose a fixed folder served by Vite (2026-12-24): the local dev or preview server reads it, and nothing is sent anywhere else.
- Section 3, milestones 1 and 2: the fretboard and playback will later build on the track opened in Practice. Neither is built here.
- Conflicts with the issue: none.

## Prerequisites

All are on `main`.

- #1 (scaffold): React, TypeScript, Vite, Vitest and Playwright.
- #2 (shell and routing): `/library`, `/practice` and `/review` with a hand-written router (`src/lib/routes.ts`, `src/components/navigation.ts`). Routes match on the path only. `LibraryView.tsx` and `PracticeView.tsx` are stubs.
- #3 (sidecar): `loadSidecar(audioFileName, filesInSameFolder)` in `src/data/sidecarLoader.ts`. It never rejects. It returns metadata (`key`, `tempo`, optional `title`, `chords`) or a failure with `kind` (`missing-sidecar`, `unreadable-file`, `invalid-json`, `invalid-content`), `fileName` and `message`. `invalid-content` also has `errors`.
- Not present: any folder access, browser storage or track listing code. This issue adds them.

## Acceptance criteria

1. (AC1) Given supported audio files in the track folder, when the Library view is shown, then it lists one row for each audio file in the current folder.
2. (AC2) Given a track with a valid sidecar, when its row is shown, then it shows the track name (the sidecar `title`, or else the file name without its extension), the file name, the key (for example "A major") and the tempo (for example "96 BPM" or "92.5 BPM").
3. (AC3) Given a track with a valid sidecar, when the user selects its row by mouse or keyboard, then the Practice view opens without a page reload and shows that track's name, key and tempo.
4. (AC4) Given a current folder with no subfolders and no supported audio files, when the Library view is shown, then an empty state says so and names the folder to add files to. Given a track whose sidecar fails to load, then its row is visibly marked as an error, shows up to 3 lines of the loader's message ("and N more" beyond that) and shows no key or tempo, while the other tracks list normally.
5. (added) Given the current folder has subfolders, when the Library view is shown, then each is listed above the tracks, and selecting one by mouse or keyboard shows its contents.
6. (added) Given the user is in a subfolder, when the Library view is shown, then it shows the current path, a control to go up one level and a control to go to the root. At the root, neither control is offered.
7. (added) Given the user is in a subfolder, when the page is reloaded or Back/Forward is used, then the folder shown matches the address.
8. (added) Given files or folders are added, removed or edited in the track folder, when the page is refreshed, then the list reflects the change without restarting the server.
9. (added) Given a listing is being loaded, when the Library view is shown, then it shows a loading indicator and does not show the empty state.
10. (added) Given the track folder does not exist, when the Library view is shown, then it says so and names where to create it.
11. (added) Given the listing request fails (server stopped, folder unreadable), when the Library view is shown, then an error state says so and offers to try again.
12. (added) Given an address naming a folder that does not exist, when it is opened, then the view says so and offers to go to the root.
13. (added) Given an audio file with no matching sidecar, when the list is shown, then its row appears with a "no metadata" message naming the expected sidecar file.
14. (added) Given a row in an error or "no metadata" state, when the user clicks it or uses the keyboard on it, then the Practice view does not open.
15. (added) Given sidecars with no audio, other non-audio files, or files and folders whose names start with ".", when a folder is listed, then none of these produce a row.
16. (added) Given several folders or tracks, when they are listed, then each group is sorted by name, ignoring case and comparing numbers by value ("Track 2" before "Track 10"), with ties between tracks broken by file name.
17. (added) Given the user has been in a subfolder, when they go to another view and return with the Library nav link, then that folder is shown again.
18. (added) Given a track is open in Practice, when the page is reloaded, then the same track is shown.
19. (added) Given no track has been selected, when the Practice view is opened, then it says so and links to the Library.
20. (added) Given a Practice address naming a track that is missing or whose sidecar no longer loads, when it is opened, then the view says so and links to the Library.
21. (added) Given a request for a path outside the track folder (for example using `..`), when the server receives it, then it returns no file and no listing.

Decided details:

- The track folder is `tracks/` in the project root. Its contents are git-ignored, so no audio reaches the public repo.
- It is served by both the dev server and the preview server of the built app. Hosting the built files any other way is not supported.
- Audio extensions, ignoring case: `.mp3`, `.wav`, `.flac`, `.ogg`, `.opus`, `.m4a`, `.aac`.
- A sidecar pairs only with audio in its own folder. `song.mp3` and `song.wav` sharing `song.json` are two rows.
- The Practice view shows name, key and tempo plus a note that playback comes later. Its address names the track (`/practice?track=<path>`), and the Practice nav link returns to the last selected track until the page is reloaded.
- A folder of 200 tracks with sidecars lists within 2 seconds, with no paging.

## Out of scope

- Audio playback, decoding, waveform or duration. A corrupt audio file is therefore listed like any other.
- Fretboard, scales, chord timeline and any display of chord changes.
- Creating or editing sidecars, or renaming, moving, deleting, copying or uploading files.
- Search, filtering, user-chosen sort order, tags and favourites.
- Choosing a different track folder in the app, a folder picker, drag-and-drop or single-file import.
- Updating the list without a page refresh.
- Committing audio. Tests use generated or placeholder files.

## Open questions

None.

## Status: APPROVED
