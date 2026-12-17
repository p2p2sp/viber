Invoke the viber:spec-implementor skill to implement this plan.

# The same final test run in the Simple and Direct flows

Spec: docs/_specs/2026-12-17-13-29-02_final-run-simple-direct/spec.md
Plan: C:/Users/dariu/.claude-p2p2/plans/velvet-wandering-horizon-of-7d78ee62-896f-4832-b4d7-832f643b7343.md
ADR: .temp/viber/2026-12-17-13-29-02_final-run-simple-direct/adr/20261217133304-simple-coder-runs-final-tests.md

## Order

- Wave 1: T1
- Wave 2: T2
- Wave 3: T3
- Wave 4: T4, T5

## Tasks

### T1 - Share the Full flow's final-test parsers and sentences
Delivers: The Full flow's `END` and `outcome.md` read as before, while the code that reads the three lists and words them can be called by another flow.
Covers: R14, R15
Files: viber/scripts/lib/final-test-run.ts, viber/skills/spec-implementor/scripts/lib/build-close.ts, viber/skills/spec-implementor/scripts/lib/build-state.ts, tests/skills/spec-implementor/scripts/lib/build-close.test.ts
Blocked-by: none
TDD: none (refactor)
Tests: composite
Seam: closeEvent, closeStep, renderOutcome, judgedOf | tests/skills/spec-implementor/scripts/lib/build-close.test.ts, tests/skills/spec-implementor/scripts/lib/build-state.test.ts
Model: sonnet
DoD:
- `final-test-run.ts` exports the making of the three sentences of Contracts from the three lists, `build-close.ts` prints its own through it, and the file's header names this use (R14, R15).
- `missingOf` and `notStartedOf` of `build-close.ts` are exported, and `build-state.ts` exports the reading of `JUDGED` lines from a text and the making of the outcome's `- tests | ...` lines from the lists, both without the build's `Ctx`; `judgedOf` and `renderOutcome` use them (R15).
- `build-close.test.ts` pins the three sentences word for word, and no expectation of the two test files changes.
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-close.test.ts tests/skills/spec-implementor/scripts/lib/build-state.test.ts => every test passes

### T2 - Run the whole test list at the end of Simple and Direct
Delivers: The final test run of the Simple and Direct flows, and the end of the Simple flow's fix of the findings, run the whole list, repair only new failures and give up after 2 repair rounds a try.
Covers: R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, R13, R20, R21, D1, D2, D3, D4, D5, D10
Files: viber/scripts/lib/final-test-run.ts, viber/skills/simple-implementor/scripts/lib/simple-run.ts, viber/skills/simple-implementor/scripts/simple.ts, viber/agents/simple-coder.md, viber/skills/implementor/SKILL.md, CLAUDE.md, tests/skills/simple-implementor/scripts/lib/simple-run.test.ts, tests/skills/simple-implementor/scripts/lib/simple-writers.test.ts
Blocked-by: none
TDD: required
Tests: composite
Seam: runSimple | tests/skills/simple-implementor/scripts/lib/simple-run.test.ts, tests/skills/simple-implementor/scripts/lib/simple-writers.test.ts
Model: sonnet
DoD:
- The `tests` dispatch carries the goal of the whole list of R1 (R1.1), and the `fix` dispatch carries the same goal after the fix of the findings (R1.2).
- The `tests` and `fix` dispatches, second tries included, carry `base:` (the commit the run started from) and `before:` (a file with one path a line, the files that differed from HEAD at `start`); a stage dispatch carries neither.
- The goal and the `END` sentences after the final test run and after the fix state the new scope (R20.1), and the tests that asserted the old texts assert the new ones (R20.13).
- The header of `final-test-run.ts` states the scope of all three flows in the one sentence of R21, holding the words `the integration tests of unchanged modules` and fit for an agent text and the README too (no test)
- The rule for this goal in `simple-coder.md`, and its description, hold the whole list with R2, R3, R5 and R6, a changed test file on its own only for R4.1 and R4.2, and the rest of the list run on R12 and R13; the old rule is gone (R20.7) (no test)
- The same rule holds the repair rounds of R7, counted anew in each dispatch (R8), and `BLOCKED` on a new failure left after the last one (R9) (no test)
- The same rule judges a failed test as old (R10.1), parallel (R10.2) or unstable (R10.3) from `base:`, `before:` and `changed:`, in doubt as new (R11); with no `base:`, a commit made after the `before:` file was written is another session's (no test)
- The rule of `simple-coder.md` on an unread run names every command of the list and keeps its outcome (D10) (no test)
- Step 1 of Finish in the implementor skill gives its coder the goal of `final-test-run.ts` word for word (R1.3, R20.9) and `before:` with the path of the Direct run's `state.json`, on the second try too (no test)
- The contract header of `simple.ts` states the new goal, the two labels and the new sentences (R20.12), and the label lists of the root `CLAUDE.md` name `base:` and `before:` (no test)
Verify: node --test tests/skills/simple-implementor/scripts/lib/simple-run.test.ts tests/skills/simple-implementor/scripts/lib/simple-writers.test.ts => every test passes

