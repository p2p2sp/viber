## Checks

- DoD: for each `DoD.<k>` clause, name the production code of the diff that makes it true. A clause that only checks a result with read-only git (`status`, `diff`, `log`, `show`) is a git operation the user does outside the build: it needs no code of the diff, run its check instead.
- Spec: every item under `## Spec` the task covers is served; nothing under `## Must not change` is broken; every shape under `## Contracts` is honoured exactly; no choice under `## Decisions` is contradicted; nothing under `## Out of scope` is built. A fact under `## Assumed` binds nothing: departing from one the code proves false is no finding. An item saying only that the project builds or that the tests of the change are green is not this task's: never judge it, never run a build or the tests of the change for it.
- Leftovers: debug output, commented-out code, a stray file, a test that proves no `DoD` clause, a change no `DoD` clause needs.
