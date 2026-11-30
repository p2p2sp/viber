Invoke the viber:spec-implementor skill to implement this plan.

# Interim agent returns and whole test results in a build

Spec: docs/_specs/2026-11-30-16-52-30_interim-returns-test-runs/spec.md
Plan: C:/Users/dario/.claude-dario/plans/curried-seeking-minsky-of-e6e85368-009b-47aa-affb-59d046739334.md
ADR: .temp/viber/2026-11-30-16-52-30_interim-returns-test-runs/adr/20261130165910-shared-test-run-reference.md
ADR: .temp/viber/2026-11-30-16-52-30_interim-returns-test-runs/adr/20261130165910-tester-unknown-verdict.md

## Order

- Wave 1: T1, T11
- Wave 2: T2, T3, T6, T7, T10
- Wave 3: T4
- Wave 4: T5, T8
- Wave 5: T9
- Wave 6: T12

## Tasks

### T1 - Add the test-run reference for test and build commands
Delivers: An agent handed the plugin's references directory finds in `test-run.md` the rules of running a test or build command and of reading its whole result.
Covers: R7, R8, R9, R10, R11, R12, R13, R27, D6, D9, D12, D16
Files: +viber/references/test-run.md, CLAUDE.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- `viber/references/test-run.md` exists and states how a command is started and logged: the rules of R8 and R9.
- It states what an agent never does while a command runs and how a command moved to the background is waited for and stopped: the rules of R10 and R11.
- It states how the result is read and when a run is unread and run once more: the rules of R12 and R13; what follows a second unread run it leaves to the rule of the agent that reads it.
- The root `CLAUDE.md` names `viber/references/test-run.md` and its readers `final-tester`, `task-reviewer`, `task-coder` and `simple-coder` as changed together.
Verify: grep -c "exit=" viber/references/test-run.md => a count of 1 or more

### T2 - Name the references directory in the final-tester brief
Delivers: The `DISPATCH` of `final-tester` at the close step `tests` carries a `refs:` line naming the plugin's references directory.
Covers: R24, R27
Files: viber/skills/spec-implementor/scripts/lib/build-close.ts, viber/skills/spec-implementor/scripts/build.ts, tests/skills/spec-implementor/scripts/lib/build-close.test.ts, CLAUDE.md
Blocked-by: none
TDD: required
Tests: unit
Seam: closeStep(ctx) entering the close step `tests` | tests/skills/spec-implementor/scripts/lib/build-close.test.ts
Model: sonnet
DoD:
- `closeStep` at the step `tests` sends `viber:final-tester` a brief that holds `report: <work>/review/tests.md` and the line of R24 (`refs: /refs` under `fakeCtx`); a new test pins the whole brief byte for byte.
- The header of `build.ts` lists the `refs:` line in the brief of `final-tester`.
- The root `CLAUDE.md` names the `refs:` line of the `final-tester` brief, written by `lib/build-close.ts` and read by the agent, as changed together.
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-close.test.ts => every test passes

### T3 - Make final-tester judge from each command's whole log
Delivers: `final-tester` returns `VERDICT: PASS` only after reading the whole log of every command it ran, and `VERDICT: UNKNOWN` when a result stays unread.
Covers: R7, R14, R15, R16, R17, R24, D3, D5, D6
Files: viber/agents/final-tester.md
Blocked-by: T1
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- `final-tester.md` names `refs:` as a line of its prompt (R24), reads `test-run.md` in that directory and follows it for every build and test command it runs (R7).
- It names its logs and the files it may write as R15 does; the sentence `The only file you write is report:` is gone.
- It returns `VERDICT: PASS` only under the condition of R14.
- After a second unread run it acts by R16, and its return line lists exactly the four words of R16.
- Its body and its description carry `once` in the meaning of R17: a read run is never run again to get a pass, an unread run is no run; the description changes in nothing else.
Verify: grep -c "test-run.md" viber/agents/final-tester.md => a count of 1 or more

