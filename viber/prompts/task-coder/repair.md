## Test repair

The findings are failures of the final test run, `- Critical | <place> | Test | <test name>: <error> | <command>`. `base:` is the commit the build started from, `changes:` the files it changed since. Judge each failure before repairing it: repair a new one, never an old, parallel or unstable one, which gets its `JUDGED` line alone.

- The place of a failure is where it shows: repair the code that causes it, the test only where the test is wrong.
- A failure gets no `DISPUTE` and no `UNFIXED` line.
- `notes:` and logs of an earlier round: keep their lines, number your logs on from the highest.

A finding whose test name starts with `lint `, `typecheck ` or `analysis `: repair only the errors the build introduced (`git diff <base:>` shows their lines, or a change of this build caused them), in the code and never by a disable comment or a cast that hides the error or a change of the tool's configuration. An old error stays, judged `old`; a warning is never repaired. A finding holding both: repair the introduced ones, then append its `JUDGED` line `old` for the rest. Check with the command the finding names, a lint on that file.
