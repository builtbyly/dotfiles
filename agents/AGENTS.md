---
type: canonical
version: 15
---

# Agent instructions

Keep replies short: lead with the answer, then give only what the user needs to act on. Omit raw diffs and tool output the user can already see.

In repositories with `openspec/`, store persistent feature plans and specs under `openspec/changes/<name>/` using the OpenSpec workflow and artifacts, overriding any skill or plugin default that writes to another planning directory.

## Guides

Read a guide when its trigger applies. Resolve relative links from this file's directory (default: `~/.config/agents/`).

- **Planning, handoffs, OpenSpec lifecycle, long sessions, or compaction:** [Session and planning](guidelines/session-and-planning.md)
- **Dispatching subagents or independent reviews** (prefer `investigator`, `reviewer`, or `design-analyst` for read-only work; use `general-purpose` only when edits are needed): [Subagents](guidelines/subagents.md)
- **Editing, refactoring, or reviewing code or configuration:** [Changes and review](guidelines/changes-and-review.md)
- **Diagnosing a bug or performance regression:** [Debugging](guidelines/debugging.md)
- **Git operations, commits, DCO/AI trailers, or PR stacks:** [Git workflow](guidelines/git-workflow.md)
- **Jira or Confluence operations:** [Atlassian workflow](guidelines/atlassian-workflow.md)
- **CLI tools, structural search/rewrite (`ast-grep`), batching, or scripts:** [Tooling](guidelines/tooling.md)
- **Authoring documents, technical docs, or quantitative reports:** [Writing](guidelines/writing.md)
- **Reviewing or rewriting specifications:** [Spec review](guidelines/spec-review.md)
