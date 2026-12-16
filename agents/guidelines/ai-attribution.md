# AI attribution and signoff

Use these rules when committing AI-assisted work, handling DCO checks, or describing AI assistance.

## DCO signoff

Agents must not add a `Signed-off-by` trailer. A signoff is a human attestation and must be added through explicit human action.

When a commit needs a DCO signoff, tell the human to review the code. Then:

- **Unshared commit outside a published stack:** explain how the human can add the signoff, for example with `git commit --amend --signoff` for the latest commit.
- **Shared commit or [published stack](stacked-pull-requests.md#published-stacks):** ask the human to coordinate a DCO remedy with the maintainers before rewriting history.

## AI disclosure

For commits containing substantial AI assistance, add `Assisted-by: AI`. For effectively AI-generated commits, add `Generated-by: AI`.

Do not add `Co-developed-by` or name specific models or tools.

When a requested pull-request description is for a contributor known to be new to the repository, briefly state the human reviewer’s familiarity with the domain and what they reviewed or tested. Use only details they have provided. Examples:

> Assisted-by: AI  
> Unit tests are LLM generated.

> Generated-by: AI  
> I am knowledgeable in this problem domain and reviewed it carefully.

> Generated-by: AI  
> I do not know this language well, but I tested the change and confirmed that it fixed the problem.
