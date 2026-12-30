# Code review in all three build flows of viber

Every build flow looks for bugs through the built-in `code-review` skill; viber's own reviewers check conformity with the plan and the spec.

## Goal

The maintainer and users of the viber plugin get an uneven search for bugs from its three build flows: Simple runs the built-in `code-review` skill, Full runs only viber's own `task-reviewer` and `final-reviewer`, Direct has no review at all. Whether a bug is looked for by `code-review` therefore depends on the flow chosen. Every flow should look for bugs the same way, with viber's own review kept where it checks conformity with the plan and the spec.

## Requirements

- R1: The final review step of the Full flow starts `final-reviewer` and the built-in `code-review` skill at once and goes on only when both have returned. [CHANGED - was: the step sends only `viber:final-reviewer`]
- R2: In the Full flow `code-review` runs at level `high` over the whole diff since the build's base commit.
- R3: The findings to fix of both reviews go into one fix file and to one `final-fix` coder; the final test run comes after it and so also covers the fixes.
- R4: In the Full flow every `code-review` finding except `nit` is fixed, `pre_existing` included.
- R5: A review of the final review step that gives no result leaves a note in the outcome and gets no second try, and the findings of the other review still go to the fix.
  - R5.1: `final-reviewer`
  - R5.2: `code-review`
- R6: When the user stops `final-reviewer`, the findings of `code-review` are kept and still go to the fix.
- R7: The user cannot stop `code-review` in the Full flow, as in the Simple flow, whose skill answers `Nothing stopped.`
- R8: Neither of the two reviews of R1 runs when the build has a task in one of these states.
  - R8.1: held
  - R8.2: skipped
- R9: In addition to the Critical findings it already keeps for the findings register, the Full flow keeps the `code-review` findings other than `nit`, as the Simple flow keeps them, with the text `- <severity> | <file> | <problem>`. [CHANGED - was: Full keeps only Critical findings, counting only five-field `- Critical |` lines]
- R10: The outcome of a Full build holds every `code-review` finding, `nit` included, each with whether it was fixed.
- R11: In the Full flow `code-review` gets neither the spec nor the mockup.
- R12: In the Full flow the coder records in the task's notes file a pair `DoD.<k> -> <test name>` for each `DoD` clause proven by a test.
- R13: The script skips `task-reviewer` for a task when all of these proofs hold and R15 does not apply. [CHANGED - was: every task but `TDD: none (no-runtime)` is reviewed]
  - R13.1: every `DoD` clause not ending in ` (no test)` has a pair of R12
  - R13.2: the test name of each pair stands whole in a test file of the task's diff, and the task's red log reports that test as failed and never as passed; a log the script cannot read so is no proof [CHANGED after the build's code review - was: the name stands in the red log]
  - R13.3: that red log ends with an `exit=` code other than 0
  - R13.4: the last `Verify` log of the coder ends with `exit=0`
  - R13.5: the task's `Verify` declares the result `all tests pass` [ADDED after the build's code review]
- R14: A task with any proof of R13 missing is reviewed as today, a `TDD: optional` task with no red log included.
- R15: A task is reviewed despite full proof when it has at least one of these.
  - R15.1: a `UI:` line
  - R15.2: a `Hard:` line
  - R15.3: a `## Mockup` section
  - R15.4: a `## Contracts` section
  - R15.5: `Tests: integration`
  - R15.6: a `DoD` clause ending in ` (no test)`
