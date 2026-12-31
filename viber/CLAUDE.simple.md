# Simple and Direct flows

- A Simple run that cannot go on (a stage failed twice, an agent lost twice, a stop) is interrupted and left open. A final test run or a fix that fails twice is recorded for the supplementary phase and the run goes on.
- The Simple state lies in `work/` of the phase directory, `state.json` beside `plan.md`, committed with each coder step, so a run resumes in any session and on any machine; under `.temp/` only from the closing commit on. Rejected: `.temp/` throughout.
- The `simple-planner` skill reads the plan reviewer's report, so its content is a contract too.
- A rule of the final test run or a judged failure kind holds in `simple-coder` as in `final-tester` and `task-coder`.
- In the Direct flow no script reads the coder's `JUDGED` lines: the direct-implementor skill words them as `resultSentences` (`final-test-run.ts`) does.
- The Direct session builds a stage itself or dispatches `simple-coder` where that pays. Rejected: a coder for every stage (it reads again what the conversation holds).
- The check hook holds only a coder: the Direct session's own violations show in the final test run.
