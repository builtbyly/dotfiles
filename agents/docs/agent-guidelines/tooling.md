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

## Structural Search and Rewrite

`rg` and `ast-grep` answer different questions. Use `rg` to find text. Use `ast-grep` when the question is about code structure: calls to a function, a type in a signature, an import, or code that spans lines. Structural patterns can avoid matching lookalikes in comments and strings.

- When the harness offers an ast-grep skill, load it before writing a rule.
- For a large, unfamiliar source file, consider `ast-grep outline <file>` to locate declarations and members before reading the relevant sections. If the outline looks incomplete, inspect the source directly; the parser can miss declarations, especially around macros.
- Search: `ast-grep run -l <lang> -p '<pattern>' <paths>`. In a pattern, `$NAME` matches one node and `$$$NAME` matches any number of nodes, such as a call's arguments. C++ is `-l cpp`.
- Read compact output: add `--json=compact` and filter it with `jq`, for example to file, line and matched text.
- Rewrite: add `-r '<rewrite>'` to print the diff, check it, then rerun with `-U` to apply every change. A rewrite can reflow code that spans lines, so run the formatter afterward.
- Prefer one rewrite over an edit per call site when the same change repeats across files.

## Batch Repeated Work

When no single native tool can handle a repeated operation and batching would cut tool calls, use one script that processes the items and prints a short summary. Follow [Scripting](scripting.md) for the language.

## External Services

Prefer a service's CLI over raw API calls or MCP tools that return large payloads: `gh` for GitHub, and `acli` for Jira and Confluence as [Atlassian workflow](atlassian-workflow.md) describes. Filter JSON with `jq` down to the fields the task needs before reading it.
