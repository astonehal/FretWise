# Sidecar format

A sidecar is a small JSON file beside a backing track. It states the track's key and tempo and,
optionally, when the chords change. You write it by hand.

Tracks and their sidecars go in the `tracks/` folder in the repository root or in its subfolders
(see [the README](../README.md#add-your-backing-tracks)). Refresh the page after editing a sidecar.

- JSON Schema (draft-07): [`src/data/sidecar.schema.json`](../src/data/sidecar.schema.json)
- Example: [`examples/slow-blues.json`](../examples/slow-blues.json)

## File name

The sidecar is in the same folder as the audio file and has the same name with `.json` in place of
the last extension. The name must match exactly, including upper and lower case.

| Audio file       | Sidecar            |
| ---------------- | ------------------ |
| `slow-blues.mp3` | `slow-blues.json`  |
| `blues.in.a.mp3` | `blues.in.a.json`  |
| `song`           | `song.json`        |

`song.mp3` and `song.wav` in one folder both use `song.json`.

Save the file as UTF-8, with or without a byte-order mark. UTF-16 with a byte-order mark also loads in Chromium, but UTF-8 is the supported form; UTF-16 without a mark is rejected.

## Fields

The top level is a JSON object. A field that is not listed here is an error, at the top level,
inside `key` and inside a chord entry.

| Field            | Type   | Required | Allowed values                                                       | Example                                |
| ---------------- | ------ | -------- | -------------------------------------------------------------------- | -------------------------------------- |
| `key`            | object | yes      | exactly `tonic` and `mode`                                           | `{ "tonic": "Bb", "mode": "minor" }`   |
| `key.tonic`      | string | yes      | `C` `C#` `Db` `D` `D#` `Eb` `E` `F` `F#` `Gb` `G` `G#` `Ab` `A` `A#` `Bb` `B` (exact case) | `"A"` |
| `key.mode`       | string | yes      | `major` or `minor`                                                   | `"major"`                              |
| `tempo`          | number | yes      | 20 to 300, decimals allowed; quarter-note beats per minute           | `92.5`                                 |
| `title`          | string | no       | any text that is not blank                                           | `"Slow blues in A"`                    |
| `chords`         | array  | no       | chord entries in time order; absent means no chord changes           | `[{ "time": 0, "chord": "A7" }]`       |
| `chords[].time`  | number | in each entry | seconds from the start of the original audio, 0 or more         | `12.5`                                 |
| `chords[].chord` | string | in each entry | a chord symbol, see below                                       | `"D7/F#"`                              |
| `version`        | number | no       | `1`; absent means 1                                                  | `1`                                    |
| `$schema`        | string | no       | any text; used by editors and ignored by the app                     | `"../src/data/sidecar.schema.json"`    |

Each chord lasts until the next entry. There is no chord before the first entry, which need not be
at time 0.

### Chord symbols

A chord symbol is written in this order:

1. A root: `A` to `G`, optionally followed by `#` or `b`.
2. A quality, or nothing for a major chord: `m`, `5`, `6`, `m6`, `7`, `maj7`, `m7`, `m7b5`,
   `dim`, `dim7`, `aug`, `sus2`, `sus4`, `add9`, `9`, `maj9`, `m9`, `11`, `13`, `7b9`, `7#9`.
3. Optionally `/` and a bass note, written like a root.

Aliases such as `min` or `-`, and "no chord" markers, are not accepted.

## Full example

```json
{
  "$schema": "../src/data/sidecar.schema.json",
  "version": 1,
  "title": "Slow blues in A",
  "key": { "tonic": "A", "mode": "major" },
  "tempo": 96,
  "chords": [
    { "time": 0, "chord": "A7" },
    { "time": 10, "chord": "D7" },
    { "time": 15, "chord": "A7" },
    { "time": 20, "chord": "E7" },
    { "time": 22.5, "chord": "D7" },
    { "time": 25, "chord": "A7" },
    { "time": 27.5, "chord": "E7" }
  ]
}
```

The `$schema` path is relative to the sidecar. The one above is right for a file in `examples/`;
change it or leave the line out for a sidecar kept elsewhere.

## Rules checked only by the app

The schema cannot state these, so an editor that uses the schema does not report them.

- **Chord time order.** Each `time` must be greater than the one before it.
- **Finite chord times.** A `time` too large to be held as a number, such as `1e400`, is rejected.
  The schema file alone does not require this.
- **File size.** A sidecar over 1 MiB (1,048,576 bytes) is not read and is reported as unreadable.
- **File name.** The matching rule above.

Neither the app nor the schema detects a **duplicate key** in one object. The last value is used
without a warning.

## Loading results

`loadSidecar` in [`src/data/sidecarLoader.ts`](../src/data/sidecarLoader.ts) takes the audio file
name and the files of that folder. It returns the metadata, or a failure with a `message` and one
of these values of `kind`:

| `kind`            | Meaning                                                            |
| ----------------- | ------------------------------------------------------------------ |
| `missing-sidecar` | No file has the expected name                                      |
| `unreadable-file` | The file could not be read, or is too large                        |
| `invalid-json`    | The file is empty or is not JSON                                   |
| `invalid-content` | The JSON breaks a rule above; `errors` lists every field at fault  |
