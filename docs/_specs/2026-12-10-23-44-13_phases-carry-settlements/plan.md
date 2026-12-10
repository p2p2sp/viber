Invoke the viber:spec-implementor skill to implement this plan.

# Phases carry the settlements of the interview

Spec: docs/_specs/2026-12-10-23-44-13_phases-carry-settlements/spec.md
Plan: /Users/dario/.claude-p2p2/plans/pure-munching-dolphin-of-25a26e1a-8e4c-4f70-8099-636a85170385.md
ADR: .temp/viber/2026-12-10-23-44-13_phases-carry-settlements/adr/20261210235430-confirmed-understanding-is-phases.md

## Order

- Wave 1: T1, T2, T3, T6
- Wave 2: T4
- Wave 3: T5

## Tasks

### T1 - Print the phases section in the shared understanding
Delivers: With parts, the shared understanding intent prints holds the section of the phases in the format of `## Phases`, the assumed facts in it as `- assumed:` lines, so the user's confirmation covers the whole section.
Covers: R1, R2, R3, R4, D1
Files: viber/skills/intent/references/parts.md, viber/skills/intent/SKILL.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- `viber/skills/intent/references/parts.md` tells intent to print, with parts, the section of the phases in the format R1 gives, in place of the free list of parts and shared facts.
- `parts.md` holds that section to the language R2 names.
- `parts.md` ends each decision line of the section as R3 gives it, and only where R3 allows it.
- `parts.md` writes each assumed fact as the line of R4, in its phase (R4.1) or among the shared facts (R4.2).
- `viber/skills/intent/SKILL.md`: with parts, the printed understanding holds the section of R1, and its rule on assumed facts sends each one into that section as R4 gives it.
Verify: claude plugin validate . => exits 0 and reports no error

### T2 - Copy the confirmed phases section verbatim
Delivers: In a split change the `## Phases` of the intent file and of the plan file is the section the user confirmed in the understanding, with the corrections given at the confirmation, and the copier composes none of it.
Covers: R5, R17, D1
Files: viber/skills/spec/SKILL.md, viber/skills/simple-plan/SKILL.md, CLAUDE.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- Step 3 of "Intent file" in `viber/skills/spec/SKILL.md` appends `## Phases` to the intent file as the copy R5 gives, and no longer composes the section from the conversation (R5.1).
- The "With parts" line of step 2 in `viber/skills/simple-plan/SKILL.md` writes `## Phases` into the plan file as the copy R5 gives, and no longer composes the section from the conversation (R5.2).
- The bullet "A split change" of `CLAUDE.md` says nothing false about how `## Phases` is made by the spec skill and `simple-plan` (R17.1).
Verify: claude plugin validate . => exits 0 and reports no error

### T3 - Check the assumed lines when the next phase starts
Delivers: In an interview started from an `outcome.md`, intent has `Explore` check each `- assumed:` line of the current phase and of the shared facts, states a confirmed one as a fact and puts every other one to the user as a question.
Covers: R6, R7, D2
Files: viber/skills/intent/references/next-phase.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- `viber/skills/intent/references/next-phase.md` has `Explore` check in the code each `- assumed:` line of the current phase (R6.1) and of the shared facts (R6.2), and no longer takes such a line as settled.
- `next-phase.md`: a confirmed line is stated in the understanding as a fact (R7.1).
- `next-phase.md`: a refuted line (R7.2) and a line the code cannot settle (R7.3) are each put to the user as a question.
Verify: claude plugin validate . => exits 0 and reports no error

### T4 - Read the build's record when the next phase starts
Delivers: In an interview started from an `outcome.md`, intent reads what the build recorded in that file, asks the user to keep the line or follow what was built wherever the record contradicts a settled line, and states the built part of the current phase as done.
Covers: R8, R9, R10, R11, D3
Files: viber/skills/intent/references/next-phase.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- `viber/skills/intent/references/next-phase.md` tells intent to read from the outcome file `## Summary` (R8.1), `## Unfinished` (R8.2) and the `- decision |` lines of `## Notes` (R8.3).
- `next-phase.md`: a line of the current phase (R9.1) or of the shared facts (R9.2) that one of those readings contradicts becomes the question of R9.
- `next-phase.md`: a line no reading contradicts raises no question (R10).
- `next-phase.md`: the understanding states as done what R11 names, not as work to build.
Verify: claude plugin validate . => exits 0 and reports no error

### T5 - Carry the interview's changes into the copied phases
Delivers: In an interview started from an `outcome.md`, the `## Phases` of the intent file and of the plan file is that file's section with each line the interview changed in its new text, every line of a later phase as it was.
Covers: R12, R13, R14, R17, D4
Files: viber/skills/intent/references/next-phase.md, viber/skills/spec/SKILL.md, viber/skills/simple-plan/SKILL.md, CLAUDE.md
Blocked-by: T3, T4
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- Step 3 of "Intent file" in `viber/skills/spec/SKILL.md`: from an `outcome.md` the section is copied into the intent file as R12 gives it, no longer verbatim in whole (R12.1).
- The "With parts" line of step 2 in `viber/skills/simple-plan/SKILL.md`: from an `outcome.md` the section is copied into the plan file as R12 gives it, no longer verbatim in whole (R12.2).
- Both copies give a changed line its new text: the settled text of a replaced line (R13.1), the plain line for a confirmed `- assumed:` line (R13.2), the text of the user's answer for a refuted one (R13.3).
- Both copies change no line of a later phase (R14).
- `viber/skills/intent/references/next-phase.md` sends each line the interview changed to the copy of `## Phases` in the text R13 gives it (R13.1, R13.2, R13.3), no line of a later phase among them (R14).
- The bullet "A split change" of `CLAUDE.md` says nothing false about how the next phase starts from the outcome and how `## Phases` is copied from it (R17.1).
Verify: claude plugin validate . => exits 0 and reports no error

### T6 - Never take an assumed phases line as proof
Delivers: `memory-editor` and `memory-writer` take no `- assumed:` line of a `## Phases` section as proof, wherever in the section it stands.
Covers: R15, R16, D5
Files: viber/agents/memory-editor.md, viber/agents/memory-writer.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- The proof rule of `viber/agents/memory-editor.md` takes a `- assumed:` line of a `## Phases` section as never proof (R15.1), also in a phase marked ` (built)` (R16.1) and among the shared facts (R16.2).
- The proof rule of `viber/agents/memory-writer.md` takes a `- assumed:` line of a `## Phases` section as never proof (R15.2), also in a phase marked ` (built)` (R16.1) and among the shared facts (R16.2).
Verify: claude plugin validate . => exits 0 and reports no error
