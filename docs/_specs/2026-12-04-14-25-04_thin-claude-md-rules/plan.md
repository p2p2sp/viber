Invoke the viber:spec-implementor skill to implement this plan.

# Thin CLAUDE.md rules

Spec: docs/_specs/2026-12-04-14-25-04_thin-claude-md-rules/spec.md
Plan: /Users/dario/.claude-dario/plans/hashed-brewing-peacock-of-7087fd85-bbc4-473e-9203-9505530a6a8f.md

## Order

- Wave 1: T1, T2, T3
- Wave 2: T4, T6
- Wave 3: T5, T7

## Tasks

### T1 - Admit to a node only what neither code nor tests show
Delivers: The node reference lets a fact into a node only when neither the code nor the tests show it, and forbids descriptions of what code does and couplings a test guards.
Covers: R1, R2, R3, D1
Files: viber/references/claude-md-nodes.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- The Fact test of `viber/references/claude-md-nodes.md` holds the condition of R1, verbatim, in place of today's conditions (2) and (3), and the condition of R2, verbatim, as the second new condition; the two conditions the spec's Must not change names keep their wording.
- The Never section of that file holds the two entries of R3, verbatim, beside its three entries of today.
Verify: grep -cE "Neither the code nor the tests show it|passes only when no test fails on breaking it|A description of what a script, a function or a flow does\.|A coupling a test guards\." viber/references/claude-md-nodes.md => 4

### T2 - Forbid in the root what the code or the tests show
Delivers: The root reference forbids descriptions of what code does and couplings a test guards, so a root sentence of that kind is reported for removal, and its traps are limited to what neither the code nor the tests show.
Covers: R4, R5, R6, D2
Files: viber/references/claude-md-root.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- The Never section of `viber/references/claude-md-root.md` holds the two entries R4 names, verbatim ("A description of what a script, a function or a flow does." and "A coupling a test guards."), beside its four entries of today.
- A root sentence those two entries forbid now falls under the Never section that `memory-editor` reports with its existing `claude: remove: <sentence>` line at `root: verify` (R6, D2): the reference names no new kind of `claude:` line.
- Item 5 of `## Contents` of that file ends as R5 words it; items 2 to 4 and the `## Setup prompt` section are byte for byte as before.
Verify: grep -cE "A description of what a script, a function or a flow does\.|A coupling a test guards\.|that neither the code nor the tests show\." viber/references/claude-md-root.md => 3

### T3 - Judge a coupling by the test that guards it
Delivers: Both memory agents search the whole repository for a test guarding a coupling: a guarded coupling is cut or never written, one with no guarding test stays.
Covers: R6, R7, R8, R9, R10, R20, D3, D8
Files: viber/agents/memory-editor.md, viber/agents/memory-writer.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- `viber/agents/memory-editor.md` tells the agent to judge a coupling by R7 and R8: it Greps the whole repository, not only `target:`, for the names the coupling ties, and the coupling is guarded when a file the project's test command runs would fail after a change of one side only.
- By that file a guarded coupling is cut from an existing node or section of `target:` and never written (R9), and a coupling for which no such test file is found stays, or may be written (R10, D3).
- With `root: verify`, that file has a root sentence stating a guarded coupling judged the same way and reported as a `claude: remove: <sentence>` line of the note, the root itself not edited (R6).
- `viber/agents/memory-writer.md` judges a coupling by R7 and R8 too, never writes a guarded one (R9) and may write one for which no guarding test file is found (R10).
- The `What leaves` section of `viber/agents/memory-writer.md` holds the entry of R20 beside its two entries of today, and the file gives the writer no other cleaning of existing lines (D8).
Verify: grep -ci "coupling" viber/agents/memory-editor.md viber/agents/memory-writer.md => a count above 0 for each of the two files

### T4 - Limit the sources of a new fact in update and rewrite
Delivers: In `mode: update` and `mode: rewrite` the memory editor adds a fact only from a `spec.md`, an `outcome.md` or an ADR record, and from the code only as a coupling no test guards.
Covers: R11, R12, D4, D5
Files: viber/agents/memory-editor.md
Blocked-by: T3
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- In `mode: update`, `viber/agents/memory-editor.md` takes a new fact only from the sources R11 names, the code among them only for a coupling no test guards, judged by the coupling rule T3 put into the file; the instruction "then add what the target lacks" is gone.
- The file says that beyond those sources the code serves only to disprove a line (R11), while a line with no proof is still cut (D5).
- `mode: rewrite` of that file still writes the nodes anew "by the same conditions and placement as in `update`" and so takes its facts from the sources of R11 only (R12): no wording of it admits a fact the code alone shows.
Verify: grep -c "add what the target lacks" viber/agents/memory-editor.md => 0

