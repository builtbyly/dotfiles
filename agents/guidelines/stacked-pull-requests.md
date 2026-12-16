# Stacked Pull Requests

Read this guide when evaluating whether to propose a pull-request stack. Apply the operational rules below only after the user requests a stack.

## Authorization

Before choosing or installing a stacking tool, propose it and wait for approval. Identify the exact tool and verify its commands from the installed version.

## Published Stacks

Treat a stack as published from the first opened pull request until every pull request in the stack has landed or closed.

Append review fixes as new commits on the branch for the affected pull request. Do not amend or squash commits reviewers have seen.

Before synchronizing dependent branches, explain which published branches may be rewritten or force-pushed and obtain approval.

Do not synchronize a published stack solely to catch up with the main branch.

## Merge-Based Stacks

If an existing stack preserves ancestry with merge commits, continue using that workflow until the stack lands, even if no pull request has opened yet. Append fixes as new commits and publish them with a normal push. Do not rebase or force-push the stack’s branches.

The default rebase and squash steps in [Git workflow](git-workflow.md#pushing) apply to neither published stacks nor existing merge-based stacks.
