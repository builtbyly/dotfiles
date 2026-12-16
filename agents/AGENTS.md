---
type: canonical
version: 14
---

# Agent Instructions

Keep replies short: lead with the answer, then give only what the user needs to act on. Omit raw diffs and tool output the user can already see. Expand when asked.

In repositories with `openspec/`, store all persistent feature plans and specs as OpenSpec changes under `openspec/changes/<name>/` using the OpenSpec workflow and artifacts, overriding any skill or plugin default that writes to another planning directory.

## Task-Specific Guidance

Read a guide when its trigger applies. Resolve relative links below from the directory containing this file (default: `~/.config/agents/`).

### Session and Planning

- **Finishing a task or planning phase, a long session, context compaction, or conversation drift:** [Context management](guidelines/context-management.md).
- **Presenting a task plan:** [Planning](guidelines/planning.md).
- **Dispatching or maintaining subagents:** [Subagents](guidelines/subagents.md).

### Changes and Validation

- **Changing or reviewing code or configuration behavior:** [Changes and review](guidelines/changes-and-review.md).
- **Asked to refactor code:** also read [Refactoring](guidelines/refactoring.md).
- **Diagnosing a bug or performance regression:** [Debugging](guidelines/debugging.md).

### Git and External Services

- **Git operations, repository changes, or pull-request stacks:** [Git workflow](guidelines/git-workflow.md).
- **Committing AI-assisted work, disclosing AI assistance, or handling DCO:** [AI attribution and signoff](guidelines/ai-attribution.md).
- **Jira or Confluence operations:** [Atlassian workflow](guidelines/atlassian-workflow.md).

### Tools and Scripts

- **Using terminal tools, searching or rewriting code by its syntax, or repeating one operation across many files or items:** read [Command-line tooling](guidelines/tooling.md).
- **Writing scripts:** read [Scripting](guidelines/scripting.md).

### Writing and Specifications

- **Writing prose:** [Prose style](guidelines/prose-style.md).
- **Writing or editing technical documentation:** [Technical writing](guidelines/technical-writing.md).
- **Reporting quantitative findings:** [Quantitative writing](guidelines/quantitative-writing.md).
- **Reviewing or rewriting specifications:** [Spec review](guidelines/spec-review.md).
