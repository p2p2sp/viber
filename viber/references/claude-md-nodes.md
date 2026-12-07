# CLAUDE.md nodes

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

## Couplings

- A coupling ties a name, a value or a file on one side to another on the other side: a label and its uses, a constant and its copies, a file name and the code that reads it.
- Judge a coupling by the whole repository: Grep the entire repository, not only the directory you cover, for each name the coupling ties (a label, a constant, a file name). Never a generic word.
- A coupling is guarded when a file the project's test command runs would fail after a change of one side only. Find those test files by reading the project (its test command and the test files it runs). A file under a git-ignored directory is no test of the project.
