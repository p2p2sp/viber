# viber plugin

## Scripts

- A skill runs a bundled script only as one literal Bash line matching its `allowed-tools` prefix `Bash(${CLAUDE_SKILL_DIR}/scripts/<name>.sh:*)` or `Bash(${CLAUDE_PLUGIN_ROOT}/scripts/<name>.sh:*)`: no interpreter word, `cd`, variable or chain. A new or renamed script needs that frontmatter line.
- A script that prints a command for the model spells the plugin root as it was invoked, never resolved: `plugin_root_of` of the sourced `scripts/plugin-root.sh`, or `rootAbove` of the commit skill's `lib/plugin-root.ts`. A resolved or `C:\` path misses the `allowed-tools` prefix.
- A `.sh` beside a `.ts` is only `exec node "${0%[/\\]*}/<name>.ts"`: logic sits in the `.ts` entry and its `lib/`. The `Contract:` header of each entry is its contract: change it with the behaviour.
- `scripts/` holds what several skills share (`arg-kind`, `branching-rules.ts`, `pr-*`), reached through `${CLAUDE_PLUGIN_ROOT}`.
- Hooks fail open, always exit 0: `plan-gate.sh` passes the call with no `node`; `session-start.sh` keeps `systemMessage` top-level (nested in `hookSpecificOutput` it is ignored).
- `bootstrap.sh` exits 0 always: a non-zero `!` preload aborts the skill load.
- Setup's branching detection drops a branch name from `gh` holding a blank or control character: printed in the `ASK: branching` command, a line break would forge a `RUN:` line.

## Config and temp files

- `.claude/viber.yml` has no YAML parser: `linesOf` in `spec-implementor/scripts/lib/build-config.ts` (keys by indent, ` #` comments cut, quotes stripped), the awk of `spec/scripts/spec-paths.sh` and the `^schema:` grep of `session-start.sh`. Flow style, anchors and multi-line values are not read. Only `bootstrap.sh` (a seed copy), setup's `reset-file.sh` (the template over it, on the user's choice), `extension.ts` and the write call of setup's `branching.ts` (appends the `branching:` group) write it.
- `session-start.sh` compares the project's `schema:` with that of `skills/setup/templates/viber.yml` and tells the user to align or update.
- Setup ignores only `.temp/`: scripts keep run state in `.temp/viber/<id>/`, skills their scratch files in `.temp/viber/<kind>/`. The build refuses a coder's `FILES` path under `.temp/` and never reports `.temp/` as left uncommitted.
- A file under a git-ignored directory is no part of the code: every prompt that reads the code to plan, review, audit or document it says so (intent, spec, fixer, simple-plan, ui-prototype, plan-mapper, simple-reviewer, adr, lens-auditor, final-reviewer, memory-editor, rules-editor). A new reader of the code says it too.

## Cross-skill code

- Beyond `build.ts`: `extension.ts` imports `AGENT_NAME`, `configPath`, `extensionMap` and `e2e-run.ts` imports `configPath`, `directoriesOf` from spec-implementor's `build-config.ts`; `rules-run.ts` imports `build-rules.ts`, the `Ctx` of `build-state.ts` and the planner's `globRegex`; `simple-run.ts` imports `removeEmptied`, `configPath`, `directoriesOf`, `extensionSteps`, `rulesOn`, the growth limits of `build-growth.ts`, `matchingRules`, `markBuilt`, `nextPhase`, `phaseLeftLine`, `UNFINISHED_LINE`, `phasesOf`, `under`, `readFiles` and the ports of spec-implementor, the planner's `Tree` and the memory skill's `isMemoryFile`; the implementor's `direct-run.ts` imports simple-implementor's `simple-commit.ts`, the ports of spec-implementor and the planner's `Tree`.
- `linesOf` is imported only by `viber/scripts/lib/branching-rules.ts`, the shared reader of the `branching:` group, which setup's `branching-detect.ts`, the branch skill's `lib/branch-run.ts` and `viber/scripts/lib/pr-branch.ts` (run by `pr-facts.sh` through `pr-branch.ts`) import as `branchingRules`. The `Gh` port (spec-implementor's `lib/ports.ts`) is imported by setup's `branching-detect.ts`, by the branch skill's `lib/ports.ts` (a re-export that `lib/branch-run.ts` takes it through) and by spec-implementor's `build-run.ts`, `build-state.ts` and `adapters/gh.ts`; `ghCommand` (spec-implementor's `lib/adapters/gh.ts`) by setup's `branching.ts`, the branch skill's `branch.ts` and spec-implementor's `build.ts`. The branch skill imports from other skills only spec-implementor's `gh.ts` and `ports.ts`, and from `viber/scripts/lib/` only `branching-rules.ts`.
- `globRegex` (`planner/scripts/lib/plan-order.ts`) matches both plan `Files` globs and rule `paths:` globs: a change moves task order and rule matching together.
- `plan.sh adr` lists the staged records as `ADR:` lines for the user to review, each rewrite naming a staged record as an `  also: <old file> | <superseded|deprecated|addendum>` line under it, each rewrite naming none as a `CHANGE: <file> | <superseded|deprecated|addendum> | <sentence>` line. `plan.sh drop <adr dir> <file>...` removes each named file with the rewrites joined to it, printing `DROPPED: <file>` per file removed and `MISSING: <file>` for one not staged (a named joined rewrite removes only itself), exit 0; the planner asks one ADR question per group and drops each group not saved through `drop`; `land` then names only the files still staged. A task never creates a record under `docs/adr/`: the `adr` agent runs beside the mappers and names it by its own stamp, so a mapper's `+docs/adr/...` guess is never the staged file and `treeCheck` holds the task. `checkPlan` refuses the entry, `checkMap` skips it, `plan-mapper` writes `none | ...` for that R.
- A `Files` entry never holds a placeholder for a name known only at creation (`<yyyyMMddHHmm>`): `treeCheck` takes the name literally and holds the task. `checkPlan` refuses it, `checkMap` skips it; the coder reports that file in `FILES:`.
- A map entry whose change the spec puts out of scope holds in no task's `Files`: `plan-writer` names it in a `Dropped: <path> | <item>` line above `## Tasks` (never `OPEN:`), `checkMap` skips it unjudged, `plan.sh land` carries the line into the plan, and `plan-reviewer` holds its item to the spec's Out of scope.

## Pull request feedback

- `pr-feedback` writes `.temp/viber/pr-feedback/<N>/review.md` (`## <k> - <problem|question> - <where>`, `- Comment: <key>`, `- Reply file: <path>`), which `pr-reply.sh --list` and `--all` read. Change the skill and the script together.
- `pr-reply.sh` opens each reply with `<!-- viber:pr-feedback <key> -->`; `pr-threads.sh` skips items answered by that marker. Change both together.
- The `pr` shapes of `lib/arg-kind.ts` must equal those `pr-threads.sh` and `pr-reply.sh` accept. Its `issue` mode has no caller; the `issue-facts.sh` its header names does not exist.
