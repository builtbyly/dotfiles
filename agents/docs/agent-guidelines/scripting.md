# Scripting

Use Node.js for scripts longer than 10 lines. The [subagent validator](../../../scripts/validate-subagents.py) is an exception: it uses Python’s standard-library TOML parser. For scripts of 10 lines or fewer, use shell only when it is clearer than the Node.js equivalent.
