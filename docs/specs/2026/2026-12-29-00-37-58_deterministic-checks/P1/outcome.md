# Outcome: Deterministic checks

## Summary

Delivered: all 20 tasks are done and the final tests pass.
- R1-R7: one command, `node --test .claude/checks/run.test.mts`, proves every check on its examples and fails only on new violations, locally, in the build and in CI.
- R8-R13: `/viber:setup` offers to install the runner and, for a GitHub remote, the workflow, and asks before replacing a copy that differs.
- R14-R19: a new `check-writer` agent writes checks under a gate. The script runs them after it, allows one correction and otherwise undoes its changes.
- R20-R27: `/viber:rules check "<description>"` adds, corrects or removes a check, and `update` and `rewrite` turn checkable rules into checks.
- R28-R31, R39: every flow runs all checks in its final test run, a coder repairs what the build broke, and `build.checks` switches off the writing of checks in builds and in `update` and `rewrite`.
- R32-R38: coder changes to checks are restored. A check broken on purpose is reported, then settled by the check-writer (Full and Simple) or left to the user with the ready command.
- R40-R43: `/viber:memory` records a lint command, and the final test run lints the changed files.
- R44-R51: Full and Simple builds keep a register of recurring problems and write a check on a recurrence, from a Simple review result in a fixed format.
- R52: the documentation and script contracts describe the new behaviour.

Not delivered: none

Spec drift:
- "A red result gives the writer one correction attempt; after a second red result the script restores the writer's files to their state before its work and notes that in the summary shown to the user." (R17): in a build, a check that was already red before the writer ran and that no outdated report names does not count against it, so the writer's work can stay although the runner is red.

Next: no task is held, skipped or unreviewed, no test fails and there is no conflict. Three Minor findings of the final review are left standing:
- `viber/agents/check-writer.md:3`: the description names only the rules and spec-implementor skills, though the simple-implementor skill sends the agent too.
- `viber/skills/simple-implementor/scripts/lib/simple-list.ts:5` (and the comment at line 30): it says the check-writer entry comes only with an outdated report, but a review finding gives it one too.
- `docs/viber-flow.svg:381`: the final-tester box omits the run of all checks and the lint, and the description on line 3 omits the check-writer.

## Tasks

- T1 - Add the runner that proves and runs every check: done 8ee1f8b
- T2 - Let setup install the runner and the CI workflow: done f8d355a
- T3 - Add the build.checks switch: done ad815dd
- T4 - Add the check mode of the rules skill: done 587597a
- T5 - Turn checkable rules into checks in update and rewrite: done 69e9fb1
- T6 - Run all checks in the final test run of every flow: done e872213
- T7 - Have the memory skill write a lint command into the root: done f598526
- T8 - Lint the changed files in the final test run: done 467e465
- T9 - Restore a coder's changes to checks in the Full flow: done 8a026ff
- T10 - Restore a coder's changes to checks in the Simple flow: done 769d5ef
- T11 - Restore a coder's changes to checks in the Direct flow: done 418858b
- T12 - Report an outdated check in the Full flow: done 0801f85
- T13 - Report an outdated check in the Simple flow: done 2493a39
- T14 - Report an outdated check in the Direct flow: done 8b5afe6
- T15 - Let the check-writer settle outdated checks in Full builds: done 492852d
- T16 - Let the check-writer settle outdated checks in Simple builds: done 7737d43
- T17 - Record recurring problems of Full builds in a register: done 17f3849
- T18 - Write a check when a problem recurs in a Full build: done 28a408b
- T19 - Give the Simple review result a fixed format: done db110d8
- T20 - Feed the register from Simple builds: done 29a3f7f

## Notes

### T1

