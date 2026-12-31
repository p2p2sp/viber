# Simple and Direct flows

- The Simple state is committed in `work/` of the phase directory, so a run resumes on any machine. Rejected: `.temp/`.
- The `simple-planner` skill reads the plan reviewer's report, so its content is a contract too.
- A rule of the final test run or a judged failure kind holds in `simple-coder` as in `final-tester` and `task-coder`.
- In the Direct flow no script reads the coder's `JUDGED` lines: the direct-implementor skill words them as `resultSentences` (`final-test-run.ts`) does.
- The Direct session builds a stage itself or dispatches `simple-coder` where that pays. Rejected: a coder for every stage (it reads again what the conversation holds).
- The check hook holds only a coder: the Direct session's own violations show in the final test run.
