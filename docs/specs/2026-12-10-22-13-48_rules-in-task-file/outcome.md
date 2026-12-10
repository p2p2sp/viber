# Outcome: Rules in the task file

## Summary

Delivered: R1 and R2 - the task file now ends with `## Testing strategy` when `Files` names a test file of the `Seam`, and with `## Integration tests` when `Tests` is `integration`, each holding the whole reference text. R3, R3.1, R3.2 - a fix file with no task (final review, a round of the final tests) gets both texts when a finding has the kind `Test`. R4 - a task with a `UI:` line gets `## UI references`: the full path of each named reference, its index line and one sentence to read each file whole. R5, R5.1, R5.2 - `task-coder` and `task-reviewer` no longer carry conditional read instructions for these files and take the rules from those sections. `build.sh start` refuses with `cannot read the plugin reference <path>` when a rule file is missing. All 7 tasks done, tests PASS.
Not delivered: none
Spec drift: none
Next: four Minor findings of the final review stand, none fixed: (1) `CLAUDE.md:42` is stale, since the script now writes the full UI reference paths into the task file and `lib/build-cut.ts` reads the index line format; (2) `task-coder.md:22` and `task-reviewer.md:22,24,25` cite this spec's ids (R1, R2, R4) that mean something else in the spec of the task being built; (3) `viber/references/testing-strategy.md:8` says "beside this file", which names no file once the text is pasted into a task or fix file; (4) the comment at `build-run.ts:147` says the rule texts are read before any write, but the plan copy is written at line 120 first. One Minor of T3 also stands: the test at `build-cut.test.ts:81` checks T2's exports and proves no `DoD` clause of T3. The memory writer's suggested edit for the root `CLAUDE.md` was not applied. Phases P2, P3 and P4 are not built: start the next one from `/viber:intent` on this outcome.

## Tasks

- T1 - Export the Seam test-file reading of plan-check: done b55346d
- T2 - Hand the plugin's rule files to the task cut: done 2e05119
- T3 - Append the testing strategy to the task file: done eb3d857
- T4 - Append the integration tests rules to the task file: done 5321aed
- T5 - Append the UI references to the task file: done 0261b95
- T6 - Append the testing rules to a fix file with a Test finding: done 4211b3f
- T7 - Take the rules from the task file in coder and reviewer: done d9fda62

## Notes

### T2

- conflict | tests/skills/spec-implementor/scripts/lib/build-cut.test.ts | in Files of T3, left out of the commit of T2
- decision | the names of the exported paths, the shape of the rule texts argument | TESTING_STRATEGY, INTEGRATION_TESTS and UI_REFERENCES exported from build-cut.ts; cutTask takes one last argument, an object of type Rules with testing, integration, uiDir and uiIndex
- decision | the task files of this task (Delivers says they stay as they are, R1, R2 and R4 append sections to them) | this task only hands the texts through: cutTask accepts them and writes the same task file as before; the appends are left to the tasks that build R1, R2 and R4
- decision | a plugin reference that cannot be read on start | start reads the three texts before any write and refuses with `build.sh: cannot read the plugin reference <path>`, so no task file is written from missing rules
- decision | the plugin root of the exported paths | resolved from import.meta.dirname as <plugin>/skills/spec-implementor/scripts/lib, with backslashes turned to / (the plugin holds the script, whatever installed copy runs)

### T3

- decision | where the section sits and how Files entries are compared | last of the task file, after Built before; a Files entry has its leading + and ./ cut and must equal a Seam test file exactly (a - entry is no test file named); the text is written whole with its trailing newlines folded into the file's one
- Minor | tests/skills/spec-implementor/scripts/lib/build-cut.test.ts:81 | Leftover: the test "exports the plugin's rule paths, each with / as its only separator" checks T2's exported `TESTING_STRATEGY`, `INTEGRATION_TESTS` and `UI_REFERENCES` and proves no `DoD` clause of T3.

### T5

- decision | the layout of a name in `## UI references` | one sentence, then per name a blank line, the path `<uiDir>/<name>.md`, and the matching index line verbatim (none written when the index lacks the name)

### T6

- decision | the layout of the two contents in a fix file and the source of the findings in the repair-coder note | after the findings, a blank line then `## Testing strategy` and `## Integration tests`, each with its reference text whole (a reference the fs port cannot read is left out); the `test-fix` note lists the Critical findings read back from the fix file, never its other lines

### T7

- decision | How the coder's prompt names the rule sections, since the coder does not see the spec | Names the task file's sections by heading with their spec id (`## Testing strategy` R1, `## Integration tests` R2, `## UI references` R4) and the fix file's rules by R3, in one Input bullet that applies to a build and a fix alike; the Build bullets point at that bullet.

### Close

