# Subagents

Use these rules when dispatching a subagent.

## When to dispatch

Keep lookups that take a few tool calls in the main session. Delegate work that would bring many file reads or long output into context. The required review in [Changes and review](changes-and-review.md#review-pass) is an exception to this threshold.

## Role briefs

Prefer the matching native role when the harness exposes it. The role names are `investigator`, `reviewer`, and `design-analyst`. Pass the task-specific inputs and relevant repository guidance; the subagent may not see the parent conversation. If the user explicitly requests a registered role that the current launcher cannot invoke, say so and ask before substituting a generic subagent. Otherwise, when no native role is available, read only the matching brief and include its instructions in the dispatch message.

- **Code search, log inspection, or focused checks:** [Investigator](../subagents/investigator.md).
- **Independent review of a change:** [Reviewer](../subagents/reviewer.md).
- **Design tradeoffs or unresolved root causes:** [Design Analyst](../subagents/design-analyst.md).

These Markdown briefs do not register agents or pin models; keep native definitions in harness-specific configuration.

## Independent review

Start a fresh `reviewer` with no inherited conversation history. Review the original checkout when the scope includes uncommitted changes. For a committed review, a separate checkout at the exact revision is also valid. Pass the expected checkout or revision, review base, scope, and a pointer to the proposal or specification when applicable. Leave prior discussion and findings out of the brief.

Have the reviewer verify that it can see the expected changes before reviewing. If the checkout, revision, or review scope does not match, report the mismatch and stop. For proposal review, read the proposal and relevant baseline specifications. For implementation review, compare the diff and relevant tests against the approved specification. Read relevant untracked files directly because ordinary `git diff` omits them. Report findings without editing.

## Parallel handoffs

When orchestrating parallel worker handoffs across worktrees:

- Collect worker handoff files (leaving worktree changes unstaged) into a concise review summary for the user.
- Propose follow-up tasks for any gaps surfaced in worker reports.
- On approval, run a fresh `reviewer` pass for core code before committing incrementally.

## Model selection

Let a native role use its configured model unless the user requests an override. For a portable brief, use the harness's role mapping when available. If its model is unavailable, use the harness default and note the fallback. For routine edits without a role brief, prefer a general-purpose model.

If a model the user explicitly requested cannot be selected, explain why and ask before using a substitute.
