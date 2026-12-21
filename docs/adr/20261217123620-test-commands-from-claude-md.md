# Final test run takes its commands from the root CLAUDE.md

Status: deprecated (2026-12-21)

The final test run runs only the tests the run touched again (the tasks' `Verify` commands, the test files of `changed:`), so it takes no command from the root `CLAUDE.md`.

The final test run of a build now runs the project's whole unit and component suite and the integration tests of the changed modules, so viber needs those commands for each project. The tester agent reads them from the project's root `CLAUDE.md`, which already names its targeted test, build and integration commands, and guesses none, because a project that uses viber already keeps such lines there and no project has to fill in anything new.

Rejected: a new key under `build:` in `.claude/viber.yml`, read by a script - it would fit the rule that scripts read data, as the branching rules do, but every project would have to be filled in before its builds run the full suite.

Consequences: the contents reference of a root `CLAUDE.md` and the setup check now carry the full-suite command, so it competes for the root's byte limit, and a project lacking the line gets a build that skips that suite and says so. Moving the commands into `viber.yml` later means filling in every user's repository by hand and changing the tester, the setup skill and that reference together.
