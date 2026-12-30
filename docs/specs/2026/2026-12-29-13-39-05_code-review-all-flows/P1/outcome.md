# Outcome: Code review in all three build flows

## Summary

Delivered:
- R1-R11: a Full build runs `code-review` at level `high` beside `final-reviewer`, one `final-fix` coder fixes the findings of both (every `code-review` finding but `nit`), and every `code-review` finding reaches the outcome, all but `nit` also the findings register.
- R12-R18: a task proven by its tests skips `task-reviewer` unless an exception applies, `final-reviewer` checks the skipped tasks, and the outcome says for each task the script decided on whether its review was skipped or why it was sent.
- R19-R25: a Direct build reviews its change with `code-review` at level `low` before the final coder, which fixes the `important` findings first; the final message reports the counts and the review file, or says there is nothing to report.
- R26: the Simple flow passes `high` to `code-review`.
- R27-R28: the review data document, the readme, the diagram, the instruction files, script headers, skills and agents describe the new behaviour (see `Next:` for the lines left inaccurate).

All 7 tasks are done and the tests pass.

Not delivered: none

Spec drift:
- "the test name of each pair stands in a test file of the task's diff and in the task's red log" (R13.2): only the changed test files that the task's `Seam` names count; a test in any other file leaves the task reviewed.
- "skips it when all changed files are documentation or data" (R20): only changed files that the session recorded or a coder reported count; any other changed file is neither reviewed nor counted for the skip.

Next:
- Standing Minor finding, `viber/CLAUDE.planner.md:28`: it says ` (no test)` is read by no script, but `build-tasks.ts` reads it; name it and the header of `build.ts` there.
- Standing Minor finding, `README.md:131`: the sources of the findings register leave out the Critical findings of `task-reviewer`, which are still kept.
- Standing Minor finding (T6), `tests/skills/implementor/scripts/lib/direct-run.test.ts:214`: the test "refused before start" proves no `DoD` clause.
- Rules note, partial: `.claude/rules/viber/windows-paths.md` is not followed by `missingProof` in `build-tasks.ts`, which reads the `Seam:` paths without turning `\` to `/`.
- `docs/review-data.md:76` still says the prompt of `final-reviewer` puts leftovers and the like out of scope (T5 left it).
- The diagram's description and its done box say the Direct flow leaves the change uncommitted, while the readme says it commits once the tests pass (T7 left it, outside R28).

## Tasks

- T1 - Pass the level high to code-review in the Simple flow: done f8a3575
- T2 - Run code-review beside final-reviewer in the Full flow: done f315a32
- T3 - Keep code-review findings in the outcome and the register: done 2d4f730
- T4 - Skip the task review when tests prove the task: done 52df5b6
- T5 - Have final-reviewer check the tasks that skipped review: done 725647a
- T6 - Review the change of a Direct build before its final coder: done 86ecee9
- T7 - Describe the reviews of the three flows in readme and diagram: done 610b27e

## Notes

### T2

- decision | whether the code review sees the run directory, which is part of the diff since base and holds the spec and the mockup | its line leaves out the run directory and the phases file, as the change list of final-reviewer does (R11)
- decision | which diff the code review reads | `git diff <base> HEAD`, as final-reviewer: the tasks are committed by then, and the user's own uncommitted edits stay out
- decision | what counts as a code review with no result | no readable finding in its file, unless it returned `FOUND` with 0 not nit; a file with findings is used even on `LOST`, as the report of final-reviewer is
- decision | what a resumed final review step drops of the earlier try | also its outcome notes `- final review | ...` and `- code review | ...`, besides the findings gathered; `state.findings` (the register) stays, as before

### T3

- decision | under which outcome line the code-review findings sent to the final-fix coder stand | their own `- code review | <result>:`, apart from `- final review | <result>:`; before, both stood under the latter
- decision | which `review` value the code-review findings get in `state.findings` | `final`, as those of final-reviewer: it only serves to drop repeats, and the texts differ by severity

### T4

- decision | which files are the test files of the task's diff (R13.2) | the test files its `Seam` names that differ from HEAD; a test in any other file leaves the task reviewed
- decision | what counts as the last `Verify` log when the coder ran it more than twice (R13.4) | the highest number; `task-coder.md` now numbers every run of a dispatch in turn, and the script removes these logs on each dispatch of the coder
- decision | whether a refused commit counts as a review with a Critical (R16) | no: only a `Critical` finding of the task's review does, read from `state.findings`, so it holds over a resumed `start` too
- decision | whether `refactor`, `shape` and `repro` tasks get the outcome line (R18) | yes, `- review | sent | TDD: none (<reason>)`: only `no-runtime` gets none

### T5

- decision | the name and form of the line for the skipped tasks | `proven: T<n>, T<m>`, after `changes:`, read from `proven` in the state; the reviewer finds a task's work by its commit subject `T<n> - <title>`
- decision | the kinds of a `final-reviewer` finding once plain bugs are left to `code-review` | `Bug` is gone, `Test` is new; a broken consumer goes under `Contract`

### T6

- decision | which files count as the build's change for the review and its skip | those that differ from HEAD and the session record or a `FILES:` value names, as `done` attributes them; a file of nobody's is neither reviewed nor counted
- decision | a file the user had changed before the build and the build changed too | reviewed and counted for the skip, named in the line as holding the user's own change, since git cannot separate the two
- decision | no changed file at all | skipped, with the same sentence
- decision | no git repository with a commit | the recorded and reported files are reviewed whole
- decision | what counts as a review with no result | `done` handed `LOST` (its return held no numbers, so the coder got no file), no file, or a file with neither a finding nor `No findings.`; an empty file is zero findings
- Minor | tests/skills/implementor/scripts/lib/direct-run.test.ts:214 | Leftover test proving no DoD clause: `it("refused before start", ...)` asserts only `run().call("review", "src/a.ts").exit, 2`, which also holds without the new code (an unknown word is refused with exit 2), and the `state === null` refusal is already proven by "refused: a call before start, a bad session id, a call of no form"

### T7

- decision | the code-review box of the Full flow and of the Direct flow is drawn with the skill badge and the node style, as a skill that runs in the build's session | the skill style of the legend, since the review is a built-in skill, not one of viber's agents
- decision | where the Full flow's code-review sits in the diagram | beside final-reviewer on the same row, both feeding one line into the final-tester box, labelled "both reviews, then the tests"
- decision | where the Direct flow's code-review sits in the diagram | its own box between the implementor box and the done box, so the path reads implementor, review, done

### Close

- final review | Minor | viber/CLAUDE.planner.md:28 | stale coupling note: "` (no test)`, read by no script" is false since `exceptionOf` reads that suffix (viber/skills/spec-implementor/scripts/lib/build-tasks.ts:69, `task.dod.findIndex((clause) => clause.endsWith(" (no test)"))`); name `build-tasks.ts` and the header of `build.ts` there
- final review | Minor | README.md:131 | the sources of the findings register now read "the critical findings of `final-reviewer` and all but the nits of `code-review` on the full path", which drops those of `task-reviewer`, still kept by build-tasks.ts:411 (`keepFindings(ctx, `T${task.num}`, found.critical)`)
- rules | notes:
  - .claude/rules/viber/windows-paths.md | partial: viber/skills/planner/scripts/lib/plan-check.ts still follows it (missingProof in viber/skills/spec-implementor/scripts/lib/build-tasks.ts reads the `Seam:` paths of a plan line without turning `\` to `/`)
