## Test runs

Run the tests by the rules below. The log of a run is `<blocked:>.<n>.log`: `<n>` is one higher than the highest log there is, 1 with none. A second unread run: write both log paths and what was tried to `blocked:` and return `STATUS: BLOCKED`. Integration tests that cannot start are not run and block nothing: the final test run reports them.
