# Outcome: Deterministic checks

## Tasks

- T1 - Add the runner that proves and runs every check: done
- T2 - Let setup install the runner and the CI workflow: todo
- T3 - Add the build.checks switch: todo
- T4 - Add the check mode of the rules skill: todo
- T5 - Turn checkable rules into checks in update and rewrite: todo
- T6 - Run all checks in the final test run of every flow: todo
- T7 - Have the memory skill write a lint command into the root: todo
- T8 - Lint the changed files in the final test run: todo
- T9 - Restore a coder's changes to checks in the Full flow: todo
- T10 - Restore a coder's changes to checks in the Simple flow: todo
- T11 - Restore a coder's changes to checks in the Direct flow: todo
- T12 - Report an outdated check in the Full flow: todo
- T13 - Report an outdated check in the Simple flow: todo
- T14 - Report an outdated check in the Direct flow: todo
- T15 - Let the check-writer settle outdated checks in Full builds: todo
- T16 - Let the check-writer settle outdated checks in Simple builds: todo
- T17 - Record recurring problems of Full builds in a register: todo
- T18 - Write a check when a problem recurs in a Full build: todo
- T19 - Give the Simple review result a fixed format: todo
- T20 - Feed the register from Simple builds: todo

## Notes

### T1

- decision | the shape of an example in `bad` and `good` | `{ path, text }`, the same object `check(file)` gets, so a check may read the path
- decision | whether `bad` and `good` may be empty | no: each holds at least one, else nothing proves the check (D4); `known` is required too, `{}` when empty
- decision | the shape of `known` | an object of file path to number, a `\` in its paths read as `/`
- decision | what "the repository's files" are | `git ls-files --cached --others --exclude-standard`: uncommitted new files count, a tracked file matching .gitignore counts; symlinks, submodules and deleted files are left out
