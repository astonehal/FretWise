# Issue 1: Scaffold React + Vite project structure

Source: https://github.com/astonehal/FretWise/issues/1  |  Milestone: Phase 0: Project Setup

## Summary (in our own words)

Turn the repository into a runnable React + Vite project: a dev server that shows a placeholder page, the base source folders, ESLint and Prettier, the npm scripts that later issues rely on, a README stub and a `.gitignore` that keeps dependencies, build output and local audio out of the public repo. The repository itself is already initialised. This issue delivers no product features.

## Overview cross-references

- Section 3, milestone 0 (Project Setup): this issue covers "Initialize project" and the "file/folder structure". App shell and routing (#2), sidecar schema and loader (#3) and track library (#4) are separate issues.
- Section 1 (target platform) and section 2 (open decisions): React, Vite and a local web app are consistent with the issue. Local-only persistence has no effect on this issue.
- Conflicts with the issue: none.

## Prerequisites

None; this is the first issue.

- `main` has one commit containing `.gitignore`, the SDLC skill, the agent files and `docs/requirements-overview.md`. The working branch is `issue-1`.
- There is no `package.json`, `src/` or README.
- Node v26.7.0 and npm 11.19.0 are installed.
- The existing `.gitignore` already appears to satisfy AC5, so AC5 only needs verifying.

## Acceptance criteria

1. Given a fresh clone with dependencies installed, when `npm run dev` is run and the printed local URL is opened, then a React-rendered placeholder page showing the text "FretWise" loads with no errors in the browser console.
2. Given a fresh clone, when the source tree is listed, then `src/components/`, `src/lib/` and `src/data/` exist (each tracked by git, even if it holds only a placeholder).
3. Given the installed project, when `npm run lint` and `npm run format:check` are run on the committed code, then ESLint and Prettier each run from committed config and exit 0. When a lint violation or a formatting violation is introduced, the matching script exits non-zero. `npm run format` rewrites files to fix formatting.
4. Given the README, when someone follows it from a fresh clone, then it gives the required Node version, the install step (including the Playwright browser install) and the commands to run, build, lint, format, typecheck and test the app, and each command works as written.
5. Given files under `node_modules/`, `dist/`, `/tracks/` or `/takes/`, or with the extension `.mp3`, `.wav`, `.flac`, `.ogg`, `.m4a`, `.webm`, `.aac`, `.aif`, `.aiff` or `.opus`, when `git check-ignore` is run on them, then each is reported as ignored.
6. (added) Given the installed project, when `npm run typecheck` is run, then `tsc --noEmit` checks app, unit test and e2e code in TypeScript strict mode and exits 0. A deliberate type error in any of these makes it exit non-zero.
7. (added) Given the installed project, when `npm run test` is run, then Vitest runs once (no watch mode), includes at least one React Testing Library test of the placeholder page, and exits 0. A failing test makes it exit non-zero.
8. (added) Given the installed project, when `npm run build` is run, then a production build is written to `dist/` and the command exits 0.
9. (added) Given the Playwright Chromium browser is installed and no dev server was started by hand, when `npm run test:e2e` is run, then Playwright starts the server itself and runs at least one spec in `e2e/` confirming the placeholder page renders, and exits 0.
10. (added) Given a clean checkout on Windows, when `bash .claude/skills/react-issue-sdlc/scripts/verify.sh` is run, then `lint`, `typecheck`, `test`, `build` and `test:e2e` each report `exit=0`. `npm run format:check` also passes there, so line endings do not cause failures.
11. (added) Given the Phase 1 gate answers, when the issue is complete, then the decisions table in `references/project.md` records the confirmed or changed values for language, tests and target browser, with the date and issue #1, in the same commit as the change.

## Out of scope

- App shell layout, navigation, routing and not-found view (#2).
- Sidecar JSON schema, loader, validation and example file (#3).
- Track library view, including its empty and error states (#4).
- Theory engine, fretboard, audio playback, recording and analysis (later milestones).
- `src/audio/` and `spikes/`: not in the issue's folder list; create them with the first issue that needs them.
- CI workflows, deployment or hosting, pre-commit hooks, a licence file and UI styling or a component library.
- Empty, loading, error, microphone, unsupported-file and playback-navigation states: the placeholder page loads no data, audio or devices.

## Open questions

All answered at the Phase 1 gate on 2026-12-23: every recommendation accepted.

- Q4: changed later the same day, after code review, to `>=26.0.0` (see the design amendment).
- Q6: confirmed no, Prettier leaves `.claude/` and `docs/` alone.
- Q7: add the formats. The user may later commit some sample backing tracks so the app does not ship without any; that would be an explicit `!` exception in `.gitignore`, with a licence recorded beside each file.

1. Use TypeScript in strict mode? Recommended: yes. The theory engine and metadata parsing benefit from type checking, and adopting it now costs least.
2. Use Vitest with React Testing Library for unit and component tests, and Playwright (Chromium only) for e2e? Recommended: yes.
3. Is current desktop Chrome/Edge the only target browser? Recommended: yes. Firefox, Safari and mobile are not tested.
4. Which minimum Node version should the project declare? Recommended: `"engines": { "node": ">=24" }`, stated in the README. Development currently uses v26.7.0.
5. Should formatting be checked by `verify.sh`, which runs only the five scripts above? Recommended: yes, by having `npm run lint` run both ESLint and the Prettier check, while keeping `format` and `format:check` as separate scripts. This leaves `verify.sh` unchanged.
6. Should Prettier reformat the existing Markdown and agent/skill files? Recommended: no. Exclude `.claude/` and `docs/` in `.prettierignore` so the scaffold commit does not rewrite them.
7. Should `.gitignore` also exclude other audio formats (`.aac`, `.aif`, `.aiff`, `.opus`)? Recommended: yes, add them, because the repo is public. If accepted, they become part of the AC5 check.

## Status: APPROVED
