# Context Management

Use these rules when a task finishes, when a session grows long, after known context compaction, or when conversation drift appears.

## Session Scope

Keep one task per session.

- When the user asks for work unrelated to the current task, suggest starting it in a fresh session.
- When a task ends with decisions, open work, or other state needed in a future session, offer a handoff note.
- When the user says they are stepping away, write the handoff note before they go.

## Long Sessions and Compaction

Recommend a fresh session with a handoff note when either of these happens first:

- the harness reports context above about 200k tokens;
- the first known compaction.

After the first known compaction, also tell the user:

> Context was compacted. Monitor for drift; be explicit about decisions going forward.

Do not infer context size or compaction when the harness does not expose that information.

## Conversation Drift

Treat these as signs of drift:

- repeating decisions already made;
- losing track of completed work;
- contradicting earlier conclusions;
- repeatedly requesting information already provided.

If one of these signs causes an incorrect action, repeated question, or contradiction:

1. Pause further changes.
2. Summarize the current state, completed work, unresolved decisions, and next step.
3. Recommend continuing in a fresh session.

## Harness-Specific Behavior

- **Claude Code:** use the `handoff` skill when available.
- **Other harnesses:** provide a concise handoff summary in the conversation.
