# Planner: change together

`header` is that of `plan.ts`, `lib` is `skills/planner/scripts/lib/`, `skill` the planner's, `template` is `plan-template.md`.

## Spec and phases

- `### P<n> - <title>`, ` (built)`, `Phases:`, `Gaps of:`: `spec-template.md`, `spec-check.sh`, `spec-writer`, `spec-reviewer`, `memory-writer`, `rules-writer`, `memory-editor`, spec, simple-plan and intent skills, `phase-dir.ts`, `plan-split.ts`, headers and `lib/` of `build.ts` and `simple.ts`.
- `intent.md`, line `Understanding: <path>`, `intent:` and `--at` of `spec-paths.sh`: intent, spec, planner, simple-plan and implementor skills, `simple-reviewer`, `simple-phases.ts`, `direct-run.ts`, headers of `simple.ts`, `direct.ts` and `understanding.ts`.
- `understanding.sh add` call and its triggers: spec, planner and simple-plan skills. A script appends, not `Edit`: answers fall in plan mode too.
- Marker `<!-- viber:understanding <path> -->`: `understanding-run.ts`, header of `understanding.ts`. Changing it orphans every posted comment.
- `## Code` lines, sub-items `R<n>.<k>`: `spec-template.md`, `spec-check.sh`, `spec-writer`, `spec-reviewer`, `lens-code.md`; the sub-items also `plan-mapper`, `plan-writer`, `plan-reviewer`, `plan-parse.ts`, `plan-check.ts`, header.
- Sections of a plan: `SECTIONS`, `MANDATORY` (`plan-head.ts`), `WHOLE` (`build-cut.ts`), headers of `plan.ts` and `build.ts`, template, `plan-writer`, `plan-reviewer`. What one contract is and which tasks get it: `contractsOf` (`build-cut.ts`), header of `build.ts`, template, `plan-writer`, `plan-reviewer`.
- The phases file is no work of a plan: `lens-code.md`, `plan-writer`, `plan-reviewer`, `phaseOnly` (`plan-check.ts`).

## Code map

- `conflict |`, `met |`: `lens-code.md`, `plan-mapper`, `plan-writer`, `plan-check.ts`, `plan-run.ts`, header; `CONFLICT:`, `MET:` also the skill; answer `Follow the code` also `plan-writer`.
- `REWORDED:` of `plan-writer`, label `reworded:` of `plan-mapper`: both agents, skill. A requirement changed after the mapping has no map entry otherwise.
- `gone |`, `FIX: gone`: `lens-code.md`, `plan-mapper`, `plan-writer`, `plan-check.ts`, `plan-run.ts`, header.
- `FIX: map line <n>:`: `plan-mapper`, `plan-check.ts`, `plan-run.ts`, header, skill.
- `BUDGET:`, `SIZE:`, `NOW:`, `LATER:`, `WHOLE:`, `OVER:`, label `split:`: skill, `plan-writer`, `plan-split.ts`, `plan-run.ts`, header.
- Placeholder marks (`isPlaceholder`, `plan-order.ts`): `lens-code.md`, `plan-writer`, template, header.

## Draft and plan

- `Dropped:`, `no change:`: `plan-writer`, `plan-reviewer`, `plan-parse.ts`, `plan-check.ts`, `plan-run.ts`, header. No script judges the line, `plan-reviewer` does.
- `Unmapped:`, `UNMAPPED:`: `plan-writer`, `plan-mapper`, `plan-parse.ts`, `plan-check.ts`, header, skill.
- 30 files a task: `MAX_TASK_FILES` (`plan-check.ts`), header, template, `plan-writer`, `plan-reviewer`. How a task past it is cut: `plan-writer`, `plan-reviewer`.
- `TDD:` values: template, `plan-reviewer`, `task-coder`, `task-reviewer`, `plan-check.ts`, `modelOf` (`plan-order.ts`), `build-tasks.ts`, header.
- ` (no test)`: template, `plan-reviewer`, `task-coder`, `task-reviewer`, `build-tasks.ts`.
- `UI:` names allowed beside `prototype.html`: template, `plan-reviewer`.
- Writer rounds through `SendMessage`: skill, `plan-writer`. A dispatch without `code-map:` writes the requirements and cuts the tasks, one with it writes the tasks.
- `globRegex` (`plan-order.ts`) also matches rule `paths:` (`build-rules.ts`, `rules-run.ts`).

## ADR records

- Record shape (`# `, `Status:`, `Rejected:`, `superseded by docs/adr/<name>`, `Addendum (`): `adr`, `plan-adr.ts`, `memory-editor`.
- `ADR:`, `also:`, `CHANGE:`: `plan-adr.ts`, header, skill.
- `docs/adr`: `adr`, `lens-code.md`, `plan-check.ts`, `plan-adr.ts`, `build-adr.ts`, `memory-run.ts`.
- A script, not `adr`, reports and drops staged records: the agent's return stays fixed.
