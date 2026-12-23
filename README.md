# FretWise

A guitar improvisation practice app: play along to backing tracks with an interactive fretboard,
record takes, and later get fit and "catchiness" feedback. It is at an early stage: the app
currently shows a placeholder page.

## Requirements

- [Node.js](https://nodejs.org/) 24.15.0 or newer, which includes npm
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

## Commands

| Command                | What it does                                               |
| ---------------------- | ---------------------------------------------------------- |
| `npm run dev`          | Starts the development server                              |
| `npm run build`        | Writes a production build to `dist/`                       |
| `npm run lint`         | Runs ESLint and checks formatting with Prettier            |
| `npm run format`       | Rewrites files to fix formatting                           |
| `npm run format:check` | Checks formatting without changing files                   |
| `npm run typecheck`    | Type checks the app and test code                          |
| `npm run test`         | Runs the unit and component tests once                     |
| `npm run test:e2e`     | Runs the browser tests; starts its own server on port 5174 |

## Audio files

This repository is public. Do not commit backing tracks or recorded takes; `.gitignore` excludes
`/tracks/`, `/takes/` and common audio formats.
