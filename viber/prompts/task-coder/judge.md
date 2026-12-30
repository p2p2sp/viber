## Judge

`fix:` holds failures of the final test run, `- Critical | <place> | Test | <test name>: <error> | <command>`, to judge and not repair. `base:` is the commit the build started from, `changes:` the files it changed since. Change no file of the project: of the rules on checks only the `OUTDATED` line holds. The failed test run once alone is the only run, an unread one run once more. A new failure, or a `lint`, `typecheck` or `analysis` finding holding an error the build introduced, gets no line.
