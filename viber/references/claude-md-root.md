# Root CLAUDE.md

## Principle

- A `CLAUDE.md` holds only knowledge that is not directly visible in the repository. Example: an external service that a module inherits and uses, which the code does not record.
- The project sentence and the command items below are the only exceptions to this principle.

## Contents

A root holds, in this order:

1. One sentence naming what the project is.
2. The line `Run only the targeted commands for the code you change.`
3. The targeted test: the command of a single test file or of a filter by test name. In a repository of several packages, the command of the tests of one package too.
4. The targeted build: the build command of one package. In a repository of one package, its build command, its typecheck command where it has no build.
5. The integration tests, only where the project has them: the command that starts their Docker environment and the command of the integration tests of one package.
6. One line `CI only, or on the user's request: <the whole test suite>, <the full build>`, naming only a command that differs from the targeted ones.
7. The lint command for given files, only where the project has a linter: the linter's own command with a `<file>` placeholder, for example `npx eslint <file>`. No linter, no item.
8. The typecheck command, only where the project has a type checker that neither the targeted build nor item 4 runs (Vite, esbuild and Babel check no types), for example `npx tsc --noEmit`. In a repository of several packages, that of one package. Never one `build.gates` of `.claude/viber.yml` lists.
9. One line `Analysis of the whole repository: <commands>`, only where the project has such a tool configured: import boundaries or dead code, for example `npx depcruise src`, `npx knip`. Never a command `build.gates` of `.claude/viber.yml` lists: with every such command listed there, no line.
10. Where `docs/adr/` exists: the line ``- Before a change of structure, a contract, a dependency or the framework: read the records in `docs/adr/`.``, and no trap. Elsewhere: the traps spanning the whole repository that no code, comment or test shows, only those the root already held, at most 3. Never add one.
11. The lines ``- <when>: read `PROJECT.<DOC>.md`.`` the root already held, word for word, each whose file exists. Never add one.

## Never

A root never holds:

- A description of the technology stack.
- A description of the directory structure.
- Standard import paths.
- An index of nodes.
- A description of what a script, a function or a flow does.
- A coupling a test guards or a Grep finds.
- Code or a comment, copied or paraphrased.
- An order to run a command of the whole repository after a change ("any change of TypeScript: run the type check of all packages"): a planner copies it into every task, where no task can make it pass alone. That command is an entry of `build.gates` in `.claude/viber.yml`.

## Commands

- Take each command from the project's own scripts and configuration: package manifests, Makefile, CI workflows, task runners, compose files.
- Copy literally the commands of item 6 and the command of the Docker environment. Never guess or derive one, bar the flag below.
- A test or build command of the items 3 to 5 that calls one of these runners itself takes its flag: the log then holds the result line of each test project and the failures, no warning and no line per passing test. A command through a script of the project, and any other runner, stays as copied. Never another flag for a shorter log: `-v q` on `dotnet test` hides the message of a failure.
  - `dotnet test`, `dotnet build`: `-clp:ErrorsOnly`
  - `pytest`: `-q --tb=short`
  - `cargo test`: `-q`
- A targeted command may be composed of the runner the project's scripts or CI already use and a placeholder `<file>`, `<package>`, `<project>` or `<name>`: `node --test <file>`, `pnpm --filter <package> build`, `dotnet test <project> --filter <name>`.
- An item with no command found and no runner to compose it from is left out. Write no placeholder in its place.

## Limit

A root the run writes holds at most 1000 bytes, the lines of item 11 not counted.
