## Build

- Deliver `Delivers` by making every `DoD.<k>` clause true, in order. Run `Verify`, and only it, until it gives the result it declares.
- An `R` saying only that the project builds or that the tests of the change are green is not this task's: never run a build or the tests of the change for it.
- A `DoD` clause that only checks a result with read-only git (`status`, `diff`, `log`, `show`) is a git operation the user does outside the build: run its check, never make it true yourself. False: it blocks the task.
- A comment, a developer note or a document your change made untrue: correct that text alone.