### T5 - Halve the node and chain budgets to 3000 and 8000 bytes
Delivers: `memory.sh check` sends back a node or a section over 3000 bytes and a chain over 8000 bytes, and the memory editor works to the same budgets.
Covers: R13, R14, R15, R16, D6
Files: viber/skills/memory/scripts/lib/memory-run.ts, viber/skills/memory/scripts/memory.ts, viber/agents/memory-editor.md
Blocked-by: none
TDD: none (shape)
Tests: none
Seam: none
Model: haiku
DoD:
- `NODE_BUDGET` and `CHAIN_BUDGET` of `viber/skills/memory/scripts/lib/memory-run.ts` hold the values of R13 and R14, so `check` counts a violation and its excess from them; `ROOT_BUDGET` stays 2000.
- The doc comment of `check()` in that file and the `Contract:` header of `viber/skills/memory/scripts/memory.ts` state the budgets of R13 and R14 at every place that stated 6000 or 16000 (R16).
- `viber/agents/memory-editor.md` states the budgets of R13 and R14 in its Write section and creates a section only by R15.
Verify: grep -cE "6000|16000" viber/skills/memory/scripts/lib/memory-run.ts viber/skills/memory/scripts/memory.ts viber/agents/memory-editor.md => 0 for each of the three files

### T6 - Halve the memory growth limit to 300 bytes a build
Delivers: A build whose memory writer grows the nodes and sections by more than 300 bytes net sends the writer back once with `take off:`, in the build close and in the Simple flow alike.
Covers: R17, R18, R19, D7
Files: viber/skills/spec-implementor/scripts/lib/build-growth.ts, tests/skills/spec-implementor/scripts/lib/build-close.test.ts, tests/skills/simple-implementor/scripts/lib/simple-writers.test.ts, viber/agents/memory-writer.md, viber/skills/spec-implementor/scripts/build.ts, viber/skills/simple-implementor/scripts/simple.ts, README.md, CLAUDE.md, docs/viber-flow.svg
Blocked-by: none
TDD: required
Tests: composite
Seam: closeEvent, runSimple | tests/skills/spec-implementor/scripts/lib/build-close.test.ts, tests/skills/simple-implementor/scripts/lib/simple-writers.test.ts
Model: sonnet
DoD:
- At the build close a net growth over the limit of R17 is an overrun: `closeEvent` notes the excess over 300 bytes and sends the memory writer back with `take off: <excess> bytes`, a second overrun restores from HEAD. The memory cases of `build-close.test.ts` (the writers table of "a state written before close.overruns" included) pin this through `MEMORY_LIMIT` of `build-growth.ts`; its rules cases stay at `RULES_LIMIT`, untouched (R19).
- At the Simple close the same limit holds: every memory case of `simple-writers.test.ts` (the overrun, the send-back, the restore, the growth measured from a coder's entry size, the cases meant to stay under the limit) is pinned against 300 bytes (R19).
- Each deliberately changed expectation of the two test files carries a `// Changed on purpose: ...` comment (R19).
- Every statement R18 names says 300 bytes: both mentions in `viber/agents/memory-writer.md`, the header of `build.ts`, the limits entry in the header of `simple.ts`, `README.md`, and the one line of the root `CLAUDE.md` that states the limit, no other line of that file changed.
- The text of `docs/viber-flow.svg` that states the growth limit of a build says 300 bytes (R18).
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-close.test.ts tests/skills/simple-implementor/scripts/lib/simple-writers.test.ts => every test passes, 0 fail

### T7 - Suggest a root sentence only when it passes the Fact test
Delivers: After a build the memory writer proposes a sentence for the root `CLAUDE.md` only when the sentence passes the Fact test of the node reference.
Covers: R21
Files: viber/agents/memory-writer.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- `viber/agents/memory-writer.md` writes a sentence to add to the root to `suggest:` only when it passes the Fact test of `<refs>/claude-md-nodes.md` (R21); the label `suggest:` and the format of its lines stay as they are.
Verify: grep -c "suggest:" viber/agents/memory-writer.md => at least 1, and the line that holds it names the Fact test
