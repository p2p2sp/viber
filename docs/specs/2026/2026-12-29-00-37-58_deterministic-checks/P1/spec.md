# Deterministic checks

Project rules that a script can verify become checks that run locally, in the build and in CI; a text rule stays only where no check is possible.

## Goal

viber keeps project rules as text in `.claude/rules/viber/`. Rules that could be verified deterministically are only read by agents, so nothing stops a violation from coming back. This affects every user of viber on a host project. Whatever can be checked deterministically has to be guarded in CI and in the build; the share of text rules is no target of its own.

## Requirements

- R1: One command, `node --test` with the explicit path of the runner (given in Code), runs all checks and is the same in every place.
  - R1.1: locally
  - R1.2: in the build
  - R1.3: in CI
- R2: The runner (its path is given in Code) and the checks `.claude/checks/<id>.mts` are committed in the host project and import only `node:` modules and each other, never a plugin file.
- R3: Every check has the same contract, given in Contracts.
- R4: The runner lists the repository's files once, reads each file once and hands it to every check whose `files` globs match.
- R5: For each check the runner verifies three things and fails when one does not hold.
  - R5.1: every `bad` example is detected
  - R5.2: every `good` example passes
  - R5.3: the repository holds no new violation
- R6: A violation counts as new, against the check's `known`, in two cases.
  - R6.1: a file holds more violations than its number in `known`
  - R6.2: the violation is in a file that is not in `known`
- R7: A file with fewer violations than its number in `known` passes.
- R8: `/viber:setup` asks, in a separate window (its own `AskUserQuestion` call), one question for the runner and the workflow together: install or skip.
- R9: A refusal to install is not remembered: the next setup run asks again.
- R10: The workflow is installed only when the remote repository is on GitHub; otherwise only the runner is installed.
- R11: When an installed file differs from its template, setup asks whether to replace it and keeps a copy of the old one in `.temp/viber/setup/`.
  - R11.1: the runner
  - R11.2: the workflow
- R12: When an installed file matches its template, setup asks nothing about it.
  - R12.1: the runner
  - R12.2: the workflow
- R13: The workflow is a separate file (its path is given in Code) with the steps checkout, setup-node and the command of R1. It has no path filter and runs on two events.
  - R13.1: every pull request
  - R13.2: a push to the default branch
- R14: A new agent, `check-writer`, writes the checks directly into `.claude/checks/` and never changes production code.
- R15: Gate: a check is written only when all of these hold.
  - R15.1: the violation is visible in the text of the files alone, without running code or guessing intent
  - R15.2: breaking the rule breaks something outside the file being changed, never only style or naming
  - R15.3: no linter, type or existing test already catches it
  - R15.4: the check detects its `bad` examples, lets its `good` examples through and raises no false alarm in the repository
- R16: When the project's own linter already has a ready rule for the problem, no check is written, the linter configuration is not changed, the report names the rule to enable, and a text rule about it stays. [CHANGED - was: `rules-editor` cuts a rule line that a linter could detect and writes a `check:` note instead]
- R17: After every run of the check-writer the script itself runs the runner. A red result gives the writer one correction attempt; after a second red result the script restores the writer's files to their state before its work and notes that in the summary shown to the user.
  - R17.1: in `/viber:rules`
  - R17.2: in builds
- R18: A refusal by the gate states its reason.
- R19: The report of a written check states the number of old violations it recorded in `known`.
- R20: A new mode, `/viber:rules check "<description>"`, changes the checks on the user's request, under the gate of R15.
  - R20.1: adds a check
  - R20.2: corrects a check
  - R20.3: removes a check
- R21: `/viber:rules check` works also when `build.checks` is `false`.
- R22: The result of `/viber:rules check` stays in the work tree: nothing is staged or committed.
- R23: When the runner is not installed, `/viber:rules check` writes nothing and tells the user to run `/viber:setup`.
- R24: `/viber:rules` turns every checkable rule, existing or new, into a check at once through the check-writer, without waiting for a recurrence. [CHANGED - was: a `check: <the linter rule or test to add>` note that only ends in the section `Proposed checks` of the report]
  - R24.1: mode `update`
  - R24.2: mode `rewrite`
