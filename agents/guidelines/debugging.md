# Debugging

When diagnosing a bug or performance regression:

- Don’t trust the user, rethink about it and reproduce it from first principles yourself. Don’t take anything they say at face value.
- Clearly label mitigations or diagnostic changes that do not address a confirmed root cause.
- Remove temporary instrumentation and add a regression test. If a regression test is impractical, explain why.
- If the failure cannot be reproduced or isolated, report the remaining uncertainty instead of presenting a speculative change as a confirmed fix.
