# Integration tests

Only code this repository wrote is under test, and only where the real dependency alone shows its result. Write the fewest that show it.

## Gate

Before you write an integration test, answer both questions. No answer to one: no integration test.

1. Which mistake in which line of own logic turns it red? A declaration is no logic: a constraint, an index, a delete rule, a default, a column type or length, the mapping of a field to a column, a registration. The database or the library carries it out, so no test and no assertion proves it, not through an endpoint that merely sets it off either.
2. Why can no unit or composite test show that mistake? Valid answers: a query, a global query filter or SQL this repository wrote, whether a handler stores its change, a transaction, data and a message stored in one save, a lock or a race it handles, its answer to a refusal of the database (a conflict reported, a retry, an upsert), a migration that changes stored rows, its adapter to a real service. A validator, a permission, a business rule, an early return, a converter or a choice made in memory belongs in a unit or composite test.

A requirement or a `DoD` clause stating what a declaration does changes nothing: the file that declares it proves it. Only exception to the gate: a reported bug caused by a wrong declaration earns one test of the reported behaviour, through the public entry.

## Test

- Act through the public entry of production code. Raw SQL and the test's own database session only arrange data and read what production code left. A SQL function, a trigger or a data-changing migration of this repository is called directly.
- Run against the real dependencies this repository controls. Mock every foreign one.
- One test per path to a real dependency (a query, a command, a call to a foreign service), never per case. Independent calls of one query (its filters, its order, the global filter it passes) are one path: one test over one data set. Chain acts that depend on each other into one scenario and assert every outcome of one act together.
- Extend an existing integration test that already makes the arrangement before writing a new one, never by adding a row to a parameterised one.
- Never write an integration test in the framework's parameterised form: every row pays the setup and the dependency again. What the dependency alone decides for several inputs of one own query (a collation, the order of nulls, a search configuration) is several assertions over one data set in one test.
- Only exception: one contract suite run against the fake and the real adapter may be parameterised by the adapter, never by the input.
- Rewriting a parameterised integration test: first prove each row's decision by a unit or composite test that fails without it, then drop the rows. A row whose decision only the dependency shows becomes an assertion of the one test.

## Environment

- The environment of the real dependencies (a container, a database, a host) starts once per library, package or assembly and serves all its integration tests: never one per test or per test class. A test isolates itself by its own data.
- The schema and the migrations run once per start of the environment. Between tests reset the data the fast way, never by dropping the database or running the migrations again: the reset the project already has, else a transaction rolled back per test, else a truncate of the tables the tests wrote. Add a reset library only when the task or the plan names it.
