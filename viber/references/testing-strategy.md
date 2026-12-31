# Testing strategy

## Layers

- Outside world: whatever leaves the test process or is not deterministic: a database, the network, the file system, the clock, randomness, a subprocess. Foreign: the part of it this repository does not control, such as a third-party API.
- Unit: one function or class through its public interface, never the outside world. The base and the most numerous: every decision in the logic is proven here.
- Composite: several units assembled and called through their public entry, in memory, every reach to the outside world replaced by a mock. Only for what no unit test shows: the wiring between units, the flow across them, error mapping.
- Integration: the code of this repository against the real dependencies it controls, only where they alone show its result, as few as possible. Before writing or editing one, read `{{plugin}}/references/integration-tests.md`.
- End-to-end: never write one.

## Layer choice

- Seams you were given fix where a test lives. Otherwise pick the lowest layer that shows the behaviour.
- Never repeat at a higher layer a case a lower layer proves or could prove.

## Earned

- Write a test only for a decision in the logic: a branch, a validation, a derivation, a side effect. Name the bug it would catch: none means no test.
- An edge case earns a test only where it flips a decision's outcome.
- A bug fix earns one test that fails without the fix.
- Never test, in any layer, directly or through own code: what the compiler, type checker or linter rejects, the behaviour of a framework, a library or a database, a declaration one of them carries out (a constraint, a delete rule, the mapping of a field to a column, a registration), a constant, a default, a name, the shape of data, a copy of values with no branch, or what a user interface renders. Which permission an endpoint requires is a decision: a unit test proves it. Only exception: the reported bug of the `Gate` in `{{plugin}}/references/integration-tests.md`.
- One regression, one test: variants of one input go in the framework's parameterised form, in unit and composite tests only. An integration test is never parameterised (`{{plugin}}/references/integration-tests.md`).

## Tests worth keeping

- Assert behaviour a caller cares about, through the public interface, and name the test for what the system does, not how.
- A test must survive a refactor that keeps the behaviour: never test a private method, never assert on call counts or call order, never verify through a side channel (a direct database query) what the interface can show.
- Take every expected value from an independent source: a known literal, a worked example, the spec. Never recompute it the way the code does: such a test passes by construction.

## Mocks

- Mock the outside world.
- Mock code the project owns only where all three hold: it is a dependency of the tested path, not the behaviour under test; running it for real slows the test; the test does not prove it correct. Example: a password hasher in a registration test.
- Run every other piece of owned code for real, and prove the mocked component in its own tests, unmocked.
- At a boundary, pass the external dependency in instead of creating it inside, and give each external operation its own function.
- Move a case to a lower layer by calling the decision itself, pulled out into a function that takes values where it has none. Never by mocking owned code around it.
- Never assert a value the test itself gave a mock, with no own code in between. Whether and what own code sends to a foreign service is an outcome: assert it on a fake or a mock that records it.

## Tests to delete

The first of these that holds decides:

1. Cannot fail: no wrong change of the production code turns it red. It has no assertion or one that never runs, or asserts what its own mock, fixture or seed holds, with no own code in between. Fix: delete.
2. Copied expectation: it computes the expected value the way the code does. Fix: a literal value in its place.
3. Duplicate: one other test, at the same or a lower layer, turns red on every wrong change of own logic this one does. A validator the framework runs by its registration adds no own logic, a call to it written in own code does. Fix: delete the one at the higher layer; at the same layer, the one asserting less.
4. Not earned: all it asserts is on the list `Earned` says never to test. Fix: delete.
5. Wrong level: a lower layer can show the decision and no test there does. Fix: write that test, then delete this one.

One assertion of a longer test that falls under 1 or 4 goes alone, the test stays.
