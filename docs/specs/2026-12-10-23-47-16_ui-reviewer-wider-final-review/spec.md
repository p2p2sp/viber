# UI reviewer and a wider final review

The per-task reviewer of the Full flow is narrowed to UI and the final review takes over the reading of the logic (phase P4).

## Goal

In the Full flow (`spec-implementor`) the per-task review runs on every task but `TDD: none (no-runtime)` and is a large share of a build's cost. The user of the Full flow has the problem and pays that cost on every build. Phases P1 to P3 (see Phases) already carry the rules, the test names and the proof of the tests outside that review.

## Requirements

- R1: The per-task review agent of the Full flow is named `ui-reviewer` and is dispatched as `viber:ui-reviewer` [CHANGED - was: the agent `task-reviewer`, dispatched as `viber:task-reviewer`]
- R2: `ui-reviewer` holds only the Mockup check and the UI check, with their binding list and reading rules as they stand [CHANGED - was: its checks are Verify, DoD, Spec, Mockup, UI, Leftovers, Tests and Integration tests]
- R3: `ui-reviewer` reads only the references the `UI:` line names, through `## UI references` of the task file; the mockup and the project's design system override them.
- R4: `ui-reviewer` does not run `Verify`, does not read `test-run.md` and writes no `Verify not read` Minor line [CHANGED - was: it reads `test-run.md`, runs the task's `Verify` itself, logs to `<report path>.<n>.log` and after a second unread run writes `- Minor | - | Verify not read: <reason>`]
- R5: The second round of `ui-reviewer` checks only the findings of `previous:` [CHANGED - was: "Check only the findings of `previous:` and `Verify`"]
- R6: `ui-reviewer` writes only the kind `UI` in a `Critical` line [CHANGED - was: the report line allows nine kinds, `DoD.<k> | R<n> | D<n> | Contract | Verify | Bug | Leftover | Test | UI`, and the Mockup check has no kind of its own]
  - R6.1: a finding of the Mockup check
  - R6.2: a finding of the UI check
- R7: `ui-reviewer` is dispatched on a task whatever its `TDD:` value, `none (no-runtime)` included, in each of these cases [CHANGED - was: a `none (no-runtime)` task is unreviewed even when it carries `UI:`]
  - R7.1: the task has a `UI:` line
  - R7.2: the task file has a `## Mockup` section, which a task can have without a `UI:` line
- R8: A task outside R7 is committed after the script checks on the coder's `DONE` with no per-task review [CHANGED - was: every task but `TDD: none (no-runtime)` is reviewed]
- R9: `final-reviewer` reads `testing-strategy.md` and `integration-tests.md` unconditionally, right after the spec and the plan [CHANGED - was: it reads no testing reference; both references reach the Full-flow agents only embedded in a task file or a fix file]
- R10: `final-reviewer` checks the hygiene of the tests on the test files the build changed; a hygiene finding is `Critical` with the kind `Test` [CHANGED - was: its report kinds are `R<n> | D<n> | Contract | Bug | Leftover`]
- R11: For every task of the build, the UI ones too, `final-reviewer` reads the task file and the diff of the task's commit and checks: each `DoD` clause is made true by the code, Must not change, Contracts, Decisions, Out of scope, a bug giving a wrong result, leftovers [CHANGED - was: it reads no task file, no per-task diff and no notes file]
- R12: `final-reviewer` no longer excludes a `DoD` clause and a task's own tests from its review [CHANGED - was: it puts out of scope "what one task's review gates (a `DoD` clause, a task's own tests), style, naming, architecture opinion"]
- R13: Edge case: for a task that is `done` with no commit (`no-change`) `final-reviewer` reads the task file and checks its clauses against the code at HEAD, with no diff.
- R14: `final-reviewer` judges every `PROOF | DoD.<k> | none | <reason>` line of the coders' notes, a `late:` line of R17 like every other: `Critical` when the clause carries a decision in the logic and no test fails without the code [CHANGED - was: no agent and no script judges the reason of a `PROOF` line]
- R15: A finding of `final-reviewer` about a clause of a task keeps the kind `DoD.<k>`; its `<what>` field starts with `T<n>:` and quotes the text of the clause.
- R16: The model of a task's first attempt follows the case the task is in; only R16.2 differs from today [CHANGED - was: a `TDD: required` task without `Hard:` runs on `sonnet`]
  - R16.1: a task with `Hard:`, checked first as today: `opus`
  - R16.2: a `TDD: required` task: `opus`
  - R16.3: a task with `UI:` that is not `TDD: required`: `sonnet`
  - R16.4: a `TDD: none (refactor)` or `TDD: none (repro)` task: `sonnet`
  - R16.5: a `TDD: none (no-runtime)` or `TDD: none (shape)` task without `UI:`: `haiku`
- R17: In the fix round of a red-check finding the coder runs no red: it writes the test under the name the clause gives and the notes line `PROOF | DoD.<k> | none | late: <reason>` [CHANGED - was: the fix line of the red check tells the coder to "write the test named '<name>', see it fail, and log that red run to this path with the exit= line last; where the behaviour already exists and the test cannot fail, write the notes line PROOF"]
- R18: The rule of R17 is stated without contradiction in each place that states it [CHANGED - was: `task-coder` says "A `red:` log that exists is an earlier attempt's: keep it, and with the code in the tree run no red" and `tdd.md` allows `PROOF` only where the behaviour already exists, "Never use it for any other cause, a test you could not get red included."; after a miss the coder has no rule it can follow and a second miss holds the task]
  - R18.1: `tdd.md`, which allows the `late:` cause only in the fix of a red-check finding
  - R18.2: the fix line of the red check
  - R18.3: `task-coder`
- R19: The rule of `task-coder` on a `red:` log that exists loses the words "and is no run of that count" [REMOVES - reason: the line before it holds no count any more]
- R20: The log rule of `task-coder` names the log of the tests of a fix with `spec:`: `<blocked:>.tests.log`, overwritten by each run [CHANGED - was: the rule names only the `Verify` log, while a fix with `spec:` runs "the tests the findings name" and `test-run.md` says "The log path is the one the agent's own rule names"]
- R21: The root `CLAUDE.md` names, for the copy of a coder's notes lines into the outcome, the `PROOF |` line and the note `- proof | ...` too [CHANGED - was: it names only the `DECISION |` line of `decisionsOf`]
- R22: The root `CLAUDE.md` says that the coder and the reviewer read the UI references at the paths that `## UI references` of the task file names [CHANGED - was: it says `task-coder` and `task-reviewer` read the UI references at `${CLAUDE_PLUGIN_ROOT}/skills/ui-designer/references/`]
- R23: The document `review-data.md` is replaced whole: no old section stays [CHANGED - was: 65 lines with the sections `## Question`, `## Data`, `## Rule`, `## Limits`, `## DoD quality rules: checked 2026-12-10`]
- R24: `review-data.md` closes its open decision with the numbers of the history.
- R25: `review-data.md` holds a rule to compare, after 10 builds, each of these measures against its baseline
  - R25.1: final review `FAIL`: 25 of 128 builds
  - R25.2: final tests `FAIL`: 23 of 85 runs
  - R25.3: the number of `Test` findings of the final review per build
  - R25.4: the share of UI coders that opened the named references: about 50%
- R26: `review-data.md` states that, if the share of R25.4 does not rise, the whole content of the UI references goes into the task file.
- R27: The README states the new behaviour in place of each of these sentences [CHANGED - was: the sentences quoted in R27.1 to R27.4]
  - R27.1: "A task that fails its review gets up to two fix rounds"
  - R27.2: "haiku for a task with no runtime code, sonnet by default, opus for a hard one"
  - R27.3: "reviews and commits each one"
  - R27.4: "Each task is checked against its own definition of done before its commit"
- R28: The flow diagram states the new behaviour in each of these places, the layout of the diagram unchanged [CHANGED - was: the texts quoted in R28.2 and R28.3]
  - R28.1: the `<desc>`
  - R28.2: the label "skipped for a task with no runtime code"
  - R28.3: the node `task-reviewer`: "Gates the task against its task file and its diff.", "runs the check itself and ties every DoD clause to the code", "a Critical finding opens a fix round, at most 2 a task"
  - R28.4: the node `final-reviewer`
- R29: Each place that names the per-task reviewer or its rules changes with it
  - R29.1: the root `CLAUDE.md`, the line on the UI references (with R22)
  - R29.2: the root `CLAUDE.md`, the line on the ` (no test)` mark
  - R29.3: the root `CLAUDE.md`, the line on `test-run.md`: three agents read it after the change, `final-tester`, `task-coder` and `simple-coder` [CHANGED - was: four agents, `task-reviewer` among them]
  - R29.4: the root `CLAUDE.md`, the line on the mockup binding list and `viber:notes`
  - R29.5: the plugin's own `CLAUDE.md`
  - R29.6: the dispatch of the reviewer in the task loop, and its comments
  - R29.7: the comment of the findings library
  - R29.8: the header of the build script: the model and the review
  - R29.9: the assertions on the dispatch name in the test of the task loop
  - R29.10: the comment on the model of a first attempt in the planner's order library
- R30: The rule that tells the reviewer to stop every process it started, except the integration-test environment of `test-run.md`, leaves `ui-reviewer` [REMOVES - reason: it runs no test or build command and git is read-only for it, so it starts no process]

## Out of scope

- The ADR `20261130165910-shared-test-run-reference.md`, which names "the task reviewer" among four agents that run tests, and the archived runs of earlier builds are not edited by the tasks of the build.
- A second review after the final fix (D5).
- A final review of a partial run (D6).
- A kind `Mockup` (D10).
- A change of the layout of the flow diagram.
- Any change of the Simple flow and the Direct flow, which keep working as they are.

## Must not change

- The script checks on every coder `DONE`: the tree check, the `Verify` check and the red check, in that order, before any review or commit; a miss goes back to the coder, at most 2 attempts.
- For a task with `ui-reviewer`: the body labels `task:`, `diff:`, `report:`, plus `previous:` and `notes:` from the second review on; the return line (`VERDICT: FAIL` when the report holds a `Critical` line, else `VERDICT: PASS`); the fix rounds (at most 2); the second review with `previous:` and `notes:`; the hold; the `unreviewed` commit after a reviewer `STOPPED` or its second silent return; the note `- review | Critical by kind | ...`.
- The binding list of the mockup (`structure, order, texts, states, interactions, layout, proportions and visual hierarchy`) and the comment `viber:notes` in the renamed agent.
- The model `opus` and the effort `medium` of `ui-reviewer` and of `final-reviewer` (D9).
- The checks Whole requirements, Consumers and Removed of `final-reviewer`.
- The final fix: the Critical findings of the final review go once to the coder on `opus` with `spec:`, `fix:`, `notes:`, `blocked:` and no task file; the fix is committed as `fix(viber): final review` and is not reviewed again; the outcome note is "fixed, not reviewed again".
- `readFindings`, `kindsOf` and `fixFile` as they are.
- A run with a held or skipped task skips the final review, the final tests, the writers and the extensions and goes to the finalizer.
- The close order of a full run: the commit `chore(viber): files the tasks left`, `final-review`, `final-fix`, `tests`, writers, extensions, `finalize`, `end`.
- The model `opus` on every attempt after the first, and the coder's effort.
- The `PROOF` rule of today where the behaviour already existed before the change.

## Decisions

- D1: The per-task reviewer is narrowed to UI (R2), not removed. Rejected: removing it and letting `final-reviewer` check Mockup and UI once per build, because 8 of the 15 real defects of the last two weeks were in UI tasks and a script cannot prove fidelity to a mockup.
- D2: The contrast script of `ui-designer` is not added to the reviewer. Reason: none of the 8 UI defects found was about contrast.
- D3: The strongest model for every `TDD: required` task (R16.2). The data does not show that it fails less: 7 `FAIL` on 53 first attempts against 13.8%, on harder tasks.
- D4: `ui-reviewer` runs on a `none (no-runtime)` task with `UI:` or `## Mockup` (R7). Rejected: such a task never gets `ui-reviewer`, as today.
- D5: The final fix stays one fix with no second review. Rejected: a second dispatch of `final-reviewer` after the fix, checking only the findings of the first review and the lines the fix changed. Reason given: the second review passed in 230 of 258 cases.
- D6: A partial run keeps no final review. Rejected: the final review running on the `done` tasks of a partial run. Known cost: the committed tasks without UI of such a run are read by no reviewer.
- D7: A `done` task with no commit is checked at HEAD (R13). Rejected: skipping it in the per-task check.
- D8: No red run in the fix round of a red-check finding, a `late:` reason instead (R17). Rejected: the coder taking its own production change out by edit, running the named tests into the `red:` log and restoring the code, because the tasks of one wave share the work tree; and leaving the coder no way out, which holds the task on the second miss.
- D9: Both reviewers keep `opus` and `medium`. Rejected: `effort: high` for `final-reviewer`. Reason given: the comparison after 10 builds (R25) then measures only the change of scope.
- D10: `ui-reviewer` writes only the kind `UI` (R6). Rejected: a new kind `Mockup` added to the list of kinds of the findings library.
- D11: `review-data.md` is replaced whole (R23). Rejected: keeping `## DoD quality rules` with its waiting list cut to the `Seam` rule.
- D12: The kind of a per-task finding of the final review stays `DoD.<k>` with `T<n>:` in `<what>` (R15). Rejected: the kind `T<n>.DoD.<k>`; and handing the final-fix coder the directory of the task files.
- D13: The README and the flow diagram are reworded (R27, R28). Rejected: only renaming the node in the diagram.
- D14: The stop rule leaves `ui-reviewer` whole, for the reason of R30. Rejected: keeping a shortened sentence "stop every process you started" without the exception and without the reference.

## Constraints

- `.ts` runs directly on Node 22.18+ with `.ts` import extensions and erasable syntax only.
- No file holds an em dash or an en dash.
- No agent of the build runs the full test suite.
- Assumed, not verified: the share of R25.4 is measured from session transcripts, the way the present figure of about 50% was reached; the method is not known.
- Assumed, not verified: the measure of R25.3 has no baseline, because `final-reviewer` writes no `Test` kind today.
- Assumed, not verified: how often a run ends partial and how often the red check misses was not measured.

## Tests

Unit tests of the repository's `node:test` suite, run from the repository root: the dispatch of the reviewer and the script checks at the test of the task loop, the close at the test of the close, the task file at the test of the task-file cut (see Code). No test reads the text of an agent file. The test of the close asserts no brief line of the final reviewer today, and no test calls `modelOf`.

## Code

- viber/agents/task-reviewer.md | 54 lines; frontmatter `name: task-reviewer`, `model: opus`, `effort: medium`, no `tools:` line; `## Checks` holds Verify (:17), DoD (:18), Spec (:19), Mockup (:20), UI (:21), Leftovers (:22), Tests (:23), Integration tests (:24); then `## Proof` (:26-31), `## Second round` (:33-39), `## Report` (:41-54); :54 returns `VERDICT: FAIL` when the report holds a `Critical` line, else `VERDICT: PASS` | R1, R2, R3, R5
- viber/agents/task-reviewer.md:17 | the Verify check: reads `${CLAUDE_PLUGIN_ROOT}/references/test-run.md`, runs the task's `Verify` itself, logs to `<report path>.<n>.log` and after a second unread run writes a Minor line `Verify not read: <reason>` | R4
- viber/agents/task-reviewer.md:46 | the report line allows nine kinds: `DoD.<k>`, `R<n>`, `D<n>`, `Contract`, `Verify`, `Bug`, `Leftover`, `Test`, `UI`; the Mockup check has no kind of its own | R6
- viber/agents/task-reviewer.md:52 | tells the reviewer to stop every process it started except the integration-test environment of `test-run.md` | R30
- viber/skills/spec-implementor/scripts/lib/build-findings.ts:3 | a comment that names the reviewer | R29
- viber/skills/spec-implementor/scripts/lib/build-findings.ts:9 | lists the same nine kinds as the reviewer's report line | R6
- viber/skills/spec-implementor/scripts/lib/build-findings.ts:21-38 | `readFindings` does not validate the kind, only that all five fields are non-empty | R6, R15
- viber/skills/spec-implementor/scripts/lib/build-findings.ts:41-48 | `kindsOf` folds `DoD.<k>`, `R<n>`, `D<n>` to `DoD`, `R`, `D` | R15
- viber/skills/spec-implementor/scripts/lib/build-tasks.ts:15 | `MAX_ATTEMPTS = 2`; `MAX_ROUNDS = 2` (:17), `MAX_LOST = 2` (:19) | R7, R8
- viber/skills/spec-implementor/scripts/lib/build-tasks.ts:26-27 | `reviewed` is true for every task whose `TDD` is not `none (no-runtime)`; `coderBack` (:309-310) sends the reviewer when it is true and commits the task otherwise, so a `none (no-runtime)` task is unreviewed even when it carries `UI:` | R7, R8
- viber/skills/spec-implementor/scripts/lib/build-tasks.ts:118-140 | `redCheck` accepts a notes `PROOF` line of `DoD.<k>` with `none`, whatever its reason, in place of the red log entry of clause `k` | R14, R17
- viber/skills/spec-implementor/scripts/lib/build-tasks.ts:138 | the fix line of `redCheck`, quoted in R17 | R17, R18
- viber/skills/spec-implementor/scripts/lib/build-tasks.ts:155 | reads the `Model:` line for the first attempt and uses `opus` for every later one | R16
- viber/skills/spec-implementor/scripts/lib/build-tasks.ts:184-192 | the reviewer's dispatch: `agent: "viber:task-reviewer"` (:184), `model: ""` (:186) so the agent's own frontmatter model applies, the body `task:`, `diff:`, `report:`, plus `previous:` and `notes:` from the second review on (:187-192) | R1, R29
- viber/skills/spec-implementor/scripts/lib/build-tasks.ts:255-259 | a task closed as `no-change` has `sha: null` and no commit | R13
- viber/skills/spec-implementor/scripts/lib/build-tasks.ts:294-296 | on every coder `DONE` runs `treeCheck`, `verifyCheck`, `redCheck` in that order, before any review or commit; after a reviewer `FAIL` with Critical findings the review note by kind is written and `fixRound` runs, then the task is held; a reviewer `STOPPED` or its second silent return commits the task as `unreviewed` (:316, :320-325) | R7, R8
- viber/skills/spec-implementor/scripts/build.ts:216-217 | the header on the model | R16, R29
- viber/skills/spec-implementor/scripts/build.ts:258-270 | the header on the review; :258 says "every task but `TDD: none (no-runtime)` is reviewed." | R8, R29
- viber/skills/spec-implementor/scripts/lib/build-cut.ts:84-86 | adds `## Mockup` to a task file when `prototype.html` exists beside the spec and (the task has `UI:` and some `R` of the spec names `prototype.html`) or an `R` the task covers names it | R7
- viber/skills/spec-implementor/scripts/lib/build-cut.ts:101-106 | adds `## UI references` only with a `UI:` line | R3
- viber/skills/spec-implementor/scripts/lib/build-run.ts:182 | writes the task files once at `start` to `<work>/tasks/T<n>.md`; no function, flag or state field tells today, at dispatch time, that a task file holds `## Mockup` | R7
- viber/agents/final-reviewer.md | frontmatter `model: opus`, `effort: medium`, no `tools:` line; handed `spec:`, `plan:`, `changes:`, `base:`, `report:` (:13); reads the spec and the plan whole, then `changes:`, each change with `git diff <base> HEAD -- <path>`; never runs the tests or the build; reads no testing reference, no task file, no per-task diff and no notes file | R9, R10, R11, R13, R14
- viber/agents/final-reviewer.md:15-21 | `## Search` holds Whole requirements, Consumers, Removed; :21 holds the out-of-scope sentence quoted in R12 | R11, R12
- viber/agents/final-reviewer.md:35 | the report kinds: `R<n>`, `D<n>`, `Contract`, `Bug`, `Leftover` | R10, R15
- viber/skills/spec-implementor/scripts/lib/build-close.ts:131-140 | `fixFile` appends `testing-strategy.md` and `integration-tests.md` whole to the fix file when a Critical finding has the kind `Test` | R10
- viber/skills/spec-implementor/scripts/lib/build-close.ts:208 | `end()` alone removes the task files `<work>/tasks/T<n>.md`, so they exist when the final review runs, as do the coders' notes `<work>/notes/T<n>.md` (they hold the `PROOF` lines) and `<work>/changes.md` (one `<status><tab><path>` line per changed path); no list of changed test files exists | R10, R11, R13, R14
- viber/skills/spec-implementor/scripts/lib/build-close.ts:231-234 | dispatches the final review with no model (the agent's own `opus`); no brief label hands it the task files, the shas or the notes today | R11, R14
- viber/skills/spec-implementor/scripts/lib/build-close.ts:237 | sends the Critical findings once to `viber:task-coder` on `opus` with `spec:`, `fix: <work>/fix/final-review.md`, `notes: <work>/notes/final-fix.md`, `blocked: <work>/blocked/final-fix.md` and no task file; the fix is committed as `fix(viber): final review` and not reviewed again, the outcome note is "fixed, not reviewed again" (:333-340) | R15
- viber/skills/spec-implementor/scripts/lib/build-close.ts:303-304 | a run with a held or skipped task skips the final review, the final tests, the writers and the extensions and goes to the finalizer (`close.partial`) | R11
- viber/skills/spec-implementor/scripts/lib/build-state.ts:29 | `tasks["<n>"].sha` in `work/state.json`: one commit per task with the subject `T<n> - <title>`, the fix rounds being before it | R11, R13
- viber/skills/spec-implementor/scripts/lib/build-state.ts:154-161 | `decisionsOf` copies the `DECISION` and `PROOF` lines of a coder's notes into the outcome as `- decision` and `- proof` notes; no agent and no script judges the reason of a `PROOF` line | R14, R21
- viber/references/testing-strategy.md | 3006 bytes; reaches the Full-flow agents today only embedded in a task file or a fix file | R9
- viber/references/integration-tests.md | 2330 bytes; reaches the Full-flow agents today only embedded in a task file or a fix file | R9
- viber/agents/simple-coder.md:21-22 | addresses the two references as `${CLAUDE_PLUGIN_ROOT}/references/testing-strategy.md` and `${CLAUDE_PLUGIN_ROOT}/references/integration-tests.md` | R9
- viber/skills/planner/scripts/lib/plan-order.ts:83-85 | the comment above `modelOf` | R16, R29
- viber/skills/planner/scripts/lib/plan-order.ts:88-92 | `modelOf`: `Hard` present gives `opus` (checked first); else `UI` present gives `sonnet`; else `TDD` of `none (no-runtime)` or `none (shape)` gives `haiku`; else `sonnet` | R16
- viber/skills/planner/scripts/lib/plan-run.ts:90-93 | `plan.sh` writes the `Model:` line | R16
- viber/skills/planner/scripts/lib/plan-check.ts:12 | the legal `TDD:` values `required`, `none (no-runtime)`, `none (refactor)`, `none (shape)`, `none (repro)` (also :103-108) | R16
- viber/agents/task-coder.md:30 | a line that R17 touches with :54; the intent gives no text of it | R18
- viber/agents/task-coder.md:46 | a fix with `spec:` runs "the tests the findings name" | R20
- viber/agents/task-coder.md:53 | names only the `Verify` log and holds no count any more | R19, R20
- viber/agents/task-coder.md:54 | "A `red:` log that exists is an earlier attempt's: keep it, and with the code in the tree run no red", with the words "and is no run of that count" | R18, R19
- viber/references/tdd.md:9 | allows `PROOF` only where the behaviour already exists: "Never use it for any other cause, a test you could not get red included." | R18
- viber/references/test-run.md:14 | "The log path is the one the agent's own rule names" | R20
- CLAUDE.md:42 | says `task-coder` and `task-reviewer` read the UI references at `${CLAUDE_PLUGIN_ROOT}/skills/ui-designer/references/` | R22, R29
- CLAUDE.md:43 | the line on the ` (no test)` mark, which names the reviewer | R29
- CLAUDE.md:47 | names only the `DECISION` line of `decisionsOf` | R21
- CLAUDE.md:60 | says `test-run.md` is read by four agents, `task-reviewer` among them | R29
- CLAUDE.md:65 | the line on the mockup binding list and `viber:notes`, which names the reviewer | R29
- viber/CLAUDE.md:21 | a line that names the reviewer or its rules | R29
- tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts | tests the dispatch and the script checks; asserts `agent === "viber:task-reviewer"` at :203, :339, :367, :374, :424 | R1, R7, R8, R29
- tests/skills/spec-implementor/scripts/lib/build-close.test.ts | tests the close; asserts no brief line of the final reviewer today | R11
- tests/skills/spec-implementor/scripts/lib/build-cut.test.ts | tests the task file | R7
- docs/review-data.md | 65 lines; sections `## Question`, `## Data`, `## Rule`, `## Limits`, `## DoD quality rules: checked 2026-12-10` | R23, R24, R25, R26
- README.md:41 | "A task that fails its review gets up to two fix rounds" | R27
- README.md:49 | "haiku for a task with no runtime code, sonnet by default, opus for a hard one" | R27
- README.md:64 | "reviews and commits each one" | R27
- README.md:67 | "Each task is checked against its own definition of done before its commit" | R27
- docs/viber-flow.svg:3 | the `<desc>` | R28
- docs/viber-flow.svg:322 | the label "skipped for a task with no runtime code" | R28
- docs/viber-flow.svg:327-330 | the node `task-reviewer`: "Gates the task against its task file and its diff.", "runs the check itself and ties every DoD clause to the code", "a Critical finding opens a fix round, at most 2 a task" | R28
- docs/viber-flow.svg:369-372 | the node `final-reviewer` | R28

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

### P2 - Criteria and test names in the plan (built)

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

### P3 - Checks of the script after the coder (built)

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
