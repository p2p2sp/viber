Invoke the viber:spec-implementor skill to implement this plan.

# Pull request after the build

Spec: docs/_specs/2026-12-15-20-29-35_pull-request-after-build/spec.md
Plan: /Users/dario/.claude-p2p2/plans/joyful-tickling-teapot-of-b5ced11c-201a-4f22-94ec-87cf654cfac8.md

## Order

- Wave 1: T1, T2, T6, T8, T9
- Wave 2: T3
- Wave 3: T4
- Wave 4: T5
- Wave 5: T7

## Tasks

### T1 - Read the current branch through the git port of the flows
Delivers: The git port the three flows share names the current branch, or none on a detached HEAD or outside a repository.
Covers: R1, R2
Files: viber/skills/spec-implementor/scripts/lib/ports.ts, viber/skills/spec-implementor/scripts/lib/adapters/git.ts, tests/fake-ports.ts
Blocked-by: none
TDD: none (shape)
Tests: composite
Seam: closeEvent, closeStep | tests/skills/spec-implementor/scripts/lib/build-close.test.ts
Model: haiku
DoD:
- The `Git` port has a read of the current branch, null when HEAD is detached or the directory is in no repository.
- The git adapter answers it with `git symbolic-ref --quiet --short HEAD`, null on any failure, with nothing printed.
- The fake git of the tests answers it with a branch a test sets, null when none is set.
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-close.test.ts => every test passes, none changed

### T2 - Say in END of the full flow that the user stopped the tests
Delivers: A full flow build whose tests the user stopped says so at its end.
Covers: R10, R27, D6
Files: viber/skills/spec-implementor/scripts/lib/build-close.ts, viber/skills/spec-implementor/scripts/build.ts, CLAUDE.md, tests/skills/spec-implementor/scripts/lib/build-close.test.ts
Blocked-by: none
TDD: required
Tests: composite
Seam: closeEvent, closeStep | tests/skills/spec-implementor/scripts/lib/build-close.test.ts
Model: sonnet
DoD:
- After a `STOPPED` test run `END` has one sentence saying the user stopped the tests, at the place of the sentences for `FAIL` and `UNKNOWN`, with and without a `branching:` group in the configuration (R10); the existing test asserting that `END` says nothing changes with it.
- The header of `build.ts` states that sentence instead of the silence of `END` (R10). (no test)
- The root `CLAUDE.md` defines a build closed in full with the tests `PASS`, `SKIP` or `STOPPED` (R27). (no test)
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-close.test.ts => every test passes, the one on the sentence for stopped tests included

### T3 - End the full flow on the pull request hint
Delivers: A full flow build closed in full on a branch matching a type ends on the `/viber:pr-create` command with the plan's issue.
Covers: R1, R2, R3, R4, R7, R8, R9, R11, R12, R14, R26, D1, D2, D3, D4, D5, D7
Files: +viber/skills/spec-implementor/scripts/lib/build-hint.ts, viber/skills/spec-implementor/scripts/lib/build-close.ts, viber/skills/spec-implementor/scripts/build.ts, viber/skills/spec-implementor/SKILL.md, README.md, CLAUDE.md, tests/skills/spec-implementor/scripts/lib/build-close.test.ts
Blocked-by: T1
TDD: required
Tests: composite
Seam: closeEvent, closeStep | tests/skills/spec-implementor/scripts/lib/build-close.test.ts
Model: sonnet
DoD:
- A run with every task done, the tests `PASS`, `SKIP` or `STOPPED` and no phase left, on a branch matching a type by R3, prints the two lines of the hint as the last lines of `END`, after the `Outcome:` line (R1.1, R4.1).
- The command carries the issue the build reads from the plan's `Issue:` line: a number as `#<n>`, a link unchanged, to another repository too (R12); with no issue read it is the bare command (R14).
- A run with a held or skipped task, or with the tests `FAIL` or `UNKNOWN`, has no hint and keeps its `/viber:intent` line last (R2.1).
- A run closed in full with a phase left has no hint and keeps its `/viber:intent` line last (R2.2).
- With no `branching:` group (R2.3), on a detached HEAD (R2.4) and on a branch matching no type (R2.5) `END` has no line of the hint.
- With a file left uncommitted the hint still ends `END`, after the `Left uncommitted` line (R7), and no `gh` call is made for the hint (R8).
- The header of `build.ts` states the hint, its condition and its place among the `END` lines (R1.1). (no test)
- The `spec-implementor` skill relays the hint as R9 says (R9.1), the rest of its relay unchanged. (no test)
- `README.md`, where it speaks of the end of a build (R26.1), and the full flow lines of the root `CLAUDE.md` (R26.2) describe the hint of the full flow; the sentence on `/viber:intent <outcome>` as the last line when something is left stays. (no test)
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-close.test.ts => every test passes, those on the hint included

