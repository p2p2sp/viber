# Integration tests

Slow by nature: write only the fewest that fill what unit and composite tests cannot show.

- Write one only for what the real dependency alone reveals: a query's result, a mapping, a constraint, a transaction, the wiring. Never for a decision in the logic: that is proven by a unit test first.
- A case a unit or composite test proves or could prove gets no integration test.
- Run against the real dependencies this repository controls. Mock every foreign one.
- One test per path to a real dependency (a query, a command, a call to a foreign service), never per case. Chain acts that depend on each other into one scenario and assert every outcome of one act together.
- Never write an integration test in the framework's parameterised form: every row pays the setup and the dependency again. The cases of one path are decisions in the logic: unit or composite tests, parameterised there. What the dependency alone decides for several inputs (a null mapping, a constraint, a collation) is several assertions over one data set in one test.
- Only exception: one contract suite run against the fake and the real adapter may be parameterised by the adapter, never by the input.
- Extend an existing integration test that already makes the arrangement before writing a new one, never by adding a row to a parameterised one.
- Rewriting a parameterised integration test: first prove each row's decision by a unit or composite test that fails without it, then drop the rows. A row whose decision only the dependency shows becomes an assertion of the one test.
