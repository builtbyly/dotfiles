# Command-line tooling

When terminal commands are appropriate, prefer `rg` over `grep`, `fd` over `find`, `sd` over `sed`, `jq` for JSON, and `yq` for YAML. Fall back to standard tools when unavailable or when portability requires them.

Before relying on a non-standard command in a persistent script, verify that the repository documents it as a dependency.

## Structural search and rewrite

Use `rg` for text and `ast-grep` for code structure (function calls, types in signatures, imports, or multi-line patterns) to avoid matching comments and strings.

- When the harness offers an `ast-grep` skill, load it before writing a rule.
- For large, unfamiliar source files, consider `ast-grep outline <file>`, but inspect the source directly if the outline looks incomplete (the parser can miss declarations around macros).
- Prefer one `ast-grep` rewrite over per-call-site edits when the same change repeats across files, and run the formatter afterward because rewrites can reflow multi-line code.

## Batching and scripting

When no single native tool can handle a repeated operation and batching would cut tool calls, write one script that processes the items and prints a short summary.

Default to Node.js for new standalone scripts longer than 10 lines. For shorter scripts, use shell only when it is clearer than the Node.js equivalent.

## External services

Prefer a service's CLI over raw API calls or MCP tools that return large payloads: `gh` for GitHub, and `twg` for Jira and Confluence as [Atlassian workflow](atlassian-workflow.md) describes. Filter JSON with `jq` down to the fields the task needs before reading it.
