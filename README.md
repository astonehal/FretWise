# OffTab

A guitar improvisation practice app: play along to backing tracks with an interactive fretboard,
record takes, and later get fit and "catchiness" feedback. It is at an early stage: the Library view
lists your backing tracks, the Practice view shows a track's name, key and tempo without playing it
yet, and the Review view is still empty.

## Requirements

- [Node.js](https://nodejs.org/) 26.0.0 or newer, which includes npm
- A current desktop version of Chrome or Edge

## Install

From the repository root:

```sh
npm install
npx playwright install chromium
```

The second command downloads the browser used by the end-to-end tests. It is a large download and
is only needed once per Playwright version.

## Run

```sh
npm run dev
```

Open the local URL that is printed, normally <http://localhost:5173/>. Press Ctrl+C to stop.

## Add your backing tracks

Create a folder named `tracks` in the repository root and put your audio files in it: `.mp3`,
`.wav`, `.flac`, `.ogg`, `.opus`, `.m4a` or `.aac`. You can sort them into subfolders, which the
Library view lets you browse. After adding, changing or removing files, refresh the page.

- The folder is read by the app's own server, so this works with `npm run dev` and with the preview
  server of a build (`npm run build`, then `npx vite preview`). Hosting `dist/` any other way shows
  no tracks.
- Shortcuts inside `tracks` (symlinks and junctions) are skipped, so nothing outside the folder is
  read. `tracks` itself may be a junction or symlink to your music folder.
- Files and folders whose names start with `.` are not shown.
- Nothing is sent anywhere else. Running a server with `--host` would let other devices on your
  network read the track list.

## Commands

| Command                | What it does                                              |
| ---------------------- | --------------------------------------------------------- |
| `npm run dev`          | Starts the development server                             |
| `npm run build`        | Writes a production build to `dist/`                      |
| `npm run lint`         | Runs ESLint and checks formatting with Prettier           |
| `npm run format`       | Rewrites files to fix formatting                          |
| `npm run format:check` | Checks formatting without changing files                  |
| `npm run typecheck`    | Type checks the app and test code                         |
| `npm run test`         | Runs the unit and component tests once                    |
| `npm run test:e2e`     | Runs the browser tests against the dev server and a build |

## Backing track metadata

Each backing track has a JSON file beside it that states its key, tempo and, optionally, chord
changes. A track without a valid one is listed with the reason and cannot be opened. See
[the sidecar format](docs/sidecar-format.md).

## Audio files

This repository is public. Do not commit backing tracks or recorded takes; `.gitignore` excludes
`/tracks/`, `/takes/` and common audio formats.
