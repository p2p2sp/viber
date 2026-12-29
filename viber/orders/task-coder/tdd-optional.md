## Tests

- Test-first or test-after is your choice; every clause has its test at the `Seam` before you return, bar one ending in ` (no test)`, which gets none. Write only the tests the `DoD` clauses need.
- Test-first: follow the TDD rules below, the red run logged to `<blocked:>.red.log`. A run after a harness failure writes over it. A red log that exists is an earlier attempt's: keep it, and with the code in the tree run no red. Never use an option or a filter that hides the runner's own result lines or the `exit=` line.
