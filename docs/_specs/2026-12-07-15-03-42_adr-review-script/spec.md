# ADR review script (phase P1)

Two new `plan.sh` calls that list the staged ADR records by group and remove a dropped group, so a later phase can ask the user about them.

## Goal

The person running the Full flow no longer gets to accept ADRs. Up to 0.101.1 the planner asked them to accept or drop each record (they accepted 34 of 41 candidates while the option was marked Recommended); since v1.0.0 (commit e8591f01) the `viber:adr` agent writes records silently and the build commits them. Bringing the choice back needs a deterministic way to show each staged record and to remove the ones the user drops, which this phase provides.

## Requirements

- R1: `plan.sh adr "<adr dir>"` prints one line per group of staged records in the shape of the Contracts, where `<title>` is the text of the record's first `# ` line, `<decision sentence>` the first sentence of the paragraph after its `Status:` line and `<option>` the text after `Rejected: `.
- R2: A rewritten old record that names a staged new record (`superseded by docs/adr/<new>` in its `Status:` line or in an `Addendum`) belongs to that new record's group (D2), not to a group of its own; the group's output carries, under its `ADR:` line, one `also:` line per such rewritten record with the old file name and its kind of change (superseded, deprecated or addendum), in the shape of the Contracts (D5).
- R3: A rewrite naming no staged new record (deprecated, or an addendum with no such path) is a group of its own, printed as one `CHANGE:` line (Contracts, D5) with the file name, the kind of change and the sentence of that change (the deprecation sentence or the addendum text). A rewrite whose `superseded by docs/adr/<X>` names a record that is not staged is such a group too, with kind `superseded` and the sentence `superseded by docs/adr/<X>`; no warning line is printed (D6).
- R4: A field `plan.sh adr` cannot extract (no `# ` line, no `Rejected:` line, no paragraph after `Status:`) is printed as `?` and the record is still listed (D3).
- R5: With an empty or missing adr directory, `plan.sh adr` prints no group line and exits 0.
- R6: `plan.sh drop "<adr dir>" "<file>" ...` removes each named file together with every rewritten record of its group (R2) and prints `DROPPED: <file>` for each file removed (D4). A named file that is not staged prints `MISSING: <file>` and the other named files are still removed; a named file that is a rewritten record joined to another record's group removes only that one file, the new record stays. `drop` exits 0 in both cases (D7).
- R7: After `plan.sh drop`, `plan.sh land` writes no `ADR:` line for a removed file: it lists only the files still staged.
- R8: The `Contract:` header of the planner's `plan.ts` and the ADR entries of the repo root `CLAUDE.md` and the plugin's `CLAUDE.md` state both new calls and their lines.

## Out of scope

- The planner skill (`SKILL.md`), the question to the user, the `adr` agent, `build-adr.ts` and `viber.yml`; no new configuration key.

## Must not change

- `plan.sh paths`, `maps`, `check`, `land` and `order` keep their behaviour. In particular `paths "<spec>"` removes `<dir>/adr` and, only for a spec with a `D` id, prints `adr: <dir>/adr` and `stamp: <yyyyMMddHHmmss>`, `<dir>` being `.temp/viber/<spec-dir-name>`; `land` writes one `ADR: <record>` line per `.md` file staged in the adr directory.
- The planner skill dispatches `viber:adr` with `spec:`, `out: <adr: path>` and `stamp:`; the agent writes records into `out:` and returns only `ADR: <n>`, with which the skill does nothing.
- On `build.sh <plan> start` the spec-implementor moves each record named in an `ADR:` line to `docs/adr/<name>` and commits it.
- The staged-record rules of `checkPlan` and `checkMap`.

## Decisions

