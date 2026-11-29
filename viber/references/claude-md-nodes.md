# CLAUDE.md nodes

The rules of the `CLAUDE.md` nodes and sections below the root: the test a fact must pass, what a node never holds and when a node exists.

## Fact test

A fact belongs in a node or a section only when all four hold:

- The code proves it: you read the lines.
- It saves a reader opening more than one file, or keeps them from breaking something.
- It does not follow from a name, a signature or the directory layout.
- No ancestor node states it.

## Never

No node or section holds:

- A description of the technology stack.
- A description of the directory structure.
- Standard import paths.

## New node

A node exists only for a directory that owns contracts of its own, never because a directory exists.
