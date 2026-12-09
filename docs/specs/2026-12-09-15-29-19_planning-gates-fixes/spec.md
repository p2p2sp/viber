# P1 - Bugs and gates of the planning phases

Phase P1 of a change split into four phases: the defects and the over-strict gates of the spec and plan steps.

## Goal

In the Full flow (Spec -> Plan -> Build) the planning phases loop on their own formal rules and hit three defects. Over 35 planning sessions of 8-9 December the first plan review failed in 18; about 16 of about 40 review findings concerned the plan's own fields, not the change; 41 of 92 `OPEN:` lines of the spec check asked the user for the reason of a decision; one session ended in a loop of the Failed question. Everyone planning through the Full flow is affected. The user requested the change after an analysis of the session transcripts.

## Requirements

- R1: `plan-reviewer` reports no finding and no `Fix: OPEN:` for a behaviour that only the spec's `## Phases` section states: that section is no work of the plan under review.
- R2: After a `VERDICT: FAIL`, when the landing prints `changed: none` and at least one `answers:` line was added since the last review, the planner dispatches the reviewer again with `answers:` and `changed: none`.
- R3: In the review of R2 the reviewer judges only whether the answers settle the findings of its last report.
- R4: The Failed question is asked only when no answer was added since the last review, or when the review of R2 returns `FAIL` again. [CHANGED - was: every landing that prints `changed: none` after a `FAIL` asks the Failed question (step 3 of Land and review of the planner skill), also when the only finding was a `Fix: OPEN:` whose answer rightly changes no task; the user then got the Failed question in a loop.]
- R5: A phase that builds no screen of the mockup gets no `I` line about the mockup, so its spec holds no `R` naming `prototype.html`; the file is still copied beside the spec and travels on to the later phases. [CHANGED - was: with a `Mockup:` line in the conversation the spec skill always writes one `I` line about the mockup (step 2 of Intent file of the spec skill), and `spec-writer` turns it into one `R`; in a phase with no screen that `R` read "binds nothing here" and the spec review failed on it as a requirement nobody can check.]
- R6: In the plan review two kinds of finding never make the verdict `FAIL` on their own: a ` (no test)` mark that is missing or wrongly set on a `DoD` clause of a `TDD: required` task, and a test layer finding (a decision in the logic proven by an integration test, or an integration clause listing several cases of one path). A plan whose only problems are of these two kinds gets `VERDICT: PASS`. [CHANGED - was: each of them is a critical finding of `plan-reviewer` (checks TDD and Tests) and alone gives `FAIL`, a writer round and a second review.]
- R7: The reviewer reports a finding of the two kinds of R6 only when its report already holds another critical finding; the writer then fixes it in the same round.
- R8: The reason and the rejected option of a decision are optional: a `D` line of the spec carries them only when an `I` line gives them. [CHANGED - was: the `D1` placeholder of the spec template asks for "the choice, the strongest rejected option, the reason".]
- R9: `spec-writer` writes no gap marker (an opening bracket, a question mark, a closing bracket) for a missing reason or a missing rejected option. [CHANGED - was: `spec-writer` ends a `D` line lacking one with the gap marker, `spec-check.sh` prints it as `OPEN:` and the spec skill asks the user for each.]
- R10: `spec-reviewer` reports neither a missing reason nor a missing rejected option as a finding.
- R11: The intent file and the `## Phases` section carry a reason and a rejected option only where the interview gave one. [CHANGED - was: the spec skill asks the intent file for "every decision with its strongest rejected option, its reason and who made it".]
- R12: A decision with no rejected option gets no ADR record from the `adr` agent.
- R13: A task title longer than 64 characters gives no `FIX:` line: `plan.sh check` and `plan.sh land` accept it. [CHANGED - was: the plan check prints `FIX: T<n>: the title holds <k> characters, the limit is 64: it is the subject of the task's commit`, which costs one writer round.]
- R14: A title of R13 lands and becomes the commit subject `T<n> - <title>` as written.

## Out of scope

- Everything of phases P2 to P4 (see Phases).

## Must not change

- `plan.sh land` prints `changed: none` when no task's text differs from the landed plan.
- A missing `Hard:` line stays a critical finding of the plan review that alone gives `FAIL`: the line chooses the coder's model (`opus` for a task carrying it).
- The plan template still asks for a task title of at most 64 characters.
- Every other rule of `plan.sh check`, `maps` and `land`.
- The Simple and Direct flows, unchanged.
- `plan-mapper` stays on `model: sonnet`.
- The limits of the code map: a map up to a quarter past its limit is planned with no question.

## Decisions

- D1: The answers given after a `FAIL` are reviewed once more (R2-R4). Rejected (user): calling `ExitPlanMode` at once on `changed: none` after an answered `OPEN:`, with no review. Reason: the loop named in the `was:` of R4.
- D2: A phase with no screen of the mockup gets no `I` line about it (R5). Rejected (user): keeping the `I` line and having `spec-writer` write it under Out of scope. Reason: the failed spec review named in the `was:` of R5.
- D3: Both checks of R6 stay in the plan review but cannot fail it alone (R6, R7). Rejected (user): removing both checks from the plan review and leaving them to `plan-writer` and to `task-reviewer` in the build. Reason: the extra round named in the `was:` of R6.
- D4: The reason and the rejected option are written only where given (R8-R11). Rejected (user): collecting them in the interview, each option of an `intent` round ending in one sentence of reason. Reason: the questions named in the `was:` of R9.
- D5: A long title is accepted as written (R13, R14). Rejected (user): `plan.sh land` cutting the title at the last word that fits 64 characters. Reason: the writer round named in the `was:` of R13.

