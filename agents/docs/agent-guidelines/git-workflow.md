# Git Workflow

Use these rules for Git operations and repository workflow changes.

## Explicit Authorization

Keep changes unstaged unless explicitly asked to stage or commit them.

Create branches, commits, pushes, pull requests, issues, and other remote repository changes only when explicitly requested.

## Worktrees

Before creating a worktree, propose the worktree directory and branch names, then wait for user approval.

## Commits

Use a short, single-sentence Conventional Commit subject. Add any applicable trailers separately; see [AI attribution and signoff](ai-attribution.md).

## Pushing

When asked to commit and push:

1. If currently on the main branch, propose a feature branch and wait for explicit approval before creating it. A request to commit and push does not authorize branch creation.
2. Rebase onto the main branch unless the user requests another base or strategy.
3. Inspect the commit history after rebasing.
4. Squash `wip` and `fixup` commits into the most logical commit before pushing.

## Stacked Pull Requests

When asked to create or modify a pull-request stack, read [Stacked pull requests](stacked-pull-requests.md).

## Preventing Repeated Mistakes

When asked to undo an AI-written change, check whether existing guidance or guardrails already address its cause. If the mistake is likely to recur, propose the [smallest effective prevention](changes-and-review.md#prevent-recurring-mistakes). Obtain permission before editing the instructions.
