# Issue 1: Design

## Architecture notes

**Files are written by hand; `npm create vite` is not used.** The repo root is not empty, and `create-vite` 9.4.2 `react-ts` ships oxlint instead of ESLint, TypeScript ~7.1, three tsconfig files and demo assets.

**Data flow.** `index.html` loads `src/main.tsx`, which renders `<App />` in `StrictMode` into `#root`. `App` is static. There is no state, router, effect, listener or audio resource, so there is nothing to release. No persisted data or untrusted input is involved.

**Layout.**

```
index.html  vite.config.ts  tsconfig.json  eslint.config.js  playwright.config.ts
.prettierrc.json  .prettierignore  .gitattributes  README.md
src/main.tsx  src/App.tsx  src/App.test.tsx  src/test-setup.ts
src/components/.gitkeep  src/lib/.gitkeep  src/data/.gitkeep
e2e/placeholder.spec.ts
```

**Decisions that matter for the ACs**

- **`index.html` (AC1):** title `FretWise` and `<link rel="icon" href="data:," />`, which stops a `/favicon.ico` 404 in the console.
- **One `tsconfig.json` (AC6):** `strict`, `noEmit`, `moduleResolution: "bundler"`, `jsx: "react-jsx"`, `verbatimModuleSyntax`, `types: ["vite/client", "node"]`, `include: ["src", "e2e", "vite.config.ts", "playwright.config.ts"]`. Plain `tsc --noEmit` then covers everything. The trade-off is that Node types are visible to app code.
- **`vite.config.ts` (AC7):** `defineConfig` from `vitest/config`, `react()`, and `test: { environment: 'jsdom', include: ['src/**/*.test.{ts,tsx}'], setupFiles: ['src/test-setup.ts'] }`. `include` keeps Vitest away from the Playwright specs. The setup file calls `afterEach(cleanup)` because Vitest globals are off.
- **`eslint.config.js` (AC3):** flat config with `globalIgnores(['dist', 'coverage', 'playwright-report', 'test-results'])`, `js.configs.recommended`, `tseslint.configs.recommended`, `reactHooks.configs.flat.recommended`.
- **Prettier (AC3):** `.prettierrc.json` is `{ "singleQuote": true, "printWidth": 100 }`; `.prettierignore` lists `.claude/` and `docs/`. `lint` is `eslint . && prettier --check .`.
- **Line endings (AC10):** `.gitattributes` contains `* text=auto eol=lf`, overriding `core.autocrlf=true`, so Prettier's default `endOfLine: "lf"` matches. The index is already all LF.
- **Playwright (AC9):** `testDir: 'e2e'`, one `chromium` project (`devices['Desktop Chrome']`), `forbidOnly` in CI. `webServer.command` is `npm run dev -- --host 127.0.0.1 --port 5174 --strictPort`, `url` and `baseURL` `http://127.0.0.1:5174`, `reuseExistingServer: !process.env.CI`. The separate port means a dev server on 5173 does not break `verify.sh`. The spec asserts the `FretWise` heading is visible and there are no `console` errors or `pageerror` events.
- **`.gitignore` (AC5):** `*.aac`, `*.aif`, `*.aiff` and `*.opus` are missing and must be added (the Prerequisites note in `requirements.md` predates the answer to Q7).
- **AC11:** the requirements approval commit already updated `references/project.md`. Only verification is needed, apart from the Node row (choice 2).

**Checked in a throwaway copy outside the repo** (Node 26.7.0, npm 11.19.0) with this configuration: a `core.autocrlf=true` clone had no CRLF files; all five `verify.sh` steps and `format:check` exited 0; lint, hooks-rule, format, test and type violations each failed their script; `npm run format` fixed formatting; all AC5 paths were ignored; the dev server served the page. Not checked: the browser console by hand in Chrome/Edge, or Node 24.

