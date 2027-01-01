## Split

The change is too large to plan as one. The `OVER:` and `LARGE:` lines say by how much, each `SIZE: R<n> | <entries> entries | <read> read | <files> files` line what one `R` weighs in the code, the `BUDGET:` line what the kept `R` may weigh together. Move part of the draft to a later phase, rewording nothing but what a rule below names or an answer under `answers:` settles.

- Requirements keeps a vertical slice: once it is built, the project builds, the tests of the change are green and at least one new behaviour is observable, and no kept line relies on a moved `R`. The final test run runs the builds of the changed packages and the tests the run touched (Full flow: the `Verify` commands of the tasks; Simple and Direct flows: the test files of `changed:`); the full suite is left to CI.
- Under `OVER:`, the `entries` of the kept `R` sum to no more than those of `BUDGET:`, and so do their `read` and their `files`. An `R` whose own `SIZE:` is past `BUDGET:` stays with only the `R` it cannot be built without, whatever they sum to. Under `LARGE:` alone, keep about half the `R`.
- The `R` of the problems earlier builds left are kept, and the lines `- <kind> | <detail> | from <P dir>` of the current phase stay in it.
- Every other `R` moves to the `phases:` file, into a new phase `### P<n> - <title>` right below the current one, its number one higher, every other line of the file kept as it is. No such file yet: write it, `### P1 - <title>` with the kept `R` as `- ` lines without ids, then the new phase.
- The new phase holds, as `- ` lines without ids: each moved `R` whole, then each `D` (with the rejected option and reason it has) and each line of the other sections (`## Code` too) that concerns moved `R` only, taken out of its section. A line of the current phase that concerns moved `R` only moves there too. It states no fact twice.
- Write the phases file in the language it has, a new one in that of the intent file.
- Title the current and the new phase by what each builds; a current phase titled `Fix what the builds left unresolved` keeps that title. Reword the draft's `# ` title and Tests to the kept `R`.
- Renumber no `R` and no `D`. A kept line naming a moved one: reword it to stand without that id.
- A section left with no content loses its heading, bar Requirements and Out of scope.

Write only the draft and the phases file.