- final review | Minor | CLAUDE.md:42 | Stale: "`task-coder` and `task-reviewer` read them at `${CLAUDE_PLUGIN_ROOT}/skills/ui-designer/references/`, on a task whose file carries `UI:`: no brief names the directory." The script now writes each full path into the task file (`viber/skills/spec-implementor/scripts/lib/build-cut.ts:25` `export const UI_REFERENCES = ...`, line 106 `out.push("", `${rules.uiDir}/${name}.md`, ...index.filter((line) => line.startsWith(`- \`${name}\` - `)))`), and the format of an index line of `references/index.md` is now read by `lib/build-cut.ts`, which the change-together list of that line does not name.
- final review | Minor | viber/agents/task-coder.md:22 | The prompt cites this spec's ids: "the sections `## Testing strategy` (R1), `## Integration tests` (R2) and `## UI references` (R4) of `task:` ... the integration tests rules (R3)"; the same in viber/agents/task-reviewer.md:22 "(R4)", :24 "(R1)", :25 "R2". At run time the agent reads them against the `R` ids of its own task's spec, which mean something else.
- final review | Minor | viber/references/testing-strategy.md:8 | "Before writing or editing one, read `integration-tests.md` beside this file." This text is now pasted whole into a task file (`build-cut.ts:99`) and a fix file (`build-close.ts:134`), where "beside this file" names no file of the plugin.
- final review | Minor | viber/skills/spec-implementor/scripts/lib/build-run.ts:147 | The new comment "The plugin's rule texts are read before any write" is false: line 120 `if (starting && planPath !== copy && !fs.writeText(copy, landed))` writes the plan copy before the rule texts are read at line 149.
- memory | suggested for the root CLAUDE.md:
  - "`task-coder` and `task-reviewer` read them at `${CLAUDE_PLUGIN_ROOT}/skills/ui-designer/references/`, on a task whose file carries `UI:`: no brief names the directory." -> the script writes `## UI references` into the task file (full path and index line per name, `lib/build-cut.ts`); `task-coder` and `task-reviewer` read the files it lists, and the format of an index line of `references/index.md` is read by that script.

## Phases

Shared facts:

- The change narrows the per-task review of the Full flow (`spec-implementor`) and replaces the review of the logic by three things: the rules delivered into the task file, a plan that names the tests, and checks of the script after the coder. The planning reviewers (`spec-reviewer`, `plan-reviewer`, `simple-reviewer`) stay and hold the plan harder.
- Data, both profiles, 10 November to 10 December: 131 builds, 1803 reviewed tasks, the first review ends `FAIL` on 13.1% of them; of 389 blocking findings 54% are test hygiene, 27% a test that cannot fail, 10% a defect of production code, 8% bookkeeping; each of the 15 production defects whose report line could be matched broke a criterion already written (8 a `DoD` clause, 4 the UI check, 3 an `R`).
- A coder fixes what it is told exactly: after a `FAIL` the second review passed in 230 of 258 cases.
- Unchanged in every phase: the Simple flow, the Direct flow, the coder's effort, the strongest model on every attempt after the first.
- Out of scope in every phase: the script never runs `Verify` itself and never reverts code to rerun a test; the coder gets no instruction to check its own work; the UI reviewer never invokes the whole `viber:ui-designer` skill.
- Assumed, not verified: a `Verify` that passes always ends its log with `exit=0`; the name of a failing test stands in the red log of every test runner in use as the plan wrote it; about 40% of the tasks carry `UI:` or a mockup and about 14% carry `UI:` and `TDD: required`; coding more tasks on the strongest model most likely raises the cost of a build above what the narrower review saves, no amount was computed.

### P1 - Rules in the task file (built)

- The script appends `## Testing strategy` with the whole content of `testing-strategy.md` to the task file when `Files` names a test file of `Seam`.
- The script appends `## Integration tests` with the whole content of `integration-tests.md` to the task file when `Tests` is `integration`.
- The script appends both contents to the fix file of a fix with no task when a finding in it has the kind `Test`.
- For a task with a `UI:` line the script appends `## UI references`: for each name on the line the full path of its reference file and its line of `references/index.md`, and one sentence to read each file whole before building, fixing and reviewing.
- The conditional read instructions for these files leave `task-coder` and `task-reviewer`.
- Decision (user): strategy and integration rules as content, not as a read. Rejected: an unconditional read order in each prompt, because a read stays the agent's choice and the measured reads were skipped.
- Decision (user): design references as paths with index lines, not as content. Rejected: the whole content of each named reference, up to about 30 KB, because the user did not want that many lines pasted.
- Left out: the task reviewer runs on the same tasks as today with all its checks; `final-reviewer` is unchanged.
- Must keep working: every section the task file holds today, the Simple and Direct flows.

### P2 - Criteria and test names in the plan

