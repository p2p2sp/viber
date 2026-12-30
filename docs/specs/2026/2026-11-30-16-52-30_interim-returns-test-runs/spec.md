# Interim agent returns and test runs in a build

An orchestrating skill handles an agent's interim return without hanging or reporting `LOST`, and every agent that runs a test or build command reads its whole result.

## Goal

In a spec-implementor build (viber 1.1.13, a .NET project on Windows) the orchestrator stopped at the close step `Final test run` and stood there until the user wrote, although no user is meant to decide or act during a build. Both variants of an interim return (R1) occurred in that build: `task-reviewer` returned `Waiting for the test run to complete.` with no `VERDICT:` line and a second notification later brought `VERDICT: PASS`; `final-tester` returned its full report with `VERDICT: PASS` under the note and no second notification ever came, so the orchestrator waited for it and the build hung. In the same build `final-tester` ran `dotnet test` through `| tail -60`: it saw the result of the last test project only and the pipe's exit code instead of that of `dotnet test`, returned `VERDICT: PASS` anyway and refused to run again, citing the rule of one run of each command.

## Requirements

- R1: In `spec-implementor` and `simple-implementor`, an interim return that holds a `STATUS:` or `VERDICT:` line is final: its one script call is made at once. An interim return is a return whose completion notification carries the harness note of Contracts. [CHANGED - was: no rule for an interim return; a return was the word after `STATUS:` or `VERDICT:` (`STATUS:` only in `simple-implementor`)]
- R2: In `spec-implementor` and `simple-implementor`, an interim return that holds neither line is no return: no call is made and the skill waits for that agent's next return. `LOST` is reported only for a return without the note. [CHANGED - was: `LOST` for every return that holds neither line]
- R3: In `spec-implementor` and `simple-implementor`, one call an agent: a later return of an agent whose call was made gets no call, after `END` too.
- R4: In `implementor` (the direct flow, which has no `LOST`), an interim return with a `STATUS:` line is final; one without it is waited for, the next return of that agent being its return. [CHANGED - was: no rule for an interim return]
- R5: The three orchestrating skills never time out, nudge or message a waiting agent.
- R6: A new test in `build-close.test.ts` of the spec-implementor pins that a second return of the same id changes nothing: after `tests.<n> PASS`, a call with the same id and another word leaves the state as it was, sends nothing and leaves `tests` at `PASS`. No test pins this today.
- R7: A new reference file `test-run.md` in the plugin's references directory holds the rules of running a test or build command, which are R8 to R13. `final-tester`, `task-reviewer`, `task-coder` and `simple-coder` read it through the `refs:` line of their prompt and follow it for every test or build command they run. [CHANGED - was: the four agents inherit every tool, `run_in_background` included, and none names the foreground, a Bash timeout, a log file, the command's own exit code, or forbids ending the turn before the command ends]
- R8: Each command is one foreground Bash call with a timeout of 600000 ms: never `run_in_background`, never a pipe, `tail`, `head` or `grep` on the command line.
- R9: The whole output of the command goes to a log file, and the command's own exit code is written as the last line of that log, as `exit=<code>`. The log is never cut, neither on the command line nor in reading.
- R10: The agent never ends its turn while a command it started still runs, and stops every process it started before it returns.
- R11: A command the harness moved to the background is waited for in the same turn: foreground Bash calls, each running a loop that checks the log for the `exit=` line and ends on its own before the call's timeout, at most 5 such calls, so up to 60 minutes from the start of the command. Past them the agent stops the command; the run counts as unread and is not run again. Such a run, which R13 does not run once more, ends as a second unread run does, by each agent's own rule (R16, R18, R19, R21).
- R12: The result is read from the whole log, searched for the runner's summary of every test project or suite the command ran, never from a cut of it.
- R13: A run with no `exit=` line, an incomplete log, or a missing summary of a test project is unread and is run once more. What an agent returns after a second unread run is its own rule (R16, R18, R19, R21).
- R14: `final-tester` returns `VERDICT: PASS` only when every command's log ends with `exit=0` and holds the summary of every test project with no failure.
- R15: The logs of `final-tester` are `<the report: path>.<n>.log`, n from 1 for each command in turn. The files it writes are `report:` and those logs. [CHANGED - was: `The only file you write is report:`]
- R16: After a second unread run `final-tester` writes the reason to `report:` and returns `VERDICT: UNKNOWN`. Its return is exactly one of `VERDICT: PASS`, `VERDICT: FAIL`, `VERDICT: SKIP`, `VERDICT: UNKNOWN`. [CHANGED - was: no `UNKNOWN`]
- R17: The word `once` in the body and the description of `final-tester` means: never run again a run that was read, to get a pass. An unread run is no run. [CHANGED - was: `once each` with no condition, in its body and its description]
- R18: `task-reviewer` runs the task's `Verify` by the reference (R7), log `<the report: path>.<n>.log`. After a second unread run it writes the line `- Minor | - | Verify not read: <reason>`; the task does not fail for it and the other checks decide the verdict.
- R19: `task-coder` runs `Verify`, and on a fix the tests the findings name, by the reference (R7), log `<the blocked: path>.<n>.log`; its brief always names `blocked:`. After a second unread run it writes the reason to `blocked:` and returns `STATUS: BLOCKED` (the existing rule `Verify cannot run here`).
- R20: `simple-coder` runs its checks and the full test suite by the reference (R7); in the simple flow and the direct flow the full test suite is run by `simple-coder` (`goal: run the full test suite once and fix what the change broke`), with no separate tester. Its log is `<the blocked: path>.<n>.log` when the prompt names `blocked:` (the simple flow), else `<repository root>/.temp/viber/test-logs/<n>.log` (the direct flow, whose prompt names no file path at all).
- R21: After a second unread run of the full test suite, or of any other check it runs by the reference (the typecheck, the build, the test files it touched), `simple-coder` returns `STATUS: BLOCKED` with the reason in `REASON:`. No script changes for it: the step is sent once more, and a second `BLOCKED` closes the run with `## Unfinished`, no ` (built)`, `END` ending on `/viber:intent <outcome>`.
- R22: At the close step `tests` of the build, the word `UNKNOWN` sets the close's `tests` value to `UNKNOWN`, appends to the outcome notes `- tests | the tester could not read the result:` followed by the text of `report:`, opens no repair round and enters the writers. The run is not clean: no ` (built)`, and `END` ends on `/viber:intent <outcome>`. [CHANGED - was: `UNKNOWN` was handled like any unknown word: the note `- tests | the tester returned no verdict` and `tests` left at `not run`]
- R23: `END` of the build prints the sentence `The test result could not be read.` when `tests` is `UNKNOWN`.
- R24: The brief of `final-tester` gets a line `refs: <the plugin's references directory>`. [CHANGED - was: the brief held only `report: <work>/review/tests.md`]
- R25: The brief of `simple-coder` in the simple flow gets a `refs:` line, for a stage, the full test run and the fix of the findings. [CHANGED - was: no `refs:` line, although the simple flow's script already resolves the references directory for the memory writer]
- R26: `direct.sh start` prints, after `STARTED`, the line `refs: <the plugin's references directory, absolute, forward slashes>`. The `implementor` skill carries that line into the prompt of every stage and of the full test run. [CHANGED - was: `direct.sh start` printed only `STARTED` and the stage prompt the skill writes held no `refs:` line]
- R27: The contracts follow the behaviour: the headers of `build.ts`, `simple.ts` and `direct.ts`, the pinned tests of the briefs and of `END`, and the `change together` lines of the repository's `CLAUDE.md` files for the new reference (R7), the new `refs:` lines (R24, R25, R26), the word `UNKNOWN` (R16, R22) and the `direct.sh` line (R26).

## Out of scope

- Nudging or messaging a waiting agent, and any timer in an orchestrating skill (R5).
- Test suites longer than 60 minutes: they end as an unread run (R11).
- Restricting the agents' tools in frontmatter, and any user setting or environment variable of the harness.
- The wording of the simple flow's goal lines (`run the full test suite once ...`) and of its `END` sentences stays as it is.

## Must not change

- The words `PASS`, `SKIP` and `FAIL` and their handling at the close step `tests`: `PASS` and `SKIP` set the close's `tests` value and enter the writers; `FAIL` or a report with a `Critical` line sets `FAIL` and opens a repair round (at most 2).
- A tester word other than those and `UNKNOWN`, with no `Critical` line, still notes `- tests | the tester returned no verdict`, leaves `tests` at `not run` and enters the writers.
- A run is clean only with `tests` at `PASS` or `SKIP`. `END` prints `The tests fail.` only on `FAIL`. `facts.md` carries `tests: <value>` to the finalizer, which lists no allowed values.
- `LOST` for a return without the note, and every existing brief label and return line of the four agents, the `refs:` line that `task-coder` and `task-reviewer` already get included.
- A committed `state.json` of an older run still loads and a newer one loads in an older plugin version: no field or `Step` is renamed or dropped; `UNKNOWN` is a new value of the existing string field `tests`.
- A return of an id no step awaits changes nothing, in `build.sh` and in `simple.sh`. `build.sh` does so already for a task whose open id differs and for a close that does not hold the id, and the header of `build.ts` states it in the contract; `simple.sh` does so already and its test `a return of an id not awaited changes nothing` pins it.
- The existing lines of `direct.sh` (`STARTED`, `SKILL: viber:commit`, `END`) stay as they are; the line of R26 is added after `STARTED`.

## Decisions

- D1: Scope, decided by the user: all three flows (the three orchestrating skills, the four agents). Rejected: only the full flow, since the simple flow has the same gap in `simple-implementor` and `simple-coder`.
- D2: Decided by the user: R1 and R3. Rejected: giving the later return a call too, which the script ignores; reason: after `END` the run is archived and such a call exits 2 with `cannot read the spec`, and the experiment showed the later return may hold no verdict line.
- D3: Decided by the user: the tester's second unread run returns `UNKNOWN` (R16), handled by the script as R22. Rejected: `VERDICT: FAIL` with one `Critical` line, which sends a repair coder that cannot repair an unreadable run.
- D4: Decided by the user: the reviewer's second unread `Verify` is a `Minor` line (R18). Rejected: a `Critical` line, which opens fix rounds no coder can act on, holds the task after 2 and skips the tasks after it; the full test suite at the close still catches a regression.
- D5: Decided by the user: the tester's and the reviewer's logs lie beside `report:` (R15, R18). Rejected: a new brief line `log:` naming a path under `.temp/`, which needs script and pinned test changes.
- D6: Stated by the user: the final tester must never cut the log (R9), because it would never learn whether everything passed.
- D7: Decided by the user: `simple-coder` returns `BLOCKED` after a second unread full test suite (R21). Rejected: `STATUS: DONE` with a `DEVIATION:` line, which closes the run as clean.
- D8: Decided by the user: `task-coder` returns `BLOCKED` after a second unread `Verify` (R19). Rejected: `STATUS: DONE` with a `DECISION` line in `notes:`.
- D9: Decided by the user: a command moved to the background is waited for up to 5 calls, 60 minutes (R11). Rejected: stopping it at once, so that a suite longer than 10 minutes never gets `PASS`; and a limit of 2 calls, 30 minutes.
- D10: Decided by the user: the orchestrator only waits on an interim return with no verdict (R2, R5). Rejected: one `SendMessage` to that agent asking for its line; reason: no implementor talks to a running agent today, each correction is a new dispatch printed by the script with its guidance in files, and how the harness resumes an agent with running background work was not verified.
- D11: Decided by the user: coder logs lie beside `blocked:`, else under `.temp/viber/test-logs/` (R19, R20). Rejected: always `.temp/viber/test-logs/`.
- D12: Decided by the user, against the recommended option, no reason given: the run rules live in one reference file read through `refs:` (R7). Rejected: the same text in each of the four agent files with a `change together` line.
- D13: Decided by the user: one change, one plan, one build, no parts. Rejected: three parts (the orchestrating skills; the full flow's agents and script; `simple-coder`).
- D14: Decided by the user: `direct.sh start` prints the `refs:` line (R26). Rejected: the `implementor` skill writing `refs: ${CLAUDE_SKILL_DIR}/../../references` itself; reason: the script resolves the directory as `simple.ts` does, with no `..` in the path.
- D15: Decided by the user: `END` gets the sentence of R23. Rejected: no sentence, the reason standing in the outcome only.
- D16: Decided by the user: a run the agent stopped past the wait limit ends as a second unread run does (R11).
- D17: Decided by the user: `simple-coder` returns `BLOCKED` after a second unread run of any check it runs by the reference, the same as for the full test suite (R21). Rejected: `STATUS: DONE` with the `CHECK:` line naming that check as unread, which commits the stage with only the final full test suite to verify it.

## Contracts

The harness note that marks an interim return (R1), on the completion notification of a subagent that ended its turn while a background command of its own still ran:

```
This agent stopped with background work of its own still running. It may resume on its own when that work completes or reports, and the same task-id notifies again if it does; the result below may be interim.
```

## Constraints

- `.ts` files run directly on Node 22.18+: `.ts` import extensions, erasable syntax only. A path from argv, cwd or git has every `\` turned to `/`.
- Skill descriptions load into every session and stay minimal: no description changes but that of `final-tester` (R17).
- The tests are characterizations that pin briefs, notes and `END` lines byte for byte: an expectation changed on purpose is marked with a `// Changed on purpose: ...` comment.
- No file ever holds an em dash or an en dash.
- A log is never committed: a commit of a build step takes of the run's work directory only the files it names and the archive removes that directory, so a file beside `report:` or `blocked:` in it is never committed; paths under `.temp/` are never committed in the simple and direct flows.
- Found by experiment in this harness: a foreground Bash call that reaches its timeout is not killed: the command is moved to the background and goes on (tool result: `Command did not complete within its 20s timeout and was moved to the background ...`). The Bash timeout defaults to 120000 ms and its maximum is 600000 ms.
- Found by experiment in this harness: a foreground Bash call running a loop that checks a log for a line and sleeps between checks holds the agent's turn open until the line appears. The `Monitor` tool does not: it returns at once and only promises a notification.
- Found by experiment in this harness: an agent that ended its turn with no verdict while its background command ran was invoked again when the command ended, and the parent got a second notification of the same agent carrying `VERDICT: PASS`. An agent that ended its turn with `VERDICT: PASS` while its background command ran was also invoked again, and the parent got a second notification that carried no verdict line. A second notification arrives only when the background work ends.
- Found by experiment in this harness: no frontmatter field of an agent definition turns off `run_in_background`; `disallowedTools` removes whole tools only.
- Assumed, not verified without the agents' transcripts: the final tester's second notification never came because its background work never ended; a possible cause is the pipe `dotnet test | tail` held open by processes `dotnet` left running.
- Assumed: the harness behaviour of the four experiment lines above, observed in this session, is the same in a build session whose orchestrator runs on the model `sonnet`.

## Tests

`node --test "tests/**/*.test.ts"` from the repository root. The script behaviour (R6, R22 to R26) is tested through the fake ports of `fake-ports.ts` (`build-close.test.ts`, `simple-run.test.ts`) and the direct flow's tests. The skill and agent files are prompts with no unit test.

## Root cause

The orchestrating skills have no rule for an interim return (R1, R2, R4), and the agents run a test or build command under no rule (R7, R17). Reporting `LOST` for an interim return does harm today: for a reviewer the script sends a second reviewer beside the first, and a second `LOST` commits the task `unreviewed`; for a coder a second coder works in the same tree; for the tester the close moves on with the note `- tests | the tester returned no verdict` and `tests: not run`.
