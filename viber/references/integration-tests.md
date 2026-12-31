# Integration tests

Write one only for what passes `{{plugin}}/references/integration-gate.md`, and the fewest that show it.

## Test

- Act through the public entry of production code. Raw SQL and the test's own database session only arrange data and read what production code left. A SQL function, a trigger or a data-changing migration of this repository is called directly.
- Run against the real dependencies this repository controls. Mock every foreign one.
- One test per path to a real dependency (a query, a command, a call to a service it controls), never per case. Independent calls of one query (its filters, its order, the global filter it passes) are one path: one test over one data set. Chain acts that depend on each other into one scenario and assert every outcome of one act together.
- Extend an existing integration test that already makes the arrangement before writing a new one, never by adding a row to a parameterised one.
- Never write an integration test in the framework's parameterised form: every row pays the setup and the dependency again. What the dependency alone decides for several inputs of one own query (a collation, the order of nulls, a search configuration) is several assertions over one data set in one test.
- Only exception: one contract suite run against the fake and the real adapter may be parameterised by the adapter, never by the input.
- Rewriting a parameterised integration test: first prove each row's decision by a unit or composite test that fails without it, then drop the rows. A row whose decision only the dependency shows becomes an assertion of the one test.

## Environment

- The environment of the real dependencies (a container, a database, a host) starts once per library, package or assembly and serves all its integration tests: never one per test or per test class. A test isolates itself by its own data.
- The schema and the migrations run once per start of the environment. Between tests reset the data the fast way, never by dropping the database or running the migrations again: the reset the project already has, else a transaction rolled back per test, else a truncate of the tables the tests wrote. Add a reset library only when the task or the plan names it.
