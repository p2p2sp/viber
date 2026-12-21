# The repair coder judges whether a test failure predates the build

Status: accepted (2026-12-17)

When the full suite runs at the end of a build, some failures were already there before it started. The coder of the test repair decides whether the changes since the build's start can have caused a failure, and in doubt treats it as new, because this costs no extra run and needs no machinery viber does not have.

Rejected: running the failed tests again on the build's base commit in a separate `git worktree` - it would prove the failure is old, but needs the project's dependencies installed and compiled in that tree, a mechanism viber does not have. Rejected too: running the full suite at the start of every build, which doubles each build's cost.

Consequences: whether a failure is old is a model's judgement, not a proof, so a real regression can be listed as old and pass the build; the in-doubt rule is the only guard. Replacing the judgement with a proof later means a new worktree step in the build scripts and changing the repair coder's contract and the close together.

Addendum (2026-12-21): the final test run runs only the tests the run touched again, not the full suite; the repair coder still judges each failure of that run old, parallel or unstable.