### T3 - List the final test run's results in the Simple flow
Delivers: A Simple run ends with the missing commands, the integration tests that did not run and the failures not repaired, in `END` and in `outcome.md`, however the run ended.
Covers: R14, R15, R17, R18, R19, D7, D8
Files: +viber/skills/simple-implementor/scripts/lib/simple-report.ts, viber/skills/simple-implementor/scripts/lib/simple-run.ts, viber/skills/simple-implementor/scripts/lib/simple-state.ts, viber/skills/simple-implementor/scripts/simple.ts, viber/agents/simple-coder.md, CLAUDE.md, +tests/skills/simple-implementor/scripts/lib/simple-report.test.ts, tests/skills/simple-implementor/scripts/lib/simple-run.test.ts
Blocked-by: T1, T2
TDD: required
Tests: composite
Seam: runSimple, the report reader of simple-report.ts | tests/skills/simple-implementor/scripts/lib/simple-run.test.ts, tests/skills/simple-implementor/scripts/lib/simple-report.test.ts
Model: sonnet
DoD:
- The report reader gives the three lists of R14 from a text of `- Missing | unit|integration | <reason>`, `- Not started | <module or command> | <reason>` and `JUDGED | <test> | old|parallel|unstable | <reason>` lines, every other line ignored.
- Merging a later report takes its missing commands and integration tests not run, empty ones included, in place of the earlier ones (R17), and adds its judged failures to the earlier ones, a test judged in several runs listed once, under another reason or kind too.
- A dispatch that wrote no report leaves every list as it was.
- Each `tests` and `fix` dispatch carries `report:` with a file of its own, a stage dispatch none; the script reads it on every return of that dispatch, whatever its word, and gathers the failures of both tries (R18.1) and of the final test run and the fix (R18.2).
- `END` prints the sentences of Contracts for the lists that hold something after a finished run (R19.1), after two `BLOCKED` of the final test run or of the fix (R19.2) and after the user stopped either (R19.3); a run closed at an earlier stage prints none.
- `outcome.md` holds the same three lists in its `## Notes` in each of those cases, the integration tests not run and the failures not repaired as the Full flow's `- tests | ...` lines (R15).
- A run with lists still gets ` (built)` and the pull request hint by the rules it has today.
- A state saved without the new fields goes on as one with empty lists.
- `simple-coder.md`: with `report:`, the coder writes that file after every run of the list, with empty lists too, its `Missing` and `Not started` lines those of the last run, its `JUDGED` lines those of all runs (no test)
- The contract header of `simple.ts` states the label, the three line forms, the sentences and the outcome lines; the change-together lists of the root `CLAUDE.md` name them and every file that imports `final-test-run.ts` (no test)
Verify: node --test tests/skills/simple-implementor/scripts/lib/simple-report.test.ts tests/skills/simple-implementor/scripts/lib/simple-run.test.ts => every test passes

### T4 - Tell the Direct flow's user the final test run's results
Delivers: After a Direct build the user reads, in the conversation's language, which commands are missing, which integration tests did not run and which failures were not repaired.
Covers: R16, R17, R18, R19, D6
Files: viber/agents/simple-coder.md, viber/skills/implementor/SKILL.md
Blocked-by: T2, T3
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- `simple-coder.md`: on the goal of the final test run with no `report:`, the coder puts the `Missing`, `Not started` and `JUDGED` lines into its return, on `DONE` and on `BLOCKED`, in the form and from the runs its `report:` rule sets; its return block names them (R16).
- The implementor skill names these lines among what a coder of the final test run returns.
- Step 3 of Finish tells the user the three lists in the conversation's language: the first two from the last return whose coder ran the list (R17), the failures not repaired from both tries, each once (R18.1).
- The same step holds after a finished build (R19.1), after two `BLOCKED` (R19.2) and after the user stopped the run, then with what the returns so far gave (R19.3).
Verify: git grep -nE "Missing|Not started|JUDGED" -- viber/skills/implementor/SKILL.md viber/agents/simple-coder.md => both files name all three lines

### T5 - State one test scope for all three flows in every text
Delivers: Every agent, reference and document that speaks of the tests at the end of a build says the same thing about all three flows.
Covers: R20, R21, D9
Files: viber/agents/plan-writer.md, viber/agents/plan-reviewer.md, viber/agents/spec-writer.md, viber/agents/task-coder.md, viber/agents/task-reviewer.md, viber/skills/intent/references/parts.md, README.md, CLAUDE.md
Blocked-by: T2
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- The scope sentence in the header of `final-test-run.ts` (R21) stands word for word, on one line, in `plan-writer.md` (R20.2), `plan-reviewer.md` (R20.3), `spec-writer.md` (R20.4), `task-coder.md` (R20.5), `task-reviewer.md` (R20.6), `parts.md` (R20.8) and `README.md` (R20.10), in place of the old scope; the rule each agent or reference text draws from the scope stays and fits it.
- The root `CLAUDE.md` carries the same sentence in its line on the tests of the flows, and its Simple and Direct flow bullets state nothing of the old scope (R20.11).
- None of these files still says that the Simple or Direct flow runs only the test files of `changed:` or leaves all other tests to CI.
Verify: git grep -lF "the integration tests of unchanged modules" -- viber/agents/plan-writer.md viber/agents/plan-reviewer.md viber/agents/spec-writer.md viber/agents/task-coder.md viber/agents/task-reviewer.md viber/skills/intent/references/parts.md README.md CLAUDE.md => all 8 files are listed
