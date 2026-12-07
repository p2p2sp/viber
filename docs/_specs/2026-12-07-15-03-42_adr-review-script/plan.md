Invoke the viber:spec-implementor skill to implement this plan.

# ADR review script: plan.sh adr and plan.sh drop

Spec: docs/_specs/2026-12-07-15-03-42_adr-review-script/spec.md
Plan: C:/Users/dariu/.claude-p2p2/plans/lively-floating-clarke-of-a9d1ef1e-4980-4ab1-a7f0-21ba2d1f8a30.md
ADR: .temp/viber/2026-12-07-15-03-42_adr-review-script/adr/20261207151548-script-reads-staged-adr-records.md

## Order

- Wave 1: T1
- Wave 2: T2
- Wave 3: T3
- Wave 4: T4

## Tasks

### T1 - List staged new ADR records with plan.sh adr
Delivers: `plan.sh adr "<adr dir>"` prints one `ADR:` line per staged new record with its title, decision sentence and rejected option, `?` for a field it cannot extract, and nothing for an empty or missing directory.
Covers: R1, R4, R5, R8, D1, D3, D4
Files: viber/skills/planner/scripts/lib/plan-run.ts, +viber/skills/planner/scripts/lib/plan-adr.ts, viber/skills/planner/scripts/plan.ts, CLAUDE.md, viber/CLAUDE.md, tests/skills/planner/scripts/lib/plan-run.test.ts
Blocked-by: none
TDD: required
Tests: unit
Seam: runPlan(["adr", <adr dir>]) in viber/skills/planner/scripts/lib/plan-run.ts | tests/skills/planner/scripts/lib/plan-run.test.ts
Model: sonnet
DoD:
- `runPlan(["adr", <dir>])` on a directory holding one new record in the shape of the Contracts prints the one `ADR:` line of R1 (title from its first `# ` line, the first sentence of the paragraph after its `Status:` line, the text after `Rejected: `) and exits 0.
- With two staged new records it prints one `ADR:` line for each, and a file not ending in `.md` is not listed.
- A record with no `# ` line, no `Rejected:` line or no paragraph after its `Status:` line prints `?` in that field and is still listed (R4).
- An empty adr directory and a missing one both print no group line and exit 0 (R5).
- The extraction and grouping live in `lib/plan-adr.ts`, called by `runPlan`; the usage text lists `plan.sh adr <adr dir>` (no test).
- The `Contract:` header of `plan.ts` states the `adr` call, its argument, what it reads, its `ADR:` line and its exit code (no test).
- The `adr` entry of the repo root `CLAUDE.md` and the `docs/adr` bullet of `viber/CLAUDE.md` name `plan.sh adr` and its `ADR:` line (no test).
Verify: node --test tests/skills/planner/scripts/lib/plan-run.test.ts => all tests pass, the new `adr` cases among them

### T2 - Join rewrites naming a staged record to its group
Delivers: a rewritten old record that names a staged new record is listed as an `also:` line under that record's `ADR:` line instead of as a group of its own.
Covers: R2, R8, D2, D5
Files: viber/skills/planner/scripts/lib/plan-adr.ts, viber/skills/planner/scripts/plan.ts, CLAUDE.md, viber/CLAUDE.md, tests/skills/planner/scripts/lib/plan-run.test.ts
Blocked-by: T1
TDD: required
Tests: unit
Seam: runPlan(["adr", <adr dir>]) in viber/skills/planner/scripts/lib/plan-run.ts | tests/skills/planner/scripts/lib/plan-run.test.ts
Model: sonnet
DoD:
- A staged old record whose `Status:` line reads `superseded by docs/adr/<new>`, `<new>` being staged, prints no line of its own and one `  also: <old file> | superseded` line under the `ADR:` line of `<new>` (R2, Contracts).
- An old record naming a staged `<new>` in an `Addendum` paragraph, the multi-decision form of the Contracts included, joins the group of `<new>` the same way with its kind of change (R2).
- Two rewrites naming the same staged new record print two `also:` lines under its one `ADR:` line.
- The `Contract:` header of `plan.ts`, the root `CLAUDE.md` `adr` entry and the `viber/CLAUDE.md` `docs/adr` bullet state the `also:` line (no test).
Verify: node --test tests/skills/planner/scripts/lib/plan-run.test.ts => all tests pass, the joined-rewrite cases among them

