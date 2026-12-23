# Phase 6: Retrospective

Goal: turn this issue's friction into improvements to the skill itself. It does not block the PR.

## Procedure

1. Gather: the five phase docs, `docs/<n>/retro-notes.md` if any (any phase may append to it),
   relevant memory files, and corrections the user gave in conversation that no file records.
2. Launch `react-retrospective-analyst` with `model: "opus"`. It proposes; it edits nothing.
3. Write `docs/<n>/retrospective.md` as DRAFT and commit.
4. Ask: apply all, apply some (which), or record only.
5. Apply the approved edits to `.claude/skills/react-issue-sdlc/` and `.claude/agents/react-*.md`.
   When a change replaces an older rule, search all those files for the old wording.
6. List what changed, mark approved, commit (skill edits in their own commit), push. The commits
   land on `issue-<n>` and so join the open PR. If the PR has already merged, branch from the
   default branch and open a small PR instead.
7. Tell the user the PR link, what changed and the main lessons.

## Template

```markdown
# Issue <n>: Retrospective

## Blockers and lessons

## Proposed skill changes

| # | File | Change | Rationale | Disposition |
|---|------|--------|-----------|-------------|

## Skill changes applied

## Status: DRAFT
```

## Notes

- About the workflow, not the app's code.
- Prefer a one-line edit to a new file. Only recurring problems count; "none" is a valid result.
- Keep the skill small: when adding a rule, remove any it replaces.