### T4 - End the short flow on the pull request hint
Delivers: A short flow build closed in full on a branch matching a type ends on the `/viber:pr-create` command with the plan's issue.
Covers: R1, R2, R4, R6, R7, R9, R11, R26, D2, D4, D7
Files: viber/skills/simple-implementor/scripts/lib/simple-run.ts, viber/skills/simple-implementor/scripts/simple.ts, viber/skills/simple-implementor/SKILL.md, README.md, CLAUDE.md, tests/skills/simple-implementor/scripts/lib/simple-run.test.ts, tests/skills/simple-implementor/scripts/lib/simple-writers.test.ts
Blocked-by: T1, T3
TDD: required
Tests: composite
Seam: runSimple | tests/skills/simple-implementor/scripts/lib/simple-run.test.ts, tests/skills/simple-implementor/scripts/lib/simple-writers.test.ts
Model: sonnet
DoD:
- A run with no failed step recorded and no phase left, on a branch matching a type, prints the two lines of the hint as the last lines of `END`, after the lines on the commits and on what is left uncommitted (R1.2, R4.2, R7).
- The command carries the plan's `Issue:` value only when the whole value is one issue reference; several issues or free text give the bare command, while the outcome's `Issue:` line is written as today (R11.2).
- A run whose final tests (R6.1) or whose fix of the findings (R6.2) the user stopped still ends on the hint, and its `stopped by the user` line stays in `END`.
- A run with a failed step (R2.1) and one with a phase left (R2.2) have no hint and keep the `/viber:intent` line last.
- With no `branching:` group `END` has no line of the hint (R2.3).
- The header of `simple.ts` states the hint, its condition and its place among the `END` lines (R1.2). (no test)
- The `simple-implementor` skill relays the hint as R9 says (R9.2), the rest of its relay unchanged. (no test)
- `README.md`, where it speaks of the end of a build (R26.1), and the Simple flow line of the root `CLAUDE.md` (R26.2) describe the hint of the short flow. (no test)
Verify: node --test tests/skills/simple-implementor/scripts/lib/simple-run.test.ts tests/skills/simple-implementor/scripts/lib/simple-writers.test.ts => every test passes, those on the hint included

### T5 - End "Build now" on the pull request hint
Delivers: A "Build now" build with no `BLOCKED` on a branch matching a type ends on the `/viber:pr-create` command with every issue it resolves.
Covers: R1, R2, R4, R5, R7, R9, R13, R14, R26, D2, D3, D8
Files: viber/skills/implementor/scripts/lib/direct-run.ts, viber/skills/implementor/scripts/direct.ts, viber/skills/implementor/SKILL.md, viber/skills/spec-implementor/scripts/lib/build-hint.ts, README.md, CLAUDE.md, tests/skills/implementor/scripts/lib/direct-run.test.ts
Blocked-by: T1, T3
TDD: required
Tests: composite
Seam: runDirect | tests/skills/implementor/scripts/lib/direct-run.test.ts
Model: sonnet
DoD:
- On a branch matching a type, `committed` after a `done` without `BLOCKED` prints the two lines of the hint as the last lines of `END`, after the lines on what is left uncommitted (R1.3, R4.3, R7).
- `done` with nothing to commit prints the same hint at the end of its own `END` (R1.4).
- `done` takes the issues of the conversation beside the files, and the hint of either call names all of them on its one command line in the order handed over (R13); none handed over gives the bare command (R14).
- `done` takes `BLOCKED` beside the files: the change is still handed to the commit skill and neither `committed` nor `done` prints the hint (R2.1, R4.3).
- With no `branching:` group (R2.3) and outside a git repository (R2.6) `END` has no line of the hint.
- The header of `direct.ts` and the usage text state the new arguments of `done` and the hint under `END` (R5, R13). (no test)
- The `implementor` skill hands `BLOCKED` to `done` after a second `BLOCKED` of a stage (R5.1) and of the final test run (R5.2). (no test)
- The `implementor` skill hands over the issues R13 names, in its order, never one mentioned only as context (R13). (no test)
- The `implementor` skill relays the hint as R9 says (R9.3), the rest of its relay unchanged. (no test)
- `README.md`, where it speaks of the end of a build (R26.1), and the Direct flow line of the root `CLAUDE.md` (R26.2) describe the hint of "Build now", the latter with the new arguments of `done`. (no test)
Verify: node --test tests/skills/implementor/scripts/lib/direct-run.test.ts => every test passes, those on the hint and on `BLOCKED` included

