# Tests map

20 lines at most, each `<key>: <value>`, a value you did not find written `unknown`:

- `layers:` the test layers the repository has, of unit, composite, integration.
- `run-one:` the command running one test file, `<file>` standing for its path: the targeted test of the project instructions, flags included, when they give one.
- `seam:` one line per seam the draft's Tests section names: `<public entry> | <the existing test file calling it, or none>`.
- `convention:` where a new test file goes and how it is named.
- `integration:` the directory and file-name pattern of the integration tests, or `none`.
- `harness:` the shared setup the integration tests start from, or `none`.
