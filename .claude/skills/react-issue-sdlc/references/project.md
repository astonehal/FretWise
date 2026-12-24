# Project profile: OffTab

A guitar improvisation practice app: play along to backing tracks with an interactive fretboard,
record takes, and later get fit and "catchiness" feedback.

- Repo: `astonehal/OffTab` (**public**). Default branch: `main`.
- High-level requirements: `docs/requirements-overview.md`.
- Issues carry a `phase-<0..6>` label, an area label, a milestone and their own acceptance
  criteria checklist. The issue's checklist is the starting contract.
- "Phase" is overloaded. Say **milestone N** for the product roadmap (the issue labels) and
  **phase N** for the SDLC phases of this skill.

## Decisions

| Decision | Value | Source |
|---|---|---|
| Platform | Local web app, React + Vite + Web Audio API | issue #1, overview section 2 |
| Persistence | Local only; no sync, no remote server. The app's own Vite server may read local files | overview (recommended); user, 2026-12-24, issue #4 |
| Scoring scope | Monophonic single-note lines | overview (recommended) |
| Language | TypeScript, strict | confirmed 2026-12-23, issue #1 |
| Tests | Vitest + React Testing Library; Playwright (Chromium) | confirmed 2026-12-23, issue #1 |
| Target browser | Current desktop Chrome/Edge | confirmed 2026-12-23, issue #1 |
| Node version | `>=26.0.0` | user, 2026-12-23, issue #1 |
| Product name | OffTab (was FretWise, which other guitar products use) | user, 2026-12-23, issue #2 |
| Sample backing tracks | May be committed later, only with a recorded licence | user, 2026-12-23, issue #1 |
| Look | Designed dark theme with amber accent (`src/app.css`); new views match it | user, 2026-12-23, issue #2 |
| Sidecar format | `<track>.json` beside the audio; key tonic + major or minor; tempo 20-300 BPM; chord times in seconds; strict chord symbols; unknown fields rejected. Details: `docs/3/requirements.md` | user, 2026-12-23, issue #3 |
| Schema form | JSON Schema draft-07 in `src/data/` beside a hand-written validator; `ajv` is a development dependency, used only in tests | user, 2026-12-23, issue #3 |
| Track folder | Fixed `tracks/` in the project root (git-ignored), served by the Vite dev and preview servers; no folder picker; subfolders browsable with up and root; a page refresh shows new files | user, 2026-12-24, issue #4 |

Record a changed or newly made decision here, with its date and issue, in the same commit.

## Layout

```
src/components/   React views and controls
src/lib/          Pure logic (theory engine, parsers, analysis); no React, no DOM
src/data/         Schemas, loaders, storage
src/audio/        Web Audio graph, recorder, worklets
server/           Node code of the Vite plugin that lists tracks/ (dev and preview servers only)
e2e/              Playwright specs
spikes/           Throwaway research code; never imported by src/
```

## Commands (npm scripts)

| Script | Purpose |
|---|---|
| `dev` | Vite dev server |
| `lint` | ESLint and the Prettier check; `npm run format` fixes formatting |
| `typecheck` | `tsc --noEmit` over app and tests |
| `test` | Vitest, single run (not watch mode) |
| `build` | Production build |
| `test:e2e` | Playwright, against the dev server and the built app; its config starts both |

`bash .claude/skills/react-issue-sdlc/scripts/verify.sh` runs all five checks.

Known fault: on Windows a browser test rarely fails with `net::ERR_ADDRESS_IN_USE` (issue #2,
cause not known). `chromium-dev` therefore runs with `workers: 1`; keep it. If the error returns,
read `docs/2/testing.md` first and tell the user.

## Out of scope (unless the user says otherwise)

Polyphonic pitch tracking, live scoring while playing, mobile app, cloud sync, automatic chord
detection from audio.

## Public-repo rule

Never commit backing tracks, recorded takes or other audio that is not ours to publish. Test
audio is generated (tones, clicks) or has a licence recorded beside it.
