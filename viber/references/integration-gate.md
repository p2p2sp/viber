# Integration gate

An integration test is planned, written and kept only for a mistake in code this repository wrote that the real dependency alone shows. Answer both questions. No answer to one: no integration test.

1. `mistake`: which wrong change of which own logic turns the test red? A declaration is no logic: a constraint, an index, a delete rule, a default, a column type or length, the mapping of a field to a column, a registration. The database or the library carries it out, so no test and no assertion proves it, not through an endpoint that merely sets it off either.
2. `why real`: why can no unit or composite test show that mistake? Valid answers: a query, a global query filter or SQL this repository wrote, whether a handler stores its change, a transaction, data and a message stored in one save, a lock or a race it handles, its answer to a refusal of the database (a conflict reported, a retry, an upsert), a migration that changes stored rows, its adapter to a real service. A validator, a permission, a business rule, an early return, a converter or a choice made in memory belongs in a unit or composite test.

- One path to the real dependency, one pair of answers, never one per case.
- A requirement or a `DoD` clause changes no answer: the file that declares it proves what a declaration does, a unit or composite test a decision made in memory.
- Only exception: a reported bug caused by a wrong declaration earns one test of the reported behaviour, through the public entry.
