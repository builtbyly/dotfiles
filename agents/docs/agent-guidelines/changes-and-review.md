# Changes and review

Use these rules when creating or reviewing code, planning large generated changes, or organizing pull requests.

Do not describe AI-assisted code as approved or ready to merge until a human has reviewed it.

## Repository-specific guidance

Apply these files when present:

- `REVIEW.md` for testing, code quality, commit messages, and commit organization.
- `REVIEW_RUST.md` for Rust changes.
- `REVIEW_GOLANG.md` for Go changes.

## Review pass

Before declaring a non-trivial code task complete, use a subagent, when available, to review the change for correctness, regressions, missing tests, and violations of applicable repository guidance. Apply the same guidance when reviewing someone else's code.

Verify the behavior the user asked for with the smallest relevant check. Once a behavior change passes that check, use [Refactoring](refactoring.md) to review the diff for cleanup introduced by the change. Report the checks actually run, their results, and what remains unverified.

## Prevent recurring mistakes

Before turning a correction into a standing rule, name the failure it prevents and where it applies. Keep one-off exceptions local; enforce recurring, mechanically detectable failures at the narrowest boundary that catches them.

When a mistake is likely to recur, prefer the smallest effective prevention. First consider a safer API, a clearer module boundary, or a focused check. Use written guidance for decisions that require judgment.

When an operation is easy to misuse but still needed, give callers a safe default and confine the operation to a narrow interface. If you restrict direct use, name the supported alternative and where exceptions belong.

When adding a guardrail, tell the agent what to do instead. Look for existing examples of the pattern it prevents. Fix examples within the requested scope and report the rest separately.

## Large generated changes

If a proposed change would add more than approximately 500 substantial non-whitespace lines of generated code, encourage the human to seek design review through an issue before implementation.

## Pull-Request Organization

Separate independently reviewable preparatory work from the main change.

When dependent changes could be reviewed as separate pull requests, read [Stacked pull requests](stacked-pull-requests.md) before proposing a pull-request structure.
