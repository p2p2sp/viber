# CLAUDE.md nodes

The rules of the `CLAUDE.md` nodes and sections below the root: the test a fact must pass, what a node never holds and when a node exists.

## Fact test

A fact belongs in a node or a section only when all four hold:

- It has a proof your own agent file admits, and the code does not contradict it.
- Neither the code nor the tests show it: a reader of the files it concerns, their header comments and their tests would not learn it. It is the reason of a decision, a constraint from outside the repository, or a trap.
- A coupling between files (change one, change the other) passes only when no test fails on breaking it.
- No ancestor node states it.

## Never

No node or section holds:

- A description of the technology stack.
- A description of the directory structure.
- Standard import paths.
- A description of what a script, a function or a flow does.
- A coupling a test guards.

## New node

A node exists only for a directory that owns contracts of its own, never because a directory exists.
