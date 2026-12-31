# {{The change in a few words.}}

## Requirements

- R1: {{One observable, checkable condition per requirement; an edge case is a requirement too. A change to existing behaviour ends with `[CHANGED - was: ...]`, a removed behaviour with `[REMOVES - reason: ...]`. An `R` that holds in 2 or more named places or cases lists each as an indented sub-item `  - R1.1: <place or case>`, numbered from 1. Given/When/Then, indented under the requirement, only where one sentence is not enough.}}

## Out of scope

- {{What the change leaves untouched although a reader could expect it to change.}}

## Must not change

- {{Conditional. Working behaviour this change could break.}}

## Decisions

- D1: {{Conditional. The choice; the strongest rejected option and the reason only where the intent file gives them.}}

## Contracts

### {{Conditional. One heading per contract: the shape's name.}}

{{Only shapes visible from outside: API, data schema, configuration key. The prose names every `R<n>` the contract concerns, outside the code block: only the tasks covering one of them receive it. A contract of every task names none. The only section where a code block is allowed.}}

## Constraints

- {{Conditional. Compatibility, data, performance, security, with a number wherever one exists.}}

## Tests

{{Conditional. The highest existing seam at which the requirements are visible, and the test layer. No list of tests.}}

## Root cause

{{Conditional, bugs only. 1-3 sentences on the cause, not the symptom.}}

## Assumed

- {{Conditional. A fact the intent file lists as assumed: nobody confirmed it, it does not bind the build.}}

## Code

- {{Conditional. One line per code place the intent file names: `<repo-relative path>[:<lines>] | <what is there today> | <ids of the R it concerns>`.}}

## Tasks

### T1 - {{Imperative title: what the task delivers. At most 64 characters: it is the subject of the task's commit.}}
Delivers: {{One behaviour a person can observe once the task is done. What, never how.}}
Covers: {{The `R<n>` and `D<n>` ids this task delivers, separated by commas.}}
Files: {{Every file the task creates, changes or deletes, its tests included (on `TDD: optional` a unit or composite test file for every decision in the logic), and a bug's failing test named in `## Code`, changed or not, as whole repo-relative paths separated by commas. `+<path>` for a file it creates, `-<path>` for one it deletes, `~<path>` for one it only adds its own entries to. A glob only for one mechanical change the code map gives as a group. 30 files at most, a glob counted as the files it matches. No placeholder (`<`, `>`, `{`, `}`, `yyyy`): a file whose name is known only when it is made is left out, a `DoD` clause says where it goes, the coder reports it; `none` when it is the task's only file.}}
Blocked-by: {{`none`, or the ids of the lower-numbered tasks whose result this one needs in the tree to be built or verified.}}
Consumes: {{Conditional: delete the line for none. The ids of tasks that may be built at the same time whose `Produces` this one builds against: only across a boundary neither the compiler nor `Verify` crosses (a route, a message, a configuration key).}}
Produces: {{Conditional: delete the line for none. What other tasks use of this one, exact, on one line: routes with request and answer shapes, signatures, names of types, messages and keys. A shape of Contracts by its heading, never restated.}}
TDD: {{`optional` for a task that adds or changes a decision in the logic: it writes tests, the coder picks the order by its rules. Otherwise `none (<reason>)`: `no-runtime` (configuration, docs, a rename, scaffolding), `refactor` (the structure moves, existing tests pin the behaviour), `shape` (a type, a registration, a 1:1 mapping, a constant, an interface that only renders), `integration` (it only writes or changes integration tests).}}
Tests: {{The highest layer the task writes or runs: `none`, `unit`, `composite` or `integration`. `integration` only on `TDD: none (integration)`, on `none (refactor)` where integration tests alone pin the behaviour, or beside a `Hard` line whose proof needs the real dependency. One integration clause per path, never per case: the cases go to `unit`.}}
Hard: {{Conditional: delete the line on every other task. One line naming why the plan cannot settle this task's design: concurrency or ordering, security or cryptography, an algorithm whose correctness spans several modules, a migration of data in use.}}
UI: {{Conditional: `yes`, only on a task that builds or changes what a user sees; delete the line on every other.}}
DoD:
- {{One outcome a caller observes, false on the code as it stands, provable inside this task alone. Clauses in build order, the main path first. A clause an integration test proves ends ` | mistake: <the wrong change of own logic that turns the test red> | why real: <why no unit or composite test shows it>`.}}
Verify: {{One bare command scoped to this task's tests, then ` => ` and the result that counts as proof: `all tests pass`, in these words, when the command runs tests; `the build passes`, in these words, when it only builds or type-checks. Never the whole suite, never a command that checks the whole repository (a type check of all packages, an analysis of dead code or boundaries): the final test run runs those.}}
