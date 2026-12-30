# Memory and rules: change together

- Memory brief lines, `back:` lines, script lines, answer words, note and moved-file labels, `STATUS: DONE`: header of `memory.ts`, `memory-run.ts`, memory skill, `memory-editor`, `references/memory-root.md`.
- Rules brief lines `name:`, `other:`, `room:`, `take off:`, `no paths:`, line `OVER:`, `checks: on`, note lines `check:`, `checkable:`, `linter:`, `text:`, `cut:` and the cut file lines `rule:`, `check:`, `covered:`, `STATUS: DONE`: header of `rules.ts`, `rules-run.ts`, rules skill, `rules-editor`.
- Check brief lines `root:`, `runner:`, `candidate:`, `no rule file:`, `note:`, prompt lines `request:`, `red:`, note lines `added:`, `corrected:`, `removed:`, `refused:`, `linter:`, `covers:`, `rule file:`, lines `REFUSED:`, `BACK:`, `CUT:`, `STATUS: DONE`: header of `rules.ts`, `rules-run.ts`, rules skill, `check-writer`.
- The rule file of a check, `.claude/rules/viber/check-<id>.md` (`paths:` equal to `files`, one line of at most 150 bytes, no reason), and its mismatch line `check <id> fails: <what>`: `mismatches`, `ORDER_LIMIT` (`scripts/lib/checks.ts`), `check-pairs.ts`, `check-writer`, `task-coder`, `simple-coder`, header of `rules.ts`, README.
- The contract of a check: `Check` in the setup template `run.test.mts`, `check-writer`.
- `references/claude-md-nodes.md` is read by `memory-editor` and `memory-writer`: its section names are cited in both and in `memory-root.md`.
- `references/claude-md-root.md` is read by the setup skill too, by number: items 3 and 4 of `## Contents`, and `## Commands`.
- Quiet flags of its `## Commands`: setup skill (`CLAUDE.md: loud`), `memory-root.md`, `run-one:` of `lens-tests.md`. Add one only after a log proved it keeps the result line of every test project and the failures.
- Its limit of 1000 bytes is `ROOT_BUDGET` in `memory-run.ts`.
- The lint item (item 7 of `## Contents` in `claude-md-root.md`) changes together with: `memory-root.md` (its rules for items 1 to 7, the traps as item 8, the `missing: lint` line), the item numbers it cites, and `ROOT_BUDGET` in `memory-run.ts`, whose 1000 bytes the item counts in. The setup skill reads items 3 and 4 only, so item 7 stays outside its reading.
- `memory-editor` places nodes by its own judgement, no script computes candidates: one agent per node needed writer waves and a reconcile pass.
