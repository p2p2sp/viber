# Every check has its own rule file

Status: superseded by docs/adr/20270101020000-checks-without-rule-files.md (2027-01-01)

A rule turned into a check used to leave the model's context, so the model learned of it only from a violation after the code was written. Every check in a host project, whether or not it came from a rule, now has its own rule file, scoped to the same files as the check and holding only the order, and the two are added, corrected and removed together. The model knows the order before it writes, and the reason stays in the check, which shows it on a violation.

Rejected: one rule file shared by the checks that cover the same files - a script verifies the match between check and rule less easily.

Consequences: the pairs live in each user's repository, so another layout later means changing them there, not only in the plugin.
