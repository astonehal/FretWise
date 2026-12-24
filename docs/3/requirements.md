# Issue 3: Backing track sidecar metadata schema + loader

Source: https://github.com/astonehal/OffTab/issues/3  |  Milestone: Phase 0: Project Setup

## Summary (in our own words)

Each backing track has a small JSON file beside it, the sidecar, that states its key and tempo and, optionally, when the chords change. This issue defines that format and delivers the code that finds a track's sidecar, parses it and validates it. It returns either typed metadata or errors that tell the user what to fix.

This is a data-layer issue with no visible change to the app. The library view (#4) and later features (#8, #19, #27) consume the result.

## Overview cross-references

- Section 3, milestone 0 (Project Setup): covers the sidecar metadata half of "Backing track import flow". Picking files or folders and listing tracks are left to #4, and audio playback to milestone 2.
- Section 3, milestones 1, 2 and 4: key, tempo and chord changes feed the scale filter, chord timeline bar and note alignment.
- Section 4: chord changes are written by hand; nothing is detected from audio.
- Conflicts with the issue: none.

## Prerequisites

- #1 (scaffold) and #2 (app shell and routing) are merged to main.
- `src/data/` holds no code. No loader, schema or track-import code exists.
- Nothing else needs to exist first.

## Acceptance criteria

1. Given the repository, when a reader opens the sidecar documentation and its JSON Schema file, then they find every field with its type, whether it is required, its allowed values and an example. `key` and `tempo` are required and `chords` is optional.
2. Given an audio file name such as `slow-blues.mp3` and a set of files that includes a valid `slow-blues.json`, when the loader is called, then it returns typed metadata whose key, tempo, title and chord changes equal the file's values.
3. Given a sidecar with invalid content, when it is loaded, then the loader returns a failure and no metadata. Each error names the sidecar file, the field (for example `chords[2].time`), the value found where there is one, and what is expected.
4. Given the unit test suite, when `npm test` runs, then it includes passing cases for a valid file, a missing required field and a malformed value.
5. Given the repository, when a reader looks in the documented location, then at least one example sidecar with chord changes is there, and a test loads it successfully. No audio file is committed with it.
6. (added) Given a sidecar without `chords`, or with `"chords": []`, when it is loaded, then it succeeds and the result has an empty list of chord changes.
7. (added) Given no sidecar matching the audio file name, when the loader is called, then it returns a "missing sidecar" failure naming the expected file. It does not throw.
8. (added) Given a sidecar that cannot be read, is empty, is not valid JSON, or whose top level is not an object, when it is loaded, then the loader returns a failure that names the file and the problem. It does not throw.
9. (added) Given any failure, when a caller inspects the result, then it can tell a missing sidecar, an unreadable file, invalid JSON and invalid content apart without reading the message text.
10. (added) Given a sidecar with several invalid fields, when it is loaded, then all of them are reported in one result.
11. (added) Given a sidecar containing a field the schema does not define, at the top level or inside `key` or a chord entry, when it is loaded, then it is rejected and the error names that field.
12. (added) Given chord entries whose times are negative, repeated or out of order, when the sidecar is loaded, then it is rejected and the error names the offending entry.
13. (added) Given an otherwise valid sidecar saved as UTF-8 with a byte-order mark, as some Windows editors do, when it is loaded, then it succeeds.
14. (added) Given the set of valid and invalid test fixtures, when they are checked against both the JSON Schema file and the loader's validator, then the two agree, except for rules that the documentation lists as checked only by the loader (such as chord time order).

The criteria above assume the recommended answers to the open questions.

## Out of scope

- Any UI, including how errors are displayed (#4).
- Choosing or scanning a local folder, browser file-access permissions and remembering the folder across reloads (#4). The loader takes an audio file name and file objects that the caller has already obtained.
- Loading, decoding or checking the audio itself, including whether chord times fall within the track's length.
- Writing, editing or generating sidecar files.
- Interpreting chords into notes (#27) and choosing scales for a key (#8).
- Time signature, bar and beat positions and a beat-grid offset.
- Key or tempo changes within a track.
- Automatic key, tempo or chord detection.

## Open questions

1. **Key format.** Should the key be written as `"key": { "tonic": "Bb", "mode": "minor" }`, with mode limited to `major` or `minor`, and tonic one of C, C#, Db, D, D#, Eb, E, F, F#, Gb, G, G#, Ab, A, A#, Bb, B (exact case)? A blues in A would be written as A major or A minor, and #8 decides which scales fit.
2. **Tempo.** Should `tempo` be a number in quarter-note beats per minute of the original recording, from 20 to 300, with decimals allowed and strings such as `"120"` rejected?
3. **Chord positions.** Should each entry be `{ "time": 12.5, "chord": "A7" }`, with `time` in seconds from the start of the original audio and each chord lasting until the next entry? The first entry need not be at 0. No time signature or beat offset would be added now; an optional field can be added when rhythmic scoring (milestone 4) needs it.
4. **Chord symbols.** Should chords be strictly validated as a root (A to G, optionally `#` or `b`), then one of these qualities: none (major), `m`, `5`, `6`, `m6`, `7`, `maj7`, `m7`, `m7b5`, `dim`, `dim7`, `aug`, `sus2`, `sus4`, `add9`, `9`, `maj9`, `m9`, `11`, `13`, `7b9`, `7#9`, then an optional `/` bass note? Aliases such as `min` or `-`, and "no chord" markers, would be rejected.
5. **File matching.** Should the sidecar be the file in the same folder with the audio file's name and a `.json` extension (`slow-blues.mp3` pairs with `slow-blues.json`), with the base name matched exactly, including case?
6. **Other fields.** Besides `key`, `tempo` and `chords`, should the only allowed fields be an optional `title` (non-empty text; #4 falls back to the file name), an optional `version` (must be 1; absent means 1) and an optional `$schema` (for editor hints), with anything else rejected so that typos such as `chord` are caught?
7. **Schema form.** Should we commit a formal JSON Schema file plus a short documentation page, keep the validator hand-written with no new runtime dependency, and add a JSON Schema validator as a development-only dependency for the agreement test in criterion 14?

## Status: APPROVED
