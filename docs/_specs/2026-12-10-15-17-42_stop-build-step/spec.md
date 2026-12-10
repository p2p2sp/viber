# Stop a build step on the user's request

The user stops one running step of a build and the later steps run anyway.

## Goal

During a build of the Full flow or the Simple flow, the user cannot stop one running step (for example the Final test run) and have the later steps run anyway. The build skills cannot act on such a message today: they may not ask the user, have no tool to stop an agent, and, while an agent runs, may write only one line naming the step awaited. A user watching a long or stuck step has no way to cut it short and still get the rest of the run.

## Requirements

- R1: Each build skill holds the tool `TaskStop`. [CHANGED - was: spec-implementor holds `Agent`, `TaskCreate`, `TaskUpdate`, `TaskList` and `build.sh`; simple-implementor the same plus `Skill`]
  - R1.1: spec-implementor (Full flow)
  - R1.2: simple-implementor (Simple flow)
- R2: On a user message asking to stop, the skill stops every running agent whose step or name the message names (for example "tests", "T3", "memory", "all writers") and makes, for each, its one call of the flow's script with the return word `STOPPED` (Contracts).
- R3: The skill stops nothing, writes one line saying nothing was stopped, and keeps waiting for the running agents' returns; that line is the one-line message the skill may already write while an agent runs, so it does not end the build.
  - R3.1: no running agent matches the message
  - R3.2: the message names the finalizer
  - R3.3: in the Simple flow, the message names the review (the built-in `code-review` skill, not an agent)
- R4: A stop seen after the agent's return arrived and its call was made does nothing; the skill writes one line that the step already finished, a one-line message as in R3 that does not end the build.
- R5: A stop seen before the agent's return makes the call carry `STOPPED`, and a later return of that agent gets no call.
- R6: Each stop is recorded as a note in the outcome's `## Notes`, worded as each step's `R` gives it; a stop alone does not make a run unfinished, bar R16 and R18.
- R7: Full flow, a stopped Final test run sets the close's test result to `STOPPED` (Contracts), and `facts.md` shows `tests: STOPPED`.
- R8: Full flow, a test result `STOPPED` counts toward a clean run like `SKIP`. [CHANGED - was: a run is clean only with no partial close and the tests `PASS` or `SKIP`]
- R9: Full flow, a stopped Final test run gets the note `- tests | stopped by the user`, END prints no sentence about the tests, and the close goes on to the writers.
- R10: Full flow, a stopped repair coder of the tests gets the note `- tests | failing, the repair coder was stopped by the user:` followed by the failures of `fix/tests-<round>.md`; the test result stays `FAIL`, so the run is not clean; the close goes on to the writers. [CHANGED - was: like any return other than `DONE`, the note `- tests | failing, the repair coder returned <word>:`, then the writers]
- R11: Full flow, a stopped final review gets the note `- final review | stopped by the user`, then the tests. [CHANGED - was: a review without report gets the note `- final review | returned no report`, then the tests]
- R12: Full flow, a stopped final fix gets the note `- final review | not fixed, stopped by the user:` followed by the findings; nothing is committed; then the tests. [CHANGED - was: like any return other than `DONE`, the note `not fixed, the coder returned <word>` with the findings]
- R13: Full flow, a stopped writer of the close's trio gets the note `- <memory|rules|qa> | stopped by the user`, and its paths are restored to HEAD, none of `before`.
  - R13.1: memory: the writer's paths
  - R13.2: rules: the writer's paths
  - R13.3: qa: `qa.md` and `qa.e2e.md` beside the spec
