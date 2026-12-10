# Outcome: Phases carry the settlements of the interview

## Tasks

- T1 - Print the phases section in the shared understanding: done 5ec1ee7
- T2 - Copy the confirmed phases section verbatim: done dd315b4
- T3 - Check the assumed lines when the next phase starts: done 1701532
- T4 - Read the build's record when the next phase starts: done 48c23a1
- T5 - Carry the interview's changes into the copied phases: done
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
