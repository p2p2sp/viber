# Parts

Propose in one more round a split into parts, each of at most 10 behaviours.

- A part is a vertical slice: once it is closed, the project builds, the tests of the change (Full flow: the `Verify` commands of the tasks; Simple and Direct flows: the test files of `changed:`) are green and at least one new behaviour is observable.
- Parts are numbered in build order; a part relies only on earlier parts.
- Every behaviour belongs to exactly one part; every fact shared by parts is marked shared. Nothing later repairs the split.
- The user rejects the split: there are no parts.
- Every decision, edge case and limit belongs to the part it shapes, or is shared.
- With parts, the shared understanding prints its section of the phases in the format of `## Phases`, in the language of the conversation: the shared facts as `- ` lines, then every phase in build order as `### P<n> - <title>` followed by its `- ` lines.
- A decision line ends with the rejected option and its reason, only where the interview gave them.
- An assumed fact is a line `- assumed: <fact>`: in that phase when one phase concerns it, among the shared facts otherwise.
