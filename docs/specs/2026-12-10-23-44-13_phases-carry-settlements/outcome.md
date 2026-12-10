# Outcome: Phases carry the settlements of the interview

## Summary

Delivered: with parts, the shared understanding prints the phases section in the `## Phases` format, in the language of the conversation, with rejected options on decision lines and assumed facts as `- assumed:` lines (R1 to R4); the spec skill and `simple-plan` copy it verbatim from the confirmed understanding (R5); an interview started from an `outcome.md` has `Explore` check each `- assumed:` line of the current phase and the shared facts and treats it by the result (R6, R7), reads `## Summary`, `## Unfinished` and the `- decision |` lines, asks keep or follow on a contradicted line, asks nothing otherwise and states what is already built as done (R8 to R11), copies `## Phases` from the outcome with the lines the interview changed and no later phase touched (R12 to R14); `memory-editor` and `memory-writer` never take a `- assumed:` line as proof, wherever it stands (R15, R16); the split-change descriptions in the root and plugin project instructions and the readme match (R17).
Not delivered: none
Spec drift: none
Next: nothing

## Tasks

- T1 - Print the phases section in the shared understanding: done 5ec1ee7
- T2 - Copy the confirmed phases section verbatim: done dd315b4
- T3 - Check the assumed lines when the next phase starts: done 1701532
- T4 - Read the build's record when the next phase starts: done 48c23a1
- T5 - Carry the interview's changes into the copied phases: done 5d118bc
- T6 - Never take an assumed phases line as proof: done 68c11e9

## Notes

### T1

- decision | R4 gives no place for an assumed fact that no phase concerns | among the shared facts, as the fallback of R4.2

### T2

- decision | DoD.3 bullet "A split change" said "checked by spec-check.sh" for the section of both skills, but only the spec skill's copy reaches spec-check.sh (simple-plan has no spec check) | the sentence now says the spec skill's copy is checked by spec-check.sh, and names the source as the confirmed understanding

### T3

- decision | Confirmed shared-facts assumed line vs the rule that the understanding never lists the shared facts | The understanding states only the confirmed line itself as a fact, no other shared fact

### T5

- decision | How a changed line reaches the copy of `## Phases`, since no sub-agent sees the conversation | intent hands each changed line to the copy in the conversation before the spec or the plan is written; the spec skill and `simple-plan` apply the R13 rules to the outcome's section, and next-phase.md states the same rules
- decision | The CLAUDE.md bullet "A split change" still says the section is "copied verbatim from the section the user confirmed in the understanding" | kept: that clause describes the confirmed section, and the outcome exception (changed lines, later phases as they were) follows in the same bullet
