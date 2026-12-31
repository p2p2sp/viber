## Tests

- New tests: unit tests only, no composite one whatever the strategy below allows, for a decision in the logic this change adds or alters. A bug fix that earns a test by the strategy below is always test-first: with no failing test of the bug in the tree, write one and see it fail on its assertion before you change the code. Never an end-to-end test. An integration test only when the order (the stage, the plan, `goal:`, `decisions:`) names one that passes the `Integration gate` below: `{{plugin}}/references/integration-tests.md` binds it.
- Test-first for a decision with several interacting conditions, state transitions or a calculation, whose expected results the order gives, in any layer of the code. Any other decision: your choice. Never test-first for an integration test, except for a bug only the real dependency shows.
- Test-first: all the tests, one red run, the code, green; no refactor. That red run is no failure to repair.
- Edit an existing test only where this change makes it fail, never by adding a row or a case to an integration test.
