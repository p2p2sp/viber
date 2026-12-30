# Outcome: ADR review question in the planner (phase P2)

## Summary

Delivered: R1-R15. The planner now runs `plan.sh adr` when `plan.sh paths` printed an `adr:` line, asks one ADR question per staged group (at most 4 per call, `Save` or `Drop`, with the `also:` suffix and the `CHANGE:` form), and drops every group not saved with one `plan.sh drop` call. The "Its return changes no step" line is gone, and the `CLAUDE.md` entries and the `plan.sh` header are updated.
Not delivered: none
Spec drift: none
Next: nothing

## Tasks

- T1 - Ask the user about each staged ADR group in the planner: done 03db8d1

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

### P2 - Question in the planner (built)
- Asked after `plan.sh maps` and the Conflict and Size questions, before the draft.
- No question when nothing is staged; "Fix the spec" or "Split the spec" ends the run with no ADR question.
- At most 4 groups per `AskUserQuestion` call (the tool's cap), one question per group, further groups in the next call.
- Question: `header: "ADR"`, `question: "<title>: <decision sentence>. Rejected option: <rejected>. Save this record?"`, with a group holding a rewritten old record the suffix "Also changes docs/adr/<old>: <superseded | deprecated | addendum>."; options "Save" ("The record lands in docs/adr/ when the build starts") and "Drop" ("The record is removed, the plan is written without it"), no Recommended; a rewrite-only group: `question: "Change to docs/adr/<old>: <kind> - <sentence>. Apply?"`.
- Any answer other than "Save" (dismissed dialog, Other, no answer) drops the group through `plan.sh drop`; no second question, no dropped record argued back.
- Line 19 of the planner skill ("Its return changes no step") goes; `CLAUDE.md` updated.
- No new `viber.yml` key.
