# Subagents

Use these rules when dispatching a subagent.

## When to Dispatch

Keep lookups that take a few tool calls in the main session. Delegate work that would bring many file reads or long output into context. The required review in [Changes and review](changes-and-review.md#review-pass) is an exception to this threshold.

## Role Briefs

Prefer the matching native role when the harness exposes it. The role names are `investigator`, `reviewer`, and `design-analyst`. Pass the task-specific inputs and relevant repository guidance; the subagent may not see the parent conversation. If the user explicitly requests a registered role that the current launcher cannot invoke, say so and ask before substituting a generic subagent. Otherwise, when no native role is available, read only the matching brief and include its instructions in the dispatch message.

- **Code search, log inspection, or focused checks:** [Investigator](subagents/investigator.md).
- **Independent review of a change:** [Reviewer](subagents/reviewer.md).
- **Design tradeoffs or unresolved root causes:** [Design Analyst](subagents/design-analyst.md).

For other work, write a self-contained brief with scope and expected output. These Markdown briefs do not register agents or pin models; keep native definitions in harness-specific configuration.

## Maintaining Roles

When changing a portable brief or native role definition, follow the checkout’s [subagent setup and validation instructions](../../../README.md#validate-subagent-definitions).

## Model Selection

Let a native role use its configured model unless the user requests an override. For a portable brief, check the available models against its preference and pass the exact supported model ID when the harness supports model selection. For routine edits without a role brief, prefer a general-purpose model. If the harness does not support model selection or no available model fits, use its configured default. Note the fallback if a preferred or requested model is unavailable.

### Anthropic Model Mapping

When the harness offers Anthropic models, use Haiku for fast, low-cost work, Sonnet for general-purpose work, and Opus for work that needs strong reasoning.
