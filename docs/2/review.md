# Issue 2: Code Review

## Review rounds

### Round 1
Reviewer model: claude-opus-5-6  |  Commit: 737da94

No broken acceptance criterion and nothing above low severity.

| Finding | Severity | Outcome | Verified by |
|---------|----------|---------|-------------|
| Keyboard focus lost when the not-found link is activated | low | fixed in 36af1e2 (user: "Fix it now"; AC12) | unit and browser tests |
| `/library/` then the Library link added a duplicate history entry | low | fixed in ee50927, same for the other views and the logo | unit tests |
| Design still said `playwright.config.ts` was unchanged | low | fixed by amendment, 288bfd7 | reading |
| Test comment gave the wrong link count | nit | fixed in 9b2ddc4 | reading |

### Round 2
Reviewer model: claude-opus-5-6  |  Range: 737da94..9b2ddc4

Code and tests clean.

| Finding | Severity | Outcome | Verified by |
|---------|----------|---------|-------------|
| Docs described the focus rule more narrowly than the code: a view change with nothing focused also focuses the heading | low | intended behaviour; documented in the design and the hook, and pinned by a test in 7ea9803 | unit test, seen failing with the hook broken |
| `testing.md` out of date after the fixes | low | updated | reading |

## Final state

Clean. One cosmetic behaviour is left as is: after a reload followed by Back, the browser draws the focus ring round the view heading even for a mouse user.

## Verification

`verify.sh` on the clean tree at 7ea9803:

```
RESULT step=lint exit=0
RESULT step=typecheck exit=0
RESULT step=test exit=0   (56 passed)
RESULT step=build exit=0
RESULT step=test:e2e exit=0   (102 passed)
```

## Status: DRAFT
