# Phase 5: Code Review

Goal: an independent review, fixes by the orchestrator's side (not the reviewer), repeated until
clean, then a PR.

## Procedure

1. Run `verify.sh` and keep its RESULT lines.
2. Launch `react-code-reviewer` with `model: "opus"`: paths to `requirements.md` and
   `design.md`, the diff range `origin/main...HEAD`, the RESULT lines, and "review only, no
   edits".
3. Triage yourself. Fix every confirmed finding and every sibling instance of the same shape.
   - A behaviour finding: name the user action that reaches it. If none, record it as
     defensive hardening.
   - A finding that conflicts with a decision the user confirmed, or whose only fix changes an
     AC's meaning, is the user's call: ask, do not auto-fix.
   - A fix needing new scope: amend the design (phase 2) first.
   - Fix work goes to `react-tdd-implementer`, test-first. A fix with no covering test is
     recorded as `code-reading only`, never as tested.
4. Commit each fix with round and finding in the message. Run `verify.sh`.
5. Re-review from round 2 on the previous round's fix commits only. Stop when a round has no
   confirmed findings. After 3 rounds, if the last one changed production code, tell the user and
   offer another; from round 5 also point out the fix-creates-bug pattern.
6. Write `review.md`, commit, push, run the gate. The gate says that approving opens a PR, and
   whether a human has tried the current behaviour; if not, offer that first.
7. On approval: mark approved, commit, push, then
   `gh pr create --base main --head issue-<n> --title "<issue title>" --body "..."` with
   `Closes #<n>`, a summary, how it was verified, and known gaps. Report the URL in a short
   message and continue to Phase 6 in the same turn. Do not merge and do not close the issue.

## Review checklist

- Every AC met; no option, field or setting that nothing reads.
- Consistent with the design and project layout; logic not buried in components.
- React: effect dependencies and cleanup, StrictMode safety, stale closures, keys, state that
  should be derived.
- Audio and media: everything released; timing from the audio clock; gesture and permission
  failures handled.
- Performance: re-renders during playback (position updates must not re-render the whole tree),
  main-thread work that should be in a worker, bundle size of new dependencies.
- Security and privacy: file and JSON validation, no `dangerouslySetInnerHTML` on file content,
  no network calls in a local app, nothing secret or unlicensed committed.
- Accessibility: keyboard reachable, labelled controls, colour not the only signal (fretboard
  note roles).
- Tests: not vacuous or over-mocked; no `.only` or `.skip`; negative tests have positive controls.
- A clean checkout builds: `package.json` and lockfile committed together.

## Template

```markdown
# Issue <n>: Code Review

## Review rounds

### Round 1
Reviewer model: <id>  |  Commit: <hash>

| Finding | Severity | Outcome | Verified by |
|---------|----------|---------|-------------|

## Final state

<"Clean", or the limitations the user accepted.>

## Status: DRAFT
```
