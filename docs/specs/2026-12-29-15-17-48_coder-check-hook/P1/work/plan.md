Invoke the viber:spec-implementor skill to implement this plan.

# Run checks when a coder finishes, one rule file per check

Spec: docs/specs/2026-12-29-15-17-48_coder-check-hook/P1/spec.md
Plan: /Users/dario/.claude-p2p2/plans/expressive-prancing-music-of-a551ee31-9a4b-441a-95a1-327d8d5f28e2.md
ADR: .temp/viber/2026-12-29-15-17-48_coder-check-hook-P1/adr/20261229152425-rule-file-per-check.md

## Order

- Wave 1: T1
- Wave 2: T2
- Wave 3: T3
- Wave 4: T4
- Wave 5: T5, T6
- Wave 6: T7
- Wave 7: T8
- Wave 8: T9
- Wave 9: T10
- Wave 10: T11

## Tasks

### T1 - Record the files each agent writes
Delivers: After a subagent writes a file, a record of that agent alone names the file.
Covers: R1
Files: viber/hooks/scripts/lib/write-record.ts, viber/hooks/scripts/write-record.ts, viber/scripts/lib/session-record.ts, viber/hooks/hooks.json, viber/CLAUDE.md, tests/hooks/scripts/lib/write-record.test.ts
Blocked-by: none
TDD: optional
Tests: unit
Seam: writeRecord (viber/hooks/scripts/lib/write-record.ts) | tests/hooks/scripts/lib/write-record.test.ts
Model: opus
DoD:
- A payload with an `agent_id` appends the written path to the record of that agent, for `Edit` (R1.1), `Write` (R1.2) and `NotebookEdit` (R1.3), whether or not a build holds the session's record open.
- Two agents of one session get separate records, and an `agent_id` that is no safe file name writes no per-agent record.
- With a per-agent record written, the session's record still gains the path only while it is open, and a payload without `agent_id` writes no per-agent record.
- The header of `write-record.ts`, the `description` of `hooks.json` and the Session record section of `viber/CLAUDE.md` state the per-agent record beside the session's one (no test).
Verify: node --test tests/hooks/scripts/lib/write-record.test.ts => all tests pass

### T2 - Hold a coder whose files violate a check
Delivers: A coder ending with `DONE` on files that violate a check is held once and told what to fix.
Covers: R2, R3, R4, R5, R6, R7, R8, R11, R12, D1, D2, D3, D6, D7, D10, D11, D12
Files: +viber/hooks/scripts/check-gate.sh, +viber/hooks/scripts/check-gate.ts, +viber/hooks/scripts/lib/check-gate.ts, viber/scripts/lib/checks.ts, viber/hooks/hooks.json, viber/CLAUDE.md, viber/CLAUDE.build.md, viber/CLAUDE.simple.md, README.md, +tests/hooks/scripts/lib/check-gate.test.ts
Blocked-by: T1
TDD: optional
Tests: integration
Seam: the SubagentStop core (viber/hooks/scripts/lib/check-gate.ts) | tests/hooks/scripts/lib/check-gate.test.ts
Model: opus
DoD:
- A `DONE` return of `task-coder` (R2.1) or `simple-coder` (R2.2), with or without the `viber:` prefix, whose recorded files violate a matching check answers with the block of Contracts; any other agent gets no answer.
- Each matching check runs once, on the files of that agent's record alone; a violation in a file only another agent wrote holds nobody.
- Globs match as in the runner, names starting with a dot, braces and character classes included; a git-ignored file (R3.1), a symlink (R3.2) and a deleted file (R3.3) are skipped.
- A file with as many violations as its number in `known` holds nobody, one with more does.
- The reason gives, per check, the id, the file, the lines with their `message` and the `why`, and the one instruction of R6.
- With `stop_hook_active` true, or a return of `BLOCKED`, the agent passes.
- Without the runner in the host project the hook gives no answer.
- An error inside the hook, unreadable input included, ends with exit 0 and no answer (R11.2).
- In a real repository with an ignored file and a violating one, the entry script holds the coder for the violating file alone.
- `hooks.json` declares the `SubagentStop` hook through `check-gate.sh`, which passes when there is no node, and its `description` describes it (no test).
- `viber/CLAUDE.md` names the traps of the hook, `viber/CLAUDE.build.md` and `viber/CLAUDE.simple.md` the linked places of the instruction of R6, and `README.md` describes the hold for users (no test).
Verify: node --test tests/hooks/scripts/lib/check-gate.test.ts => all tests pass

