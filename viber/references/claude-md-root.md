# Root CLAUDE.md

The rules of a project's root `CLAUDE.md`: the principle it follows, what it holds, what it never holds, where its commands come from and its limit.

## Principle

- A `CLAUDE.md` holds only knowledge that is not directly visible in the repository. Example: an external service that a module inherits and uses, which the code does not record.
- Descriptions of the technology stack, of the directory structure and of standard import paths are superfluous: the code shows them, and they burden the context. Leave them out.
- The project sentence and the three commands below are the only exceptions to this principle.

## Contents

A root holds, in this order:

1. One sentence naming what the project is.
2. The build command.
3. The command of the whole test suite.
4. The command of a single test file.
5. At most 5 traps spanning the whole repository that neither the code nor the tests show.

## Never

A root never holds:

- A description of the technology stack.
- A description of the directory structure.
- Standard import paths.
- An index of nodes.
- A description of what a script, a function or a flow does.
- A coupling a test guards.

## Commands

- Take each command from the project's own scripts and configuration: package manifests, Makefile, CI workflows, task runners.
- Copy each command literally. Never guess or derive a command.
- An item with no command found is left out. Write no placeholder in its place.

## Limit

A root the run creates holds at most 2000 bytes.

## Setup prompt

Make sure CLAUDE.md states each of these as the exact command, taken from this project's own scripts and config. Never guess: ask me about any you cannot find.
- the build command
- the command that runs the whole test suite
- how to run a single test file
Add only what is missing and keep the rest of the file as it is.