- R14: Full flow, after a writer is stopped, the other writers finish normally and the extensions start once the last writer returned.
- R15: Full flow, a stopped extension gets the note `- extension <name> | stopped by the user`; only its `out:` directory is restored or removed; its other changes stay uncommitted in the tree and END lists them under `Left uncommitted`; the other extensions of that step finish normally and the next step follows.
- R16: Full flow, a stopped task coder holds its task at once with the reason `stopped by the user`, with no second try; the tasks depending on it become `skipped`, the independent tasks keep running, and the run is not clean. [CHANGED - was: like any return other than `DONE`, one more try, the task held at the second]
- R17: Full flow, a stopped task reviewer has its task committed at once as `unreviewed` (state `done`), and its dependants start. [CHANGED - was: a silent review is sent again and the task committed `unreviewed` at the second]
- R18: Simple flow, a stopped stage coder closes the run with no second try, as a second `BLOCKED` closes it: what the step left is committed, no later step, writer or extension runs, the outcome gets `## Unfinished` and no ` (built)`, and END ends on `/viber:intent <outcome>`. [CHANGED - was: a second try, the run closing at the second failure]
- R19: Simple flow, a stopped step gets a note in the outcome, worded as in the Full flow, then the next step follows. [CHANGED - was: a return other than `DONE` gets a second try and a second failure closes the run]
  - R19.1: the Final test run: `- tests | stopped by the user`
  - R19.2: the fix: `- fix | stopped by the user`
  - R19.3: the memory writer: `- memory | stopped by the user`
  - R19.4: the rules writer: `- rules | stopped by the user`
  - R19.5: an extension: `- extension <name> | stopped by the user`, the form of today's extension notes
- R20: Simple flow, a stopped step has these of its changes restored:
  - R20.1: a stopped writer: its paths restored to HEAD, none of `before`
  - R20.2: a stopped extension: only its `out:` directory restored or removed, as R15

## Out of scope

- A split of the change into parts: it is one build.

## Must not change

- Every existing return word and its handling: `DONE`, `BLOCKED`, `LOST`, `PASS`, `FAIL`, `SKIP`, `UNKNOWN`, `UPDATED`, `NONE`, `WRITTEN`, `FOUND`.
- No user decides during a build: the skills still never ask the user.

## Decisions

- D1: The user stops a step by writing to the main session what to do; both build skills act on it with `TaskStop` (R1, R2).
- D2: A message naming no running agent stops nothing (R3). Rejected: stopping every running agent when the message names none.
- D3: What the skill sees first counts (R4, R5). Rejected: the stop always wins, since it would need undoing state already written.
- D4: A stopped Final test run is stored as `STOPPED` (R7). Rejected: storing `SKIP`, since `facts.md` would then read as if there were no tests.
- D5: A stopped repair coder leaves the tests `FAIL` (R10). Rejected: counting the tests as `STOPPED`, since the tests are known to fail.
- D6: A stopped final fix commits nothing (R12). Rejected: committing what the coder changed so far as a partial fix.
- D7: A stopped writer's paths are restored to HEAD (R13). Rejected: leaving its changes uncommitted in the tree.
- D8: A stopped extension has only its `out:` directory restored or removed (R15). Rejected: restoring every path changed since the step was sent, since it could wipe the work of another extension running in the same step.

## Contracts

The return word `STOPPED` in each flow's call, and the new value of the close's test result in `state.json`:

```
build.sh "<plan>" "<id>" "STOPPED"
simple.sh "<plan>" "<session-id>" "<id>" "STOPPED"

close.tests: PASS | SKIP | FAIL | UNKNOWN | STOPPED
```

## Constraints

- A `state.json` is resumed by a later version: a new field is optional, and a new value must not break an older reader of `close.tests`.
- The return word changes together, per flow, in the script's header, its step handlers and the skill.
- Assumed (unverified): the main session receives the user's message while the skill's agents run in the background, and `TaskStop` stops such an agent.

## Tests

The seam is each flow's script library fed a return of an id: the close steps and the task loop of the Full flow, the steps of the Simple flow, at the unit layer under `node:test`. No test covers the Full flow's task loop today.

## Code