## Constraints

- The change touches only the plugin directory (prompts and scripts) and the tests directory.
- The "change together" lists of the project's `CLAUDE.md` files (the root one and the plugin's) hold: a rule stated in the header of the plan script, in the plan template and in the plan check changes in all three; a dispatch label or a return line changes in both the agent and its skill; the rule that `## Phases` is no work of a plan is held by the three holders named in Root cause and, from R1 on, by `plan-reviewer` too.
- The plugin version is never edited by hand.
- `spec-check.sh` reads the gap marker of R9, written literally anywhere in a line, as an open gap: the lines of R8-R11 and D4 name it "the gap marker" and never write it literally. No question is open on them.

## Tests

The script rules are visible in the planner's existing test files of the plan check and of the plan run, as unit tests on `node:test`, run with `node --test` on those files. The prompt changes (agents and skills) have no automated seam.

## Root cause

`plan-reviewer` has no rule on `## Phases`, while the mapper's code lens, `plan-writer` and the plan check all hold "The spec's `## Phases` is no work of this plan": in one session the reviewer returned `VERDICT: FAIL` because no task delivered phase P2 and asked whether P2 is in scope. The causes of the other two defects are the former behaviours in the `was:` of R4 and R5.

## Phases

Shared facts:
- The changes touch only `viber/` (prompts and scripts) and `tests/`; the "change together" lists of `CLAUDE.md` hold.
- `plan-mapper` stays on `model: sonnet`. Rejected (user): `model: inherit`. Reason: the effect of the model alone was not measured, and P2 and P4 remove the two measured causes of holes in the map.
- The limits of the code map stay as they are. The Simple and Direct flows stay unchanged. A missing `Hard:` line stays a critical finding of the plan review.
- Build order: P1, P2, P3, P4.

### P1 - Bugs and gates (built)
- `plan-reviewer` reports no finding and no `Fix: OPEN:` for a behaviour only the spec's `## Phases` states.
- `changed: none` after a `FAIL`, with an `answers:` line added since the last review: the reviewer runs again with `answers:` and `changed: none` and judges only whether the answers settle its findings; the Failed question comes only with no new answer or after another `FAIL`. Rejected (user): `ExitPlanMode` with no review.
- A phase that builds no screen of the mockup gets no `I` line about it; `prototype.html` is still copied. Rejected (user): writing it under Out of scope.
- A ` (no test)` finding and a test layer finding (integration against unit) never give `FAIL` alone: the reviewer reports them only beside another critical finding. Rejected (user): removing these checks from the review.
- The reason and the rejected option of a `D` are optional: only when an `I` line gives them; no `[?]` from `spec-writer`, no finding from `spec-reviewer`; a decision with no rejected option gets no ADR record. Rejected (user): collecting reasons in the interview.
- A title over 64 characters gives no `FIX:`; it lands and reaches the commit as written; the template still asks for 64. Rejected (user): cutting it automatically.

### P2 - Code anchors (built)
- A spec section `## Code` before `## Phases`: lines `<path>[:<lines>] | <what is there today> | <R ids>`, written by `spec-writer` only from `I` lines. An `R` still names no path. Rejected (user): lifting the path ban in the whole spec.
- `spec-check.sh` exempts `## Code` from the ban on file paths.
- `spec-reviewer` checks that every `## Code` line comes from an `I` line.
- `plan-mapper` starts from `## Code`: every line gives a map entry or a line `# <path> | <why not>`.
- The section is read by `plan-mapper`, `plan-writer` and `plan-reviewer`; a coder does not get it.
- On Split the `## Code` lines of the moved `R` go to the new phase.

### P3 - Conflict and review with the code (built)
- The Conflict question is asked once per `CONFLICT:` line (up to 4 per call): "Follow the code", "Keep the spec", and the user's own text as the new wording. Rejected (user): mapping in the spec skill before "Confirm -> Planner".
- The planner dispatches `spec-writer` with `spec:`, `fix:` and the answers, then runs `spec-check.sh`; no second `spec-reviewer` review.
- The mapper rewrites the entries of the changed `R`; a third conflict of the same `R` stops the planner with the lines shown.
- `plan-reviewer` gets `code-map:` and the tools Read, Grep and Glob. Rejected (user): the map alone, with no reading of the code.
- New checks: a fact of a `DoD` clause the code contradicts; a file a task needs outside its `Files`; a missing `Blocked-by` where the code shows the dependency.
- A place the map marks `met` is no gap in coverage.
- The reviewer reads the files the map and the tasks' `Files` name and greps for the callers of what a `DoD` clause changes; a finding from the code needs the path with its line and a quote; with `changed:` it reads only for those tasks.

### P4 - Place ids (built)
- An `R` that holds in 2 or more named places or cases lists them as indented sub-items `  - R<n>.<k>: ...`. Rejected (user): a threshold of 3; one `R` per place.
- `spec-check.sh` holds the sub-items to a numbering from 1 without gaps.
- An `R` naming its places inside a sentence is a critical finding of `spec-reviewer`.
- The code map holds for every sub-item an entry, `met` or `none`; otherwise `plan.sh maps` prints `FIX:`.
- `Covers` stays at the level of `R<n>`; `plan.sh check` requires every sub-item without `met` or `none` to be named in a `DoD` clause of a task covering that `R`.
- `plan-writer` and `plan-reviewer` account for the sub-items.
- `plan.sh sizes` and `split` read and renumber the sub-items together with their `R`.