### T3 - List rewrites naming no staged record as CHANGE groups
Delivers: a rewrite naming no staged new record is printed as a group of its own on one `CHANGE:` line with its file, kind of change and sentence.
Covers: R3, R8, D5, D6
Files: viber/skills/planner/scripts/lib/plan-adr.ts, viber/skills/planner/scripts/plan.ts, CLAUDE.md, viber/CLAUDE.md, tests/skills/planner/scripts/lib/plan-run.test.ts
Blocked-by: T1
TDD: required
Tests: unit
Seam: runPlan(["adr", <adr dir>]) in viber/skills/planner/scripts/lib/plan-run.ts | tests/skills/planner/scripts/lib/plan-run.test.ts
Model: sonnet
DoD:
- A staged deprecated record prints one `CHANGE: <file> | deprecated | <its deprecation sentence>` line and no `ADR:` line for it (R3).
- A staged record with an `Addendum` naming no staged record prints one `CHANGE: <file> | addendum | <the addendum text>` line (R3).
- A rewrite whose `Status:` line reads `superseded by docs/adr/<X>`, `<X>` not staged, prints `CHANGE: <file> | superseded | superseded by docs/adr/<X>` and no other line about it (R3, D6).
- The `Contract:` header of `plan.ts`, the root `CLAUDE.md` `adr` entry and the `viber/CLAUDE.md` `docs/adr` bullet state the `CHANGE:` line (no test).
Verify: node --test tests/skills/planner/scripts/lib/plan-run.test.ts => all tests pass, the rewrite-only cases among them

### T4 - Remove a dropped ADR group with plan.sh drop
Delivers: `plan.sh drop "<adr dir>" "<file>" ...` removes each named file with the rewrites of its group, reports each removal or missing file, and `plan.sh land` then writes no `ADR:` line for a removed file.
Covers: R6, R7, R8, D4, D7
Files: viber/skills/planner/scripts/lib/plan-run.ts, viber/skills/planner/scripts/lib/plan-adr.ts, viber/skills/planner/scripts/plan.ts, CLAUDE.md, viber/CLAUDE.md, tests/skills/planner/scripts/lib/plan-run.test.ts
Blocked-by: T2
TDD: required
Tests: unit
Seam: runPlan(["drop", <adr dir>, <file>...]) in viber/skills/planner/scripts/lib/plan-run.ts, runPlan(["land", ...]) in viber/skills/planner/scripts/lib/plan-run.ts | tests/skills/planner/scripts/lib/plan-run.test.ts
Model: sonnet
DoD:
- `runPlan(["drop", <dir>, <new file>])` removes that staged record, prints `DROPPED: <new file>` and exits 0.
- Dropping a new record whose group holds joined rewrites (R2) removes each of them too and prints one `DROPPED:` line per removed file (R6).
- A named file that is not staged prints `MISSING: <file>`, the other named files are still removed and the call exits 0 (R6, D7).
- Naming a rewrite joined to another record's group removes only that file and prints its `DROPPED:` line; the new record stays staged (R6, D7).
- After `drop`, `runPlan(["land", ...])` on the same spec writes an `ADR:` line only for each file still staged in its adr directory, none for a removed one (R7).
- The usage text lists `plan.sh drop <adr dir> <file>...` (no test).
- The `Contract:` header of `plan.ts`, the root `CLAUDE.md` `adr` entry and the `viber/CLAUDE.md` `docs/adr` bullet state the `drop` call, its arguments, its `DROPPED:` and `MISSING:` lines and its exit code (no test).
Verify: node --test tests/skills/planner/scripts/lib/plan-run.test.ts => all tests pass, the `drop` and `land` after `drop` cases among them
