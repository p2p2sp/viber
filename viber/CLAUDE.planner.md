# Planner: change together

`header` is that of `plan.ts`, `lib` is `skills/full-planner/scripts/lib/`, `skill` the full-planner's, `template` is `plan-template.md`. `plan-writer` and `full-plan-reviewer` are the agent and its parts in `prompts/`.

## Intent file, phases, sections

- `### P<n> - <title>`, ` (built)`, `Phases:`: `plan-writer`, `full-plan-reviewer`, `simple-plan-reviewer`, `memory-writer`, `rules-writer`, `memory-editor`, `finalizer`, intent and simple-planner skills, `phase-dir.ts`, `plan-run.ts`, `plan-split.ts`, headers and `lib/` of `build.ts` and `simple.ts`.
- `phases.md` is made by the intent skill in the Full flow, by `simple.sh` in the Simple flow, and by the end of either build when there is none; that end also marks the phase and appends the supplementary one (`CLAUDE.build.md`).
- No agent and no interview reads `phases.md` whole: it keeps every built phase and grows with each split (360 KB after 46 phases, about 147,000 tokens a read). They get its slice (`phaseSlice` in `phase-dir.ts`, its `## Later phases, titles only`): `<work>/phase.md` on `phases:` (`plan-run.ts`, `plan-drive.ts`, `plan-writer`, `full-plan-reviewer`, header), `spec-paths.sh --phase` (`NO PHASE LEFT`: `intent/references/next-phase.md`). The writer splits in the slice, `plan-split.ts` writes the new phase into `phases.md`. Rejected: a file per phase, each split renames those behind it.
- `docs/<specifications>/<year>/<stamp>_<slug>/`, `<year>` from the stamp: `changeDir` (`spec-years.ts`), `spec-paths.sh`, `memory-editor`, `qa-format.md`, headers of `phase-dir.ts`, `simple.ts` and `build.ts`, `docs/viber-flow.svg`. Readers take a change from the path of its file, so one still beside the year directories works; the close of a Full or Simple build moves the finished ones (`planTidy`: `build-close.ts`, `simple-run.ts`), Direct none.
- `intent.md`, line `Understanding: <path>`, `intent:` of `spec-paths.sh`: intent, full-planner, simple-planner and direct-implementor skills, `simple-plan-reviewer`, `memory-editor`, `qa-writer`, `finalizer`, `plan-run.ts`, `build-run.ts`, `simple-phases.ts`, `direct-run.ts`, `understanding-run.ts`, headers of `plan.ts`, `build.ts`, `simple.ts`, `direct.ts` and `understanding.ts`.
- `intent.md` is for a person: plain text, wholly in the conversation's language, no enforced numbering (rejected: less readable in the issue). Its assumed facts stand under a heading with no fixed wording, found by meaning: intent, direct-implementor and simple-planner skills, `plan-writer`, `full-plan-reviewer`, `memory-editor`. The plan holds the numbered, English record for the agents.
- Candidate start `<report> <title>`, report lines `Code:`, `Change:`: `architect` skill and agent, intent skill and its `design.md`.
- Structure is decided in the interview: `plan-writer` cannot add a decision it lacks.
- Requirements are written before the mapping, tasks after it: the mapper searches by the `R`, the writer's context is spared the search.
- `understanding.sh add` call and its triggers: full-planner and simple-planner skills. A script appends, not `Edit`: answers fall in plan mode too.
- Marker `<!-- viber:understanding <path> -->`: `understanding-run.ts`, header of `understanding.ts`. Changing it orphans every posted comment.
- `## Code` lines, sub-items `R<n>.<k>`: template, `plan-head.ts`, `plan-split.ts`, `plan-writer`, `full-plan-reviewer`, `lens-code.md`, header; the sub-items also `plan-parse.ts`, `plan-check.ts`.
- Sections of a plan: `SECTIONS`, `MANDATORY` (`plan-head.ts`), `WHOLE` (`build-cut.ts`), headers of `plan.ts` and `build.ts`, template, `plan-writer`, `full-plan-reviewer`. What one contract is and which tasks get it: `contractsOf` (`build-cut.ts`), header of `build.ts`, template, `plan-writer`, `full-plan-reviewer`.
- The phases file is no work of a plan: `lens-code.md`, `plan-writer`, `full-plan-reviewer`.

## Code map

