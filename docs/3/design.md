# Issue 3: Design

## Architecture notes

Data layer only. There is no UI and no user-visible change to the app, so there is no `human` try-out task.

**Modules**

```
src/lib/sidecar.ts                 pure: types, rules, parse and validate, sidecar file name
src/lib/sidecar.fixtures.ts        shared valid and invalid cases (imported by tests only)
src/data/sidecarLoader.ts          finds the sidecar among the caller's files, reads it, parses it
src/data/sidecar.schema.json       JSON Schema (draft-07) for the format
docs/sidecar-format.md             documentation, including the loader-only rules
examples/slow-blues.json           committed example with chord changes; no audio
```

**Data flow.** The caller passes an audio file name and the files of that file's folder to `loadSidecar`. It derives the expected name, picks the file, checks its size, reads it with `text()`, calls `parseSidecarText` and returns a result. There is no state, storage, cache or resource to release.

**Validation.** The validator is hand-written. It builds the metadata field by field and never spreads or merges the input object. `version` and `$schema` are checked and then dropped. All field errors are collected in one pass (AC10).

**Schema and validator.** The schema and the TypeScript validator state the same rules twice. Two checks guard against drift:

- The agreement test runs every fixture through both (AC14).
- A test asserts that the schema's `pattern`, `enum`, `minimum` and `maximum` values equal the constants exported by `src/lib/sidecar.ts`.

**Field rules**

| Field | Rule |
|---|---|
| top level | object, not an array or `null` |
| `key` | required object with exactly `tonic` (one of the 17 names, exact case) and `mode` (`major` or `minor`) |
| `tempo` | required finite number, 20 to 300 inclusive |
| `title` | optional string with at least one non-whitespace character |
| `version` | optional; must be `1` |
| `$schema` | optional string |
| `chords` | optional array; absent gives `[]` |
| `chords[i]` | object with exactly `time` (finite number, 0 or more) and `chord` |
| `chords[i].chord` | matches `CHORD_PATTERN` |
| order (loader only) | each `time` is greater than the previous valid `time` |

```
^[A-G][#b]?(m7b5|maj7|maj9|dim7|dim|aug|sus2|sus4|add9|7b9|7#9|m6|m7|m9|11|13|m|5|6|7|9)?(/[A-G][#b]?)?$
```

The order rule reports the entry that breaks the sequence, for example `chords[2].time`, and says which earlier time it must exceed. A time that is invalid by itself (negative or not a number) is reported once and is skipped as the comparison point.

**Edge cases**

| Case | Behaviour |
|---|---|
| `NaN`, `Infinity` | Rejected with `Number.isFinite`. `NaN` can only arrive through `validateSidecar`, but `Infinity` can also come from JSON: `JSON.parse('1e400')` returns `Infinity`. A fixture covers it. |
| `__proto__`, `constructor`, `toString` as keys | `JSON.parse` makes `__proto__` an ordinary own property, so it is rejected as an unknown field. Allowed names are checked with a `Set`, never `in`; presence is checked with `Object.hasOwn`. |
| Duplicate JSON keys | `JSON.parse` silently keeps the last one. Neither the validator nor the schema can see this. The documentation states it; detecting it would need our own JSON parser. |
| Very large file | Over `MAX_SIDECAR_BYTES` (1 MiB) the file is not read; the result is `unreadable-file` with a message saying it is too large. |
| Long or deeply nested bad values | Messages cut long strings to 80 characters and describe containers as "an array" or "an object". They never call `JSON.stringify` on a container. |
| Empty or whitespace-only file | `invalid-json`, message "the file is empty". |
| Not UTF-8 (for example UTF-16) | Normally ends as `invalid-json`; the message suggests saving as UTF-8. A stray non-UTF-8 byte inside `title` becomes U+FFFD and is accepted. |
| UTF-8 byte-order mark | `text()` removes it, so the parser needs no code for it (AC13). |
| Two files with the sidecar's exact name | Cannot happen within one folder. If a caller passes mixed folders, the first match is used. The documented contract is one folder per call. |
| Name differs only in case (`Slow-Blues.json`, `slow-blues.JSON`) | `missing-sidecar` (decided: exact match). The message adds that a file with that other name exists, so the user can rename it. |
| Several dots (`blues.in.a.mp3`) | Only the last extension is replaced: `blues.in.a.json`. |
| No extension (`song`), or only a leading dot (`.mp3`) | `.json` is appended: `song.json`, `.mp3.json`. |
| `song.mp3` and `song.wav` together | Both use `song.json`. This follows from the decided rule and is documented. |

