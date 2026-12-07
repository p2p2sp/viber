Invoke the viber:spec-implementor skill to implement this plan.

# ADR review question in the planner (phase P2)

Spec: docs/_specs/2026-12-07-15-42-50_adr-review-question/spec.md
Plan: C:/Users/dariu/.claude-p2p2/plans/atomic-humming-teapot-of-68c6fe40-7963-44c8-9c4d-1cff12a267e8.md

## Order

- Wave 1: T1

## Tasks

### T1 - Ask the user about each staged ADR group in the planner
Delivers: In the full flow the planner asks the user to save or drop each staged decision record group before the draft, and an unsaved group never lands in the plan.
Covers: R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, R13, R14, R15, D1, D2, D3, D4, D5, D6
Files: viber/skills/planner/SKILL.md, viber/skills/planner/scripts/plan.sh, CLAUDE.md, viber/CLAUDE.md, tests/skills/planner/scripts/lib/plan-run.test.ts
Blocked-by: none
TDD: none (no-runtime)
Tests: unit
Seam: runPlan(["adr", <adr dir>]) in viber/skills/planner/scripts/lib/plan-run.ts | tests/skills/planner/scripts/lib/plan-run.test.ts
Model: haiku
DoD:
- The Map step of `viber/skills/planner/SKILL.md` runs `plan.sh adr` as R1 and D5 state, skips it as R2 states, and asks no ADR question after the answers R3 names.
- The skill batches the ADR questions as R4 states and builds each question as R5, R6 (D1), R7 and R8 (D2) state.
- The skill drops each group not saved with one `plan.sh drop` call as R9 and D6 state, keeps a saved group staged as R10 states, and goes on to the Draft step as R11 and D3 state.
- The sentence R12 names is gone from the `viber:adr` dispatch bullet; the dispatch itself stays.
- `## Questions` holds an ADR block as R13 states; the Conflict, Size, Refused and Failed blocks and the closing bullets for Fix the spec, Split the spec, Stop and Fix again read as before.
- The `adr` entry of the root `CLAUDE.md` and the `plan.sh adr` entry of `viber/CLAUDE.md` state what R14 asks.
- The `Contract:` header of `viber/skills/planner/scripts/plan.sh` holds the two additions of R15 (D4); its `exec` line is unchanged.
Verify: node --test tests/skills/planner/scripts/lib/plan-run.test.ts => all tests pass