- decision | the shape of an example in `bad` and `good` | `{ path, text }`, the same object `check(file)` gets, so a check may read the path
- decision | whether `bad` and `good` may be empty | no: each holds at least one, else nothing proves the check (D4); `known` is required too, `{}` when empty
- decision | the shape of `known` | an object of file path to number, a `\` in its paths read as `/`
- decision | what "the repository's files" are | `git ls-files --cached --others --exclude-standard`: uncommitted new files count, a tracked file matching .gitignore counts; symlinks, submodules and deleted files are left out

### T2

- decision | how to tell that the remote is on GitHub | by the host of the URL of `origin` (without one, of the first remote), no network: a host or ssh alias holding `github`, or `*.ghe.com`
- decision | what the install line offers when only one of the two is missing | the missing one alone; the workflow never without a runner, it would fail every pull request
- decision | an installed workflow that differs while the remote is not on GitHub | asked about as any other: R11.2 names no condition
- decision | how the workflow runs on a push to the default branch whatever its name | `on` takes no expression, so it listens to every branch and the job's `if` skips the others: a push to another branch shows a skipped run

### T4

- decision | the names of the script calls of the mode, `check <id>` being taken | `request <id>` before the writer, `prove <id>` after each return of it, the existing `report <id>` for the report
- decision | how the description reaches the check-writer | as `request:` in its prompt, never through the shell: a quote, `$` or backtick in it would break or run in the Bash line
- decision | a runner the writer changed | `prove` puts it back before running it, else the writer could make it pass
- decision | a runner red already before the writer, by a check the request is not about | R17 literally: one send-back, then restore; the report names the failing checks, so the user sees which one it was
- decision | the gate on a removal | none: R15 speaks of writing a check
- review | Critical by kind | DoD 1
- review | Critical by kind | DoD 1

### T5

- decision | who cuts a rule and when | the editor never cuts a checkable rule in its first pass, `turn <id>` hands the `checkable:` lines to one check-writer for all targets, `prove <id>` prints `CUT:` only for rules whose check stands, and that editor is sent back to cut them
- decision | the size limits against the text of checkable rules | `check <id>` runs after the cuts, so a line that became a check never sends an editor back
- decision | a rule that a linter rule already on, a type or an existing test catches, with checks on | it stays as text with that reason: R25 removes only what a check covers
- decision | a second red run with several candidates | R17 literally: every check of the run is put back and no rule is cut; the check-writer is told to take back alone the one it cannot fix
- review | Critical by kind | DoD 1

### T6

- decision | who decides in Simple and Direct whether the runner is installed | the coder: `TEST_RUN_GOAL` names the condition ("when that file exists"), so Simple and Direct share one literal text and `simple-run.ts` stays unchanged
- decision | the test name of a violation in a failure line | `check <id> in <path>`, one line per check and file: a judged failure is matched by its test name, so a bare id would drop a new violation in another file too

### T7

- decision | Place of the lint item in claude-md-root.md Contents | Item 7 after the CI line, traps renumbered to item 8, so items 3 and 4 that setup reads keep their numbers
- decision | Lint item with no linter in memory-root.md | No item 7 and a missing: lint line in note:, the same rule as an absent command of items 3 to 5

### T8

- decision | which changed files the linter gets | the existing ones of a kind it reads: a linter handed a `.md` or a lockfile can report false errors
- decision | how the tester tells an old lint error | it does not: it reports every error as `lint <rule> in <path>`, and the coder judges `old` through the existing `JUDGED` lines, so no script changes. Old errors therefore show in `Failures not repaired`
- decision | a finding of one rule and file holding old and introduced errors | the introduced ones are repaired first, then the rest is judged `old`; a judgement alone never gets a line for it

### T9

- decision | a dirty check neither the session record nor `FILES:` attributes to a coder (a Bash change, or a parallel edit of the user during the build) | restored like any other: R33 names two exemptions only, and a coder could otherwise change a check through Bash; the note and END name the file
- decision | which returns restore | every return of a task coder, `final-fix`, `test-fix` and `test-judge`, whatever its word; `Files` of every task of the plan count for R33.1, a held or skipped one's too
- decision | a check git refused to restore | it stays in the tree, noted and named in END, and is kept out of every commit of coder work, the commit of the files the tasks left included
- review | Critical by kind | R 1

### T10

- decision | what "the plan names explicitly" (R33.1) means in a Simple plan, where a stage has a `Files:` line only when its files were settled | the check's full path in any `Files:` line or anywhere in the plan's text; a glob, a directory or a bare file name exempts nothing. A fact that names a check only in passing exempts it too
- decision | a check git refused to restore | as in the Full flow: noted, named in END, in no commit of a coder step, the run goes on; neither restore line is a gap that ends END on `/viber:intent`
- review | Critical by kind | DoD 1

### T11

- decision | how the implementor skill hands over the checks the plan names (R33.1), Direct having no plan file | one optional argument of `done`, `checks=<paths>`, full paths joined with commas; `start` keeps its form
- decision | a dirty check neither the session record nor `FILES:` attributes to a coder | restored like any other, as in the Full and Simple flows; END names it
- decision | a check git refused to restore | as in the other flows: left in the tree, named in END, never handed to the commit skill

### T12

- decision | where a report is kept | in the optional `outdated` at the root of `state.json`: a resumed `start` begins `tasks` and `close` anew, so `build-run.ts` needed no change
- decision | which returns are read | every return of a task coder, `final-fix`, `test-fix` and `test-judge`, whatever its word; as with `JUDGED`, a `test-fix` or `test-judge` coder that returns no `DONE` still leaves `tests` `FAIL`
- decision | whether an outdated check is a gap that ends END on `/viber:intent` | no: it has its own command, the pull request hint stays

### T13

- decision | where a Simple coder reports an outdated check | in its `report:` file; a stage dispatch now carries `report:` too, from which only `OUTDATED` lines are read, never `JUDGED`
- decision | whether an outdated check is a gap that ends END on `/viber:intent` | no, as in the Full flow: the pull request hint stays
- decision | how the final test run's and the fix's coder can tell an ordered break from a mistake | their dispatches now carry `plan:`, and every coder dispatch after a report an `outdated: <ids>` line

### T14

- decision | how a report reaches `done` | the coder's `OUTDATED | <check id> | <reason>` line itself, one argument each, parsed by `withOutdated`
- decision | how the final test run's coder of a Direct build, which has no plan file, tells an ordered break from a mistake | its prompt now carries `decisions:` with what the change orders, and every prompt after a report an `outdated: <ids>` line, as in Simple

### T15

- decision | where the step stands among the writers | a step `checks` of its own after memory, rules and qa and before the extensions: the script runs the runner on each return, which must see no other writer at work
- decision | what a red result is when a check no report is about was already red (an old violation, a test left failing) | the script runs the checks once before the writer; a check red then and not reported does not count against it, else an old violation would undo every correction
- decision | a check the writer changed without a `corrected` or `removed` ruling | put back before the run, as is the runner: no change reaches the commit without its reason in the outcome
- decision | which rulings stand after the second red run | `kept` ones, which changed nothing; the others are dropped and those reports get the sentence and the command of R37
- decision | a report whose id names no check file | sends no writer, it keeps the R37 sentence

### T16

- decision | where the step stands | a step `checks` of its own after the memory and rules writers and before the extensions, as in the Full flow
- decision | whether a check-writer the user stopped is a gap | yes, as every stopped writer of the Simple flow (`stops`, END ends on `/viber:intent`); a red result undone or a check kept although violated is none
- decision | share `checksEvent` with the Full flow or hold it twice | held twice, in `simple-run.ts` and `build-close.ts` (no file of this task, bound to the Full `Ctx` and its commits); `viber/CLAUDE.simple.md` says to change both

### T17

- decision | the form of a register line and who names its fields | `- <class> | <file> | <YYYY-MM-DD> | <build>`: the writer notes `class: <class> | <file>`, the script adds the day of the last `start` and the run's key (`<change>-P<n>`)
- decision | a class the register already holds, from another build | its line stays as it is: one line per class, and the recurrence is a later task's
- decision | what stands of a writer sent for findings alone | only the register: every file it changed goes back, so no red run sends it again
- decision | whether a red result of the checks holds the register back | no: the line rests on the review, not on a check
- review | Critical by kind | Bug 1

### T18

- decision | how the writer reports a class that recurs | one more note line beside `class:`: `recurring: <class> | written | <id> | known: <n>`, `| covered | <id>` or `| refused | <reason>`
- decision | a class that recurs and an existing check already catches | `covered`: its line leaves the register and no check is written
- decision | more than 2 new checks written | the script keeps the first 2 the note names and takes the others back
- decision | a second red run with a new check and a corrected outdated one | all changes of the writer are undone, as before; the agent is told to delete a new check it cannot make green
- review | Critical by kind | DoD 1
- decision | an existing check the writer changed for a class that recurs, with no `outdated:` report on it | it is put back, its class keeps its line (`step.reverted`, new optional field in `build-state.ts`, needed over the red round); the agent is told to write a new check for the part not caught

### T19

- decision | where END and the fix step take their numbers from | still the `FOUND <n> <m>` return, so a result off the format neither hides a fix nor stops the run

### T20

- decision | how the check-writer learns the name of a Simple build, whose `spec:` is a plan file outside the repository | one more brief line `build: <change>-<P dir>`, sent by Simple only; `check-writer.md` (outside Files, two phrases) reads it, and no longer calls the findings critical only
- decision | a review that returned no numbers but left a result file | its findings count: the file is the source, whatever the return's word
- decision | share `register` and `checksEvent` with the Full flow or hold them twice | held twice, as T16 chose; `viber/CLAUDE.simple.md` says to change both

### Close

- final review | Minor | viber/agents/check-writer.md:3 | The description "Run only by the rules and spec-implementor skills." is stale: the Simple flow sends the agent too (`DISPATCH: viber:check-writer`, viber/skills/simple-implementor/scripts/lib/simple-run.ts:687). It should name the simple-implementor skill as well.
- final review | Minor | viber/skills/simple-implementor/scripts/lib/simple-list.ts:5 | The header says the check-writer has an entry "once a check is reported as outdated that it may rule on", and the comment of `listOf` (line 30) says "the check-writer rules on the reports of outdated checks". `settlesChecks` (simple-run.ts:648) now gives it an entry for a review finding too: `(ctx.state.outdated ?? []).length > 0 || findingsOf(ctx).length > 0`.
- final review | Minor | docs/viber-flow.svg:381 | The final-tester box says "Runs your build, then each Verify command of the plan, once.": it now also runs all checks when their runner is installed and lints the changed files (viber/agents/final-tester.md). The description on line 3 lists the steps of the close without the check-writer.
