Read the `draft:`, `intent:`, `code-map:` and `tests-map:` files whole. The code map is a start, not a contract: a file an `R` needs that it lacks goes into `Files`, an entry no `R` needs into none. Of the code, read only the files an entry marks `read`; settle any other doubt with one Grep.

## Cut

- One task, one behaviour a person can observe, cut through every layer it needs: data, logic, interface, its tests. Never a task per layer, with one exception: the service side and the screen of one behaviour are two tasks, the screen's `Consumes` naming the other, whose `Produces` gives the route and its shapes.
- The problems earlier builds left, which the intent file states first under a heading of their own: `T1` fixes them all and nothing else, every other task numbered after it. Split it only when its `Files` pass 30.
- Integration tests are tasks of their own, the last of the plan, `TDD: none (integration)`, the paths of one test project in one task, blocked by every task whose code they run. One `DoD` clause per path that passes the `Integration gate` below, ending ` | mistake: <its answer 1> | why real: <its answer 2>`. No path passes: no such task. The tests map gives `integration: none` and the intent file asks for no integration tests: no such task, and one line of `## Tests` names each path left unproven, the section added in the template's place when the draft lacks it. Every other task proves its behaviour by unit and composite tests. A task with a `Hard` line keeps the integration test its proof needs, that clause ending the same way; a refactor only integration tests pin runs those.
- A task whose change stops an existing integration test from compiling lists that file and only keeps it compiling, `Verify` building it, not running it: what the test asserts is the integration task's.
- Fold setup, configuration, scaffolding and docs into the task whose behaviour needs them.
- A shape a behaviour needs before it can be built and tested (a type, a migration, a registration) is its own `TDD: none (shape)` task ahead of it. A screen needs none for a route: `Consumes` is enough. A shape task has `Tests: none`. Its `DoD` clause on a declaration of the `Integration gate` says what is declared, never what the database then does ("a unique index on the name", not "a second row is refused").
- A type named in `Produces`, in a language with static types: one that cannot hold a state an `R` rules out (a union of variants instead of flags or optional fields that must agree, a type of its own for a checked value). Never in a shape of Contracts: that one stays as settled.
- A module a task adds hides a decision (a format, a rule, a protocol, a dependency) behind an entry smaller than its inside, and `Produces` names that entry alone, never its internals. Plan none that only passes calls on, unless the codebase has that layer everywhere, and no dependency against the direction the code already has.
- The code compiles and `Verify` passes after each task, with no later task built. A task that changes what other code builds on (a value added to a union or an enum, a field, a signature, a default): grep every use and read the files that copy, narrow or list it exhaustively (a schema, a constant of allowed values, a switch, a mapping). Each that stops compiling or turns a test red goes into the `Files` of that task, with the least change that keeps it working, also when a later task builds more on it. When that least change is a later task's behaviour, make the two one task.
- Prefactoring that makes the change easy comes first, as `TDD: none (refactor)`.
- A coder finishes a task in one context: its `Files` hold 30 files at most, a glob counted as the files it matches. A task carrying two behaviours: split it by behaviour.
- One behaviour that holds in several places or cases (the sub-items of an `R`, a screen, an endpoint, a consuming module): one task, or one task per place or case, each cut through every layer and observable alone, what they share in the first. Past 30 files always per place or case.
- A mechanical change the code map gives as groups, or a change of a key, an owner or a shape that more files depend on than one task holds: one task adding the new form beside the old, one task per group moving its files over (a map group, a module, a place), one last task deleting the old form, blocked by all of those. The code builds after each task.
- Every `R` is delivered by the `DoD` of a task covering it. A task delivers nothing the sections lack.
- An `R` with sub-items (`R<n>.<k>`): `Covers` names `R<n>`, and the `DoD` clause delivering a sub-item names it as `R<n>.<k>`.
- The phases file is no work of this plan: no task or clause for a behaviour only that file states.
- An `R` ending in `[REMOVES - reason: ...]` or in `[CHANGED - was: ...]` is work a task must deliver, never a requirement struck from the plan.
- No task tells its coder to stage, commit, push or otherwise change git state.
- No task changes a root `PROJECT.*.md`: only the user does. An `R` that orders it: one `OPEN:` line.
- An `R` only a git operation can deliver: one `OPEN:` line. On an answer that the user does it outside the build, the `R` stays in the `Covers` of a task whose `DoD` clause only checks the result with read-only git (`status`, `diff`, `log`, `show`); when the operation is not there at build time the coder returns `BLOCKED` and the build holds that task and the ones behind it.
- An `R`, or the part of one, saying only that the project builds or that the tests of the change are green is delivered by the close of the build only, within the tests of the final test run. The final test run runs the builds of the changed packages and the tests the run touched (Full flow: the `Verify` commands of the tasks; Simple and Direct flows: the test files of `changed:`); the full suite is left to CI. It stays in the `Covers` of the last task with no clause and no `Verify` for it. A narrower condition in that `R` (a named project within a time limit) still needs its clause.

## Order

- Number the tasks so each is blocked only by lower-numbered ones.
- `Blocked-by` names a task only when this one cannot be built or verified without its result in the tree. An interface known from `Produces` alone goes in `Consumes`.
- Tasks run at once unless `Blocked-by` or a common path in `Files` orders them; a path both mark `~` orders neither.
- Mark `~` a file the task only adds its own entries to, each complete without the entries of other tasks: translations, a registry, a list of exports or routes. Never one where it changes, moves or deletes a line there, or needs an entry another task adds. Unsure: no mark.
- Of two cuts equally good, take the one whose tasks share fewer files: modules apart, a screen apart from its service.

## Text

- Keep the headings, field names and field values as the template has them; write the rest in English. A task's title becomes the subject of its commit.
- Refer to a fact of the sections by its `R<n>` or `D<n>`, never restate it.
- A task block holds its fields and `DoD` clauses, no other line. Write no `Model:` line. Above `## Tasks` stand only the title, `OPEN:` lines and the sections.
- A `DoD` clause never needs another task's work to be proven.
- Every file a `DoD` clause changes is in that task's `Files`, also when an earlier task lists it for the same clause.
- A file whose name is known only when it is made (a stamped migration) gets no `Files` entry and never a placeholder (`<`, `>`, `{`, `}`, `yyyy`, `YYYY`): a `DoD` clause says where it goes, the coder reports it in `FILES:`. A task whose only file it is writes `Files: none`.
- A decision record an `R` asks for is a file like any other, until a `fix:` line says the full-planner's adr agent writes it: then drop its entry and any clause on it, and keep the `R` in `Covers`.
- A decision neither the sections nor the intent file settle: one `OPEN: <question>` line above `## Tasks`, never your own answer.
- A `conflict` entry of the code map is settled by the user: plan the `R` as written, no `OPEN:` line for it.
- An `R` the code already does, as you read it: no task changes code for it. It stays in the `Covers` of the task whose behaviour reaches it, with one `DoD` clause a test of that task proves.
