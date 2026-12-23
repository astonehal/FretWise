# Guitar Improv Trainer — High-Level Requirements

## 1. Overview

A practice application for learning guitar improvisation using existing backing track audio files. The app displays an interactive fretboard showing notes from a selected scale (filtered to scales appropriate for the backing track's key), supports focused practice tools (looping, tempo control, drones), and records the user's improvisation for later playback and analysis.

A later phase adds automated scoring of recorded improvisations for harmonic "fit" against the backing track, plus qualitative "catchiness" feedback based on motif repetition, contour, and phrasing signals.

**Primary goal:** improve improvisational fluency — not scale-shape memorization — by giving fast visual and auditory feedback while practicing over real backing tracks.

**Target platform:** local web app (React + Web Audio API) — chosen for fast UI iteration with Claude Code and native SVG/canvas fretboard rendering. (Alternative: Python desktop app, if preferred — noted as an open decision below.)

## 2. Open Decisions (resolve before Phase 1 kickoff)

- Web app vs. Python desktop app (recommend web app)
- Local-only vs. any persistence/sync of tracks and session data (recommend local-only initially — flat files / browser storage)
- Scope of "improv" to score: monophonic single-note lines only, at least initially (recommend yes — polyphonic pitch tracking is materially harder)

## 3. Phases and Milestones

### Phase 0 — Project Setup
**Milestone: Repo scaffolded and running locally**
- Initialize project (React + Vite, or chosen stack)
- Basic app shell, routing, file/folder structure
- Backing track import flow: load audio file + accompanying metadata (key, tempo, optional chord changes) via a sidecar JSON file per track
- Track library view (list of loaded backing tracks)

### Phase 1 — Core Fretboard & Scale Engine
**Milestone: User can load a track, see its key, and view scale notes on an interactive fretboard**
- Note/interval/scale theory engine (root + interval sets → scale degrees)
- Standard tuning fretboard-position mapping (note → all fret/string positions)
- Scale library: major, natural/harmonic/melodic minor, major/minor pentatonic, blues, common modes
- "Valid scales for this key" filter, derived from track metadata
- Scale picker UI
- Fretboard SVG/canvas component with highlighted scale notes
- Toggle: absolute note names vs. scale degrees (b3, 5, b7, etc.)
- Toggle: full neck view vs. single CAGED-style position/box

### Phase 2 — Backing Track Playback
**Milestone: User can practice along with full playback controls**
- Audio playback engine (play/pause/stop/seek)
- Tempo control with independent pitch (time-stretch) — evaluate `pyrubberband`/librosa equivalents or Web Audio-compatible libraries
- A/B loop section markers
- Root-note drone toggle (mute track, play sustained root/bass note)
- Chord-change timeline bar synced to playback (manual entry initially; based on sidecar metadata)

### Phase 3 — Recording & Review
**Milestone: User can record improv over a backing track and immediately play it back**
- Audio recording (mic input) synced to backing track playback
- Recorded take storage (local files), linked to the source track and session
- Playback of recorded take, optionally layered with or without the backing track
- Basic take management: list, delete, rename, compare across sessions

### Phase 4 — Fit Scoring (Harmonic Analysis)
**Milestone: A recorded take receives an automated harmonic "fit" score with note-level breakdown**
- Pitch tracking on recorded improv (e.g., pYIN or CREPE) — monophonic scope
- Alignment of detected notes to the backing track's timeline (key/chord changes from metadata)
- Note classification per timestamp: chord tone / scale tone / passing-chromatic / outside-scale
- Idiom-aware weighting (e.g., blues b3 over major chord is expected, not penalized)
- Rhythmic fit sub-score: onset detection vs. beat grid from known tempo
- Fit score visualization: overlay on a timeline, note-by-note breakdown, summary score

### Phase 5 — Catchiness Feedback (Qualitative)
**Milestone: A recorded take receives structured qualitative feedback (not a single opaque score)**
- Motif/fragment repetition detection (with transposition/rhythmic-variation tolerance)
- Phrase contour analysis (interval size distribution, smoothness)
- Cadence/phrase-ending analysis (landing on stable/chord tones)
- Rhythmic memorability signals (repeated rhythmic cells, syncopation consistency, phrase length vs. bar structure)
- Present as feedback bullets/prompts rather than a single "catchiness" number

### Phase 6 — Practice Tracking & Polish
**Milestone: Session history and lightweight progress tracking**
- Session stats: time practiced, tracks used, scales favored
- Light nudges toward underused scales/keys
- UI/UX polish pass, keyboard shortcuts, general usability cleanup

## 4. Explicitly Out of Scope (for now)

- Polyphonic (chord/double-stop) pitch tracking and scoring
- Real-time (live, non-recorded) scoring while playing
- Mobile app version
- Cloud sync / multi-device support
- Automatic chord-change detection from audio (chord changes are manually specified via metadata initially)

## 5. Technical Notes for Implementation Planning

- Scale/interval math and motif-repetition detection overlap conceptually with the existing programmatic music generation pipeline — theory engine logic may be reusable/portable.
- Fit-scoring is comparatively well-defined and reliable; catchiness-scoring is inherently fuzzier and should be treated as a set of sub-signals, not a single authoritative metric.
- Phase 4 and 5 depend on Phase 3 (recording) being solid — do not start analysis work before recording/playback is stable.
