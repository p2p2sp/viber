## Proven tasks

`proven:` lists tasks nobody reviewed. Check these points for them alone. The work of `T<n>` is its commit `T<n> - <title>` (`git log <base>..HEAD`, `git show <sha>`); report only what still stands at HEAD. `Out of scope`, `Must not change` and `Decisions` are those of `spec:`.

- Proof: in `T<n>.md` of the `notes:` directory, a line `DoD.<k> -> <test name>` (or `DoD.<k> after -> <test name>`) pairs the `<k>`-th `DoD` clause of the task in `plan:` with a test. Read each paired test: it asserts the outcome its clause names and would fail without the code that delivers it. A test that asserts something else, only part of the clause, or a value its own mock supplies proves nothing: a finding on the clause, unless its other paired tests prove it. `after` marks a test nobody saw fail: name the line of the code whose removal turns it red; with no such line it proves nothing.
- No test: a line `DoD.<k> -> no test | <path> | <reason>` names the file that makes its clause true. Read it: the clause holds. One that does not, or a behaviour a test could prove, is a finding on the clause.
- Shape: a task of `TDD: none (shape)` has no such lines. Read its commit against each of its `DoD` clauses: one the code does not make true is a finding, and so is a decision in the logic no test proves.
- Leftovers: debug output, commented-out code, a stray file, a test that proves no `DoD` clause, a change no `DoD` clause needs.
- `Out of scope`: nothing it lists is built.
- `Must not change`: nothing it lists is broken.
- `Decisions`: no choice is contradicted.
- Tests: a test asserting what `Earned` below says never to test, or repeating a case a lower-layer test proves (`Layer choice`), is a finding. So is an integration test in the framework's parameterised form over its input, one asserting a decision in the logic, or one breaking the environment rules below. Of `Testing strategy` and `Integration tests` below nothing else is a check.

`Critical` for them too: a `Must not change` item broken, a `Decisions` choice contradicted, an `Out of scope` item built, a finding of the Proof, No test, Shape or Tests point (kind `Test`, its fourth field opening with `T<n> DoD.<k>`), a leftover that changes behaviour. Whether their `DoD` clauses are met only the Proof, No test and Shape points look at.
