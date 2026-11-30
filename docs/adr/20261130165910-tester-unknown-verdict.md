# Final tester returns UNKNOWN for an unreadable test run

Status: accepted (2026-11-30)

A final tester that could not read its test result, even after one second run, had no word to say so and could only claim `PASS` or `FAIL`. It now returns a fourth verdict, `VERDICT: UNKNOWN`, which the build script stores as the new value `UNKNOWN` of the close's `tests` field: it opens no repair round, notes the tester's reason in the outcome, enters the writers and leaves the run unclean. This keeps an unreadable run apart from both a pass and a real failure.

Rejected: `VERDICT: FAIL` with one `Critical` line - it would send a repair coder that cannot repair a run nobody could read, and use up the repair rounds for nothing.

Consequences: `UNKNOWN` is now part of the tester's return contract and of the committed `state.json`, so an older plugin version that resumes such a state sees a `tests` value it does not know; dropping the word later means changing the agent, the close script, its `END` sentence and the pinned tests together.
