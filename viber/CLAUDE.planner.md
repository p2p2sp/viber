# Planner: change together

`header` is that of `plan.ts`, `lib` is `skills/planner/scripts/lib/`, `skill` the planner's, `template` is `plan-template.md`. `plan-writer` and `plan-reviewer` are the agent and its parts in `orders/`.

## Intent file, phases, sections

- `### P<n> - <title>`, ` (built)`, `Phases:`: `plan-writer`, `plan-reviewer`, `simple-reviewer`, `memory-writer`, `rules-writer`, `memory-editor`, `finalizer`, intent and simple-plan skills, `phase-dir.ts`, `plan-run.ts`, `plan-split.ts`, headers and `lib/` of `build.ts` and `simple.ts`.
- `phases.md` is made by the intent skill in the Full flow, by `simple.sh` in the Simple flow, and by the end of either build when there is none; that end also marks the phase and appends the supplementary one (`CLAUDE.build.md`).
- `intent.md`, line `Understanding: <path>`, `intent:` of `spec-paths.sh`: intent, planner, simple-plan and implementor skills, `simple-reviewer`, `memory-editor`, `qa-writer`, `finalizer`, `plan-run.ts`, `build-run.ts`, `simple-phases.ts`, `direct-run.ts`, `understanding-run.ts`, headers of `plan.ts`, `build.ts`, `simple.ts`, `direct.ts` and `understanding.ts`.
- `intent.md` is for a person: plain text, no enforced numbering (rejected: less readable in the issue). The plan holds the numbered, English record for the agents.
- Requirements are written before the mapping, tasks after it: in one step no script could check that the map covers each `R`.
- `understanding.sh add` call and its triggers: planner and simple-plan skills. A script appends, not `Edit`: answers fall in plan mode too.
- Marker `<!-- viber:understanding <path> -->`: `understanding-run.ts`, header of `understanding.ts`. Changing it orphans every posted comment.
- `## Code` lines, sub-items `R<n>.<k>`: template, `plan-head.ts`, `plan-split.ts`, `plan-writer`, `plan-reviewer`, `lens-code.md`, header; the sub-items also `plan-mapper`, `plan-parse.ts`, `plan-check.ts`.
- Sections of a plan: `SECTIONS`, `MANDATORY` (`plan-head.ts`), `WHOLE` (`build-cut.ts`), headers of `plan.ts` and `build.ts`, template, `plan-writer`, `plan-reviewer`. What one contract is and which tasks get it: `contractsOf` (`build-cut.ts`), header of `build.ts`, template, `plan-writer`, `plan-reviewer`.
- The phases file is no work of a plan: `lens-code.md`, `plan-writer`, `plan-reviewer`, `phaseOnly` (`plan-check.ts`).

## Code map

- `conflict |`, `met |`: `lens-code.md`, `plan-mapper`, `plan-writer`, `plan-check.ts`, `plan-run.ts`, header; `CONFLICT:`, `MET:` also `plan-drive.ts`; answer `Follow the code` also `plan-writer`.
- `REWORDED:` of `plan-writer`, label `reworded:` of `plan-mapper`: both agents, `plan-drive.ts`. A requirement changed after the mapping has no map entry otherwise.
- `gone |`, `FIX: gone`: `lens-code.md`, `plan-mapper`, `plan-writer`, `plan-check.ts`, `plan-run.ts`, header.
- `FIX: map line <n>:`: `plan-mapper`, `plan-check.ts`, `plan-run.ts`, `plan-drive.ts`, header.
- `BUDGET:`, `SIZE:`, `NOW:`, `LATER:`, `WHOLE:`, `OVER:`, label `split:`: `plan-drive.ts`, `plan-writer`, `plan-split.ts`, `plan-run.ts`, header.
- Placeholder marks (`isPlaceholder`, `plan-order.ts`): `lens-code.md`, `plan-writer`, template, header.

## Draft and plan

- `Dropped:`, `no change:`: `plan-writer`, `plan-reviewer`, `plan-parse.ts`, `plan-check.ts`, `plan-run.ts`, header. No script judges the line, `plan-reviewer` does.
- `Unmapped:`, `UNMAPPED:`: `plan-writer`, `plan-mapper`, `plan-parse.ts`, `plan-check.ts`, `plan-drive.ts`, header.
- 30 files a task: `MAX_TASK_FILES` (`plan-check.ts`), header, template, `plan-writer`, `plan-reviewer`. How a task past it is cut: `plan-writer`, `plan-reviewer`.
- `TDD:` values: template, `plan-reviewer`, `task-coder`, `task-reviewer`, `plan-check.ts`, `modelOf` (`plan-order.ts`), `build-tasks.ts`, header.
- ` (no test)`: template, `plan-reviewer`, `task-coder`, `task-reviewer`, `build-tasks.ts`.
- `UI: yes`: template, `plan-reviewer`, `plan-check.ts`, `modelOf` (`plan-order.ts`), `build-tasks.ts`, `build-cut.ts`, `orders.ts`, header.
- Blocks, ids, questions and the order of the steps: `plan-drive.ts`, header, skill; option labels are compared in English.
- Writer rounds through `SendMessage`: `plan-drive.ts`, skill, `plan-writer`. A dispatch without `code-map:` writes the requirements and cuts the tasks, one with it writes the tasks.
- `globRegex` (`plan-order.ts`) also matches rule `paths:` (`build-rules.ts`, `rules-run.ts`).

## ADR records

- Record shape (`# `, `Status:`, `Rejected:`, `superseded by docs/adr/<name>`, `Addendum (`): `adr`, `plan-adr.ts`, `memory-editor`.
- `ADR:`, `also:`, `CHANGE:`: `plan-adr.ts`, `plan-drive.ts`, header.
- `docs/adr`: `adr`, `lens-code.md`, `plan-check.ts`, `plan-adr.ts`, `build-adr.ts`, `memory-run.ts`.
- A script, not `adr`, reports and drops staged records: the agent's return stays fixed.
