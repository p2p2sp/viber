# Tasks proven by their tests skip the task reviewer

Status: accepted (2026-12-29)

In the Full flow every task that changes runtime behaviour got its own `task-reviewer`, a large share of a build's cost, and most of its Critical findings were about clauses, tests and `Verify` runs. The build script now decides from the coder's clause-to-test pairs, the red log and the last `Verify` log whether a task is proven, and commits a proven one without that review, because a script can check this evidence itself. A task with a proof missing, or with content a test cannot prove, is still reviewed.

Rejected: keeping a review of every task and only narrowing what `task-reviewer` checks - every task would still pay for an agent run.

Consequences: the proof shows that a test failed before the code and that `Verify` passed after it, not that the test is good. The script takes only a result line that reports this very test as failed, so a runner whose lines it does not know gives no proof and its tasks are reviewed. The coder's notes and logs are now a contract with the script, and any new kind of task content that a test cannot prove must be added to the exceptions, or it goes unreviewed.
