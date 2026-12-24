# Phase 2: Design

Goal: an implementation plan with a task graph Phase 3 can execute.

## Procedure

1. Launch `react-tech-designer` with the approved `requirements.md`, the project profile path,
   and instructions to read the existing code it will reuse or change, and to check any library
   or browser API it relies on in current docs or installed types, not from memory.
2. Write the result to `docs/<n>/design.md`, commit, run the gate. Put each real choice
   (new dependency, storage format, UI layout) in the gate body with a recommendation.

## Template

````markdown
# Issue <n>: Design

## Architecture notes

<Modules and components touched; data flow; where each piece of state lives.>

## Interfaces

<Types and signatures other tasks or later issues depend on.>

## Dependencies added

<Name, version, licence, why, size. "None" if none.>

## Task graph

| ID | Task | Type | Depends on | Files | ACs |
|----|------|------|------------|-------|-----|

```yaml
tasks:
  - id: T1
    type: claude-code   # or human
    depends_on: []
    files: [src/lib/theory/note.ts]
    summary: ...
```

## Status: DRAFT
````

## Design rules

- A stated edge-case behaviour of a browser API was run in Chromium (Node and jsdom can differ),
  or is marked "not checked" for Phase 4 to test.
- `human` is only for what needs the user: hearing audio, playing a guitar, judging looks or
  feel, a real microphone, or an open decision. Deciding is not executing: once decided, the
  work is `claude-code`.
- Anything a user can see or hear gets a final `human` task: an undirected try-out in the
  browser, with the exact route and clicks named.
- UI work gets a look early: the first task that renders something is followed by screenshots
  or a short user look before more is built on it.
- Every AC maps to at least one task. Tasks that run in parallel must not share files,
  including `package.json`, the router and barrel files.
- Keep logic out of components: theory, parsing, timing and scoring are pure functions in
  `src/lib/`, testable without a DOM or an AudioContext.
- For each new resource (listener, timer, animation frame, `AudioContext`, audio node,
  `MediaStream`, object URL, worker) name what releases it. React StrictMode mounts effects
  twice; the design must survive that.
- Audio design states: what the clock is (`AudioContext.currentTime`, never `Date.now` or a
  React state tick), how a user gesture unlocks playback, and who owns the audio graph so it
  survives route changes.
- Persisted data carries a schema version and states what happens to missing, corrupt or older
  data, and when the quota is exceeded.
- Untrusted input (sidecar JSON, audio files, filenames) is validated at the boundary.
- A new dependency needs a reason, a licence check and the user's yes at the gate.
- A claim that existing code already satisfies an AC names the code and the test proving it.
- A design that changes `playwright.config.ts` or needs browser flags or fixtures follows
  "Browser facts" in `phase4-testing.md`.

## Spikes

The deliverable is `docs/<n>/findings.md` with a recommendation. The design states the
questions, the candidates, the sample inputs, the measures and a time box. Code goes in
`spikes/<n>-<name>/`. Real guitar samples come from the user (a `human` task) and are not
committed.

## Changes after approval

If implementation needs something the design did not allow, add a dated `## Amendment`
(design and task graph, plus new ACs in `requirements.md` if behaviour changes) and re-run the
affected gates. Add each new task to the yaml block as well as a table:
`check-phase3-gate.sh` reads only the yaml. A change the user dictated in conversation is recorded the same way, quoting
their words, without a second question.