**Machine prerequisite.** Playwright's Chromium is not installed. T3 needs `npx playwright install chromium`, a large download (about 1 GB on disk in the trial).

## Interfaces

```ts
// src/App.tsx (issue #2 replaces the body with the app shell)
export function App(): JSX.Element; // renders <main><h1>FretWise</h1></main>
```

| Script | Command |
|---|---|
| `dev` | `vite` |
| `build` | `vite build` |
| `lint` | `eslint . && prettier --check .` |
| `format` | `prettier --write .` |
| `format:check` | `prettier --check .` |
| `typecheck` | `tsc --noEmit` |
| `test` | `vitest run` |
| `test:e2e` | `playwright test` |

`package.json` also has `"private": true`, `"type": "module"` and `"engines": { "node": ">=24.15.0" }` (choice 2). Unit tests sit next to their source as `src/**/*.test.ts(x)`; e2e specs are `e2e/*.spec.ts`.

## Dependencies added

Versions and licences from `npm view` and the trial install on 2026-12-23. Caret ranges except TypeScript; `package-lock.json` is committed.

| Package | Range | Licence | Why |
|---|---|---|---|
| `react` | `^19.3.1` | MIT | UI (runtime) |
| `react-dom` | `^19.3.1` | MIT | DOM rendering (runtime) |
| `vite` | `^8.4.5` | MIT | Dev server and build |
| `@vitejs/plugin-react` | `^6.4.0` | MIT | JSX and Fast Refresh |
| `typescript` | `~6.0.3` | Apache-2.0 | Type checking (choice 1) |
| `@types/react` | `^19.3.4` | MIT | Types |
| `@types/react-dom` | `^19.3.0` | MIT | Types |
| `@types/node` | `^24.19.5` | MIT | Config file types |
| `eslint` | `^10.17.0` | MIT | Linting |
| `@eslint/js` | `^10.0.1` | MIT | Recommended rules |
| `typescript-eslint` | `^8.77.0` | MIT | TS parser and rules; needs `typescript <6.1.0` |
| `eslint-plugin-react-hooks` | `^7.1.1` | MIT | Hooks rules |
| `prettier` | `^3.10.3` | MIT | Formatting |
| `vitest` | `^5.1.2` | MIT | Unit tests |
| `jsdom` | `^31.3.0` | MIT | DOM for component tests |
| `@testing-library/react` | `^16.3.3` | MIT | Component tests |
| `@testing-library/dom` | `^10.4.2` | MIT | Required peer of the above |
| `@playwright/test` | `^1.66.1` | Apache-2.0 | e2e tests |

**Size:** `node_modules` about 189 MB; production JS about 219 kB (68 kB gzipped).

**Transitive licences:** mostly MIT, Apache-2.0, ISC, BSD; also MPL-2.0 (`lightningcss`), BlueOak-1.0.0 (3 packages) and CC-BY-4.0 (`caniuse-lite`), all development tooling. `npm audit` reported 0 vulnerabilities.

**Left out:** `eslint-config-prettier`, `globals`, `@testing-library/jest-dom`, `eslint-plugin-react-refresh`.

## Choices for the gate

1. **TypeScript 6.0 or 7.1?** Recommended: 6.0.3. `typescript-eslint` 8.77.0 supports only `<6.1.0`.
2. **Node floor.** Q4 approved `>=24`, but `jsdom` 31 requires `^24.15.0` on the 24 line. Recommended: declare `>=24.15.0` in `engines` and the README, and update the Node row in `references/project.md`.
3. **New dependencies.** Recommended: approve the table above.
4. **Code style.** Recommended: single quotes, width 100, otherwise Prettier defaults.

## Task graph

The tasks run in sequence because T1 to T3 share `package.json`.

