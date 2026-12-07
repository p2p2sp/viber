# ADR review question in the planner (phase P2)

The planner asks the user about each staged decision record group and drops the ones not saved.

## Goal

During the planner's Map step the `viber:adr` agent stages decision records, `plan.sh land` names every staged record in an `ADR:` line of the plan, and the build moves each one to `docs/adr/`. The user who runs the full flow never sees or approves a record before it lands. Phase P1 (built) delivered the `plan.sh adr` and `plan.sh drop` calls; this phase P2 makes the planner skill use them to ask the user.

## Requirements

- R1: Only when `plan.sh paths` printed an `adr:` line, the planner skill runs `plan.sh adr "<the adr: path>"` with the path of that line, after `plan.sh maps` and after the Conflict and Size questions, before the first `plan-writer` dispatch of the Draft step, and asks one ADR question per group it prints (D5). [CHANGED - was: the user never sees or approves a record before it lands]
- R2: When `plan.sh paths` printed no `adr:` line (a spec with no `D`), there is no ADR step; when `plan.sh adr` prints nothing (nothing staged), no ADR question is asked.
- R3: When the user answers "Fix the spec" to the Conflict question or "Split the spec" to the Size question, the run ends with no ADR question.
- R4: One `AskUserQuestion` call holds at most 4 groups (the tool's cap), one question per group; further groups go in the next call.
- R5: The question for an `ADR:` group is `header: "ADR"`, `question: "<title>: <decision sentence>. Rejected option: <rejected>. Save this record?"`, with the options "Save" (description "The record lands in docs/adr/ when the build starts") and "Drop" (description "The record is removed, the plan is written without it"), no option marked Recommended. Every field is in the conversation's language, as every planner question.
- R6: An `ADR:` group with `  also:` lines under it gets one suffix on its question listing every rewritten old record in the order of its `also:` lines: "Also changes docs/adr/<old1>: <kind1>; docs/adr/<old2>: <kind2>." (with one `also:` line: "Also changes docs/adr/<old>: <kind>."), `<kind>` being superseded, deprecated or addendum (D1).
- R7: The question for a `CHANGE:` group (a rewrite naming no staged record) is `header: "ADR"`, `question: "Change to docs/adr/<old>: <kind> - <sentence>. Apply?"`, with the options, descriptions and no Recommended of R5.
- R8: A field `plan.sh adr` printed as `?` (title, decision sentence, Rejected option or sentence) shows verbatim as `?` in the question, with no added text (D2).
- R9: Any answer other than "Save" (a dismissed dialog, Other, no answer) drops the group: the skill runs `plan.sh drop "<adr dir>" "<file>" ...` with one file per such group, for an `ADR:` group the file of its `ADR:` line (its joined `also:` rewrites go with it), for a `CHANGE:` group its own file (D6). No second question is asked and no dropped record is argued back.
- R10: "Save" keeps the group staged; what `plan.sh land` writes for it is phase P1's (see Phases).
- R11: The skill ignores the `DROPPED:` and `MISSING:` lines `plan.sh drop` prints and goes straight to the Draft step (D3).
- R12: The planner skill no longer says of the adr agent "Its return changes no step"; the dispatch of `viber:adr` stays. [REMOVES - reason: the user never sees or approves a record before it lands]
- R13: The planner skill's `## Questions` section holds the ADR question in the same block format as the Conflict, Size, Refused and Failed questions.
- R14: The `adr` entry of the root `CLAUDE.md` (Architecture) and the `plan.sh adr` entry of the plugin's `CLAUDE.md` state that the planner asks the ADR question per group and drops what is not saved through `plan.sh drop`.
- R15: The header of `plan.sh` adds to its description that it "lists the decision records staged for it", and to its `writes :` field "`drop` removes the named files of <adr dir>" (D4).

## Out of scope

- Any change to `plan.ts`, `plan-run.ts`, `plan-adr.ts` or the `viber:adr` agent.
- A new `viber.yml` key.

## Must not change

- `plan.sh adr`, `plan.sh drop` and `plan.sh land` behave as phase P1 built them; no script logic changes.
- The Conflict, Size, Refused and Failed questions.
- A spec with no `D` item runs the planner exactly as today.

## Decisions

- D1: One suffix listing every `also:` line (R6); rejected: a separate sentence per `also:` line; chosen by the user.
- D2: A `?` field shown verbatim (R8); rejected: a sentence warning that the record is missing a field; chosen by the user.
- D3: The `drop` output ignored (R11); rejected: showing a `MISSING:` line to the user in one sentence; chosen by the user.
- D4: The header of `plan.sh` corrected (R15), closing an open Minor finding of P1's final review; rejected: leaving the finding open; chosen by the user.
- D5: `plan.sh adr` runs only on an `adr:` line, with its path (R1); rejected: running it on every run, which would need a script change since the skill would not know the directory; chosen by the user.
- D6: One file per dropped group, the `ADR:` line's file or the `CHANGE:` group's own file (R9); rejected: naming every file of the group, the `also:` files too, separately; chosen by the user.

## Constraints

- The planner skill never reads the spec, a map, the draft, the plan or a review; it reads only the script's stdout lines.
- The skill change is markdown only.

## Tests

There is no automated test of skill text; the script behaviour the skill relies on is covered by the existing `plan-run.test.ts` tests of the planner scripts.

## Phases

Shared facts:
- `plan.sh adr "<adr dir>"` prints one line per group: `ADR: <file> | <title> | <decision sentence> | Rejected: <option>`, `?` for a field it cannot extract.
- Under an `ADR:` line, `  also: <old file> | <kind>` per joined rewrite; a rewrite-only group is `CHANGE: <file> | <kind> | <sentence>`.
- `plan.sh drop "<adr dir>" "<file>" ...` removes the whole group of each file and prints `DROPPED: <file>` per removed file, `MISSING: <file>` for a file not staged.
- The staging directory stays `.temp/viber/<spec-dir-name>/adr/`.

### P1 - Script (built)
- `plan.sh adr` prints the groups with title, decision sentence and Rejected.
- A rewritten old record naming a staged new record joins that record's group.
- A rewrite naming no staged new record is a group of its own with its kind of change.
- A missing field prints as `?`, the record is still listed.
- `plan.sh drop` removes the whole group and prints `DROPPED:`.
- After `drop`, `land` writes no `ADR:` for a removed file.
- Tests in `plan-run.test.ts`; the header of `plan.ts` and `CLAUDE.md` state both calls.

### P2 - Question in the planner
- Asked after `plan.sh maps` and the Conflict and Size questions, before the draft.
- No question when nothing is staged; "Fix the spec" or "Split the spec" ends the run with no ADR question.
- At most 4 groups per `AskUserQuestion` call (the tool's cap), one question per group, further groups in the next call.
- Question: `header: "ADR"`, `question: "<title>: <decision sentence>. Rejected option: <rejected>. Save this record?"`, with a group holding a rewritten old record the suffix "Also changes docs/adr/<old>: <superseded | deprecated | addendum>."; options "Save" ("The record lands in docs/adr/ when the build starts") and "Drop" ("The record is removed, the plan is written without it"), no Recommended; a rewrite-only group: `question: "Change to docs/adr/<old>: <kind> - <sentence>. Apply?"`.
- Any answer other than "Save" (dismissed dialog, Other, no answer) drops the group through `plan.sh drop`; no second question, no dropped record argued back.
- Line 19 of the planner skill ("Its return changes no step") goes; `CLAUDE.md` updated.
- No new `viber.yml` key.
