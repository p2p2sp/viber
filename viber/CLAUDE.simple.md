# Simple and Direct flows: change together

- Call `start`, blocks `TASKS`, `DISPATCH:`, `SKILL:`, `WAIT`, `END`, body labels, return words: header of `simple.ts`, `simple-run.ts`, simple-implementor skill, the agents.
- A `simple-coder` label or return line: `simple-run.ts` and the implementor skill.
- `## Unfinished`: `simple-run.ts`, header of `simple.ts`, `finalizer`, `memory-editor`.
- Plan lines `Assumed:`, `Mockup:`, `Phases:`, `Gaps of:`, `Test:`, `## <n>. <goal>`, `Files:`: simple-plan skill, header of `simple.ts`, `simple-run.ts`, `simple-stages.ts`; the ones they name also `simple-reviewer`, `simple-coder`.
- `DEVIATION:`: `simple-coder`, implementor skill, `memory-writer`; `deviations:` also `finalizer`, `simple-run.ts`.
- `plan:`, `report:`, `VERDICT:`, `REVIEW:`, the findings' shape: simple-plan skill, `simple-reviewer`. The skill reads that report, so its content is a contract too.
- The final test run also runs all checks when their runner is installed: asked for by `TEST_RUN_GOAL`, which names the condition, so no script looks for the runner. The lint of the changed files likewise: it depends only on the lint command of the root `CLAUDE.md`.
- A coder's changes under `.claude/checks/` go back to HEAD (Simple: on its return, Direct: on `done`), bar a file of `before` or one the plan names by its full path (Direct: the `checks=` argument the implementor skill hands over), and END names each: `scripts/lib/checks.ts` (exempt test, notes, END sentences), `simple-run.ts`, header of `simple.ts`, `direct-run.ts`, header of `direct.ts`, implementor skill.
- `OUTDATED | <check id> | <reason>`, a check the ordered change breaks on purpose: written by `simple-coder` to its `report:` file (every coder dispatch has one); later dispatches name it on `outdated:`; read by `simple-report.ts`, parsed and worded for END and the outcome by `scripts/lib/checks.ts`, kept by `simple-run.ts` in `outdated` (`simple-state.ts`); header of `simple.ts`. `task-coder` holds the same rule.
- A rule of the final test run or a judged failure kind holds in `simple-coder` as in `final-tester` and `task-coder`.
- In the Direct flow no script reads the coder's `JUDGED` lines: the implementor skill words them as `resultSentences` (`final-test-run.ts`) does.
