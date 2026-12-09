# Refactoring

Use this checklist for a requested refactor or after a behavior change passes focused validation. In the latter case, fix only issues introduced by the current change; report unrelated cleanup separately.

Review the diff for:

- duplicated logic introduced by the change;
- abstractions that have only one use and do not hide meaningful complexity;
- names that obscure domain intent;
- unnecessary branches, state, conversions, or configuration;
- comments that compensate for unclear code.

Do not refactor unrelated code without explicit approval.

Preserve observable behavior unless the task explicitly changes it. Run the relevant validation before and after refactoring, then inspect the final diff against the original request.
