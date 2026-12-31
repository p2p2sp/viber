# Parts

Propose in one more round a split into parts, each of at most 10 behaviours.

- A part is a vertical slice: once it is closed, the project builds, the tests of the change are green and at least one new behaviour is observable. The final test run runs the builds of the changed packages and the tests the run touched (Full flow: the `Verify` commands of the tasks; Simple and Direct flows: the test files of `changed:`); the full suite is left to CI.
- Parts are numbered in build order; a part relies only on earlier parts.
- Every behaviour belongs to exactly one part; every fact shared by parts is marked shared. Nothing later repairs the split.
- The user rejects the split: there are no parts.
- Every decision, edge case and limit belongs to the part it shapes, or is shared.
- With parts, the shared understanding lists each part (number, title, its behaviours and settled facts) and the shared facts. They become the change's phases file (`phases.md` beside its phase directories), the one place every later phase reads them from: written right after the confirmation (Full plan -> Build) or from the short plan (Short plan -> Build).
