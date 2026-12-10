# viber plugin

## Scripts

- A skill runs a bundled script only as one literal Bash line matching its `allowed-tools` prefix `Bash(${CLAUDE_SKILL_DIR}/scripts/<name>.sh:*)` or `Bash(${CLAUDE_PLUGIN_ROOT}/scripts/<name>.sh:*)`: no interpreter word, `cd`, variable or chain. A new or renamed script needs that frontmatter line.
- A script printing a command for the model spells the plugin root as invoked, never resolved: `plugin_root_of` (`scripts/plugin-root.sh`) or `rootAbove` (commit's `lib/plugin-root.ts`). A resolved or `C:\` path misses the `allowed-tools` prefix.
- Every prompt that reads the code to plan, review, audit or document it says a file under a git-ignored directory is no part of the code: a new one says it too.

## Config

- `.claude/viber.yml` has no YAML parser: `linesOf` (spec-implementor's `lib/build-config.ts`: keys by indent, ` #` comments cut, quotes stripped; no flow style, anchors or multi-line values) is its one grammar, imported by a new reader, never copied. The awk of `spec/scripts/spec-paths.sh` and the `^schema:` grep of `session-start.sh` read it apart.
- Branching rules are data in the `branching:` group of `viber.yml`, never a rule file: a script reads data, not prose.

## Planner

- `globRegex` (`planner/scripts/lib/plan-order.ts`) matches plan `Files` globs and rule `paths:` globs (`build-rules.ts`, `rules-run.ts`): a change moves task order and rule matching together.
- The placeholder marks of `isPlaceholder` (`plan-order.ts`: `<`, `>`, `{`, `}`, `yyyy`, `YYYY`) are listed in `lens-code.md` and `plan-writer`: change them together.
- The spec's `## Phases` is no work of a plan: `lens-code.md`, `plan-writer`, `plan-reviewer` and `phaseOnly` (`plan-check.ts`: a map entry naming a `P<n>` and no `R<n>`) hold it. Change them together.
- A spec's `## Code` section (`- <path>[:<lines>] | <today> | <R ids>`, the one place a spec names files): `spec-template.md`, `spec-check.sh` (`SECTIONS`, `code_re`), `spec-writer`, `spec-reviewer` and `lens-code.md` hold it. Change them together.
- Sub-items `R<n>.<k>` (indented under their `R`): `spec-template.md`, `spec-check.sh` (`sub_re`), `spec-writer`, `spec-reviewer`, `specPlaces` (`plan-parse.ts`), `placeFix`, `checkPlaces` and `idsOf` (`plan-check.ts`), `lens-code.md`, `plan-mapper`, `plan-writer`, `plan-reviewer`, the planner skill and the header of `plan.ts` hold them. Change them together.
- A `TDD: required` `DoD` clause ends in ` (no test)` or ` | test: <title>[ (integration)]`: `plan-template.md`, `plan-parse.ts`, `plan-check.ts`, the header of `plan.ts`, `plan-writer`, `plan-reviewer`, `task-coder`, `task-reviewer` and `tdd.md` hold it. Change them together.
- The planner skill's labels `code-map:` and `last:` (to `plan-reviewer`) and `respec:` (to `plan-mapper`) change in the skill and the agent together.
- The `adr` agent's record shape (the first `# ` line, the paragraph after `Status:`, the `Rejected:`, `superseded by docs/adr/<name>` and `Addendum (` lines) is read by `planner/scripts/lib/plan-adr.ts` and `memory-editor`: change them together.

## Pull request feedback

- `pr-feedback` writes `.temp/viber/pr-feedback/<N>/review.md` (`## <k> - <problem|question> - <where>`, `- Comment: <key>`, `- Reply file: <path>`), read by `pr-reply.sh --list` and `--all`: change the skill and the script together.
- `pr-reply.sh` opens each reply with `<!-- viber:pr-feedback <key> -->`; `pr-threads.sh` skips items answered by that marker: change both together.
- The `pr` shapes of `scripts/lib/arg-kind.ts` must equal those `pr-threads.sh` and `pr-reply.sh` accept. Its `issue` mode has no caller; the `issue-facts.sh` its header names does not exist.