- R25: Only the part of a rule that its check covers is removed from the text rule; a rule fully covered is removed, and a rule whose check was not written stays. [CHANGED - was: `rules-editor` cuts a rule line that a linter, type, schema or static unit test could detect]
- R26: The report of `/viber:rules` says for each remaining rule why it cannot be checked.
- R27: `/viber:rules` `update` and `rewrite` work as today, `check:` notes in the report included, in two cases.
  - R27.1: the runner is not installed
  - R27.2: `build.checks` is `false`
- R28: The final test run also runs all checks, on the whole repository, whenever the runner is installed, also with `build.checks: false`. [CHANGED - was: the final test run covers only the build of the changed packages and the touched tests]
  - R28.1: Full flow (from a spec)
  - R28.2: Simple flow (from a short plan)
  - R28.3: Direct flow ("Build now")
- R29: A violation the build introduced is fixed by the coder within the same limit of 2 repair rounds the final test run has today.
- R30: A new switch `build.checks` in viber's project configuration file (given in Contracts) governs only the writing of checks by builds and by `/viber:rules` `update` and `rewrite`, not their running. It is `true` by default and also when something is missing.
  - R30.1: the key
  - R30.2: the group
  - R30.3: the file
- R31: Without an installed runner builds work as today; the lint run of R41 depends only on the lint command.
- R32: The script restores a coder's changes under `.claude/checks/` to HEAD (a new file is removed) and notes it in the summary. [CHANGED - was: nothing stops a coder from editing any path]
  - R32.1: Full flow
  - R32.2: Simple flow
  - R32.3: Direct flow
- R33: A file under `.claude/checks/` is exempt from R32 in two cases.
  - R33.1: the plan names the file explicitly
  - R33.2: the file was already changed before the build
- R34: When the ordered change breaks a check on purpose, the coder reports the check as outdated, with a reason; the report does not stop the build.
- R35: At the end of the build, except in the cases of R38, the check-writer rules on each report of R34: it corrects the check, removes it or keeps it, and the reason goes to `outcome.md`.
  - R35.1: Full flow
  - R35.2: Simple flow
- R36: A check kept by R35 although it is violated is named in the summary.
- R37: Where no check-writer rules on a report of R34, the check stays as it is and the summary gives its name, the coder's reason and the ready command `/viber:rules check "<description>"`.
  - R37.1: Direct flow
  - R37.2: Full flow with `build.checks: false`
  - R37.3: Simple flow with `build.checks: false`
  - R37.4: a Full build that goes straight to finalize with no writer
  - R37.5: a Simple build that goes straight to finalize with no writer
- R38: No check-writer runs in a build and the register of R44 is not written, in two cases.
  - R38.1: `build.checks` is `false`
  - R38.2: a Full or Simple build goes straight to finalize with no writer
- R39: In a build, checks are written only by the check-writer at its end, never while the tasks run.
- R40: `/viber:memory` writes into the root `CLAUDE.md` a lint command for given files, when the project has a linter. [CHANGED - was: the items of the root hold no lint command]
- R41: The final test run runs that lint command on the files changed in the build. [CHANGED - was: no flow runs lint]
  - R41.1: Full flow
  - R41.2: Simple flow
  - R41.3: Direct flow
- R42: No lint command in the root `CLAUDE.md` means no lint.
- R43: The coder fixes only lint errors the build introduced; warnings and old errors are skipped.
- R44: The script writes the register of recurring problems (its path is given in Code), which is committed and has one line per class of problem: class, file, date and name of the build. Only problems that can be checked statically get a line.
- R45: The register is fed by review findings from two sources.
  - R45.1: `Critical` findings of the Full flow, from the task reviews and the final review
  - R45.2: findings other than `nit` of the Simple flow's code review
- R46: A finding repeated in a later round of the same review counts once.
- R47: The register holds at most 50 lines; beyond that the oldest drops out, and that problem coming back later counts as a first occurrence. The number of checks has no such limit.
- R48: A recurrence is the same class of problem in two different builds; several occurrences in one build count once. The check-writer decides whether two are the same class by comparing the findings with the register's lines.
- R49: A recurrence creates a check, by the gate of R15, at most 2 new checks per build.
- R50: Once the check exists, its line leaves the register.
- R51: The Simple flow's review result has a fixed format a script can read. [CHANGED - was: the code-review skill writes a free-form markdown file that the script never parses]
- R52: The documentation and script contracts that state the affected behaviour, listed in Code, describe the new behaviour.