### T4 - Close the tests step on the tester word UNKNOWN
Delivers: A build whose tester returns `UNKNOWN` goes on to the writers with the tester's reason in the outcome notes and ends as not clean, `END` saying the test result could not be read.
Covers: R22, R23, R27, D3, D15
Files: viber/skills/spec-implementor/scripts/lib/build-close.ts, viber/skills/spec-implementor/scripts/build.ts, tests/skills/spec-implementor/scripts/lib/build-close.test.ts, CLAUDE.md
Blocked-by: none
TDD: required
Tests: unit
Seam: closeEvent(ctx, id, word, files) at the close step `tests`, and the `END` lines through the helper `ending(tests, phases)` of the describe `phases at the end` | tests/skills/spec-implementor/scripts/lib/build-close.test.ts
Model: sonnet
DoD:
- `closeEvent` with the word `UNKNOWN` at the step `tests` acts by R22: `close.tests` is `UNKNOWN`, the notes end with the note of R22 followed by the text of `report:`, no fix file is written, no `test-fix` coder is sent and the writers are entered; a new test pins the note byte for byte.
- `END` of a run with `tests` at `UNKNOWN` holds the sentence of R23; a new test pins it together with an outcome left without ` (built)` and `/viber:intent <outcome>` as the last line.
- The header of `build.ts` states the word `UNKNOWN` at the step `tests`, the sentence of R23 and that such a run is not clean.
- The root `CLAUDE.md` names the word `UNKNOWN` as changed together in `final-tester`, `lib/build-close.ts` and the header of `build.ts`.
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-close.test.ts => every test passes

### T5 - Pin that a second return of a close id changes nothing
Delivers: The test suite fails as soon as a second return of a close id already taken changes the state or sends anything.
Covers: R6, D2
Files: tests/skills/spec-implementor/scripts/lib/build-close.test.ts
Blocked-by: none
TDD: none (no-runtime)
Tests: unit
Seam: closeEvent(ctx, id, word, files), the same id twice after `tests.<n> PASS` | tests/skills/spec-implementor/scripts/lib/build-close.test.ts
Model: haiku
DoD:
- A new test in `build-close.test.ts` takes `tests.<n> PASS`, calls `closeEvent` once more with the same id and another word, and asserts what R6 names: the state as the first call left it, nothing sent by the second call, `tests` at `PASS`.
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-close.test.ts => every test passes, the new one among them

### T6 - Make task-reviewer run Verify by the test-run reference
Delivers: `task-reviewer` reads the whole result of a task's `Verify` and reports one it could not read as a `Minor` line that does not fail the task.
Covers: R7, R18, D4, D5
Files: viber/agents/task-reviewer.md
Blocked-by: T1
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- `task-reviewer.md` reads `test-run.md` in the directory of its `refs:` line and runs the task's `Verify` by it (R7).
- It names the log of each run as R18 does.
- After a second unread run it writes the line of R18; that line never fails the task and the other checks decide the verdict.
Verify: grep -c "test-run.md" viber/agents/task-reviewer.md => a count of 1 or more

### T7 - Make task-coder run Verify by the test-run reference
Delivers: `task-coder` reads the whole result of `Verify` and of the tests a fix names, and returns `STATUS: BLOCKED` when one stays unread.
Covers: R7, R19, D8, D11
Files: viber/agents/task-coder.md
Blocked-by: T1
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- `task-coder.md` reads `test-run.md` in the directory of its `refs:` line and runs `Verify`, and on a fix the tests the findings name, by it (R7, R19).
- It names the log of each run as R19 does.
- After a second unread run it acts by R19, under its existing rule `Verify cannot run here`.
Verify: grep -c "test-run.md" viber/agents/task-coder.md => a count of 1 or more

### T8 - Name the references directory in the simple-coder briefs
Delivers: Every `DISPATCH` of `simple-coder` that `simple.sh` prints (a stage, the full test run, the fix of the findings) carries a `refs:` line naming the plugin's references directory.
Covers: R25, R27
Files: viber/skills/simple-implementor/scripts/lib/simple-run.ts, viber/skills/simple-implementor/scripts/simple.ts, tests/skills/simple-implementor/scripts/lib/simple-run.test.ts, CLAUDE.md
Blocked-by: none
TDD: required
Tests: unit
Seam: runSimple(argv, cwd, refs, ports) | tests/skills/simple-implementor/scripts/lib/simple-run.test.ts
Model: sonnet
DoD:
- The stage block `runSimple` prints holds `refs: /refs` (its `refs` argument), also when the block is sent once more after a `BLOCKED`; each pinned expectation changed for it is marked `// Changed on purpose: ...`.
- The blocks of the full test run and of the fix of the findings hold the same line, their goal lines unchanged; the changed expectations are marked the same way.
- The header of `simple.ts` lists `refs:` among the lines of the three coder bodies.
- The root `CLAUDE.md` lists `refs:` among the body labels of the simple flow that are changed together and names `simple-coder` as a reader of the `refs:` line `lib/simple-run.ts` writes.
Verify: node --test tests/skills/simple-implementor/scripts/lib/simple-run.test.ts => every test passes