**The byte-order mark, as checked.** A file of bytes `EF BB BF 7B 7D` gave `{}` with no mark from `text()` in Node 26.7.0, in jsdom 31.3.0 and in headless Chromium 161. `JSON.parse` does throw on a string that still starts with U+FEFF. The test must build its `File` from bytes, so that the real `text()` does the decoding. A fixture file on disk would be fragile, because editors can strip the mark.

**Reading repository files in tests.** Tests import the schema and the example as text with Vite's `?raw` suffix, for example `import text from '../../examples/slow-blues.json?raw'`, then call `JSON.parse`. `vite/client`, already listed in `tsconfig.json`, types these imports, and Vite's JSON plugin skips `?raw` requests. So `tsconfig.json` needs no `resolveJsonModule` and the Vite config does not change. Fixtures are a TypeScript module. The first test of T2 confirms the import works under Vitest.

**Under jsdom**, the global `File` in tests is jsdom's, which has `text()` and `size`.

## Interfaces

```ts
// src/lib/sidecar.ts
export const TONICS: readonly ['C','C#','Db','D','D#','Eb','E','F','F#','Gb','G','G#','Ab','A','A#','Bb','B'];
export const MODES: readonly ['major', 'minor'];
export const TEMPO_MIN = 20;
export const TEMPO_MAX = 300;
export const CHORD_PATTERN: string; // the same text as the schema's "pattern"

export type Tonic = (typeof TONICS)[number];
export type Mode = (typeof MODES)[number];
export interface TrackKey { tonic: Tonic; mode: Mode }           // #8
export interface ChordChange { time: number; chord: string }     // #19, #27
export interface TrackMetadata {
  key: TrackKey;
  tempo: number;
  title?: string;          // #4 falls back to the file name
  chords: ChordChange[];   // strictly ascending; [] if none
}

export interface SidecarFieldError {
  field: string;      // 'tempo', 'key.mode', 'chords[2].time'; '' for the top level
  found?: unknown;    // absent when the field is missing
  expected: string;
  message: string;    // includes the file name, field, value found and expectation
}

export interface SidecarSuccess { ok: true; fileName: string; metadata: TrackMetadata }
export interface SidecarContentFailure {
  ok: false; kind: 'invalid-content'; fileName: string; message: string;
  errors: SidecarFieldError[];
}
export interface SidecarFileFailure {
  ok: false; kind: 'missing-sidecar' | 'unreadable-file' | 'invalid-json';
  fileName: string;   // for 'missing-sidecar', the expected name
  message: string;
}
export type SidecarParseResult =
  | SidecarSuccess
  | SidecarContentFailure
  | (SidecarFileFailure & { kind: 'invalid-json' });
export type SidecarResult = SidecarSuccess | SidecarContentFailure | SidecarFileFailure;

export function sidecarNameFor(audioFileName: string): string;
export function validateSidecar(value: unknown, fileName: string): SidecarSuccess | SidecarContentFailure;
export function parseSidecarText(text: string, fileName: string): SidecarParseResult;

// src/data/sidecarLoader.ts
export const MAX_SIDECAR_BYTES = 1_048_576;
/** A browser File satisfies this. */
export interface SidecarFile { readonly name: string; readonly size: number; text(): Promise<string> }
/** `files`: the files in the same folder as the audio file. Never rejects. */
export function loadSidecar(audioFileName: string, files: Iterable<SidecarFile>): Promise<SidecarResult>;
```

**For later issues**

- **#4** passes a `File[]` or `FileList`, limited to the audio file's folder. A directory input also returns files from subfolders, so #4 must filter by `webkitRelativePath`. Errors from obtaining the `File` objects belong to #4.
- **#8** reads `metadata.key`.
- **#19** reads `metadata.chords`. Each chord lasts until the next, and there is no chord before the first entry.
- **#27** interprets the `chord` string. No chord-splitting is added now.

**Documentation (AC1).** `docs/sidecar-format.md` has a table of every field (type, required, allowed values, example), the file-matching rule, one full example and the loader-only rules (chord time order, the 1 MiB limit, duplicate keys). It links to the schema and to `examples/slow-blues.json`. Every schema property carries `description` and `examples`. `README.md` gets a short section linking to the page.

**Example (AC5).** `examples/slow-blues.json` is a 12-bar blues in A major with a `title`, a `tempo`, chord changes and `"$schema": "../src/data/sidecar.schema.json"`.

## Choices for the gate

