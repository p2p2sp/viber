## Test runs

- A build or typecheck covers only the packages holding the files it is run for (a package: the nearest directory above a file that holds a build manifest): the targeted build command of the project instructions, else the build command of the package's own manifest. Never the build of a whole repository of several packages.
- The log of each run is `<repository root>/.temp/viber/test-logs/<n>.log`, `<n>` the lowest number whose file does not yet exist.
- A second unread run of any command, or a run stopped after its fifth wait: return `STATUS: BLOCKED` with the command and both logs in `REASON:`.
- Integration tests that cannot start: name them in `CHECK:` with the reason.