## Out of scope

- A `deny` entry for `.claude/checks/` in the settings template: the template is not changed.
- Pull request feedback and `/viber:fixer` as sources of recurring problems.
- The Direct flow as a source of the register: it has no review.
- A syntax parser such as `ast-grep`: checks work on text.
- Setting the workflow as a required status in branch protection.
- Refreshing the runner automatically after a plugin upgrade: running `/viber:setup` again refreshes it.

## Must not change

- The user's existing workflow files are never touched.
- The setup bootstrap always exits 0, and its first `ASK:` line is the viber.yml one.
- The `update` and `rewrite` modes of `/viber:rules` change only as R16, R17, R19 and R24 to R27 say.
- The `/viber:rules` skill never reads what an agent wrote; it acts on script lines and return lines only.
- A build with a held or skipped task, or with a coder step failed twice, goes straight to finalize with no writer; R37 and R38 say what that means for the checks.
- The writers memory, rules and (Full only) qa run after the final test run; Full commits each writer's files separately, Simple all in one commit after the finalizer.

## Decisions

- D1: Checks are always written in one stack, Node with the built-in `node:test`. Rejected: a separate fast test framework such as Vitest or Jest, because it would only add an installation; the stack available on the given machine, because CI is another machine.
- D2: The runner and the checks live in the host project without plugin imports (R2), because CI has no plugin installed.
- D3: The extension is `.mts`. Rejected: `.ts`, because in a host project whose `package.json` says `"type": "commonjs"` the runner fails with `Cannot use import statement outside a module`. `.mts` was tested there and passes on Node 26 and on Node 22.18.0.
- D4: The runner verifies the examples on every run (R5), so the proof that a check works stays in CI permanently.
- D5: Old violations are recorded in `known` (R6). Rejected: writing no check while the repository holds a violation; the check-writer fixing the old violations itself.
- D6: The workflow runs on the events of R13. Rejected: pull requests only; a push to any branch. It has no path filter, because a filter on a required status can block a pull request for good.
- D7: Setup asks before installing (R8). Rejected: installing without a question. The window is separate because one call holds at most four questions and four are already possible.
- D8: A ready linter rule is only named in the report (R16). Rejected: enabling the rule in the linter configuration automatically; ignoring the linter and always writing an own check.
- D9: Checks on request are a mode of `/viber:rules` (R20). Rejected: a separate skill `/viber:check`; no separate entry at all.
- D10: The script runs the runner after the check-writer (R17). Rejected: trusting the writer to run the runner itself.
- D11: Without a runner, `/viber:rules` behaves as R23 and R27 say, and `update` and `rewrite` do the same with `build.checks: false`. [agent]
- D12: The final test run runs the checks regardless of the switch (R28). Rejected: the switch turning off this run too; leaving checks to CI only.
- D13: The script restores a coder's changes to checks (R32). Rejected: a ban in the coder prompts only.
- D14: The coder reports an outdated check (R34). Rejected: leaving it as an unrepaired failure for the user.
- D15: Direct leaves an outdated check to the user (R37.1); it runs no writer and has no `outcome.md`. Rejected: an extra check-writer step in Direct.
- D16: With `build.checks: false`, and in a build that goes straight to finalize with no writer, Full and Simple treat an outdated check as Direct does, and the register is not written (R37, R38). [agent]
- D17: Lint runs in the final test run (R41). Rejected: leaving lint to CI and git hooks.
- D18: The register is a committed file (R44). Rejected: a file outside git, seen on one machine only.
- D19: A recurrence needs two different builds (R48). Rejected: counting two occurrences within one build.
- D20: The change is not split into phases: runner, setup, `/viber:rules check`, rules into checks, checks in the build, lint and the register are all built from this one spec.

## Contracts

A check is a module whose default export holds:

| Field | Meaning |
|---|---|
| `why` | the reason, text |
| `files` | globs of the files it reads |
| `bad` | examples it must detect |
| `good` | examples it must let through |
| `known` | old violations: a file path and the number of old violations in that file |
| `check(file)` | returns a list of `{ line, message }` |

The new key in `.claude/viber.yml`:

```yaml
build:
  checks: true
```

## Constraints

- The runner and the checks need Node 22.18 or newer, in the workflow too, with no `npm install` and no new dependency for viber.
- `.ts` and `.mts` run directly on Node 22.18+: erasable syntax only and explicit import extensions. Bash scripts target 3.2.
- Paths are compared as text with every `\` turned into `/`; absolute is tested as `/` or `^[A-Za-z]:`, never with `path.isAbsolute`.
- A new agent names `autoCompactWindow`: 400000 for one that is no coder.
- A command line printed by the setup bootstrap must match the `allowed-tools` prefixes of the setup skill.
- `state.json` is committed and resumed by a later plugin version: no field or `Step` is renamed or dropped, a new field is optional and read with `??`, no absolute path is stored.
- The root `CLAUDE.md` holds at most 1000 bytes, the lint command of R40 included; no build edits the root.
- Any edit of the `viber.yml` template makes setup offer reset or keep in existing projects.
- `check` is already a subcommand of the `/viber:rules` script with another meaning than the mode of R20.
- Assumed, not verified: a push that adds a workflow file may need the `workflow` scope in the GitHub token.
- Assumed, not verified: the host project's own tests, `tsc` or ESLint may pick up `.mts` files in `.claude/checks/`.

## Tests

- Runner: through `node --test` on a temporary repository with sample checks.
- Setup: tests of the setup scripts on a temporary repository.
- `/viber:rules`: tests of the control and restore of its script, in a new test directory.
- Builds: script tests of the Full, Simple and Direct flows, beside the existing ones.

## Code

- .claude/checks/run.test.mts | new file in the host project: the runner, called as `node --test .claude/checks/run.test.mts`; nothing in the repository mentions `.claude/checks` today | R1, R2
- .claude/checks/findings.md | new file in the host project: the register | R44
- .github/workflows/viber-checks.yml | new file in the host project: the workflow | R13
- viber/agents/rules-editor.md:37 | cuts a rule line that could be detected deterministically and writes a `check:` note; also `:65` | R16, R24, R25, R27
- viber/agents/rules-editor.md:15 | forbids the agent to write code, a linter config or a test | R14, R24
- viber/skills/rules/scripts/lib/rules-run.ts:274 | the report section `Proposed checks`, the only place a `check:` note ends | R24, R27
- viber/skills/rules/scripts/lib/rules-run.ts:212-220 | `noted()` collects the `check:` notes as free text | R24, R27
- viber/skills/rules/scripts/lib/rules-run.ts:270-285 | `report()` joins the notes; nothing is dispatched after `report`, and the skill holds `Agent` in `allowed-tools` | R17, R24, R26
- viber/skills/rules/scripts/lib/rules-run.ts:288-300 | the subcommands `list`, `prepare`, `check <id>` and `report` of `rules.sh`; the skill knows the modes `update` and `rewrite` | R20
- viber/skills/rules/SKILL.md | section Report: nothing is staged or committed | R22
- viber/skills/rules/scripts/rules.ts:14 | nothing is staged or committed | R22
- README.md:127 | Node 22.18+ is already required | R1
- .github/workflows/ci.yml:17-22 | this repository's CI uses `actions/checkout@v7` and `actions/setup-node@v7` with `node-version: 22` | R13
- viber/skills/setup/SKILL.md | puts all `ASK:` lines in one `AskUserQuestion` call; defines the options merge, reset, keep and write only | R8, R11
- viber/skills/setup/scripts/bootstrap.sh:228-240 | prints the `ASK:` lines, four already possible: viber.yml, .gitignore, settings.json, branching; branching is asked again on each run | R8, R9
- viber/skills/setup/scripts/bootstrap.sh:98 | always exits 0; also `:242` | R8
- viber/skills/setup/scripts/bootstrap.sh:115-127 | offers reset or keep after any edit of the `viber.yml` template | R30
- viber/skills/setup/templates/viber.yml | the template of `.claude/viber.yml` | R30
- viber/skills/setup/templates/settings.json | the settings template, not changed | R14
- tests/skills/setup/scripts/branching.test.ts:219 | asserts that the first `ASK:` line is the viber.yml one | R8
- viber/skills/setup/scripts/reset-file.sh:39-52 | accepts exactly one name, `viber.yml` or `.gitignore`; backs the old file up to `.temp/viber/setup/<name>.bak`, creates parent directories, replaces the file through a staged copy | R8, R11
- viber/skills/setup/scripts/reset-file.sh:59-76 | prints `<name>: created from template` for a missing target | R8
- .claude/rules/viber/windows-paths.md | the rule on comparing paths | R4, R6, R32
- viber/CLAUDE.md | the rules on Bash 3.2, `.ts` on Node and `autoCompactWindow` | R2, R14
- .claude/rules/viber/build-state.md | the rule on `state.json` | R34, R35, R44
- viber/agents/final-tester.md | runs the commands of a `commands:` file in Full | R28, R41
- viber/agents/simple-coder.md | does the final test run in Simple and Direct | R28, R41
- viber/scripts/lib/final-test-run.ts | the goal text of the final test run in Simple and Direct | R28, R41
- viber/skills/spec-implementor/scripts/lib/build-config.ts:55 | `rulesOn` reads `build.rules` as on for everything but `false`; Direct reads no `build.` switch | R30
- viber/hooks/hooks.json | the hooks only record writes, not those made through Bash; the paths differing before the start are kept in the `before` list of each flow's state | R32, R33
- viber/skills/spec-implementor/scripts/lib/build-tasks.ts:41-46 | `taskPaths` gives the paths a commit takes | R32
- viber/skills/spec-implementor/scripts/lib/build-tasks.ts:293-298 | `reviewBack` separates new findings from those standing from the round before | R46
- build-close.ts | `commitFiles` takes paths through a `keep` filter | R32
- build-close.ts:298-312 | the writers step of Full after the final test run | R35, R39
- build-close.ts:360 | `closeEvent` matches only `/^(memory\|rules\|qa)\./` | R35
- build-close.ts:488 | `trioEvent` treats any id other than memory and rules as qa | R35
- build-close.ts:237 | `end()` removes `work/`, where `work/review/` and `work/fix/` hold the findings of Full | R45
- build-run.ts:185 | a resumed `start` removes the findings earlier, so those of finished tasks survive a resume only as counts by kind | R45
- viber/skills/simple-implementor/scripts/lib/simple-commit.ts:44-46 | `changePaths` gives the paths a commit takes, shared by Simple and Direct | R32
- simple-run.ts:508-526 | the writers step of Simple after the final test run | R35, R39
- simple-run.ts:547 | treats any return id that is not `memory.` as rules | R35
- simple-run.ts:109 | the review result `.temp/viber/<session>/code-review/review.md`, with a severity of important, pre_existing or nit, never parsed; also `:175` | R45, R51
- viber/references/claude-md-root.md | lists the items of the root `CLAUDE.md` | R40
- tests/skills/setup/scripts/ | tests of the setup scripts, using `tests/temp-repo.ts`; none covers `reset-file.sh` | R8, R9, R10, R11, R12
- tests/skills/rules/ | does not exist today | R17
- tests/skills/spec-implementor/scripts/lib/ | tests of build-close, build-list, build-record, build-config and build-tasks | R28, R30, R32, R35, R44
- tests/skills/simple-implementor/scripts/lib/ | tests of simple-run, simple-writers and simple-commit | R28, R32, R35, R44, R51
- tests/skills/implementor/scripts/lib/direct-run.test.ts | tests of the Direct flow | R28, R32, R37
- README.md:53 | documentation of the rules | R52
- README.md:98 | documentation of setup | R52
- README.md:118 | documentation of the affected behaviour | R52
- viber/CLAUDE.build.md | documentation of the affected behaviour | R52
- viber/CLAUDE.simple.md | documentation of the affected behaviour | R52
- viber/CLAUDE.memory.md | documentation of the affected behaviour | R52
- build.ts | the contract in its header | R52
- simple.ts | the contract in its header | R52