| Choice | Recommendation | Alternative |
|---|---|---|
| Schema validator for AC14 | `ajv` (dev only) | `@cfworker/json-schema` 4.1.9: MIT, no dependencies, about 0.40 MB, but without ajv's strict check for misspelt schema keywords |
| Schema draft | **draft-07**. VS Code supports it fully and 2020-12 only in a limited way ([VS Code docs](https://code.visualstudio.com/docs/languages/json)), and this format needs nothing newer | 2020-12, imported from `ajv/dist/2020.js` |
| Size limit (a rule the requirements do not mention) | 1 MiB, reported as `unreadable-file`; a real sidecar is a few KB | No limit |
| Whitespace-only `title` (the requirements say "non-empty") | Reject | Accept it |

## Dependencies added

No runtime dependency. One development dependency, which needs approval at the gate.

| Name | Version | Licence | Why | Size |
|---|---|---|---|---|
| `ajv` | `^8.20.0` | MIT | Checks fixtures against the schema file (AC14); used only in tests | About 1.03 MB unpacked, plus 4 dependencies (`fast-uri`, `fast-deep-equal`, `require-from-string`, `json-schema-traverse`); their sizes were not measured. Not in the app bundle |

ESLint already brings in `ajv` 6.15.0, which is too old to rely on directly. Adding version 8 at the root will move version 6 to a nested folder, so the lock file diff will be larger than one package.

## Task graph

| ID | Task | Type | Depends on | Files | ACs |
|----|------|------|------------|-------|-----|
| T1 | Pure parser, validator, sidecar name, fixtures | claude-code | none | `src/lib/sidecar.ts`, `src/lib/sidecar.test.ts`, `src/lib/sidecar.fixtures.ts` | 3, 4, 6, 8, 9, 10, 11, 12 |
| T2 | `ajv`, schema file, agreement and drift tests | claude-code | T1 | `package.json`, `package-lock.json`, `src/data/sidecar.schema.json`, `src/data/sidecarSchema.test.ts` | 1, 14 |
| T3 | Loader and example sidecar | claude-code | T2 | `src/data/sidecarLoader.ts`, `src/data/sidecarLoader.test.ts`, `examples/slow-blues.json` | 2, 5, 7, 8, 9, 13 |
| T4 | Documentation, README link, decision record | claude-code | T2 | `docs/sidecar-format.md`, `README.md`, `.claude/skills/react-issue-sdlc/references/project.md` | 1, 14 |

T3 and T4 can run in parallel. T3 waits for T2 so that the package install does not run while another task is running tests, and so the example can be checked against the schema.

```yaml
tasks:
  - id: T1
    type: claude-code
    depends_on: []
    files: [src/lib/sidecar.ts, src/lib/sidecar.test.ts, src/lib/sidecar.fixtures.ts]
    summary: >
      Test-first. Types, constants, validateSidecar, parseSidecarText, sidecarNameFor.
      Fixtures are {name, text, valid, loaderOnly?}. They cover a valid file, no chords,
      empty chords, each missing required field, malformed values, several errors at once,
      unknown fields at each level, __proto__, 1e400, range limits, negative, repeated and
      out-of-order times, chord symbols, empty text, bad JSON and a non-object top level.
      NaN is tested by calling validateSidecar directly. Names with several dots, no
      extension and a leading dot are tested.
  - id: T2
    type: claude-code
    depends_on: [T1]
    files: [package.json, package-lock.json, src/data/sidecar.schema.json, src/data/sidecarSchema.test.ts]
    summary: >
      Test-first. Add ajv as a dev dependency. Write the draft-07 schema with
      additionalProperties false at every object level and description and examples on every
      property. Compile it with ajv in strict mode. For each fixture that is parseable JSON,
      the schema result equals the validator result, except loaderOnly cases, which the
      schema accepts and the validator rejects. Assert that schema pattern, enums and limits
      equal the exported constants.
  - id: T3
    type: claude-code
    depends_on: [T2]
    files: [src/data/sidecarLoader.ts, src/data/sidecarLoader.test.ts, examples/slow-blues.json]
    summary: >
      Test-first. loadSidecar with exact name match, case-difference hint, size limit and a
      try/catch around text(). Tests: success with real File objects, missing, rejected
      text() (NotReadableError), too large (text() not called), each failure kind, a BOM
      file built from bytes, and the committed example loaded and checked against the schema.
  - id: T4
    type: claude-code
    depends_on: [T2]
    files: [docs/sidecar-format.md, README.md, .claude/skills/react-issue-sdlc/references/project.md]
    summary: >
      Write the format page with the field table and loader-only rules, link it from the
      README, and record the approved ajv and schema draft decisions with date and issue.
```

## Amendment (2026-12-23)

The "Not UTF-8" edge case above was wrong for files with a byte-order mark: Chromium's `Blob.text()` decodes UTF-16 LE and BE when one is present, so such a sidecar loads with its values intact. The user chose to accept and document this. UTF-16 without a mark still ends as `invalid-json`. No code or task changes.

## Status: APPROVED