### T3 - Skip checks already reported as outdated
Delivers: A coder is not held for a check this build already has an `OUTDATED` report of.
Covers: R9, D4
Files: viber/hooks/scripts/check-gate.ts, viber/hooks/scripts/lib/check-gate.ts, tests/hooks/scripts/lib/check-gate.test.ts
Blocked-by: T2
TDD: optional
Tests: unit
Seam: the SubagentStop core (viber/hooks/scripts/lib/check-gate.ts) | tests/hooks/scripts/lib/check-gate.test.ts
Model: opus
DoD:
- In a Full build, a check reported in the build's state or in the `notes:` file of the ending coder is skipped.
- In a Simple build, a check reported in the run's state or in the `report:` file of the ending coder is skipped.
- In a Direct build, a check named on the `outdated:` line of the coder's prompt or reported in its return is skipped.
- A violated check with no report still holds the coder, and a report of another build skips nothing.
Verify: node --test tests/hooks/scripts/lib/check-gate.test.ts => all tests pass

### T4 - Pass over faulty checks and stop after 30 s
Delivers: A faulty or endless check never keeps a coder from finishing.
Covers: R10, R11, D5
Files: viber/hooks/hooks.json, viber/hooks/scripts/check-gate.ts, viber/hooks/scripts/lib/check-gate.ts, viber/scripts/lib/checks.ts, tests/hooks/scripts/lib/check-gate.test.ts
Blocked-by: T2
TDD: optional
Tests: composite
Seam: the SubagentStop core (viber/hooks/scripts/lib/check-gate.ts) | tests/hooks/scripts/lib/check-gate.test.ts
Hard: concurrency: a check runs synchronously and may never return, so the time limit cannot rest on the thread that runs it
Model: opus
DoD:
- A check that does not load (R10.1) is skipped, and a violation of another check still holds the coder with a reason that does not name the faulty one.
- The same holds for a check that breaks its contract (R10.2): a missing or wrong field, a `check` that throws or returns another shape. The unchanged runner reports it in the final test run.
- Once 30 s in total have passed the agent passes with no answer, also when a check never returns (R11.1); the test sets a shorter limit.
- The `timeout` of the `SubagentStop` hook in `hooks.json` agrees with that limit (no test).
Verify: node --test tests/hooks/scripts/lib/check-gate.test.ts => all tests pass

### T5 - Fit the hold message in the hook output cap
Delivers: A coder with very many violations gets a readable message and the path of the full list.
Covers: R5, R23, D13
Files: viber/hooks/scripts/check-gate.ts, viber/hooks/scripts/lib/check-gate.ts, tests/hooks/scripts/lib/check-gate.test.ts
Blocked-by: T2
TDD: optional
Tests: unit
Seam: the SubagentStop core (viber/hooks/scripts/lib/check-gate.ts) | tests/hooks/scripts/lib/check-gate.test.ts
Model: opus
DoD:
- With more violations than fit, the message stays within the cap of Constraints and holds the whole instruction of R6, as many violations as fit, the number left out and the path of the file with the full list.
- That file lies under `.temp/viber/` and holds every violation with the fields of R5.
- One violation longer than the cap still gives a message within it, with the instruction and the path.
- When all violations fit, the message names no file and none is written.
Verify: node --test tests/hooks/scripts/lib/check-gate.test.ts => all tests pass

### T6 - Keep check rule files out of the limits of /viber:rules
Delivers: `/viber:rules` neither deletes the rule files of checks nor counts them toward its limit.
Covers: R20, R21, R22, D9
Files: viber/scripts/lib/checks.ts, viber/skills/rules/scripts/lib/rules-run.ts, viber/skills/rules/scripts/rules.ts, viber/agents/rules-editor.md, README.md, tests/skills/rules/scripts/lib/rules-run.test.ts
Blocked-by: none
TDD: optional
Tests: composite
Seam: viber/skills/rules/scripts/rules.ts | tests/skills/rules/scripts/lib/rules-run.test.ts
Model: opus
DoD:
- `prepare` with `rewrite` leaves every rule file of a check in place, also one with uncommitted changes, which refuses nothing (R20.1).
- `prepare` leaves a rule file of a check whose `paths:` match no tracked file in place and reports it as no dead rule (R20.2).
- The `room:` of a brief is the same with and without rule files of checks, and `check` sends no editor back for one (R22.1).
- No brief of a `rules-editor` lists a rule file of a check as a `rule:`, and `rules-editor.md` forbids changing one (R21.1).
- The header of `rules.ts` and `README.md` state the exclusion from deletion and from the limit (no test).
Verify: node --test tests/skills/rules/scripts/lib/rules-run.test.ts => all tests pass

