# Phases carry the settlements of the interview

The section of the phases is confirmed by the user, carries the assumed facts, and the next phase starts from what the build recorded.

## Goal

In a change split into phases, the next phase starts only from `outcome.md`, and the user of the plugin loses settlements of the first interview on the way to later phases. Three gaps cause it: nobody checks that `## Phases` is complete, assumed facts never reach it, and the next intent does not read what the build recorded about decisions, drift and unfinished work.

## Requirements

- R1: With parts, the shared understanding prints its section of the phases exactly in the format of `## Phases`: the shared facts as `- ` lines, then every phase in build order as `### P<n> - <title>` followed by its `- ` lines. [CHANGED - was: the shared understanding with parts has no format: it lists each part (number, title, its behaviours and settled facts) and the shared facts, and is printed whole as message text]
- R2: The section of R1 is in the language of the conversation.
- R3: In the section of R1 each decision line ends with the rejected option and its reason, only where the interview gave them.
- R4: In the section of R1 each assumed fact is a line `- assumed: <fact>`, placed by what it concerns: [CHANGED - was: no rule puts an assumed fact into `## Phases`]
  - R4.1: one phase: in that phase
  - R4.2: more than one phase: among the shared facts
- R5: The section of R1 is copied verbatim from the confirmed understanding as `## Phases`, with the corrections the user gave at the confirmation applied; the copier composes nothing of the section itself (an interview started from an `outcome.md`: R12). [CHANGED - was: the section is composed from the conversation: the shared facts, then `### P<n> - <title>` per phase, then `- ` lines (behaviours, each decision with the rejected option and the reason the interview gave, edge cases, what was left out, what must keep working)]
  - R5.1: the spec skill, into the intent file
  - R5.2: `simple-plan`, into the plan file
- R6: In an interview started from an `outcome.md`, intent has `Explore` check in the code each `- assumed:` line of:
  - R6.1: the current phase
  - R6.2: the shared facts
- R7: Each line checked by R6 is treated by the result of the check:
  - R7.1: confirmed: the understanding states it as a fact
  - R7.2: refuted: it is put to the user as a question
  - R7.3: the code cannot settle it: it is put to the user as a question
- R8: In an interview started from an `outcome.md`, intent reads also, from that file:
  - R8.1: `## Summary`
  - R8.2: `## Unfinished`
  - R8.3: the `- decision |` lines of `## Notes`
- R9: A line that one of the readings of R8 contradicts becomes a question to the user: keep the line, or follow what was built. It holds for a line of:
  - R9.1: the current phase
  - R9.2: the shared facts
