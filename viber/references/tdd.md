# TDD

Build the behaviour test-first at the seams you were given: the unit and composite tests, one red run, the code, green, then any integration test. The layers are those of `testing-strategy.md`.

## Order

- Tests first: write every unit and composite test before any production code, never from the code: the test each ` | test: <name>` field names and no other, or, on a task with no such field, the tests its `DoD` clauses need. A stub that only lets the tests compile or import is not production code.
- One red run before the code: run `Verify` and see each new test fail on an assertion about the missing behaviour. A typo, import or harness failure is not red: fix it and run again.
- The red run holds no integration test: where `Verify` runs one, narrow the red run to the unit and composite tests. A task with no unit or composite test has no red run.
- A new test that passes on the red run proves nothing: correct it until it fails, or drop it. Keep one only where its clause says a behaviour stays as it is.
- The red run is logged where your brief names it. Never delete or rename that log.
- Green comes from the code: never weaken, skip or delete a test to make it pass.
- An integration test is written after the code, once the unit and composite tests pass, and is never run for red: it proves only that the code works with the real dependency, never a behaviour, so no code is built from it.
- Name each test as its ` | test:` field gives it, and write no `PROOF` line for it.
- Refactor nothing on the way.

## Seams

- A seam is the public boundary where behaviour is observed without reaching inside. Tests live at seams, never against internals.
- Test only at the seams you were given. A behaviour none of them reaches gets no test: name it in your return.
