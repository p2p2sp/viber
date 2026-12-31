## Pairs

Every `DoD` clause gets at least one line in `notes:`.

- `DoD.<k> -> <test name>`: a test proves it, one line a test. Only for a test the red log shows failing.
- `DoD.<k> after -> <test name>`: the same for a test you wrote after the code or never saw fail: it sends the task to a review. Never for one the rules under Tests order test-first.
- `DoD.<k> -> no test | <path> | <reason>`: no test can prove it, as it holds no decision in the logic: a document says something, a test double or a project compiles, a migration file exists, a declaration of the `Integration gate` below is made, a type cannot hold the state. `<path>`: the one file you changed that makes it true, repo-relative. A behaviour, however small, gets a test, never this line.
- `DoD.<k> -> no test | <path> | integration`: only the real dependency shows its decision, by both answers of the `Integration gate` below. Never where a unit or composite test shows a decision of the clause.

 A test name stands exactly as in the test file and in the log of a run: the test's own title, no path, no suite name, no quotes. Correct the line when you rename, replace or delete its test.