- viber/skills/spec-implementor/SKILL.md:4 | tools `Agent`, `TaskCreate`, `TaskUpdate`, `TaskList`, `build.sh` | R1
- viber/skills/spec-implementor/SKILL.md:10 | the skill never asks the user | R2, R3
- viber/skills/spec-implementor/SKILL.md:28 | "One call an agent" | R5
- viber/skills/spec-implementor/SKILL.md:59 | until `END` every message holds a tool call, a text-only message ends the build; while a dispatched agent or skill runs, a message is one line naming the step awaited | R3, R4
- viber/skills/simple-implementor/SKILL.md:4 | the same tools plus `Skill` | R1
- viber/skills/simple-implementor/SKILL.md:12 | the skill never asks the user | R2, R3
- viber/skills/simple-implementor/SKILL.md:62 | a text-only message ends the build; while a dispatched agent or skill runs, a message is one line naming the step awaited | R3, R4
- viber/skills/spec-implementor/scripts/build.ts:35-40 | header lists `<WORD>` | R2
- viber/skills/spec-implementor/scripts/lib/build-run.ts:196 | the return word is upper-cased only, never validated | R2
- viber/skills/spec-implementor/scripts/lib/build-close.ts:59-106 | `writer.paths` of the memory and rules writers | R13
- viber/skills/spec-implementor/scripts/lib/build-close.ts:151-161 | `facts` writes `facts.md` | R7
- viber/skills/spec-implementor/scripts/lib/build-close.ts:179-180 | END lists `Left uncommitted` | R15
- viber/skills/spec-implementor/scripts/lib/build-close.ts:187 | `clean = !close.partial && (tests PASS or SKIP)` | R8
- viber/skills/spec-implementor/scripts/lib/build-close.ts:263 | an extension's `out:` directory `<work>/ext/<name>` | R15
- viber/skills/spec-implementor/scripts/lib/build-close.ts:294 | a return of an id nobody awaits changes nothing and prints `WAIT` | R5
- viber/skills/spec-implementor/scripts/lib/build-close.ts:298-301 | extensions start once the last writer returned | R14
- viber/skills/spec-implementor/scripts/lib/build-close.ts:302-307 | a review without report notes `- final review | returned no report`, then `tests` | R11
- viber/skills/spec-implementor/scripts/lib/build-close.ts:311-317 | a final fix other than `DONE` notes `not fixed, the coder returned <word>` with the findings | R12
- viber/skills/spec-implementor/scripts/lib/build-close.ts:320-341 | `close.tests` takes `PASS`, `SKIP`, `FAIL`, `UNKNOWN` | R7
- viber/skills/spec-implementor/scripts/lib/build-close.ts:342-345 | a repair coder other than `DONE` notes `- tests | failing, the repair coder returned <word>:` and enters `writers` | R10
- viber/skills/spec-implementor/scripts/lib/build-tasks.ts:128-146 | `hold` skips the dependants | R16
- viber/skills/spec-implementor/scripts/lib/build-tasks.ts:149-154 | `retry` sends a coder once more | R16
- viber/skills/spec-implementor/scripts/lib/build-tasks.ts:220-238 | `coderBack` holds the task at the second return other than `DONE` | R16
- viber/skills/spec-implementor/scripts/lib/build-tasks.ts:240-256 | `reviewBack` sends a silent review again, commits `unreviewed` at the second (`MAX_LOST = 2`) | R17
- viber/skills/spec-implementor/scripts/lib/build-tasks.ts:276 | a return of an id nobody awaits changes nothing and prints `WAIT` | R5
- viber/skills/simple-implementor/scripts/simple.ts:49-56 | header lists the return words | R2
- viber/skills/simple-implementor/scripts/lib/simple-run.ts:263-266 | the `- extension <name> | ...` notes | R19
- viber/skills/simple-implementor/scripts/lib/simple-run.ts:551-557 | `fail` closes the run after a second `BLOCKED` | R18
- viber/skills/simple-implementor/scripts/lib/simple-run.ts:560-585 | `event` gives a second try, a second failure closes the run (`MAX_TRIES = 2`) | R19, R20
- viber/skills/simple-implementor/scripts/lib/simple-run.ts:641 | a return of an id nobody awaits changes nothing and prints `WAIT` | R5
- .claude/rules/viber/build-state.md | a new field of `state.json` is optional, a new value must not break an older reader | R7
- tests/skills/spec-implementor/scripts/lib/build-close.test.ts:356 | test of `UNKNOWN` at the close | R7, R8
- tests/skills/spec-implementor/scripts/lib/build-close.test.ts:379 | test of an unknown word at the close | R2
- tests/skills/simple-implementor/scripts/lib/simple-run.test.ts | tests of the Simple flow's steps | R18, R19, R20
- tests/skills/simple-implementor/scripts/lib/simple-extensions.test.ts | tests of the Simple flow's extensions | R19, R20
