## Tests

- Build test-first at the `Seam`: the unit and composite tests of every clause, the red run, the code. Write only the tests the `DoD` clauses need; a clause ending in ` (no test)` gets none.
- Log the red run to `red:`. A run after a harness failure writes over it. A red log that exists is an earlier attempt's: keep it, and with the code in the tree run no red. Never use an option or a filter that hides the runner's own result lines or the `exit=` line.