### T7 - Keep check rule files out of the rules step of a build
Delivers: The rules step of a build ignores the rule files of checks.
Covers: R21, R22, D9
Files: viber/skills/spec-implementor/scripts/lib/build-rules.ts, viber/skills/spec-implementor/scripts/lib/build-growth.ts, viber/skills/spec-implementor/scripts/lib/build-close.ts, viber/skills/spec-implementor/scripts/build.ts, viber/skills/simple-implementor/scripts/lib/simple-run.ts, viber/skills/simple-implementor/scripts/simple.ts, viber/agents/rules-writer.md, README.md, tests/skills/spec-implementor/scripts/lib/build-close.test.ts, tests/skills/simple-implementor/scripts/lib/simple-writers.test.ts
Blocked-by: T6
TDD: optional
Tests: composite
Seam: closeEvent, closeStep (viber/skills/spec-implementor/scripts/lib/build-close.ts), runSimple (viber/skills/simple-implementor/scripts/lib/simple-run.ts) | tests/skills/spec-implementor/scripts/lib/build-close.test.ts, tests/skills/simple-implementor/scripts/lib/simple-writers.test.ts
Model: opus
DoD:
- In a Full and in a Simple build whose changed files match only rule files of checks, no `rules-writer` is sent (R21.2).
- In both, a rule file of a check the `rules-writer` names in its return is not committed by the rules step (R21.2).
- In both, the growth of a rule file of a check does not count toward the 200 bytes, while that of any other viber rule still does (R22.2).
- `rules-writer.md` forbids changing the rule files of checks and says they do not count (no test).
- The headers of `build.ts` and `simple.ts` and `README.md` state the exclusion (no test).
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-close.test.ts tests/skills/simple-implementor/scripts/lib/simple-writers.test.ts => all tests pass

### T8 - Pair each check with its rule file in /viber:rules
Delivers: A check that `/viber:rules` adds, corrects or removes stands only together with its rule file.
Covers: R13, R14, R15, R16, R18, D8
Files: viber/scripts/lib/checks.ts, viber/agents/check-writer.md, viber/skills/rules/scripts/lib/rules-run.ts, viber/skills/rules/scripts/rules.ts, viber/CLAUDE.memory.md, README.md, tests/scripts/lib/checks.test.ts, tests/skills/rules/scripts/lib/rules-run.test.ts
Blocked-by: T2, T6
TDD: optional
Tests: composite
Seam: exports of viber/scripts/lib/checks.ts, viber/skills/rules/scripts/rules.ts | tests/scripts/lib/checks.test.ts, tests/skills/rules/scripts/lib/rules-run.test.ts
Model: opus
DoD:
- The verification of a pair names the check and what is wrong: no rule file (R15.1), `paths:` other than the check's `files` (R15.2), a body that is not one line of at most 150 bytes (R15.3), a rule file left behind by a removed check; a pair in the shape of R13 gives nothing.
- The copy of the checks holds their rule files, and a restore puts both files of a pair back, an added one deleted and a removed one returned; every other viber rule stays as it is.
- After `request` (R14.2) and after `turn` with candidates (R14.3), `prove` on a green runner with a mismatched pair prints `BACK:` with a log naming the mismatch; a second mismatch restores both files of each pair, and the report says so.
- `prove` verifies only the pairs of the checks the run is about: those the writer added, corrected or removed and those its note names as covering a candidate. Any other check without a valid rule file sends nobody back and undoes nothing.
- `prove` on a green runner with those pairs valid prints `DONE` and leaves both files in the work tree.
- A `CUT:` line comes only for a rule whose covering check stands with its valid rule file, and its `covered:` line names only the part covered (R18).
- `check-writer.md` has the writer add, correct and remove the rule file in the shape of R13 together with its check, and add the one an existing check covering a candidate lacks, allows it to write and `rm` that file, names it on the `FILES:` line and explains a mismatch in `red:` (no test).
- The header of `rules.ts`, `viber/CLAUDE.memory.md` with the linked places of the rule file's shape, and `README.md` describe the pair (no test).
Verify: node --test tests/scripts/lib/checks.test.ts tests/skills/rules/scripts/lib/rules-run.test.ts => all tests pass

