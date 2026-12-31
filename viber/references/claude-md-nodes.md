# CLAUDE.md nodes

## No duplicates

NEVER write into a node or a section what the repository already holds, and cut it where it stands. No size, usefulness or importance of a fact makes an exception.

- Code, in any form: copied, shortened, paraphrased or retold in words.
- What a comment or a script header explains, however non-obvious: the comment is its one place.
- What follows from reading the code, a test, a prompt or a configuration, also from several files together.
- What a project document states: a root `PROJECT.<DOC>.md` a line of the root `CLAUDE.md` names. Where the code contradicts it, it is no duplicate: the memory holds what the code does, by the Fact test.

A plan, a specification or an ADR record is a source of facts, no duplicate of one.

A root `PROJECT.*.md` is the user's: never edit it.

Before you write or keep a sentence, look for it: Grep its distinctive names, open the places found, read the code and the comments there. Never judge from memory. In doubt whether the repository shows it: do not write it, cut it.

A non-obvious fact that passes this search and the Fact test belongs in memory: write it.

## Fact test

A fact belongs in a node or a section only when all four hold:

- It has a proof your own agent file admits, and the code does not contradict it.
- It passes No duplicates. What is left is the reason of a decision, a rejected option, a constraint from outside the repository, or a trap.
- A coupling between files passes the Couplings section.
- No other node or section states it.

A sentence that passes only in part keeps that part alone: the reason stays, the behaviour it explains goes.

## Never

No node or section holds:

- A snippet, a signature, a format, a constant's value, a list of values, labels or fields. Name the one symbol or file a fact is about, nothing more of it.
- A description of the technology stack.
- A description of the directory structure.
- Standard import paths.
- A description of what a script, a function or a flow does.
- A coupling the Couplings section rejects.

## New node

A node exists only for a directory with facts of its own that pass the Fact test, never because a directory exists.

## Couplings

- A coupling ties a name, a value or a file on one side to another on the other side: a label and its uses, a constant and its copies, a file name and the code that reads it.
- It passes only when both hold:
  - No Grep finds it: searching the whole repository for the name, the value or the file name that changes on one side does not lead to the other side.
  - No test guards it: no file the project's test command runs would fail after a change of one side only. Find those test files by reading the project (its test command and the test files it runs). A file under a git-ignored directory is no test of the project.
- Of a list of places that change together, only the places that Grep misses stay.
