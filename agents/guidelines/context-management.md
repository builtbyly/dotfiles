# Context Management

Use these rules when a task or planning phase finishes, when a session grows long, after known context compaction, or when conversation drift appears.

## Session Scope

Keep one task per session.

- When the user asks for work unrelated to the current task, suggest starting it in a fresh session.
- When a task ends with decisions, open work, or other state needed in a future session, offer a handoff note.
- When the user says they are stepping away, write the handoff note before they go.

A handoff records the current state, completed work, unresolved decisions, and the next step. If no dedicated handoff mechanism is available, give the summary in the conversation.

## OpenSpec Handoff

In repositories that use OpenSpec, keep proposed behavior in `openspec/changes/<name>/specs/` and accepted behavior in `openspec/specs/`. During planning, update the named change directory, not the baseline specs or production code. For proposal review, point the reviewer at the entire change directory, including any files Git has not tracked yet.

Once a substantial proposal is approved, record the decisions, tasks, and runnable validation checks in the change artifacts. Start implementation in a fresh session pointed at the checkout that contains them. Pass the change name and checkout path, not the planning transcript. A small, well-understood change can stay in the same session.

Keep the change active through implementation and [independent review](subagents.md#independent-review). Once the implementation passes validation and is approved, sync the spec deltas into `openspec/specs/` if needed and archive the change under `openspec/changes/archive/`. Prefer doing this in the implementation PR after approval and before merge, unless the repository requires a separate follow-up.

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
