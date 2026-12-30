# TDD

Build the behaviour test-first: the unit and composite tests, one red run, the code, green. The layers are those under `# Testing strategy` in these prompts.

## Order

- Tests first: write every unit and composite test of what you build test-first from its `DoD` clauses, never from the code, before any production code. A stub that only lets the tests compile or import is not production code.
- One red run before the code: run `Verify` and see each new test fail on an assertion about the missing behaviour. A typo, import or harness failure is not red: fix it and run again.
- The red run holds no integration test, except one for a bug only the real dependency shows: where `Verify` runs one, narrow the red run to the unit and composite tests and that one. A task with none of these has no red run.
- A new test that passes on the red run proves nothing: correct it until it fails, or drop it. Keep one only where its clause says a behaviour stays as it is.
- The red run is logged where the rule above names it. Never delete or rename that log.
- Green comes from the code: never weaken, skip or delete a test to make it pass.
- Any other integration test, only where the task has `Tests: integration`, is written after the code, once the unit and composite tests pass, and is never run for red: it proves only that the code works with the real dependency, never a behaviour, so no code is built from it.
- Refactor nothing on the way.

## Seams

- A seam is the public boundary where behaviour is observed without reaching inside. Tests live at seams, never against internals.
- Use the public entry the test files you are given call, else the highest one that shows the behaviour. A behaviour no public entry shows gets no test.
