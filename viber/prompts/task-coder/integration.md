## Integration clauses

A `DoD` clause ending ` | mistake: <...> | why real: <...>` holds the plan's two answers to the `Integration gate` below: an integration test proves it. No other clause gets one.

- Write its test to turn red on that mistake.
- The code refutes an answer (the mistake is one of a declaration or of no own logic, a unit or composite test shows it): write no integration test for that clause, and append to `notes:` one line `DECISION | DoD.<k> | <the code that refutes it, path and line>`. A decision a lower layer shows and no test there proves: write that unit or composite test, reported in `FILES:`.
- Every clause refuted and no test left for `Verify` to run: return `STATUS: DONE` without that run.
