# Outcome: ADR review script: plan.sh adr and plan.sh drop

## Summary

Delivered: R1-R8 (phase P1). `plan.sh adr "<adr dir>"` lists the staged ADR records by group with title, decision sentence and Rejected option, and prints `?` for a field it cannot extract (R1, R4, R5). A rewritten old record that names a staged new record is listed as an `also:` line under that record's group (R2). A rewrite that names no staged record is a `CHANGE:` group of its own, including one superseded by a record that is not staged (R3). `plan.sh drop "<adr dir>" "<file>" ...` removes the whole group of each file, prints `DROPPED:` or `MISSING:`, and exits 0 (R6). After a drop, `land` writes `ADR:` lines only for the files still staged (R7). The `plan.ts` header and the `CLAUDE.md` entries state both calls (R8). 4 of 4 tasks are done and the tests are PASS.
Not delivered: none
Spec drift: none. Choices the spec left open, recorded in the task notes: a named file given with a directory part is matched and printed by its last path segment; a `Status: deprecated` record joins no group, so it is always a `CHANGE:` group; the sentence of a deprecation is the text after the date on the Status line, otherwise the last plain paragraph line, otherwise `?`; `CHANGE:` lines are in file-name order, interleaved with the `ADR:` lines.
Next: Phase P2 (the question in the planner skill, which asks about each group and calls `plan.sh drop`). Start it with `/viber:intent` on this outcome. One Minor finding from the final review is still open: the header of `viber/skills/planner/scripts/plan.sh` (lines 3-4 and 13) does not mention the new listing of staged records or that `drop` removes them.

## Tasks

- T1 - List staged new ADR records with plan.sh adr: done 0383821
- T2 - Join rewrites naming a staged record to its group: done 074c756
- T3 - List rewrites naming no staged record as CHANGE groups: done 005debd
- T4 - Remove a dropped ADR group with plan.sh drop: done c928add

## Notes

### Close

- final review | Minor | viber/skills/planner/scripts/plan.sh:13 | The wrapper's contract is stale after `drop`: `#   writes : what plan.ts writes: the plan file of `land`; `paths` removes the staged decision records of the spec's run.` leaves out that `drop` removes the named staged records (plan.ts:27 now states `drop` removes the named files of <adr dir>), and its line 3-4 description (`names the work files of a plan, checks a plan draft, lands it as the plan and orders its tasks`) leaves out the new listing of staged records.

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
