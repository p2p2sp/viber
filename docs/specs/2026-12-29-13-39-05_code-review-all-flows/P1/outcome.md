# Outcome: Code review in all three build flows

## Tasks

- T1 - Pass the level high to code-review in the Simple flow: done f8a3575
- T2 - Run code-review beside final-reviewer in the Full flow: done f315a32
- T3 - Keep code-review findings in the outcome and the register: done
- T4 - Skip the task review when tests prove the task: todo
- T5 - Have final-reviewer check the tasks that skipped review: todo
- T6 - Review the change of a Direct build before its final coder: coder
- T7 - Describe the reviews of the three flows in readme and diagram: todo

## Notes

### T2

- decision | whether the code review sees the run directory, which is part of the diff since base and holds the spec and the mockup | its line leaves out the run directory and the phases file, as the change list of final-reviewer does (R11)
- decision | which diff the code review reads | `git diff <base> HEAD`, as final-reviewer: the tasks are committed by then, and the user's own uncommitted edits stay out
- decision | what counts as a code review with no result | no readable finding in its file, unless it returned `FOUND` with 0 not nit; a file with findings is used even on `LOST`, as the report of final-reviewer is
- decision | what a resumed final review step drops of the earlier try | also its outcome notes `- final review | ...` and `- code review | ...`, besides the findings gathered; `state.findings` (the register) stays, as before

### T3

- decision | under which outcome line the code-review findings sent to the final-fix coder stand | their own `- code review | <result>:`, apart from `- final review | <result>:`; before, both stood under the latter
- decision | which `review` value the code-review findings get in `state.findings` | `final`, as those of final-reviewer: it only serves to drop repeats, and the texts differ by severity
