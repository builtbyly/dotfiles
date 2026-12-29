# Changes and review

Use these rules when changing, refactoring, or reviewing code or configuration behavior, planning large generated changes, or organizing pull requests.

Do not describe AI-assisted code as approved or ready to merge until a human has reviewed it.

## Scope

If the request leaves the outcome or scope unclear, ask one question before editing.

Implement only what was asked. Report extra abstractions, refactors, or features you notice as suggestions.

Prefer existing packages and the standard library; get explicit approval before adding a new runtime dependency.

If an approved plan conflicts with the code or a repository requirement, pause the affected step. Cite the conflict and propose an adjustment for approval before changing the plan.

## Repository-specific guidance

Apply these files when present:

- `REVIEW.md` for testing, code quality, commit messages, and commit organization.
- `REVIEW_RUST.md` for Rust changes.
- `REVIEW_GOLANG.md` for Go changes.

## Review pass

Match review depth to the type of work:

- **Throwaway prototypes or POCs:** optimize for fast signal and skip the refactor and subagent review passes unless asked.
- **Reference-verified code** (bindings, ports, migrations): verify behavior differentially against the reference implementation or specification.
- **Core production code:** run the full verification, refactor, and independent review passes.

Verify the behavior the user asked for with the smallest relevant check. Do not run performance benchmarks concurrently with other heavy agents or builds on the same machine. Once a behavior change passes that check, run the refactoring pass below.

Before declaring a change complete, use a review subagent when available if it changes observable behavior, a public interface, or persisted data, or if it spans components that must stay compatible. See [Subagents](subagents.md) for dispatch and model selection.

In the final reply, name the checks actually run and their results in one line. Call out any material gaps or failures. If no check ran, say why.

## Refactoring pass

Run this checklist for a requested refactor or automatically after a non-prototype behavior change passes focused validation. When running after a behavior change, fix only issues introduced by the current diff and report unrelated cleanup separately. Prefer simplifications that result in net less code.

Review the diff for:

- duplicated logic introduced by the change;
- abstractions or small one-time helpers that have only one use and do not hide meaningful complexity;
- overdefensive validations already asserted upstream or resulting in acceptable downstream errors;
- redundant or low-value tests;
- unnecessary branches, state, conversions, or configuration.

There may be no worthwhile simplifications. If so, say so instead of making lateral edits.

## Large generated changes

If a proposed change would add more than approximately 500 substantial non-whitespace lines of generated code, encourage the human to seek design review through an issue before implementation.

## Pull-request organization

Separate independently reviewable preparatory work from the main change.

When dependent changes could be reviewed as separate pull requests, read [Stacked pull requests](git-workflow.md#stacked-pull-requests) before proposing a pull-request structure.
