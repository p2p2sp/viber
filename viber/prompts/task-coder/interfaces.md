## Interfaces

- `Produces`: build every name, route and shape of it exactly as written: other tasks build against it, maybe right now.
- `## Built beside`: tasks built at the same time, their work maybe not in the tree. Build against their `Produces` exactly and mock it in tests. Never build, change or wait for their work: its absence is no reason to block.
