# Issue 3: Retrospective

## Blockers and lessons

- No blockers. Every gate was approved the first time.
- **`check-phase3-gate.sh` now fails for every issue.** The new `e2e/sidecar.spec.ts` skips the built app with a conditional `test.skip(`, which the script treats as a leftover. Run on this branch, it prints `(c) e2e/sidecar.spec.ts:25` and exits 1 (confirmed), so it would do so at issue #4's Phase 3 gate.
- The same script was listed before writing `implementation.md`, but it reports `MISSING` until that file exists and needs a clean tree. The order had to be swapped.
- Phase 4 assumes a UI. The tester improvised: an added file input, the module imported from the dev server, and no run on the built app. Coming logic issues, such as #8 ("Valid scales for key" filter logic), will meet the same gap.
- The browser run was still worth it: it found that Chromium decodes UTF-16 with a byte-order mark. The design had run the UTF-8 mark case in Chromium but only asserted the UTF-16 one.
- The drift test compared the schema with the validator's constants, so an entry missing from both would have passed. Review found it (F1).
- The test-first contract covers every task, so the documentation task had to be recorded as an exception.
- `pause-state.md` worked across sessions. The skill does not say when to remove it; issues #2 and #3 both deleted it in the next approval commit.
- One-off, no change proposed: the design gave `ajv`'s licence but not that of its dependency `fast-uri` (BSD-3-Clause, development only).

## Proposed skill changes

Paths are inside `.claude/skills/react-issue-sdlc/`.

| # | File | Change | Rationale | Disposition |
|---|------|--------|-----------|-------------|
| 1 | `scripts/check-phase3-gate.sh`, `references/phase5-review.md` | Flag `.only(` and unconditional `.skip`, but not a conditional `test.skip(condition, reason)` | blocks every later Phase 3 gate | applied |
| 2 | `references/phase3-implementation.md` | Step 5: verify, write and commit the doc, then run the gate script | the listed order cannot work | applied |
| 3 | `references/phase4-testing.md` | Say how to test an issue with no UI | the next logic issues have none | applied |
| 4 | `references/phase2-design.md` | Run browser edge cases in Chromium, or mark them "not checked" | wrong UTF-16 claim; audio and microphone work depends on such claims | applied |
| 5 | `references/phase3-implementation.md` | Tests write expected values out from the AC | F1; scale and chord tables carry the same risk | applied |
| 6 | `references/phase3-implementation.md` | Exempt documentation-only tasks from the test-first contract | avoids a recorded exception each time | applied |
| 7 | `SKILL.md` | Delete `pause-state.md` after resuming; drop the `## History` rule | matches what both issues did | applied |

### Exact wording

**1.** In the script, replace the pattern in check (c) with the one below, and its comment with `# (c) no leftover diagnostics, focused tests or unconditional skips`.

```bash
hits=$(grep -rnE "DIAG-$n\b|\b(describe|it|test)\.(only\(|skip\(['\"\`)])" $dirs | head -20)
```

It catches `.only(`, `.skip('title'`, `` .skip(`title` `` and `.skip()`, and ignores a conditional skip. It misses a skip whose title starts on the next line, so the review checklist still matters.

In the `phase5-review.md` checklist, replace "no `.only` or `.skip`" with "no `.only` or unconditional `.skip`; a conditional skip states its reason".

**2.** Replace the three bullets of step 5 with:

> - `bash .claude/skills/react-issue-sdlc/scripts/verify.sh` on a clean tree, all `exit=0`.
> - Write `implementation.md` with those results and commit it.
> - `bash .claude/skills/react-issue-sdlc/scripts/check-phase3-gate.sh <n>` prints nothing (it needs the committed doc).
> - `git push -u origin issue-<n>`, run the gate.

**3.** Add after "Procedure":

> ## Issues with no UI
>
> - Pure logic with no browser API: no new specs. Map each AC to its unit test in `testing.md`, and run `verify.sh`.
> - Code that uses a browser API (files, storage, audio): test the browser-dependent ACs and edge cases in Chromium by importing the module from the dev server. If the app does not import it yet, skip the built-app project with a stated reason.
> - List under Gaps what no user action reaches, and which issue will connect it.

In "Browser facts", replace "Every spec runs against both" with "Except as above, every spec runs against both". In the Goal, replace "in a real browser, beyond Phase 3's unit tests" with "in a real browser wherever the browser can affect the result".

**4.** Add to "Design rules":

> - A stated edge-case behaviour of a browser API was run in Chromium (Node and jsdom can differ), or is marked "not checked" for Phase 4 to test.

**5.** Add to the TDD contract as item 5, renumbering the present item 5 to 6:

> 5. Write expected values out from the AC or a cited source. Do not take them from the code's own constants, or only compare two copies of the same rule.

**6.** Replace the heading "TDD contract (every claude-code task)" with "TDD contract (every claude-code task that changes code)", and add under it:

> A documentation-only task needs no failing test; say so in its Notes.

**7.** In Step 1, replace "do its `## Resume here` steps in order before new work." with:

> do its `## Resume here` steps in order before new work, and delete the file in the first commit after they are done (git keeps it).

In "Pausing", replace "If the pause is mid-phase, write" with "If the pause is mid-phase, or the user asks for a record, write", and delete "move the previous one under `## History`,".

## Skill changes applied

All seven, chosen by the user on 2026-12-24. The gate script now passes on this branch; its new pattern flags `.only(` and unconditional skips, not the conditional one.

## Status: APPROVED