- D1: A script extracts what the user is shown and a script removes a dropped record, since a skill never reads its sub-agents' output and the planner skill may run only `plan.sh`. Rejected: the `adr` agent returns one line per record for the skill to relay. Reason: the agent's return stays fixed and the extraction is deterministic.
- D2: A rewritten old record naming a staged new record joins that record's group. Rejected: one group per file. Reason: dropping a new record while keeping the old one marked superseded by it would leave a dangling reference.
- D3: An unreadable field prints as `?` and the record stays listed. Rejected: drop an unreadable record and print `DROPPED: <file> (unreadable)`. Reason: the question shows the file name, the user can open it.
- D4: Listing and removing are two calls, `adr` and `drop`. Rejected: one call `plan.sh adr` that lists without file arguments and removes with them. Reason: two calls with one job each.
- D5: A joined rewrite is one `also:` line under its group's `ADR:` line, a rewrite-only group one `CHANGE:` line. Rejected: everything on the `ADR:` line with an `| also: <old file> (<kind>), ...` field, a rewrite-only group as an `ADR:` line with `?` for title and Rejected. Reason: one line per fact, P2 reads each without parsing a list field.
- D6: A rewrite superseded by a record that is not staged prints only its `CHANGE:` line. Rejected: the same plus `WARN: <file> names a record that is not staged: docs/adr/<X>`. Reason: the sentence `superseded by docs/adr/<X>` on the `CHANGE:` line already shows the user what the record names; a `WARN:` line adds nothing and would be one more line for P2 to handle.
- D7: `drop` prints `MISSING:` for a file not staged, still removes the others, removes only a named joined rewrite and exits 0. Rejected: any unknown file or joined rewrite prints an error, removes nothing, exit code 1. Reason: the user has already decided on every file; an error that removes nothing would leave records the user dropped in staging, and they would land in `docs/adr/`. `MISSING:` reports the mistake without blocking the other files.

## Contracts

Output lines (fixed, phase P2 relies on them):

```
ADR: <file> | <title> | <decision sentence> | Rejected: <option>
  also: <old file> | <superseded | deprecated | addendum>
CHANGE: <file> | <superseded | deprecated | addendum> | <sentence of the change>
DROPPED: <file>
```

Further output line of `drop` (R6):

```
MISSING: <file>
```

Records the `adr` agent stages, which `plan.sh adr` reads:

```
New record, <out>/<stamp>-<slug>.md:
  # <decision title>
  Status: accepted (<date>)
  <paragraph of 1-3 sentences: context, decision, why>
  Rejected: <strongest rival> - <why not>
  [Consequences: ...]

Rewrites of an existing record, under the old file name:
  superseded:  whole old record with  Status: superseded by docs/adr/<new name> (<date>)
  deprecated:  whole old record with  Status: deprecated (<date>)  and one sentence on what replaces it
  addendum:    whole other record with a last paragraph  Addendum (<date>): <text>
  multi-decision record (one ### <title> each):
    Addendum (<date>): <its title> - superseded by docs/adr/<new name>
    Addendum (<date>): <its title> - deprecated, <what replaces it>
```

## Constraints

- `.ts` runs directly on Node 22.18+, with `.ts` import extensions and erasable syntax only.
- `plan.sh` stays an `exec node` of `plan.ts`, with the logic in `lib/`.
- No em dash or en dash in any file.

## Tests

Unit tests of the planner's run logic (`plan-run.test.ts`), at the `adr`, `drop` and `land` calls: the printed groups, the extracted fields, `?` for a missing field, a rewrite joined to its new record's group, a rewrite-only group, `drop` removing the whole group and printing `DROPPED:`, and `land` no longer writing `ADR:` for a removed file. Today no test covers `adr:`/`stamp:` of `paths` or `ADR:` of `land`.

## Phases

Shared facts:
- `plan.sh adr "<adr dir>"` prints one line per group: `ADR: <file> | <title> | <decision sentence> | Rejected: <option>`, `?` for a field it cannot extract.
- Under an `ADR:` line, `  also: <old file> | <kind>` per joined rewrite; a rewrite-only group is `CHANGE: <file> | <kind> | <sentence>`.
- `plan.sh drop "<adr dir>" "<file>" ...` removes the whole group of each file and prints `DROPPED: <file>` per removed file, `MISSING: <file>` for a file not staged.
- The staging directory stays `.temp/viber/<spec-dir-name>/adr/`.

### P1 - Script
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