### T9 - Add missing rule files on /viber:rules update
Delivers: `/viber:rules update` gives every existing check without a rule file its rule file.
Covers: R19
Files: viber/skills/rules/scripts/lib/rules-run.ts, viber/skills/rules/scripts/rules.ts, viber/skills/rules/SKILL.md, viber/agents/check-writer.md, viber/CLAUDE.memory.md, README.md, tests/skills/rules/scripts/lib/rules-run.test.ts
Blocked-by: T8
TDD: optional
Tests: composite
Seam: viber/skills/rules/scripts/rules.ts | tests/skills/rules/scripts/lib/rules-run.test.ts
Model: opus
DoD:
- After `prepare` with `update`, `turn` prints a brief naming each check that lacks its rule file, also when no editor named a candidate, and beside the candidates when there are some.
- After `rewrite`, with `build.checks: false`, or when every check has its rule file, `turn` briefs no check for a missing one.
- `prove` accepts the added rule files with their checks unchanged, and sends the writer back once for a briefed check that still lacks its file.
- `check-writer.md` has the writer add the rule file of each check so named without changing the check (no test).
- `SKILL.md`, the header of `rules.ts`, `viber/CLAUDE.memory.md` with the linked places of the new brief line, and `README.md` describe the step (no test).
Verify: node --test tests/skills/rules/scripts/lib/rules-run.test.ts => all tests pass

### T10 - Pair each check with its rule file in a Full build
Delivers: A Full build commits a check and its rule file together, or neither.
Covers: R14, R15, R16, R17
Files: viber/skills/spec-implementor/scripts/lib/ports.ts, viber/skills/spec-implementor/scripts/lib/adapters/runner.ts, viber/skills/spec-implementor/scripts/lib/build-close.ts, viber/skills/spec-implementor/scripts/build.ts, viber/CLAUDE.build.md, README.md, tests/fake-ports.ts, tests/skills/spec-implementor/scripts/lib/build-close.test.ts
Blocked-by: T8
TDD: optional
Tests: composite
Seam: closeEvent, closeStep (viber/skills/spec-implementor/scripts/lib/build-close.ts) | tests/skills/spec-implementor/scripts/lib/build-close.test.ts
Model: opus
DoD:
- The `Runner` port and its adapter verify pairs and copy, compare and restore both files of each, and `fakeRunner` does the same (no test).
- The commit of the checks holds both files of each pair the writer added, corrected or removed, a rule file it removed through Bash included, and the outcome names no rule file of a check as outside what the step may write (R14.1, R17).
- On a green runner, a missing rule file (R15.1), other `paths:` (R15.2) or a line over the limit (R15.3) sends the writer back once, its `red:` log naming the mismatch.
- A second mismatch undoes both files of each pair and commits none of them (R16).
- A mismatch that stood before the writer, on a check it does not settle, sends nobody back, as a check red before it does.
- A rule file changed for a check the writer may not change goes back with that check, and any other viber rule it names is not committed.
- The header of `build.ts`, `viber/CLAUDE.build.md` with the linked places of the writer's rule files, and `README.md` describe the pair in a Full build (no test).
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-close.test.ts => all tests pass

### T11 - Pair each check with its rule file in a Simple build
Delivers: A Simple build commits a check and its rule file together, or neither.
Covers: R14, R15, R16, R17
Files: viber/skills/simple-implementor/scripts/lib/simple-run.ts, viber/skills/simple-implementor/scripts/lib/simple-state.ts, viber/skills/simple-implementor/scripts/simple.ts, viber/CLAUDE.simple.md, README.md, tests/skills/simple-implementor/scripts/lib/simple-writers.test.ts
Blocked-by: T10
TDD: optional
Tests: composite
Seam: runSimple (viber/skills/simple-implementor/scripts/lib/simple-run.ts) | tests/skills/simple-implementor/scripts/lib/simple-writers.test.ts
Model: opus
DoD:
- The commit after the finalizer is handed both files of each pair the writer added, corrected or removed, a rule file it removed through Bash included, and END names no rule file of a check as outside what the step may write (R14.1, R17).
- On a green runner, a missing rule file (R15.1), other `paths:` (R15.2) or a line over the limit (R15.3) sends the writer back once, its `red:` log naming the mismatch.
- A second mismatch undoes both files of each pair and hands none of them to the commit (R16).
- A mismatch that stood before the writer, on a check it does not settle, sends nobody back, as a check red before it does.
- A rule file changed for a check the writer may not change goes back with that check, and any other viber rule it names is not handed to the commit by this step.
- The comments of `ChecksStep`, the header of `simple.ts`, `viber/CLAUDE.simple.md` with the linked places of the writer's rule files, and `README.md` describe the pair in a Simple build (no test).
Verify: node --test tests/skills/simple-implementor/scripts/lib/simple-writers.test.ts => all tests pass
