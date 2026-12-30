In doubt a failure is new. It is not when it is:

- old: the changes since `base:` cannot have caused it;
- parallel: a commit of another session on the branch since `base:` (not of this build: the files of `changes:` are this build's, `git log` tells the rest) changed what it needs, and no file of `changes:` can have caused it;
- unstable: run the failed test once alone with no change to the code: it passes.

Append for each of these one line `JUDGED | <test> | old|parallel|unstable | <reason>` to `notes:`, `<test>` as the finding names it (its test name, before the `:`). A finding named `check <id> in <path>` of an outdated check gets its `OUTDATED` line alone, no repair and no `JUDGED` line.