- R10: No reading of R8 contradicts a line of R9: no question.
- R11: What of the current phase is already built, as the readings of R8 report it, the understanding states as done, not as work to build.
- R12: In an interview started from an `outcome.md`, `## Phases` is copied from that file verbatim, bar the lines the interview changed (R13). [CHANGED - was: an interview started from an `outcome.md` copies that file's `## Phases` verbatim]
  - R12.1: the spec skill, into the intent file
  - R12.2: `simple-plan`, into the plan file
- R13: A line the interview changed takes its new text in the copy of R12:
  - R13.1: a line of the current phase or of the shared facts that an answer of the user replaced, whichever question the answer came from (R7.2, R7.3 or R9): the settled text
  - R13.2: a confirmed line `- assumed: <fact>` (R7.1): the plain line `- <fact>`
  - R13.3: a refuted `- assumed:` line (R7.2): the text of the user's answer
- R14: The copy of R12 changes no line of a later phase.
- R15: A `- assumed:` line of a `## Phases` section is never proof for: [CHANGED - was: never proof are a phase without ` (built)` and, for the writer, an `Assumed:` line of a plan; the lines of a built phase count as proof]
  - R15.1: `memory-editor`
  - R15.2: `memory-writer`
- R16: R15 holds wherever the line stands, also:
  - R16.1: in a phase marked ` (built)`
  - R16.2: among the shared facts
- R17: The descriptions of the split change say nothing this change makes false:
  - R17.1: the bullet "A split change" of the root project instructions
  - R17.2: the project instructions of the plugin
  - R17.3: the readme

## Out of scope

- Lines `- relies on P<n>:` naming what a phase needs of an earlier one.
- Code hints `- code (read at <sha>):` in a phase.
- Routing an answer to an `OPEN:` line of the spec check into a later phase: it is still appended as an `I` line above `## Phases`.
- The assumed facts of the current phase in the Full flow: the spec skill, which has no rule for them, treats them as today, because carrying them needs changes in `spec-writer`, the spec template and `spec-reviewer`.

## Must not change

- The heading `### P<n> - <title>` and the mark ` (built)` stay as they are.
- No script and no test changes: the code that handles the section copies it as raw lines or matches only its headings; no code parses the `- ` lines inside a phase, and none starts to.
- `spec-reviewer` still holds the spec's `## Phases` equal to the intent file's, and `spec-writer` still copies it verbatim.
- The split of a spec by `spec-writer` ("Split the spec") is unchanged.
- In an interview started from an `outcome.md` the understanding still states the current phase only and never lists the other phases or the shared facts.

## Decisions

- D1: R1, R2, R3 and R5, so that the user's confirmation of the understanding is the completeness check of `## Phases`. Rejected: the understanding stays without a format, the spec skill and `simple-plan` compose the section as today, then compare it line by line with the understanding and add what is missing. Also rejected: the same copy without rejected options and reasons, the decision lines carrying the decision only. Reason: no sub-agent sees the conversation, so only the user's confirmation can check the section.
- D2: R6 and R7. Rejected: the next intent checks and asks nothing and restates the assumption in the understanding under `Assumed`.
- D3: R8 to R11. Rejected: only the unfinished part (reading `## Unfinished` and `Not delivered` to state what is built, no check against decisions and drift). Also rejected: the next-phase reference of intent stays unchanged in this respect. Reason: a run not closed in full leaves its phase unmarked, so the next intent takes the same phase again, and nothing tells it what of that phase is already in the code.
- D4: R12 to R14. Rejected: the copy stays verbatim in whole, the answers of the interview go only to the `I` lines or the plan facts of the current phase, and every phase checks the shared assumptions anew. Reason: a stale shared fact would be taken as settled by the later phases, and the build notes of one phase are not in the outcome of the next, so the contradiction would not show again.
- D5: R15 and R16. Rejected: both agents stay unchanged and a `- assumed:` line of a built phase counts like any other line of it. Reason: the line would be proof though nobody confirmed it.

## Contracts

The outcome file that R8 reads holds today, in this order:

- Full flow: title, `Issue:`, `## Summary` (inserted by the finalizer, with `Not delivered`, `Spec drift` and `Next`), `## Tasks`, `## Notes` (with the `- decision | ...` lines), `## Phases` last.
- Simple flow: title, `Issue:`, `## Summary`, `## Stages`, `## Unfinished`, `## Notes`, `## Phases`.

## Tests

The change lives in prompt files only (skills, their references, agents, docs); no script reads the changed lines, so no automated test covers it and none is added. `claude plugin validate .` validates the manifests.

## Code

- viber/skills/intent/references/next-phase.md:3-9 | the next phase starts only from `outcome.md` | R6, R8, R9, R11
- viber/skills/intent/references/next-phase.md | tells the next intent to read the `outcome.md` and names only its `## Phases` section, its `Issue:` line and a `prototype.html` beside it; names neither `## Summary`, `## Notes`, `## Unfinished` nor the `- decision |` lines | R6, R7, R8, R9, R10, R11
- viber/skills/intent/references/next-phase.md:7 | the understanding states the current phase only and never lists the other phases or the shared facts | R7, R11
- viber/skills/intent/references/parts.md:10 | only says the understanding lists each part (number, title, its behaviours and settled facts) and the shared facts | R1, R2, R3, R4
- viber/skills/intent/SKILL.md:56 | only says the understanding is printed whole as message text | R1
- viber/skills/intent/SKILL.md:52 | states the assumed facts in the understanding under `Assumed` | R4
- viber/skills/spec/SKILL.md:19 | the spec skill composes `## Phases` itself from the conversation into the intent file; an interview started from an `outcome.md` copies that file's `## Phases` verbatim; no rule puts an assumed fact into the section | R4, R5, R12, R13, R14
- viber/skills/spec/SKILL.md:25 | an answer to an `OPEN:` line of the spec check is appended as an `I` line above `## Phases` | R5
- viber/skills/simple-plan/SKILL.md:21 | `simple-plan` follows the same rule as the spec skill for the plan file; no rule puts an assumed fact into the section | R4, R5, R12, R13, R14
- viber/skills/simple-plan/SKILL.md:16 | writes each assumed fact as a line `Assumed: <the fact>` among the plan's facts | R4
- viber/agents/spec-reviewer.md:16 | only holds the spec's `## Phases` equal to the intent file's, no check of its completeness against the conversation | R5
- viber/skills/spec/scripts/spec-check.sh:150-160 | checks only the `###` headings of the section | R1, R5
- viber/agents/simple-reviewer.md:29 | does not judge the section's format | R1, R5
- viber/agents/spec-writer.md:34 | copies `## Phases` verbatim | R5, R12
- viber/agents/spec-writer.md:42-45 | the split of a spec ("Split the spec") | R1
- viber/agents/finalizer.md:17-26 | inserts `## Summary` with `Not delivered`, `Spec drift` and `Next` | R8
- viber/skills/spec-implementor/scripts/lib/build-state.ts:155-178 | `decisionsOf` writes the `- decision | ...` lines of `## Notes` | R8
- viber/skills/simple-implementor/scripts/lib/simple-run.ts:187-196 | writes the outcome of the Simple flow: title, `Issue:`, `## Summary`, `## Stages`, `## Unfinished`, `## Notes`, `## Phases` | R8
- viber/skills/spec-implementor/scripts/lib/build-close.ts:201-205 | a run not closed in full does not append ` (built)` to its phase | R11
- viber/skills/simple-implementor/scripts/lib/simple-run.ts:320 | a run not closed in full does not append ` (built)` to its phase | R11
- viber/skills/spec-implementor/scripts/lib/build-state.ts:180-257 | `phasesOf`, `markBuilt` and `nextPhase` copy the section as raw lines or match only its headings | R1, R4
- viber/skills/planner/scripts/lib/plan-split.ts | copies the section as raw lines or matches only its headings | R1, R4
- viber/agents/memory-editor.md:24 | takes as never proof a phase without ` (built)`; the lines of a built phase count as proof | R15, R16
- viber/agents/memory-writer.md:20 | takes as never proof a phase without ` (built)` and an `Assumed:` line of a plan; the lines of a built phase count as proof | R15, R16
- CLAUDE.md | the bullet "A split change" describes the split change | R17
- viber/CLAUDE.md | describes the split change | R17
- README.md:37 | describes the split change | R17