- R16: A task whose review found a `Critical` always goes back to `task-reviewer` after the fix, also with full proof.
- R17: `final-reviewer` gets the list of the tasks whose review was skipped by the proof, and checks these points for those tasks only. [CHANGED - was: its prompt puts out of scope what a task's review gates]
  - R17.1: leftovers
  - R17.2: `Out of scope`
  - R17.3: `Must not change`
  - R17.4: `Decisions`
  - R17.5: the quality of the tests
- R18: The outcome gets one line for each task the script decides on; a `TDD: none (no-runtime)` task gets none, since the script does not decide on it.
  - R18.1: review skipped: `- review | skipped, proven`
  - R18.2: review sent: `- review | sent | <the missing proof or the exception>`
- R19: In the Direct flow, after the last stage returned `DONE` and before the final coder, `code-review` runs at level `low` on the change of the build. [CHANGED - was: there is no review]
- R20: The Direct flow's script decides whether the review of R19 runs, and skips it when all changed files are documentation or data: `.md`, `.txt`, `.json`, `.yml`, `.yaml`, `.toml`, `.csv`, `.svg` or images.
- R21: The final coder of the Direct flow fixes the `important` findings first, then runs the build, tests and lint as today.
- R22: When a stage returned `BLOCKED` twice, the Direct flow runs no review, as today it runs no final test run.
- R23: When `code-review` gives no result, the Direct flow goes on to the final coder.
- R24: The final message of the Direct flow gives the number of findings, how many of them are `important`, and the path of the review file.
- R25: Without findings to report from a review, the final message of the Direct flow has a sentence saying so in place of the content of R24.
  - R25.1: the review was skipped
  - R25.2: the review gave no result
- R26: The Simple flow passes the level `high` to `code-review` explicitly. [CHANGED - was: it passes no level, so `code-review` reuses the level the user typed last]
- R27: The review data document records the decision made, with the total and the `DoD`, `Test`, `Verify` group count of D7, and the new open question: how many tasks are skipped, and for what reason the others are not.
- R28: Each place that describes today's behaviour describes the new one.
  - R28.1: the readme
  - R28.2: the flow diagram, its description included
  - R28.3: the plugin's instruction files for the Full and the Simple build
  - R28.4: the headers of the three flows' entry scripts
  - R28.5: the skills `spec-implementor`, `implementor` and `intent` (its `Build now` option)
  - R28.6: the agents `task-coder`, `task-reviewer`, `final-reviewer` and `simple-coder`

## Out of scope

- The review of the Simple flow beyond its level (R26): everything else stays, the fix of all findings but `nit` included.
- `TDD: none (...)` tasks: `no-runtime` is not reviewed; `refactor`, `shape` and `repro` are reviewed.
- The findings register in the Direct flow: Direct writes nothing to it, as today.
- A configuration key for the review level (D10).

## Must not change

- The `Critical` findings of `final-reviewer` are fixed.
- A Full build with no change goes from the final review step straight on to the tests.
- The user can stop `final-reviewer`: its report is ignored and the outcome gets the note `- final review | stopped by the user`.
- A `final-reviewer` with no report gives the note `- final review | returned no report`.
- The second review round of a task rechecks the findings of the round before.
- The outcome notes `- review | Critical by kind | ...` and `- review | returned FAIL with no finding a coder can act on` stay.
- An interrupted Full build resumes from its saved state, also after a plugin update.
- No user decides during a build.
- An implementor skill never reads the review file: files travel by path.
- In the Direct flow the session never reads a project file and never runs git.

## Decisions

- D1: One coder fixes the findings of both reviews (R3), because two coders at once would edit the same files.
- D2: The user decided that everything but `nit` is fixed (R4), as Simple already does. Rejected: fixing only `important` and noting `pre_existing`.
- D3: Each of the two reviews counts on its own (R5). Rejected: one retry of `code-review`.
- D4: `code-review` stays unstoppable (R7). Rejected: making it stoppable.
- D5: The findings go to the register too (R9). Rejected: findings in the outcome only.
- D6: `code-review` works without the spec and the mockup (R11), because tasks with a mockup always keep `task-reviewer`.
- D7: Tasks proven by their tests skip `task-reviewer` (R13). Of 454 Critical findings of `task-reviewer` counted by kind (in the outcome files and in the analysis of 2026-12-10), 349 are of the kinds `DoD`, `Test` and `Verify` (Test 205, DoD 137, Verify 7); the rest are Bug 41, UI 35, R 27, D 1, Leftover 1. The kind `Test` also holds test quality (duplicates, wrong layer, badly built integration tests), which a script cannot prove. Rejected: skipping nothing and only narrowing `task-reviewer`.
- D8: The coder of a `TDD: optional` task keeps the choice of writing tests first or after (R14). Rejected: making the red log mandatory there too, because the coder loses the choice of order.
- D9: The exceptions of R15 hold despite the proof, because a test shows neither conformity with a mockup nor a badly built integration test. Rejected: only `UI:`, `Hard:` and `## Mockup`; no exceptions.
- D10: The levels (R2, R19, R26) are constants in the scripts, with no configuration key. Rejected: `medium` in Simple or in both Simple and Full.
- D11: `final-reviewer` takes over the checks of R17 for the skipped tasks only, and plain bugs are left to `code-review`. Rejected: checking these points for every task; nobody taking them over.
- D12: The outcome names the reason for sent tasks too (R18). Rejected: a line for skipped tasks only.
- D13: Only a change made up wholly of documentation or data skips the Direct review (R20), so configuration files of the listed types count as data. Rejected: reviewing also when only configuration files changed.
- D14: The Direct flow fixes the `important` findings (R21). Rejected: findings only shown to the user.
- D15: The final message of the Direct flow gives counts and a path (R24). Rejected: also listing the text of each finding not fixed.

## Constraints

- The whole change is one plan, not split into parts.
- The saved state of a Full build is committed: no field or step of it is renamed or dropped, and a new field is optional.
- `code-review` starts in the background: the call of the skill returns at once and the result comes later as a task notification (observed in three builds of 2026-12-23, 2 to 3 minutes each).
- The level is the first argument of `code-review`.
- In the Direct flow the changes are not committed before the review.
- Assumed, binds nothing: the red log holds the names of the failed tests. This depends on the project's test runner; where it does not, the task is reviewed.
- Assumed, binds nothing: a runner that also prints passed tests can give a false proof, since the script looks for the name and not for the result of that test. Accepted as a known limit.

## Tests

The existing tests of the three flows' script libraries are the seam: the blocks a script prints, the notes and outcome it writes and the step it goes to next. Each test file runs on its own with `node --test <file>` from the repository root. No test reads the prompts, so the changes to skills, agents and documents have no test.

## Code

- viber/skills/spec-implementor/scripts/lib/build-close.ts:269-271 | the step `final-review` sends only `viber:final-reviewer`, id `final-review.<n>`, body lines `spec:`, `plan:`, `base:`, `changes:`, `report: <work>/review/final.md`; with no change it goes on to `tests` | R1, R2, R11, R17
- viber/skills/spec-implementor/scripts/lib/build-close.ts:380-408 | `close.open: string[]` already holds several ids; the steps `writers` and `extensions` wait for all of theirs, the `final-review` branch of `closeEvent` does not | R1, R3, R5
- viber/skills/spec-implementor/scripts/lib/build-close.ts:395-399 | a stopped `final-reviewer` gives the note `- final review \| stopped by the user` and its report is ignored | R6
- viber/skills/spec-implementor/scripts/lib/build-close.ts:402 | a `final-reviewer` with no report gives the note `- final review \| returned no report` and the build goes to the tests | R5
- viber/skills/spec-implementor/scripts/lib/build-close.ts | `closeStep`: `close.partial ? "finalize" : "final-review"` skips the final review with a held or skipped task | R8
- viber/skills/spec-implementor/scripts/lib/build-state.ts:293 | `keepFindings` keeps Critical findings for the register `.claude/checks/findings.md`, counting only five-field `- Critical \|` lines | R9
- viber/skills/spec-implementor/scripts/lib/build-state.ts:131 | the block type is `{ agent, id, model, lines }`, with no way to start a skill | R1
- viber/skills/spec-implementor/scripts/lib/build-run.ts:60-65 | `printed()` hardcodes the prefix `DISPATCH:`, so the Full flow cannot start a skill | R1
- viber/skills/spec-implementor/scripts/lib/build-run.ts:182-185 | a resumed start re-enters the step with `open: []` and sends its agents again, `final-fix` going back to `final-review` | R1, R3
- viber/skills/spec-implementor/scripts/lib/build-list.ts:14 | the task list maps `final-review` and `final-fix` to one entry `Final review` | R1, R3
- viber/skills/spec-implementor/scripts/lib/build-tasks.ts:28 | `reviewed()`, used in `coderBack`: every task but `TDD: none (no-runtime)` is reviewed | R13, R14, R15, R18
- viber/skills/spec-implementor/scripts/lib/build-tasks.ts:305 | a coder's `DONE` removes only `blocked/T<n>.md`; no script reads the red log or the `Verify` logs | R13
- viber/skills/spec-implementor/scripts/lib/build-tasks.ts | `sendReviewer`: the second round rechecks the findings of the round before (`previous:`) | R16
- viber/skills/spec-implementor/scripts/lib/build-tasks.ts:331,334 | the notes `- review \| Critical by kind \| ...` and `- review \| returned FAIL with no finding a coder can act on` | R18
- viber/skills/spec-implementor/SKILL.md:4,11 | `allowed-tools` has no `Skill`; the text calls `Agent`, `TaskStop`, `build.sh` and the task-list tools its only tools | R1, R7, R28
- viber/skills/simple-implementor/scripts/lib/simple-run.ts:33 | `FIX_GOAL`: Simple fixes all but `nit` | R4
- viber/skills/simple-implementor/scripts/lib/simple-run.ts:113-115 | prints `SKILL: code-review \| id: <id>` with one body line passed verbatim as the arguments; line 115 passes no level | R1, R26
- viber/skills/simple-implementor/scripts/lib/simple-run.ts:915 | keeps the findings for the register with the text `- <severity> \| <file> \| <problem>` | R9
- viber/skills/simple-implementor/scripts/lib/simple-review.ts | the review file format `- <severity> \| <path>:<line> or - \| <problem>`, severity `important`, `pre_existing` or `nit`, asked for by `REVIEW_FORMAT` and parsed by `reviewFindings` | R4, R9, R10, R21, R24
- viber/skills/simple-implementor/SKILL.md:35 | the skill reports the return of `code-review` as `FOUND "<findings> <not nit>"` or `LOST` | R1, R5
- viber/skills/simple-implementor/SKILL.md:43 | the skill answers `Nothing stopped.` | R7
- viber/skills/implementor/SKILL.md | Finish: after the last stage one `viber:simple-coder` runs the build, tests, project checks and lint and repairs, then `direct.sh done`, the commit and `direct.sh committed`; `allowed-tools` already has `Skill` | R19, R21, R22, R23, R24, R25, R28
- viber/skills/implementor/scripts/lib/direct-run.ts | `direct.sh` knows the paths that differed from HEAD at `start` and the session record of written files | R19, R20
- viber/skills/intent/SKILL.md | the `Build now` option, "No plan: build in this session from what was settled" | R28
- viber/agents/task-coder.md:34,73 | red log at `<work>/blocked/T<n>.md.red.log`, required on `TDD: required`, written on `optional` only when the coder goes test-first, at the same path; the notes file is `notes/T<n>.md` and nothing maps a clause to a test | R12, R13, R14, R28
- viber/agents/task-coder.md:72 | `Verify` logs of the coder: `<work>/blocked/T<n>.md.<n>.log`, 1 for the first run and 2 for the second | R13
- viber/references/tdd.md | the rules of the red log | R13, R14
- viber/references/test-run.md | the last line of a log is `exit=<code>` | R13
- viber/agents/final-reviewer.md:24 | the prompt puts out of scope what a task's review gates | R17, R28
- task-reviewer (agent) | describes today's behaviour | R28
- simple-coder (agent) | describes today's behaviour | R21, R28
- docs/review-data.md | the review data document | R27
- README.md:32,33,41,64,67,121 | describes today's behaviour; line 33 says "no plan and no review" | R28
- docs/viber-flow.svg:3,239,271,322,327-330,369-372 | describes today's behaviour; line 3 is the description | R28
- viber/CLAUDE.build.md | describes today's behaviour | R28
- viber/CLAUDE.simple.md | describes today's behaviour | R28
- build.ts, simple.ts, direct.ts | their headers describe today's behaviour | R28
- .claude/rules/viber/build-state.md | the rule on the committed `state.json`: no field or step renamed or dropped, a new field optional | R1, R3, R13
- viber/CLAUDE.md | the rules that no user decides during a build and that an implementor skill never reads the review file | R1, R19
- tests/skills/spec-implementor/scripts/lib/build-close.test.ts | tests of the close; none covers the `viber:final-reviewer` dispatch block | R1, R2, R3, R4, R5, R6, R8, R9, R10, R11, R17
- tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts | tests of the tasks; none covers the red log or `reviewed()` | R13, R14, R15, R16, R18
- tests/skills/spec-implementor/scripts/lib/build-run.test.ts | tests of the build run | R1
- tests/skills/spec-implementor/scripts/lib/build-list.test.ts | tests of the task list | R1
- tests/skills/simple-implementor/scripts/lib/simple-run.test.ts:463 | the exact review line | R26
- tests/skills/implementor/scripts/lib/direct-run.test.ts | tests of the Direct flow's script | R19, R20
