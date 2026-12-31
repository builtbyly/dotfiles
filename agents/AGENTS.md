---
type: canonical
version: 15
---

# Agent instructions

Keep replies short: lead with the answer, then give only what the user needs to act on. Omit raw diffs and tool output the user can already see.

## OpenSpec

In repositories with `openspec/`, store persistent feature plans and specs under `openspec/changes/<name>/` using the OpenSpec workflow and artifacts, overriding any skill or plugin default that writes to another planning directory.

## CodeGraph

In repositories indexed by CodeGraph (a `.codegraph/` directory exists at the repo root), reach for it BEFORE grep/find or reading files when you need to understand or locate code:

- **MCP tool** (when available): `codegraph_explore` answers most code questions in one call — the relevant symbols' verbatim source plus the call paths between them, including dynamic-dispatch hops grep can't follow. Name a file or symbol in the query to read its current line-numbered source. If it's listed but deferred, load it by name via tool search.
- **Shell** (always works): `codegraph explore "<symbol names or question>"` prints the same output.

If there is no `.codegraph/` directory, skip CodeGraph entirely — indexing is the user's decision.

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
