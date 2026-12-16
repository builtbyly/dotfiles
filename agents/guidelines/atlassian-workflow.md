# Atlassian Workflow

Create or modify Jira and Confluence content only when explicitly requested.

- Use the Teamwork Graph CLI, `twg`, for Atlassian operations. It needs a prior `twg login`.
- Command reference: https://developer.atlassian.com/platform/teamwork-graph/twg-cli/commands/commands-catalog/. Examples: `twg jira workitem query --jql '<JQL>'`, `twg confluence page get <id>`, and `twg context jira workitem PROJ-123` for a work item's linked context.
- Some commands are beta. Check the catalog before relying on one.
- Use the configured Atlassian MCP server if `twg` is unavailable or does not support the operation.
- If a `twg` write times out or returns an ambiguous error, check whether the change landed before retrying through either tool. If you cannot verify the result, report the uncertainty rather than retrying.