| ID | Task | Type | Depends on | Files | ACs |
|----|------|------|------------|-------|-----|
| T1 | App skeleton, test first: placeholder page, folders, TS, Vite, Vitest, line endings, ignore rules; screenshot | claude-code | none | `package.json`, `package-lock.json`, `index.html`, `vite.config.ts`, `tsconfig.json`, `src/**`, `.gitattributes`, `.gitignore` | 1, 2, 5, 6, 7, 8 |
| T2 | ESLint and Prettier | claude-code | T1 | `eslint.config.js`, `.prettierrc.json`, `.prettierignore`, `package.json`, `package-lock.json` | 3 |
| T3 | Playwright e2e | claude-code | T2 | `playwright.config.ts`, `e2e/placeholder.spec.ts`, `package.json`, `package-lock.json` | 1, 6, 9 |
| T4 | README, then fresh-clone verification | claude-code | T3 | `README.md`, `.claude/skills/react-issue-sdlc/references/project.md` | 4, 10, 11 |
| T5 | Try-out in the browser | human | T4 | none | 1, 4 |

```yaml
tasks:
  - id: T1
    type: claude-code
    depends_on: []
    files: [package.json, package-lock.json, index.html, vite.config.ts, tsconfig.json, src/main.tsx, src/App.tsx, src/App.test.tsx, src/test-setup.ts, src/components/.gitkeep, src/lib/.gitkeep, src/data/.gitkeep, .gitattributes, .gitignore]
    summary: >
      Add .gitattributes first. Write App.test.tsx before App.tsx. Add the dev, build, typecheck
      and test scripts and engines. Append *.aac, *.aif, *.aiff, *.opus to .gitignore and check
      every AC5 path with git check-ignore. Show a screenshot of the running page.
  - id: T2
    type: claude-code
    depends_on: [T1]
    files: [eslint.config.js, .prettierrc.json, .prettierignore, package.json, package-lock.json]
    summary: >
      Add the lint, format and format:check scripts. Show that a temporary lint violation and a
      temporary format violation each fail, and that format fixes the latter.
  - id: T3
    type: claude-code
    depends_on: [T2]
    files: [playwright.config.ts, e2e/placeholder.spec.ts, package.json, package-lock.json]
    summary: >
      Run npx playwright install chromium, add test:e2e and the spec. Confirm a temporary type
      error in e2e/ fails typecheck.
  - id: T4
    type: claude-code
    depends_on: [T3]
    files: [README.md, .claude/skills/react-issue-sdlc/references/project.md]
    summary: >
      README with the Node version, npm install, npx playwright install chromium, and the dev,
      build, lint, format, format:check, typecheck, test and test:e2e commands. Update the Node
      row if choice 2 is accepted; confirm the AC11 rows. In a fresh clone outside the repo with
      core.autocrlf=true, follow the README, then run verify.sh and format:check.
  - id: T5
    type: human
    depends_on: [T4]
    files: []
    summary: >
      In the repo root run npm run dev, open the printed URL (normally http://localhost:5173/) in
      Chrome or Edge, press F12, open Console and reload. Expect the "FretWise" heading, the
      "FretWise" tab title and no errors (rule out browser extensions with a private window).
      Then read the README and say whether anything is missing or unclear.
```

## Amendment 2026-12-23 (Phase 4)

Playwright now has two `webServer` entries and two projects: `chromium-dev` (dev server, port 5174) and `chromium-built` (`vite build` + `vite preview`, port 4174, never reused), because the phase 4 rules require testing the built app and AC1 is about `npm run dev`. Both use `channel: 'chromium'`: the default headless shell never requests the favicon, so it missed that console error. No AC changed.

## Amendment 2026-12-23 (Phase 5, review round 1)

- **Node floor** is now `>=26.0.0`, replacing `>=24.15.0` above and in Q4 of the requirements. User's words: "Change it to >=26.0.0 everywhere". `@types/node` moves to `^26.6.12` to match.
- **Vite command lock:** separate ports were not enough to let e2e run beside a hand-started server. Both Playwright server commands now pass `--bypass-lock`.

## Status: APPROVED