- The map is made once and nothing holds the plan to it: a start for the writer, who greps what it lacks. Rejected: a script sending back every unnamed file, removed name and unplanned entry (more than half of the plans paid extra rounds for it, mostly over archived specs).
- `conflict |`: `lens-code.md`, `plan-writer`, `full-plan-reviewer`, `plan-run.ts`, header; `CONFLICT:` also `plan-drive.ts`; answer `Follow the code` also `plan-writer`.
- `BUDGET:`, `SIZE:`, `NOW:`, `LATER:`, `WHOLE:`, `OVER:`, label `split:`: `plan-drive.ts`, `plan-writer`, `plan-split.ts`, `plan-run.ts`, header.
- Placeholder marks (`isPlaceholder`, `plan-order.ts`): `plan-writer`, template, header.

## Draft and plan

- 30 files a task: `MAX_TASK_FILES` (`plan-check.ts`), header, template, `plan-writer`, `full-plan-reviewer`. How a task past it is cut: `plan-writer`, `full-plan-reviewer`.
- `TDD:` values: template, `full-plan-reviewer`, `task-coder`, `task-reviewer`, `plan-check.ts`, `modelOf` (`plan-order.ts`), `build-tasks.ts`, header.
- `Consumes`, `Produces`, `## Built beside`: template, `plan-writer`, `full-plan-reviewer`, `plan-check.ts`, `build-cut.ts`, `prompts.ts`, `task-coder`, `task-reviewer`, headers of `plan.ts` and `build.ts`.
- Integration tests are tasks of their own, `TDD: none (integration)`, last in the plan: each run starts the whole stack, so one such task runs at a time (`dispatchReady`, `orderOf`). Before, most backend tasks were integration ones and waited for each other. `plan-check.ts`, `plan-writer`, template, `full-plan-reviewer`, `prompts.ts`, `exceptionOf` (`build-tasks.ts`), headers.
- Verification tasks are `TDD: none (verify)`, last in the plan, one a kind, known only to a plan whose project enabled a kind (`verification` of `plan-run.ts`: `build.verification` and the runner installed). While none is, no agent gets a byte on them: nothing in the template, in an agent or in a part handed out without them (`plan-drive.test.ts` holds the planner to it), and `plan-check.ts` words its lines as before. Label `verification:` (`plan-drive.ts`, `prompts.ts`), `plan-check.ts`, `definitionKinds` (`plan-order.ts`), `traits` (`prompts.ts`), the `verification` parts of `plan-writer`, `full-plan-reviewer`, `task-coder`, `task-reviewer` and `shared`, headers of `plan.ts` and `build.ts`. A new kind: its entry in `VERIFICATION` (`prompts.ts`) and its parts `shared/verification-task-<kind>.md` (when the plan holds its task) and `shared/verification-test-<kind>.md` (its test). A condition resting on a fact of the tree or of the project instructions (`e2e`: an end-to-end test project; `smoke`: the variable of the deployed address) is looked up by the writer on the word of that kind's task part. Rejected: a line of the tests map, `lens-tests.md` is read with every kind off.
- What `full-plan-reviewer` fails a plan for and what never fails it alone: the form of a task (`Files`, cut, `TDD`, `Tests`, `Hard`, `UI`) costs a round and the coder settles it, a lost behaviour nobody does.
- `UI: yes`: template, `full-plan-reviewer`, `plan-check.ts`, `modelOf` (`plan-order.ts`), `build-tasks.ts`, `build-cut.ts`, `build-close.ts` (the `ui:` line of the final fix), `prompts.ts`, header.
- Blocks, ids, questions and the order of the steps: `plan-drive.ts`, header, skill; option labels are compared in English.
- Writer rounds through `SendMessage`: `plan-drive.ts`, skill, `plan-writer`. A dispatch without `code-map:` writes the requirements and cuts the tasks, one with it writes the tasks.
- `globRegex` (`plan-order.ts`) also matches rule `paths:` (`build-rules.ts`, `rules-run.ts`).

## ADR records

- Record shape (`# `, `Status:`, `Rejected:`, `superseded by docs/adr/<name>`, `Addendum (`): `adr`, `architect` skill, `plan-adr.ts`, `memory-editor`.
- `ADR:`, `also:`, `CHANGE:`: `plan-adr.ts`, `plan-drive.ts`, header.
- `docs/adr`: `adr`, `architect` skill and agent, intent's `design.md`, `lens-code.md`, `plan-check.ts`, `plan-adr.ts`, `build-adr.ts`, `memory-run.ts`.
- A script, not `adr`, reports and drops staged records: the agent's return stays fixed.
