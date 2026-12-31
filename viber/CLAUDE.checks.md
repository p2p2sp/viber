# Checks, check-writer

- The check-writer starts after the rules writer, never beside it: both write `.claude/rules/viber/`. Its return waits for the memory and QA writers: the runner it is judged by must see no other writer at work.
- A check red without its work too is not its fault: else an old violation, or one a writer beside it made, would undo every correction. Rejected: red checks taken before it starts, the writers beside it still change files then.
- A build adds no check: the user decides about every lasting record. What the writer adds goes back.
- Its changes are undone from a copy, not from HEAD: HEAD lacks the user's uncommitted checks.
- Whether a failure is old is the coder's judgement, not a proof: "in doubt it is new" is the only guard, keep it.
