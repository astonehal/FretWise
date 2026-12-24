# Issue 4: Track library view

Source: https://github.com/astonehal/OffTab/issues/4  |  Milestone: Phase 0: Project Setup

## Summary (in our own words)

The Library view, now a stub, lets the user point the app at a folder of backing tracks on their computer and lists the audio files in it, with the key and tempo from each track's sidecar file. Choosing a track opens it in the Practice view. Having no folder, no tracks or bad metadata is shown clearly. There is no audio playback yet.

## Overview cross-references

- Section 3, milestone 0 (Project Setup): covers "Track library view (list of loaded backing tracks)" and the file-picking half of "Backing track import flow". Issue #3 delivered the sidecar half.
- Section 2, persistence: local only, "flat files / browser storage". The overview does not say how the app reaches a folder. A browser-only app with no server fits it (see open question 1).
- Section 3, milestones 1 and 2: the fretboard and playback will later build on the track opened in Practice. Neither is built here.
- Conflicts with the issue: none.

## Prerequisites

All are on `main`.

- #1 (scaffold): React, TypeScript, Vite, Vitest and Playwright.
- #2 (shell and routing): `/library`, `/practice` and `/review` with a hand-written router (`src/lib/routes.ts`, `src/components/navigation.ts`). Routes match on the path only. `LibraryView.tsx` and `PracticeView.tsx` are stubs.
- #3 (sidecar): `loadSidecar(audioFileName, filesInSameFolder)` in `src/data/sidecarLoader.ts`. It never rejects. It returns metadata (`key`, `tempo`, optional `title`, `chords`) or a failure with `kind` (`missing-sidecar`, `unreadable-file`, `invalid-json`, `invalid-content`), `fileName` and `message`. `invalid-content` also has `errors`.
- Not present: any folder access, browser storage or track listing code. This issue adds them.

## Acceptance criteria

1. (AC1) Given a chosen track folder containing supported audio files, when the Library view is shown, then it lists one row for each of those files, including files in subfolders.
2. (AC2) Given a track with a valid sidecar, when its row is shown, then it shows the track name (the sidecar `title`, or else the file name without its extension), the key (for example "A major") and the tempo (for example "96 BPM" or "92.5 BPM"). The row also shows the file's path relative to the chosen folder.
3. (AC3) Given a track with a valid sidecar, when the user selects its row by mouse or keyboard, then the Practice view opens without a page reload and shows that track's name, key and tempo.
4. (AC4) Given no folder chosen, or a chosen folder with no supported audio files, when the Library view is shown, then an empty state says which of the two applies and offers a button to choose a folder. Given a track whose sidecar fails to load, then its row is visibly marked as an error, shows the loader's message and shows no key or tempo, while the other tracks list normally.
5. (added) Given no folder chosen, when the user activates "Choose folder" and picks one, then it is scanned with read-only access and its tracks are listed. If the user cancels the picker, the view stays as it was and shows no error.
6. (added) Given a folder is already listed, when the user chooses a different folder, then the list shows only the new folder's tracks, even if an earlier scan was still running.
7. (added) Given a folder is listed, when the user activates "Rescan", then added, removed and edited files are reflected.
8. (added) Given a folder is being scanned, when the Library view is shown, then it shows a loading indicator and does not show the empty state.
9. (added) Given a previously chosen folder and read permission still granted, when the app is reloaded, then the tracks are listed without the user picking the folder again.
10. (added) Given a previously chosen folder whose permission has lapsed, when the app is reloaded, then the view names the folder and offers a button that requests access again. If access is denied, that state remains and the user can choose another folder.
11. (added) Given the saved folder has been moved or deleted, or cannot be read, when the app tries to scan it, then an error state says so and offers to choose a folder.
12. (added) Given a browser without the folder picker, when the Library view is opened, then it says that current desktop Chrome or Edge is needed, and nothing crashes.
13. (added) Given an audio file with no matching sidecar, when the list is shown, then its row appears with a "no metadata" message naming the expected sidecar file.
14. (added) Given a row in an error or "no metadata" state, when the user clicks it or uses the keyboard on it, then the Practice view does not open.
15. (added) Given a folder that also holds sidecars with no audio, other non-audio files, or files and folders whose names start with ".", when it is scanned, then none of these produce a row.
16. (added) Given several tracks, when they are listed, then they are sorted by track name, ignoring case and comparing numbers by value ("Track 2" before "Track 10"), with ties broken by relative path.
17. (added) Given the user has listed a folder, when they navigate to another view and back, then the list is still there without a new permission prompt or folder pick.
18. (added) Given a track is open in Practice, when the page is reloaded and folder permission is still granted, then the same track is shown. If permission has lapsed, the view offers to restore access and then shows the track.
19. (added) Given no track has been selected, when the Practice view is opened, then it says so and links to the Library.
20. (added) Given a Practice address naming a track that is missing or whose sidecar no longer loads, when it is opened, then the view says so and links to the Library.

The criteria above assume the recommended answers to the open questions.

## Out of scope

- Audio playback, decoding, waveform or duration. A corrupt audio file is therefore listed like any other.
- Fretboard, scales, chord timeline and any display of chord changes.
- Creating or editing sidecars, or renaming, moving, deleting or copying the user's files.
- Search, filtering, user-chosen sort order, tags and favourites.
- More than one track folder, drag-and-drop or single-file import.
- Automatically watching the folder for changes.
- Committing audio. The repo is public, so tests use generated or placeholder files created at test time, or in memory.

## Open questions

1. **Folder access.** Should the app use the File System Access API directory picker, read-only, and remember the folder handle in the browser (IndexedDB)?

   | Option | For | Against |
   |---|---|---|
   | Directory picker (recommended) | No server; folder is remembered; can rescan | Chrome/Edge only; permission may need re-granting with a click; the native dialog cannot be driven by Playwright, so browser tests need a substitute |
   | `<input webkitdirectory>` | Simple; works in more browsers; easy to test | Must pick again after every reload; no rescan; the browser may word the prompt as an "upload" |
   | Folder served by Vite | Nothing to pick | Needs our own server code and a file manifest; contrary to "no server"; ties tracks to the project folder |

2. **Subfolders.** Should subfolders be scanned, up to 5 levels below the chosen folder, with each sidecar paired only with audio in its own folder?
3. **Audio types.** Should the supported extensions be `.mp3`, `.wav`, `.flac`, `.ogg`, `.opus`, `.m4a` and `.aac`, ignoring case, with everything else ignored (including `.aif`, `.aiff` and `.webm`)?
4. **Missing sidecar.** Should audio without a sidecar be listed but not openable (criteria 13 and 14), rather than hidden or opened without key and tempo?
5. **Invalid sidecar.** Should a track with a bad sidecar also be impossible to open, with its row showing up to 3 error lines and then "and N more"?
6. **Shared sidecar.** When `song.mp3` and `song.wav` share `song.json`, should both be listed as separate rows, told apart by the file path?
7. **What "open" means now.** Since there is no audio engine, is it enough for Practice to show the selected track's name, key and tempo plus a note that playback comes later?
8. **Practice address.** Should the address identify the track (for example `/practice?track=<relative path>`), so reload and Back/Forward keep it?
9. **Practice nav link.** After a track has been selected, should the "Practice" nav link return to that track until the page is reloaded or the folder is changed?
10. **Speed.** Is it enough that a local folder of 200 tracks with sidecars is listed within 2 seconds of being picked, with no paging or virtual scrolling?

## Status: DRAFT
