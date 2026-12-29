## Tests

- New tests: unit tests only, for a decision in the logic this change adds or alters, before or after the code as you choose. A bug fix is always test-first: with no failing test of the bug in the tree, write one and see it fail on its assertion before you change the code; that red run is no failure to repair. Never an end-to-end test. An integration test only when the stage or `goal:` names one: `{{plugin}}/references/integration-tests.md` binds it.
- Edit an existing test only where this change makes it fail, never by adding a row or a case to an integration test.
