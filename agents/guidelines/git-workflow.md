# Git workflow

Use these rules for Git operations, commits, DCO/AI trailers, and repository workflow changes.

## Explicit authorization

Keep changes unstaged unless explicitly asked to stage or commit them.

Create branches, commits, pushes, pull requests, issues, and other remote repository changes only when explicitly requested.

## Worktrees

Before creating a worktree, propose the worktree directory and branch names, then wait for user approval.

## Commits

Use a short, single-sentence Conventional Commit subject unless repository-specific guidance (such as `REVIEW.md`) specifies another format. Add any applicable trailers separately.

When asked to split work into incremental commits, size each commit as a reviewable increment rather than tiny fragments or one mega-commit. Include benchmark results in a commit message only when relevant and already run during the work; do not run new benchmarks just to write a commit message.

Run Git commands with `git -C <dir> <subcommand>` rather than chaining `cd` before Git, and run `git commit` on its own so sandbox SSH-signing exclusions match.

## DCO signoff and AI attribution

Agents must not add a `Signed-off-by` trailer. A signoff is a human attestation and must be added through explicit human action.

When a commit needs a DCO signoff, tell the human to review the code. Then:

- **Unshared commit outside a published stack:** explain how the human can add the signoff, for example with `git commit --amend --signoff` for the latest commit.
- **Shared commit or [published stack](#published-stacks):** ask the human to coordinate a DCO remedy with the maintainers before rewriting history.

For commits containing substantial AI assistance, add `Assisted-by: AI`. For effectively AI-generated commits, add `Generated-by: AI`. Do not add `Co-developed-by` or name specific models or tools.

When a requested pull-request description is for a contributor known to be new to the repository, briefly state the human reviewer's familiarity with the domain and what they reviewed or tested. Use only details they have provided. Examples:

> Assisted-by: AI  
> Unit tests are LLM generated.

> Generated-by: AI  
> I am knowledgeable in this problem domain and reviewed it carefully.

> Generated-by: AI  
> I do not know this language well, but I tested the change and confirmed that it fixed the problem.

## Pushing

When asked to commit and push:

1. If currently on the main branch, propose a feature branch and wait for explicit approval before creating it. A request to commit and push does not authorize branch creation.
2. For a pull-request stack, check [Stacked pull requests](#stacked-pull-requests) before rebasing or squashing. Follow those rules where they override these defaults.
3. Rebase onto the main branch unless the user requests another base or strategy.
4. Inspect the commit history after rebasing.
5. Squash `wip` and `fixup` commits into the most logical commit before pushing.

## Stacked pull requests

Read this section when evaluating whether to propose a pull-request stack. Apply the operational rules below only after the user requests a stack.

### Authorization

Before choosing or installing a stacking tool, propose it and wait for approval. Identify the exact tool and verify its commands from the installed version.

### Published stacks

Treat a stack as published from the first opened pull request until every pull request in the stack has landed or closed.

Append review fixes as new commits on the branch for the affected pull request. Do not amend or squash commits reviewers have seen.

Before synchronizing dependent branches, explain which published branches may be rewritten or force-pushed and obtain approval.

Do not synchronize a published stack solely to catch up with the main branch.

### Merge-based stacks

If an existing stack preserves ancestry with merge commits, continue using that workflow until the stack lands, even if no pull request has opened yet. Append fixes as new commits and publish them with a normal push. Do not rebase or force-push the stack's branches.

The default rebase and squash steps in [Pushing](#pushing) apply to neither published stacks nor existing merge-based stacks.

## Preventing repeated mistakes

When asked to undo an AI-written change, check whether existing guidance or guardrails already address its cause. If the mistake is likely to recur, propose the smallest effective prevention (preferring a safer API, clearer boundary, or focused check over written guidance) and obtain permission before editing instructions.
