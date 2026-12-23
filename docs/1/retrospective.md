# Issue 1: Retrospective

## Blockers and lessons

No phase was blocked. Each point cost an extra step or a late amendment.

- The design planned e2e against the dev server only; the rule to test the built app sits in the phase 4 reference, which the designer does not read.
- e2e failed while `npm run dev` was open: Vite 8 refuses a second dev or preview process for a project, whatever the port.
- A review fix was committed without a lint or format check and needed a follow-up commit.
- The try-out step said "tab title" and was read as a tab inside the page.
- The answer "6. No." needed interpreting because of how the question was phrased.
- Git had no commit identity, and nothing in the skill checks for it.

## Proposed skill changes

Paths without a folder are inside `.claude/skills/react-issue-sdlc/`.

| # | File | Change | Rationale | Disposition |
|---|------|--------|-----------|-------------|
| 1 | `SKILL.md` | Running a second dev server needs `--strictPort --bypass-lock` | Current "pick another port" advice fails | applied |
| 2 | `references/phase4-testing.md` | Every spec runs against both the dev server and the built app | Matches the config | applied |
| 3 | `references/phase2-design.md` | Designs touching Playwright follow phase 4 "Browser facts" | Avoids late amendments | applied |
| 4 | `references/phase3-implementation.md` | Run `verify.sh --no-e2e` before each commit | Catches lint and format errors | applied |
| 5 | `references/project.md` | Commands table: `lint` includes Prettier; `test:e2e` starts both servers | Table is out of date | applied |
| 6 | `references/phase3-implementation.md` | Human steps say in plain words where to look | "Tab title" was misread | applied |
| 7 | `references/phase1-requirements.md` | Phrase open questions so "yes" accepts the recommendation | "No" was ambiguous | applied |
| 8 | `scripts/check-tooling.sh` | Report a missing git commit identity | New machines and projects | applied |

## Skill changes applied

All 8 applied on 2026-12-23 (user: "Apply all"). `check-tooling.sh` was run after the edit and reported no missing items.

## Status: APPROVED
