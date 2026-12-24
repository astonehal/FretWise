---
name: react-issue-sdlc
description: This skill should be used when the user asks to "implement issue #<n>", "work on issue <n>", "run the SDLC for issue <n>", "start requirements for issue <n>", "continue the SDLC for issue <n>", or otherwise wants the six-phase requirements-to-retrospective lifecycle run for a GitHub issue of a local React web app, chiefly OffTab (astonehal/OffTab).
version: 0.1.0
argument-hint: <issue number>
---

# React Issue SDLC

Drives one GitHub issue through six gated phases: Requirements, Design, Implementation,
Testing, Code Review, Retrospective. Each phase writes `docs/<issue>/<phase>.md`, commits it,
and waits for the user's approval. State lives in those files and in git, not in conversation
memory, so any phase can be resumed in a fresh session.

Paths below that start with `references/` or `scripts/` are inside
`.claude/skills/react-issue-sdlc/`.

## Required input

An issue number. If none is given, ask for it first. Never guess one from context.

## Project profile

Read `references/project.md` once per session. It holds the repo, default branch, stack,
commands, source layout and the product decisions already made. To use this skill on another
React app, replace that file; nothing else names the project.

## Step 0: Tooling and repo check (once per session)

1. Run `bash .claude/skills/react-issue-sdlc/scripts/check-tooling.sh`. It installs nothing. If
   something required is missing, tell the user and confirm before installing.
2. If it reports `NOT A GIT REPO`, `NO COMMITS` or `NO REMOTE`, follow
   `references/bootstrap.md` before anything else.

## Step 1: Determine the current phase

Run `bash .claude/skills/react-issue-sdlc/scripts/check-phase-state.sh <n>`. It prints one
`phase:STATUS` line per phase (`MISSING`, `DRAFT`, `APPROVED`, `UNKNOWN`).

The active phase is the first that is not `APPROVED`. `UNKNOWN` is never approval: read the
file's closing lines yourself. If all six are approved, say the issue is complete and report
the PR from `gh pr list --head issue-<n> --state all`.

Run Step 1.5 **before** trusting this output on a resume: the docs live on the issue branch.
Trust the files on disk over anything remembered; the user may have edited them.

If `docs/<n>/pause-state.md` exists, do its `## Resume here` steps in order before new
work, and delete the file in the first commit after they are done (git keeps it).

## Step 1.5: The issue's working branch

Every doc and code change for an issue goes on `issue-<n>`.

1. `git fetch origin --prune`.
2. Already on `issue-<n>`: continue.
3. It exists locally or on `origin`: check it out.
4. Otherwise: check out the default branch, `git pull --ff-only`, `git checkout -b issue-<n>`.
   If `git ls-remote --heads origin issue-<n>` is empty but a local branch is left over from a
   merged PR, do not push it; ask.
5. Uncommitted changes that belong to another issue: stop and ask. Never discard or carry them
   across silently.

## Step 2: Run the active phase

Load only the reference file for the active phase.

| Phase | Status file | Reference |
|---|---|---|
| 1 | `docs/<n>/requirements.md` | `references/phase1-requirements.md` |
| 2 | `docs/<n>/design.md` | `references/phase2-design.md` |
| 3 | `docs/<n>/implementation.md` | `references/phase3-implementation.md` |
| 4 | `docs/<n>/testing.md` | `references/phase4-testing.md` |
| 5 | `docs/<n>/review.md` | `references/phase5-review.md` |
| 6 | `docs/<n>/retrospective.md` | `references/phase6-retrospective.md` |

A `DRAFT` file is edited with the user's feedback, not regenerated.

**Spike issues** (title or body says research, spike or evaluate) run the same six phases, with
the changes listed under "Spikes" in the phase 2 and 3 references.

## Step 3: Approval gate (every phase)

Write the doc with a closing `## Status: DRAFT` line, commit it
(`docs(issue-<n>): <phase> draft`), then ask with AskUserQuestion:

- **Approve, continue**: set the footer to `## Status: APPROVED`, commit
  (`docs(issue-<n>): approve <phase>`), run any post-approval actions of that phase (Phase 5
  opens the PR), then go straight back to Step 1 in the same turn.
- **I edited the file, use it**: re-read it, keep the edits, and present the gate again.
- **Change something**: free text. Redo the same phase with that feedback.
- **An approval that also asks for changes** counts as "Change something". Gate again, listing
  only what changed and any choice the user has not seen.

Never advance without approval. A turn ends only at a gate, a pause request, a task that needs
the user, or after Phase 6 is approved.

If the user says to run on through the gates without waiting: write each doc as DRAFT, commit,
continue, flip no footer, push nothing, open no PR. Stop at a human task. On resume, present
the pending gates oldest first.

Gate rules:

- Keep the question body short: status in one line, one bullet per decision. Detail stays in
  the doc. Describe each pending task in a plain sentence, never by ID alone.
- Before asking a question, check the issue, `docs/<n>/`, and `references/project.md` for an
  existing answer.
- Before naming another issue, run `gh issue view <m>` and quote its title.
- At the Phase 3 and 4 gates, if the issue changed anything a user can see or hear, state
  whether a human has tried it in the browser. If not, offer "Try it first" as an option.
- The footer is the only line in a phase doc that may start with `Status:` or `## Status:`.

## Subagents

| Agent | Phase | Model |
|---|---|---|
| `react-requirements-analyst` | 1 | inherit |
| `react-tech-designer` | 2 | inherit |
| `react-tdd-implementer` | 3 | inherit (`sonnet` for routine tasks) |
| `react-e2e-tester` | 4 | inherit |
| `react-code-reviewer` | 5 | `opus` |
| `react-retrospective-analyst` | 6 | `opus` |

If an agent type is not listed in the session (agents load at session start), use
`general-purpose` and paste the body of `.claude/agents/<name>.md` into the prompt.

- Every prompt is self-contained: the agent starts with no context.
- The main thread orchestrates, commits and talks to the user. A subagent's text is not visible
  to the user, so relay what matters, including any `NEEDS HUMAN:` line.
- One working tree is shared. While an agent is writing in the main checkout, do not edit, run
  git operations or run tests there yourself.
- Verify a reported pass from command output before recording it.
- Resume a paused agent with SendMessage, not a new Agent call.
- A report with no new tool-derived results, twice in a row: stop the agent and do the step
  directly.
- After two failed fixes for the same symptom, stop guessing: read the library's source or
  docs, add instrumentation, or (offer first, it costs more) hand the raw evidence to a fresh
  `opus` agent without your theory.

## Running servers

Start the dev server only when a step needs it, in the background, and stop it by its task id
when done. Never stop a process you did not start: if port 5173 is taken, it is probably the
user's own server, so use it, or start yours with
`npm run dev -- --port <port> --strictPort --bypass-lock` (Vite refuses a second dev server for
the project without that last flag).

## Pausing

"Pause" means stop all spending. Ask whether running subagents should finish or stop. If the
pause is mid-phase, or the user asks for a record, write `docs/<n>/pause-state.md` with an
ordered `## Resume here` section (open failures, current theory, next step), commit, and stop
your background processes.