### T9 - Print the references directory at direct.sh start
Delivers: In the direct flow `direct.sh start` prints a `refs:` line after `STARTED`, and `implementor` hands that line to `simple-coder` in the prompt of every stage and of the full test run.
Covers: R26, R27, D14
Files: viber/skills/implementor/scripts/lib/direct-run.ts, viber/skills/implementor/scripts/direct.ts, tests/skills/implementor/scripts/lib/direct-run.test.ts, viber/skills/implementor/SKILL.md, CLAUDE.md
Blocked-by: none
TDD: required
Tests: unit
Seam: runDirect(argv, cwd, ports) with the references directory as a new argument, call `start` | tests/skills/implementor/scripts/lib/direct-run.test.ts
Model: sonnet
DoD:
- `runDirect` takes the references directory and `start` prints `STARTED`, then the line of R26 with that directory; the expectations of `STARTED\n` alone are changed and marked `// Changed on purpose: ...`.
- `direct.ts` resolves the references directory as `simple.ts` does, absolute, with forward slashes and no `..`, and hands it to `runDirect`; its header lists the added line of `start`.
- The `implementor` skill carries the `refs:` line `direct.sh start` printed into the prompt of every stage and of the full test run.
- The root `CLAUDE.md` names the `refs:` line of `direct.sh start` among the `direct.sh` lines changed together in `direct.ts`'s header, `lib/direct-run.ts` and the skill.
Verify: node --test tests/skills/implementor/scripts/lib/direct-run.test.ts => every test passes

### T10 - Make simple-coder run its checks by the test-run reference
Delivers: `simple-coder` reads the whole result of each check and of the full test suite, and returns `STATUS: BLOCKED` when one stays unread.
Covers: R7, R20, R21, R25, R26, D7, D11, D17
Files: viber/agents/simple-coder.md
Blocked-by: T1
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- `simple-coder.md` names `refs:` as a line of its prompt in the simple flow and the direct flow (R25, R26), reads `test-run.md` in that directory and runs its checks and the full test suite by it (R7, R20).
- It names the log of each run as R20 does, for a prompt that names `blocked:` and for one that does not.
- After a second unread run of the full test suite or of any other check it runs by the reference it returns as R21 says, the reason in `REASON:`.
Verify: grep -c "test-run.md" viber/agents/simple-coder.md => a count of 1 or more

### T11 - Handle interim returns in spec- and simple-implementor
Delivers: `spec-implementor` and `simple-implementor` take an interim return that holds a `STATUS:` or `VERDICT:` line as final, wait on one that holds neither instead of reporting `LOST`, and make one call an agent.
Covers: R1, R2, R3, R5, D1, D2, D10
Files: viber/skills/spec-implementor/SKILL.md, viber/skills/simple-implementor/SKILL.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- Each of the two skills tells an interim return by the harness note of Contracts and holds the rule of R1 for one that carries a `STATUS:` or `VERDICT:` line.
- Each holds the rule of R2: no call and a wait for one that carries neither line, `LOST` only for a return without the note.
- Each holds the rule of R3: one call an agent, a later return of that agent getting none, after `END` too.
- Each holds the rule of R5.
Verify: grep -c interim viber/skills/spec-implementor/SKILL.md viber/skills/simple-implementor/SKILL.md => each of the two files counts 1 or more

### T12 - Handle an interim return in the implementor skill
Delivers: In the direct flow `implementor` takes an interim return with a `STATUS:` line as final and waits for the agent's next return on one without it.
Covers: R4, R5, D1, D10
Files: viber/skills/implementor/SKILL.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- The `implementor` skill tells an interim return by the harness note of Contracts and holds the rule of R4 for one with a `STATUS:` line and for one without it.
- It holds the rule of R5.
Verify: grep -c interim viber/skills/implementor/SKILL.md => a count of 1 or more
