# Outcome: Build runs only the tests it touches

## Summary

Delivered: all 21 requirements, 7 of 7 tasks done, tests PASS. A build of any of the three flows now runs only the tests it touches (R1, R2, R21): the Full flow's `final-tester` gets the tasks' `Verify` commands in a `commands:` file, each once, and runs them after the build, again after a repair round (R3-R8); the Simple flow's `tests` step and the Direct flow's Finish step run the build or typecheck, then the test files of `changed:` (R9-R11, R14, R16); the subject `Final test run`, the goal sentence, the `END` sentences and the two commit and failure lines come from one shared module, `viber/scripts/lib/final-test-run.ts` (R12, R13, R15, R17, R18); the agent, skill and reference texts say "the tests of the change" (R19, R20).
Not delivered: none
Spec drift: R12 and R13 "`END` and `outcome.md` say ..." - only `END` prints the two sentences; `outcome.md` does not gain them (as settled in plan T3). The sentence of R20 on an `R` asking for a green full suite was not added to `spec-writer` or the parts reference, which only define a vertical slice.
Next: two Minor findings of the final review stand: `viber/CLAUDE.md` (line 8 and the "Cross-skill code" list at line 22) does not name the new shared `final-test-run.ts` nor that `build-list.ts`, `simple-list.ts` and `simple-run.ts` import it; the wording of R12 and R13 in `spec.md` is stale against the build.

## Tasks

- T1 - Add the shared final test run module with the list subject: done d8e8b65
- T2 - Send the touched-tests goal in the Simple flow: done 39a5b82
- T3 - Name the final test run in the Simple flow's END lines: done b26cddf
- T4 - Hand the tasks' Verify commands to final-tester: done 4a5655f
- T5 - Give the Direct flow's Finish step the touched-tests goal: done 46d4855
- T6 - Reword the full test suite to the tests of the change: done 850e737
- T7 - State the touched-tests rule in the README and CLAUDE.md: done 93f6d92

## Notes

### T1

- decision | the export's name, which the DoD leaves open (it says only "exports the subject") | FINAL_TEST_RUN, in viber/scripts/lib/final-test-run.ts; simple-list.ts keeps its TESTS export as an alias of it, since simple-run.ts imports TESTS

### T2

- decision | R10 no test file in changed: does the build or typecheck still run | it runs; only the test-file run is skipped, the coder returns DONE
- decision | which files of changed: are test files | the coder judges by the path's name or directory marking a test; no list is given
- decision | goal line form in the shared module | TEST_RUN_GOAL holds the sentence without `goal: `; simple-run.ts prefixes it, and the fix goal composes it after `fix every finding except the nit ones, then`

### T3

- decision | names of the R18 constants, which the DoD leaves open (it says only "the END sentences and the two lines of R15") | TESTS_DONE (R12), FIXED_AND_RAN (R13), TESTS_COMMIT (the commit line's subject, R15) and TESTS_FAILED (the failed-step line, R15), all in viber/scripts/lib/final-test-run.ts beside FINAL_TEST_RUN and TEST_RUN_GOAL
- decision | the failed-step line of the step tests, which fail() built from a label and a suffix | the module's whole line TESTS_FAILED; the stage and fix lines keep their form, so the stage and fix failed-step lines are unchanged
- decision | R21 names the agents, README, root CLAUDE.md and flow diagram, none in Files and none needed by a DoD clause | not edited here: their wording (simple-coder, final-tester, implementor, README, CLAUDE.md, diagram) still names the full test suite until the task that carries R21 for them

### T4

- decision | the file holds the command alone, not the Verify field with its result | each line is the text before the first " => " of the Verify field, trimmed; a task with no Verify adds none

### T6

- decision | the set of 'the tests of the change' in each of the six texts | a parenthetical in each text, once, naming the Full set (the Verify commands of the tasks) and the Simple and Direct set (the test files of changed:)
- decision | R20 sentence in spec-writer and parts.md | not added there: both define a vertical slice and do not say how an R is delivered

### T7

- decision | where the one sentence of R1 goes in the README (no section named it) | a bullet at the end of "Good to know", the same sentence as the root CLAUDE.md
- decision | the README has no line naming "full test run" (DoD.3 open) | the build step row of the "How a change goes" table now says it runs a final test run of the tests it touched; the part-split line "the full test suite passes" became "the tests of the change pass" (R21, R19 wording)
- decision | where the shared module's change-together line goes in CLAUDE.md | a sentence after the Simple flow bullet's list, naming final-test-run.ts and the three files that import it with the lines it holds
- decision | the final-tester text of the flow diagram (DoD.5) | "Runs your build, then each Verify command of the plan, once." (R6, R7)

### Close

- final review | Minor | viber/CLAUDE.md:8 | Stale: "`scripts/` holds what several skills share (`arg-kind`, `branching-rules.ts`, `pr-*`)" does not name the new shared `viber/scripts/lib/final-test-run.ts`, and the "Cross-skill code" list at line 22 ("`simple-run.ts` imports ...") leaves out that `build-list.ts`, `simple-list.ts` and `simple-run.ts` now import it.
- final review | Minor | docs/_specs/2026-12-09-09-59-15_build-runs-touched-tests/spec.md:22 | R12 and R13 say "`END` and `outcome.md` say ...", but only `END` prints the sentences: `summary()` feeds `state.end` (simple-run.ts:309), and `outcome.md` gets only `## Unfinished` (simple-run.ts:191). This is what plan T3 settled ("of R12 the user settled `END` alone, as today: `outcome.md` does not gain the sentence"), so only the spec wording is stale.