- An `R` that carries a decision in the logic gives, as sub-items `R<n>.<k>`, the boundary values and the result of each case; `spec-writer` writes them and `spec-reviewer` reports an `R` without them.
- A `DoD` clause of a `TDD: required` task that does not end in ` (no test)` states the input or the state and the expected result with concrete values.
- A case gets a clause of its own only where it flips the outcome of the decision; the other variants of one input stand as values in one clause.
- Such a clause ends in ` | test: <test name>`; one proven only by an integration test ends in ` | test: <test name> (integration)`. Several clauses may name the same test; an integration test is one scenario per path, named by every clause of that path.
- `plan.sh check` requires every clause of a `TDD: required` task to end in ` (no test)` or in that field.
- The section `## Never alone` leaves `plan-reviewer`: a wrong ` (no test)` mark or a wrong test layer fails a plan alone.
- The coder writes exactly the tests the clauses name and no `PROOF` line for them.
- Decision (user): the plan names the tests. Rejected: the coder names them after the fact in `PROOF | DoD.<k> | <test name>` lines, because the violations found were settled already in the plan, where the plan reviewer catches them at the lowest cost.
- Decision (user): the spec carries the concrete values. Rejected: the spec unchanged, with `plan-reviewer` writing `Fix: OPEN: <question>` for a missing value.
- Decision (user): not one test per clause. Reason: `testing-strategy.md` puts the variants of one input into one parameterised test and one integration scenario on one path.

### P3 - Checks of the script after the coder

- On every task, with a reviewer or without: each named unit or composite test stands in the red log and that log has a non-zero `exit=`; a clause marked ` (integration)` is checked by `Verify` only.
- On every task: the last `Verify` log of the coder ends in `exit=0`.
- On every task: each `Files` entry without `+` and `-` has a change in the diff.
- A miss goes back to the coder as a `Critical` finding in the fix rounds that exist (at most 2), then the task is held as today.
- A line `PROOF | DoD.<k> | none | <reason>` in the coder's notes stands in for the red log entry of that clause and is copied into `outcome.md` under `### T<n>`.
- Sending a proof back leaves the line `- proof | sent back | DoD.<k>, ...` in `outcome.md` under `### T<n>`.
- The task reviewer loses its Red check.
- A clause without the field ` | test:` (a plan landed before the change) is not checked against the red log; the `Verify` and `Files` checks apply always.
- Decision (user): no refusal of an old plan and no review fallback for it. Rejected: giving a `TDD: required` task without any ` | test:` field the task reviewer as today; and refusing such a plan at `build.sh start`. Reason: only plans in flight are affected, a plan is built right after it is accepted.
- Decision (user): the script reads the coder's logs. Left out: the script running `Verify` itself.

### P4 - UI reviewer and a wider final review

- `task-reviewer` is renamed `ui-reviewer` and keeps only the Mockup and UI checks; it does not run `Verify`. It reads only the references the `UI:` line names, as today; the mockup and the project's design system override them.
- It runs only on a task with a `UI:` line or a `## Mockup` section; every other task is committed with no per-task review.
- `final-reviewer` reads `testing-strategy.md` and `integration-tests.md` unconditionally, right after the spec and the plan, and checks the hygiene of the tests on the test files the build changed, as `Critical`.
- For every task of the build, the UI ones too, `final-reviewer` reads the task file and the diff of its commit and checks: each `DoD` clause is made true by the code, Must not change, Contracts, Decisions, Out of scope, a bug giving a wrong result, leftovers.
- `final-reviewer` judges every `PROOF | DoD.<k> | none | <reason>` line: `Critical` when the clause carries a decision in the logic and no test fails without the code.
- The model of a first attempt: the strongest for `Hard:` and for every `TDD: required` task; the middle one for a task with `UI:` that is not `TDD: required` and for `none (refactor)` and `none (repro)`; the cheapest for `none (no-runtime)` and `none (shape)` without `UI:`.
- `docs/review-data.md` is rewritten: the open decision closed with the numbers of the history, and a rule to compare after 10 builds against the baseline: final review `FAIL` in 25 of 128 builds, final tests `FAIL` in 23 of 85 runs, the number of `Test` findings of the final review per build, the share of UI coders that opened the named references (about 50%). If that share does not rise, the whole content of the UI references goes into the task file.
- Decision (user): the per-task reviewer is narrowed to UI, not removed. Rejected: removing it and letting `final-reviewer` check Mockup and UI once per build, because 8 of the 15 real defects of the last two weeks were in UI tasks and a script cannot prove fidelity to a mockup.
- Decision (user): the contrast script of `ui-designer` is not added to the reviewer. Reason: none of the 8 UI defects found was about contrast.
- Decision (user): the strongest model for every `TDD: required` task. The data does not show that it fails less: 7 `FAIL` on 53 first attempts against 13.8%, on harder tasks.
