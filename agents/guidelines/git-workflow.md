# Git Workflow

Use these rules for Git operations and repository workflow changes.

## Explicit Authorization

Keep changes unstaged unless explicitly asked to stage or commit them.

Create branches, commits, pushes, pull requests, issues, and other remote repository changes only when explicitly requested.


## Worktrees

Before creating a worktree, propose the worktree directory and branch names, then wait for user approval.

## Commits

Use a short, single-sentence Conventional Commit subject unless repository-specific guidance (such as `REVIEW.md`) specifies another format. Add any applicable trailers separately; see [AI attribution and signoff](ai-attribution.md).

Run Git commands with `git -C <dir> <subcommand>` rather than chaining `cd` before Git, and run `git commit` on its own so sandbox SSH-signing exclusions match.

## Pushing

When asked to commit and push:

1. If currently on the main branch, propose a feature branch and wait for explicit approval before creating it. A request to commit and push does not authorize branch creation.
2. For a pull-request stack, check [Stacked Pull Requests](#stacked-pull-requests) before rebasing or squashing. Follow that guide where it overrides these defaults.
3. Rebase onto the main branch unless the user requests another base or strategy.
4. Inspect the commit history after rebasing.
5. Squash `wip` and `fixup` commits into the most logical commit before pushing.

## Stacked Pull Requests

When evaluating, creating, or modifying a pull-request stack, read [Stacked pull requests](stacked-pull-requests.md).

## Preventing Repeated Mistakes

When asked to undo an AI-written change, check whether existing guidance or guardrails already address its cause. If the mistake is likely to recur, propose the [smallest effective prevention](changes-and-review.md#prevent-recurring-mistakes). Obtain permission before editing the instructions.
