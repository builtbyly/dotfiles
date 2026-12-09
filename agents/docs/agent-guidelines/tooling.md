# Command-Line Tooling

Use harness-native search, file-reading, and editing tools when available.

When terminal commands are appropriate, prefer:

- `rg` over `grep` for searching file contents.
- `fd` over `find` for interactive file discovery.
- `sd` over `sed` for straightforward literal or regular-expression replacements.
- `jq` for reading or transforming JSON.
- `yq` for reading or transforming YAML.

Use the standard tool when:

- the preferred tool is unavailable;
- portability is part of the task;
- the command belongs in a script intended for environments where the preferred tool is not guaranteed;
- the standard tool expresses the operation more clearly or safely.

Before relying on a non-standard command in a persistent script, verify that the repository documents it as a dependency.

## Batch Repeated Work

When no single native tool can handle a repeated operation and batching would cut tool calls, use one script that processes the items and prints a short summary. Follow [Scripting](scripting.md) for the language.

## External Services

Prefer a service's CLI over raw API calls or MCP tools that return large payloads: `gh` for GitHub, and `acli` for Jira and Confluence as [Atlassian workflow](atlassian-workflow.md) describes. Filter JSON with `jq` down to the fields the task needs before reading it.
