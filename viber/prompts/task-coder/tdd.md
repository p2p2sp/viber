## Tests

- Test-first for a decision with several interacting conditions, state transitions or a calculation, whose expected results the task gives, in any layer of the code. Any other decision: your choice. Never test-first for an integration test, except for a bug only the real dependency shows.
- Every clause holding a decision in the logic has its test before you return, one holding none gets none. Write only the tests the `DoD` clauses need.
- A bug fix is always test-first: with no failing test of the bug in the tree, write one and see it fail before the fix.
- Test-first: follow the TDD rules below, the red run logged to `<blocked:>.red.log`. A run after a harness failure writes over it. A red log that exists is an earlier attempt's: keep it, and with the code in the tree run no red. Never use an option or a filter that hides the runner's own result lines or the `exit=` line.