### T6 - Title a pull request of several issues by the whole change
Delivers: A pull request of two or more issues gets a title describing the whole change instead of the first issue's title.
Covers: R21, R22, R23, D12, D13
Files: viber/scripts/pr-facts.sh, viber/skills/pr-create/SKILL.md, tests/scripts/pr-facts.test.ts
Blocked-by: none
TDD: required
Tests: integration
Seam: pr-facts.sh | tests/scripts/pr-facts.test.ts
Model: sonnet
DoD:
- With two or more issues in the list, from the branch name or the footers, the block has an empty `TITLE=` and the title of every issue, in the order of the list, one whose lookup failed shown as not read (R21); the existing test expecting `TITLE=[20] Twenty` changes with it, and the title with one issue stays as it is.
- The header of `pr-facts.sh` states the title lines and the `gh` calls behind them (R21). (no test)
- The `pr-create` skill writes the title with two or more issues as R22 says. (no test)
- The `pr-create` skill picks the language of that title as R23 says. (no test)
Verify: node --test tests/scripts/pr-facts.test.ts => every test passes, the one on the title with several issues included

### T7 - Take issue references as arguments of pr-create
Delivers: The issues typed after `/viber:pr-create` join the pull request, and each one left out is named with its reason.
Covers: R15, R16, R17, R18, R19, R20, R26, R28, D3, D9, D10, D11, D16
Files: viber/scripts/pr-facts.sh, viber/skills/pr-create/SKILL.md, README.md, tests/scripts/pr-facts.test.ts
Blocked-by: none
TDD: required
Tests: integration
Seam: pr-facts.sh | tests/scripts/pr-facts.test.ts
Model: sonnet
DoD:
- `pr-facts.sh` takes any number of issue references, with or without `--target` and at any place among other words; a link to the current repository counts as its number (R15).
- Other words (R16.1), a bare number (R16.2) and a text holding an apostrophe (R16.3) among the arguments add no issue and end with exit 0; `--target` with a missing or empty value stays exit 2.
- The `ISSUE=` and `FOOTER=` lines follow the order of R17, each number once, at its first place.
- The `RERUN=` line carries the references of the call, and running it with the target filled in gives the same list and the same left-out issues (R18).
- A reference no footer names joins only while its issue is open; a closed one (R19.1), one that does not exist (R19.2) and one that could not be read (R19.3) are left out and printed each on a line of its own with the reason, the block staying `STATUS=ready`.
- A link to another repository is in no `ISSUE=`, `TITLE=` or `FOOTER=` line and is printed on a line of its own as left out, the block staying `STATUS=ready` (R20).
- A reference a footer also names stands at the place of the argument with no state check and no left-out line, when its issue is closed (R28.1), does not exist (R28.2) or cannot be read (R28.3).
- The header of `pr-facts.sh` states the arguments, the order of the list, the state checks, the left-out lines and the `RERUN=` line (R15). (no test)
- The `pr-create` skill hands the typed issue references to `pr-facts.sh` in one literal Bash line and reads that block instead of the preloaded one; its preload splices no typed text, and every other typed word stays guidance (R15, R16.3). (no test)
- The `pr-create` skill names each left-out issue to the user in one line with its reason and goes on (R19, R20). (no test)
- `README.md`, where it speaks of `/viber:pr-create`, describes the issue arguments (R26.1). (no test)
Verify: node --test tests/scripts/pr-facts.test.ts => every test passes, those on the arguments included

### T8 - Drop the stale parenthetical of the intent skill
Delivers: The `intent` skill says how a round is asked without a claim the branch questions break.
Covers: R24, D14
Files: viber/skills/intent/SKILL.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- The line on how a round is asked says it is asked in prose and never through `AskUserQuestion`, with no parenthetical (R24).
Verify: grep -c "only the final confirmation uses it" viber/skills/intent/SKILL.md => 0

### T9 - State the relay rules in the branch question reference
Delivers: After the branch question `intent` and `fixer` know from the reference alone what to tell the user.
Covers: R25, D15
Files: viber/skills/branch/references/before-build.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- The step that creates the branch says to tell the user its `branch:`, `base:` and `start:`, each with its meaning (R25.1).
- It says what to tell on a `note:` line (R25.2).
- It says what to tell on an `issue:` line (R25.3).
- It no longer points to the `branch` skill for these rules (R25).
Verify: grep -c "Relay the output as the" viber/skills/branch/references/before-build.md => 0
