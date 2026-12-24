# Phase 1: Requirements

Goal: restate the issue and pin down testable acceptance criteria before design or code.

## Procedure

1. Fetch in the main thread:
   `gh issue view <n> --json number,title,body,labels,milestone,comments,state,url`.
   A closed issue: tell the user and confirm before continuing.
2. Check prerequisites. From the milestone and neighbouring issues, work out what this issue
   assumes already exists, and verify it is on the default branch (look for the code, not only
   the issue state). If it is missing, ask whether to do that issue first, or to include a
   minimal stand-in as recorded scope.
   If the issue leaves open a choice most criteria depend on (where data lives, how the app
   reaches files or devices), ask the user that one question, with the options, before step 3.
   Pass the answer to the analyst.
3. Launch `react-requirements-analyst` with the pasted issue JSON, the prerequisite findings,
   and the paths `references/project.md` and `docs/requirements-overview.md`.
4. Write its markdown to `docs/<n>/requirements.md`, commit, run the gate.

## Template

```markdown
# Issue <n>: <title>

Source: <url>  |  Milestone: <name>

## Summary (in our own words)

## Overview cross-references

<Sections of docs/requirements-overview.md touched; any conflict with the issue, or "none".>

## Prerequisites

<What must already exist, and whether it does.>

## Acceptance criteria

1. Given ..., when ..., then ...

## Out of scope

## Open questions

## Status: DRAFT
```

## Notes

- Phrase each open question so that "yes" accepts the recommendation.
- Number the issue's own checklist items first, in order (AC1..), then any added criteria. Mark
  each added one `(added)` so the user can see and reject it.
- Add the unstated behaviour a user would expect only as `(added)` criteria or open questions:
  empty, loading and error states; denied microphone permission; unsupported or corrupt files;
  reload; navigating away while audio plays.
- Never renumber once a later doc exists. Append new criteria at the end. Notes and caveats go
  outside the numbered list.
- A vague word in an issue ("stay in sync", "responsive") becomes a number with a tolerance, put
  to the user as an open question with a recommended value.
