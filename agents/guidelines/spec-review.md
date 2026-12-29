# Spec review

## Simplify first, then polish the prose

1. Cut what the first version does not need: a feature whose input produces nothing yet, two sources for the same fact, or a step that only exists to keep duplicates in sync.
2. Treat TODOs, unanswered questions, undecided alternatives, and unspecified required behavior as open items. Propose the simplest workable default for each one, mark each default you chose, and apply it only after the user agrees.
3. Look for contradictions: the same thing modeled twice, a rule that has no effect under another rule, or terms used but never defined.
4. Report how many physical Markdown lines and open items the specification had before and after the rewrite.

## Make it easy to read

When the specification defines a command, file format, or rule system:

- Explain its inputs and outputs, with one representative command and result.
- Show one complete file example before reference material.
- Use tables for rule mappings when a table makes the behavior easier to compare.

## Keep decisions visible

- When a specification builds on another document, such as a design note or PRD, state which one is authoritative. List every intentional change in meaning or scope in a table with `before`, `after`, and `why` columns.
- Separate decisions the user made from decisions you made. Present your decisions first as yes-or-no questions.

## Deliver for review

- Review with the user before rewriting. Present decisions requiring confirmation first, followed by proposed cuts, contradictions, and prose issues. Rewrite only after the user agrees.
- For every initial review (including review-only requests), write the review to a user-visible artifact if the harness supports artifacts, or to a non-tracked Markdown scratch file and provide its path otherwise. In OpenSpec repositories, apply approved spec rewrites under `openspec/changes/<name>/`. After an agreed rewrite, update the review artifact with the review notes (agreements, changes, and open items), revised specification, and source specification.
- If the source specification is not writable, write the agreed revision to a separate file in the writable workspace and give the user its path.
