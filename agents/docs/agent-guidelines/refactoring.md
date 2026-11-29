# Refactoring

After a behavior-changing implementation passes focused validation, review the diff for:

- duplicated logic introduced by the change;
- abstractions that have only one use and do not hide meaningful complexity;
- names that obscure domain intent;
- unnecessary branches, state, conversions, or configuration;
- comments that compensate for unclear code;
- changes outside the requested scope.

Refactor when doing so makes the changed code simpler, more cohesive, or easier to verify. Do not refactor unrelated code without explicit approval.

Preserve observable behavior unless the task explicitly changes it. Run the relevant validation before and after refactoring, then inspect the final diff against the original request.
