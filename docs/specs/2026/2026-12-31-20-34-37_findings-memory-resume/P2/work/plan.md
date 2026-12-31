Invoke the viber:full-implementor skill to implement this plan.

# Findings log in Full and Simple builds

Intent: docs/specs/2026/2026-12-31-20-34-37_findings-memory-resume/P2/intent.md
Plan: /Users/dario/.claude-p2p2/plans/dreamy-cuddling-boole-of-37bcf9fc-7590-4ba3-914f-0c939d19636d.md
Phases: docs/specs/2026/2026-12-31-20-34-37_findings-memory-resume/phases.md

## Requirements

- R1: The findings of every review, fixed and open, nits and `pre_existing` included, are candidates for the log.
  - R1.1: task review in Full
  - R1.2: final review in Full
  - R1.3: code review in Full
  - R1.4: code review in Simple
- R2: A `Minor` finding fixed within its task is a candidate, with its text. [CHANGED - was: its text is lost]
- R3: The old and the flaky tests that a coder reports today with a `JUDGED` line are candidates.
- R4: A coder reports each of these on a separate line of its notes or report, and each one reported is a candidate.
  - R4.1: the cause of a bug it fixed
  - R4.2: a trap from outside the code
  - R4.3: an instruction (a rule, `CLAUDE.md` or `PROJECT.*.md`) that the change contradicted, with the file, the quote and the actual state of things
- R5: The reporting of R4 holds for every kind of coder.
  - R5.1: task coder
  - R5.2: stage coder
  - R5.3: repair coder
- R6: Every `Root cause` line of the plan is a candidate.
- R7: What falls under one of these cases is left out of the log.
  - R7.1: a refuted finding (R8)
  - R7.2: a duplicate (R9)
  - R7.3: a decision of a coder
  - R7.4: anything visible in the code or in a comment
- R8: A finding counts as refuted in either of these cases.
  - R8.1: a coder disputed it and the next review of the task did not repeat it
  - R8.2: it was disputed in the final repair
- R9: A duplicate is the same class and the same path within one build. The one entry keeps the kind and the state of the duplicate that stands first in the order of R28; of the same kind, open wins over fixed.
- R10: Candidates are kept in the state of the run, so they survive an interruption and a resume.
- R11: Candidates reach the log once, after the build is completed.
- R12: An abandoned run writes no log.
- R13: `memory-writer` runs after the extensions and right before the finalizer, only in a build that reached its end.
  - R13.1: Full
  - R13.2: Simple
- R14: With no candidates `memory-writer` does not start.
- R15: The writer does not search the changed files on its own.
- R16: The writer gives each entry its class and writes its sentence.
- R17: The writer first checks a contradicted instruction against the code and rejects a report that is not true.
- R18: The script gives the writer all class names present in the log, without sentences, paths or counters.
- R19: The writer takes an existing class name only for the same problem; in doubt it creates a new one.
- R20: The writer never changes rules, `CLAUDE.md` or `PROJECT.*.md`.
- R21: Each log entry has the fields, kinds and values of the contract "Log entry".
- R22: The script, not the writer, adds the build and the date to an entry.
- R23: The state of an entry follows its kind.
  - R23.1: `cause` is always fixed
  - R23.2: `test`, `trap` and `instruction` are always open
  - R23.3: every other kind takes its state from the result of the build
- R24: Each build that writes a log has one file of its own in the log directory, and the script reads all the files there as one base.
- R25: Saving the same build again replaces its log file.
- R26: The log file goes into the commit that closes the build.
- R27: The log file does not count as a code change, so it does not make the final tests run again.
- R28: A build logs at most 10 entries, chosen in this order: open `critical`, `instruction`, `cause`, `trap`, fixed `critical`, `test`, `minor`, `pre-existing`, `nit`.
- R29: Open `critical` entries take places from the limit of R28; when there are more than 10 of them, all of them go in and nothing else does.
- R30: The script rejects an entry in each of these cases.
  - R30.1: its sentence is longer than the contract "Log entry" allows
  - R30.2: it has code characters: a backtick, curly braces, a semicolon, `=>` or `()`
  - R30.3: its sentence has the character `|`
  - R30.4: its kind or its state is unknown
- R31: The script saves the valid entries and sends the rejected ones back for correction once; an entry rejected a second time is skipped.
- R32: The build is not stopped by any of these events of the writer.
  - R32.1: an error
  - R32.2: a stop
  - R32.3: a loss
- R33: A lost writer is sent once more; a second loss in a row does not abort the run, and the build ends without a log. [CHANGED - was: a second loss in a row aborts the run]
- R34: "stop" with the name `memory` skips only the log and leaves no problem for the repair phase.
- R35: "stop" no longer knows the name `rules`. [REMOVES - reason: the rules step leaves the builds (R44)]
- R36: `all writers` means `memory`, `qa` and `checks`.
- R37: When the project's git ignores the log directory, the log file is created locally, the build ends normally and END says that the log did not get into the commit.
- R38: END lists every unresolved finding on a separate line.
  - R38.1: Full
  - R38.2: Simple [CHANGED - was: END shows only the counts and the path of the file]
- R39: The invalidated instructions are listed, each with its file, its quote and a proposed correction.
  - R39.1: in END
  - R39.2: in `## Notes` of `outcome.md`
- R40: When the writer did not work, the instructions of R39 are listed as unverified reports of the coders.
  - R40.1: the writer is turned off
  - R40.2: the writer was stopped
  - R40.3: the writer was lost
- R41: END gives the number of findings that did not get into the log, whichever of these is the reason.
  - R41.1: the limit
  - R41.2: a rejection
  - R41.3: no writer
- R42: The number of R41 does not count what R7 leaves out.
- R43: With `build.memory: false` END has no line with the number of R41.
- R44: The steps that save memory and rules are gone from the builds, and the agent `rules-writer` with them. [REMOVES - reason: builds only collect short events; the user decides about every lasting record]
- R45: A build creates no new checks. [REMOVES - reason: builds only collect short events; the user decides about every lasting record]
- R46: The findings registry is gone in each of these places. [REMOVES - reason: the new log replaces it; builds no longer create checks from recurring classes (R45), so nothing would read or write it]
  - R46.1: its code
  - R46.2: its file in this repository
  - R46.3: its file at the users, removed by `/viber:setup` (R53)
- R47: A run started on the old version of the plugin ends without an error and no longer saves memory or rules, wherever it was interrupted.
  - R47.1: interrupted in the memory step
  - R47.2: interrupted in the rules step
  - R47.3: at any other point
- R48: Reports that the state of an old run does not hold are simply missing from the log.
- R49: The schema of `viber.yml` is 8. [CHANGED - was: 7]
- R50: `viber.yml` has the key `build.memory`, `true` by default; only `false` turns off the writer and the log.
- R51: The key `build.rules` is gone: the migration in `/viber:setup` removes it together with the comment right above it, keeps the rest of the file and does not carry its value over to `build.memory`. [REMOVES - reason: the rules step leaves the builds (R44)]
- R52: A `build.rules` key left in the file is ignored.
- R53: The same `migrate` option, after the user agrees, removes the file of the findings registry and keeps a backup copy of it.
- R54: The `migrate` option is offered also when only the file of the findings registry is left to remove.
- R55: `build.checks` concerns builds only: `false` means that a build neither corrects nor removes an outdated check and only lists it in END.
- R56: Checks are created regardless of `build.checks` by each of these commands. [CHANGED - was: whether they create checks depended on the key]
  - R56.1: `/viber:rules update`
  - R56.2: `/viber:rules rewrite`
- R57: Everything that describes or asserts the old behaviour is updated together with the change.
  - R57.1: the README
  - R57.2: the flow diagram
  - R57.3: the comments of the `viber.yml` template
  - R57.4: the descriptions in the plugin directory
  - R57.5: the tests that assert the old behaviour

## Out of scope

- Direct gets no writer and no log, and its code review does not change: it serves only urgent, minor changes. It still obeys the checks and only lists its open findings.
- Moving the entries of the findings registry into the log: they have no sentence, kind or state.
- Comments in the code: they stay with the coder, the log mechanism does not touch them.

## Must not change

- QA, the extensions and the finalizer work as they do today.
- A build still corrects or removes a check that the ordered change breaks on purpose, because CI would stay red otherwise; R55 gives the one exception.
- The full description of the open findings stays in `outcome.md`.
- `/viber:rules`, apart from R56, and `/viber:memory` work as they do today.

## Decisions

- D1: The log takes fixed findings as well as open ones (R1). Rejected: only open findings, because the signal about errors that the review corrects every time would be lost.
- D2: An entry carries a sentence (R16). Rejected: an entry without one, because fixed findings would be hard to judge later.
- D3: The number of entries per build is limited (R28). Rejected: no limit per build.
- D4: The log has one file per build (R24), so branches give no conflicts.

## Contracts

### Log entry

Concerns R9, R16, R19, R21, R22, R23, R28 and R30. The fields of one entry:

| Field | Value |
|---|---|
| class | names the problem, not the place: kebab-case, in English, 2-5 words |
| kind | one of the kinds below |
| path | the file the entry concerns; `-` when there is none |
| state | fixed or open |
| sentence | one sentence in English, at most 160 characters, on what went wrong, with no advice |
| build | the build that wrote the entry |
| date | the local day of the save, `YYYY-MM-DD` |

The kinds, for R21, R23, R28 and R30:

| Kind | What it holds |
|---|---|
| `critical` | findings rated `Critical` or `important` |
| `minor` | minor findings |
| `pre-existing` | `pre_existing` findings |
| `nit` | nits |
| `test` | old and flaky tests (R3) |
| `cause` | causes of fixed bugs (R4.1, R6) |
| `trap` | traps from outside the code (R4.2) |
| `instruction` | contradicted instructions (R4.3) |

### Log directory

Concerns R18, R24, R25, R26, R27 and R37. The log is the committed directory `.claude/memory/log/`. The file of a build is named after the directory of the change and its phase directory:

| Where the run is | Log file |
|---|---|
| phase directory `P<n>`, which a change that was never split has too (`P1`) | `<change>-P<n>.md` |
| phase directory `P<n>-<k>` of a repeated attempt | `<change>-P<n>-<k>.md` |
| the directory of the change itself (a change of the old layout, with no phase directory) | `<change>.md` |

### Configuration keys of `viber.yml`

Concerns R43, R49, R50, R51, R52, R55 and R56.

| Key | Schema 7 | Schema 8 |
|---|---|---|
| `build.memory` | absent | `true` by default, meaning as in R50 |
| `build.rules` | present | absent, ignored when left in the file |
| `build.checks` | present | present, meaning as in R55 |

### Findings registry

Concerns R46, R53 and R54. The file of the registry is `.claude/checks/findings.md`, in this repository and at the users. The backup copy made by `migrate` goes to `.temp/viber/setup/`.

## Constraints

- No log entry contains code, and none repeats the code or its comments.
- The agents of a build never change rules or any `CLAUDE.md`.
- The agents of a build do not read the log, so that a wrong entry cannot affect the code; the writer gets only what R18 gives it.

## Assumed

- Rules with `paths:` also reach ordinary subagents, coders among them. The Claude Code documentation speaks of loading them when a matching file is read, written or edited, but does not confirm it outright for subagents.

## Code

- `README.md` | describes the old behaviour | R57
- `docs/viber-flow.svg` | shows the old flow | R57
- `viber/` | the plugin, with descriptions of the old behaviour | R57
- `.claude/checks/findings.md` | the file of the findings registry in this repository | R46

## Order

- Wave 1: T1
- Wave 2: T2
- Wave 3: T3
- Wave 4: T4, T7
- Wave 5: T5, T8, T9
- Wave 6: T6, T10, T12
- Wave 7: T11, T14
- Wave 8: T13, T15
- Wave 9: T16

## Tasks

### T1 - Builds create no new checks and keep no findings registry
Delivers: A Full or a Simple build sends the check-writer only for checks reported as outdated, and no registry of recurring problems is read or written.
Covers: R45, R46, R55, R57
Files: -viber/scripts/lib/findings-register.ts, -tests/scripts/lib/findings-register.test.ts, +viber/scripts/lib/review-findings.ts, +tests/scripts/lib/review-findings.test.ts, -.claude/checks/findings.md, -viber/prompts/check-writer/findings.md, -viber/prompts/check-writer/red-findings.md, viber/scripts/lib/check-judgement.ts, viber/scripts/lib/checks.ts, viber/scripts/lib/prompts.ts, tests/scripts/lib/prompts.test.ts, viber/skills/full-implementor/scripts/lib/build-close.ts, viber/skills/full-implementor/scripts/lib/build-state.ts, viber/skills/full-implementor/scripts/build.ts, tests/skills/full-implementor/scripts/lib/build-close.test.ts, tests/skills/full-implementor/scripts/lib/build-run.test.ts, viber/skills/simple-implementor/scripts/lib/simple-checks.ts, viber/skills/simple-implementor/scripts/lib/simple-run.ts, viber/skills/simple-implementor/scripts/lib/simple-state.ts, viber/skills/simple-implementor/scripts/simple.ts, tests/skills/simple-implementor/scripts/lib/simple-writers.test.ts, tests/skills/simple-implementor/scripts/lib/simple-run.test.ts, viber/CLAUDE.checks.md, viber/CLAUDE.build.md, README.md, docs/viber-flow.svg, .claude/rules/viber/markdown-lines.md
Blocked-by: none
Produces: `viber/scripts/lib/review-findings.ts`: `Finding { review: string; text: string }`, `withFindings(known: Finding[], review: string, texts: string[]): Finding[]`, both as they were in `findings-register.ts`; the state field `findings` of both flows stays readable and is still written
TDD: optional
Tests: composite
Model: opus
DoD:
- In Full and in Simple a run with findings of reviews and no report of an outdated check sends no check-writer and shows no `Settle outdated checks` entry (R45).
- With a report of an outdated check the brief of the check-writer holds no findings, register or build line, and its prompts hold no part on findings.
- A check that the check-writer adds, or changes without a report on it, is put back in both flows; a reported check is still corrected or removed, its rule file with it, and committed.
- With `build.checks: false` a build sends no check-writer for a reported check, leaves the check as it is and lists it in END (R55).
- A state saved by an earlier version that holds findings, or a waiting return of a check-writer sent for them, goes on to the end without an error, and no new check of that return stands.
- The registry module and its test are gone, no code names the registry file, and `Finding` and `withFindings` work from their new module (R46.1).
- `.claude/checks/findings.md` of this repository is deleted (R46.2).
- The README (R57.1), the diagram (R57.2), the script headers, the plugin's `CLAUDE.*.md` files (R57.4) and the `paths` of `markdown-lines.md` name no registry, no check written for a recurring problem and no deleted file; the tests asserting them are removed or changed (R57.5).
Verify: node --test tests/scripts/lib/review-findings.test.ts tests/scripts/lib/prompts.test.ts tests/skills/full-implementor/scripts/lib/build-close.test.ts tests/skills/full-implementor/scripts/lib/build-run.test.ts tests/skills/simple-implementor/scripts/lib/simple-writers.test.ts tests/skills/simple-implementor/scripts/lib/simple-run.test.ts => all tests pass

### T2 - Full builds no longer save memory and rules
Delivers: The close of a Full build goes from the final test run to QA and the check-writer, with no memory or rules writer, also for a run started on the old version.
Covers: R44, R47, R52, R57
Files: viber/skills/full-implementor/scripts/lib/build-close.ts, viber/skills/full-implementor/scripts/lib/build-state.ts, viber/skills/full-implementor/scripts/lib/build-list.ts, viber/skills/full-implementor/scripts/build.ts, tests/skills/full-implementor/scripts/lib/build-close.test.ts, tests/skills/full-implementor/scripts/lib/build-run.test.ts, tests/skills/full-implementor/scripts/lib/build-list.test.ts
Blocked-by: none
TDD: optional
Tests: composite
Model: opus
DoD:
- After the final test run a Full build with changed files and matching rules sends no memory writer and no rules writer, and its task list has no entry for either (R44).
- QA is sent as today, and a check-writer with an outdated check to settle is sent in the same call; with neither of them the extensions follow at once.
- `build.rules`, whatever its value, changes nothing in a Full build (R52).
- A saved state that awaits `memory.<n>`, or whose step is `memory`, goes on from the writers step to its end with no memory writer and no error (R47.1).
- The same holds for `rules.<n>` and the step `rules` (R47.2).
- A state saved inside the commit of the memory or the rules writer is resumed without making that commit, and what those writers left in the tree is neither committed nor removed.
- A state of the old version saved at any other step, its fields on overruns and half-done writer files included, is still read and completed (R47.3).
- The header of `build.ts` describes no memory or rules step (R57.4), and the tests that asserted them are removed or changed (R57.5).
Verify: node --test tests/skills/full-implementor/scripts/lib/build-close.test.ts tests/skills/full-implementor/scripts/lib/build-run.test.ts tests/skills/full-implementor/scripts/lib/build-list.test.ts => all tests pass

### T3 - Simple builds no longer save memory and rules
Delivers: A Simple build runs no memory or rules writer, the agent `rules-writer` no longer exists, and `rules` is no name to stop.
Covers: R35, R36, R44, R47, R52, R57
Files: viber/skills/simple-implementor/scripts/lib/simple-run.ts, viber/skills/simple-implementor/scripts/lib/simple-state.ts, viber/skills/simple-implementor/scripts/lib/simple-list.ts, viber/skills/simple-implementor/scripts/lib/simple-checks.ts, viber/skills/simple-implementor/scripts/simple.ts, viber/skills/simple-implementor/SKILL.md, viber/skills/full-implementor/SKILL.md, viber/skills/full-implementor/CLAUDE.md, viber/skills/full-implementor/scripts/lib/build-close.ts, -viber/skills/full-implementor/scripts/lib/build-writers.ts, viber/skills/full-implementor/scripts/lib/build-growth.ts, viber/skills/full-implementor/scripts/lib/build-rules.ts, viber/skills/full-implementor/scripts/lib/build-config.ts, viber/skills/memory/scripts/lib/memory-budget.ts, -viber/agents/rules-writer.md, viber/scripts/lib/step-subjects.ts, viber/scripts/lib/stop.ts, tests/scripts/lib/stop.test.ts, tests/skills/full-implementor/scripts/lib/build-growth.test.ts, tests/skills/full-implementor/scripts/lib/build-config.test.ts, tests/skills/simple-implementor/scripts/lib/simple-run.test.ts, tests/skills/simple-implementor/scripts/lib/simple-writers.test.ts, tests/skills/simple-implementor/scripts/lib/simple-extensions.test.ts, viber/CLAUDE.checks.md, viber/CLAUDE.memory.md, README.md, docs/viber-flow.svg
Blocked-by: T2
TDD: optional
Tests: composite
Model: opus
DoD:
- After the review or its fix a Simple build with changed files and matching rules sends no memory writer and no rules writer and lists no entry for either (R44); a check-writer with an outdated check to settle is sent at once, otherwise the extensions follow.
- `build.rules`, whatever its value, changes nothing in a Simple build (R52).
- A saved Simple state that awaits `memory.<n>` (R47.1) or `rules.<n>` (R47.2), or that holds files those writers named, ends without an error, and its closing commit takes no memory file and no rule file of theirs.
- A Simple state of the old version saved at any other step is still read and completed (R47.3).
- The change list handed to the extensions and the finalizer stays as it is today.
- `stop rules` stops nothing (R35), and `stop all writers` means the awaited ones of `memory`, `qa` and `checks` (R36); both `SKILL.md` files name no `rules` step.
- The agent `rules-writer`, the module of the limited writers, and the limits, path measures and exports that only those writers used are gone; `/viber:memory` and `/viber:rules` keep what they use.
- The README (R57.1), the diagram (R57.2) and the descriptions in `viber/` (R57.4) name no step of a build that saves memory or rules, and the tests that asserted one are removed or changed (R57.5).
Verify: node --test tests/scripts/lib/stop.test.ts tests/skills/full-implementor/scripts/lib/build-growth.test.ts tests/skills/full-implementor/scripts/lib/build-config.test.ts tests/skills/full-implementor/scripts/lib/build-close.test.ts tests/skills/simple-implementor/scripts/lib/simple-run.test.ts tests/skills/simple-implementor/scripts/lib/simple-writers.test.ts tests/skills/simple-implementor/scripts/lib/simple-extensions.test.ts tests/skills/memory/scripts/lib/memory-budget.test.ts => all tests pass

### T4 - Let /viber:rules create checks whatever build.checks says
Delivers: `/viber:rules update` and `/viber:rules rewrite` turn checkable rules into checks also with `build.checks: false`.
Covers: R55, R56, R57
Files: viber/skills/rules/scripts/lib/rules-run.ts, viber/skills/rules/scripts/rules.ts, tests/skills/rules/scripts/lib/rules-run.test.ts, viber/skills/full-implementor/scripts/lib/build-config.ts, viber/skills/setup/templates/viber.yml, README.md
Blocked-by: none
TDD: optional
Tests: composite
Model: opus
DoD:
- With the runner installed and `build.checks: false`, `update` briefs the check-writer as it does with `true` (R56.1).
- With the runner installed and `build.checks: false`, `rewrite` does the same (R56.2).
- Without the runner neither command creates a check, as today.
- The template's comment on `build.checks` (R57.3), the README (R57.1), the header of `rules.ts` and the comment of its reader (R57.4) state the meaning of R55 and R56, and the test that asserted the old one is changed (R57.5).
Verify: node --test tests/skills/rules/scripts/lib/rules-run.test.ts => all tests pass

### T5 - Bring viber.yml to schema 8 with build.memory
Delivers: A new `viber.yml` has `build.memory` and no `build.rules`, and migrating an older one gives it schema 8 without `build.rules`.
Covers: R49, R50, R51, R57
Files: viber/skills/setup/templates/viber.yml, .claude/viber.yml, viber/skills/setup/scripts/lib/migrate-config.ts, viber/skills/setup/scripts/migrate.ts, viber/skills/setup/SKILL.md, tests/skills/setup/scripts/lib/migrate-config.test.ts, viber/skills/full-implementor/scripts/lib/build-config.ts, tests/skills/full-implementor/scripts/lib/build-config.test.ts, README.md
Blocked-by: none
Produces: `memoryOn(yaml: string | null): boolean` in `viber/skills/full-implementor/scripts/lib/build-config.ts`; the contract "Configuration keys of `viber.yml`"
TDD: optional
Tests: unit
Model: opus
DoD:
- The template and this repository's `.claude/viber.yml` are at schema 8 (R49) and hold no `build.rules`; the template sets `build.memory: true`.
- `memoryOn` is false only when `build.memory` reads `false`: a missing file, group or key and any other value give true (R50).
- Migrating a file below schema 8 removes `build.rules` with the comment lines right above it, sets the number, and leaves every other byte, comments and Windows line ends included, as it was (R51).
- A file with `build.rules: false` gets no `build.memory` from it.
- A file below schema 8 with no `build.rules` gains the number alone.
- The comments of the template (R57.3), the README (R57.1), the header of `migrate.ts` and the setup skill (R57.4) describe `build.memory` and the removal of `build.rules`; no test asserts `build.rules` as a present key (R57.5).
Verify: node --test tests/skills/setup/scripts/lib/migrate-config.test.ts tests/skills/full-implementor/scripts/lib/build-config.test.ts => all tests pass

### T6 - Remove the findings registry of users in /viber:setup
Delivers: The `migrate` option of `/viber:setup` removes the file of the findings registry after copying it, and is offered also when nothing else is left to migrate.
Covers: R46, R53, R54, R57
Files: viber/skills/setup/scripts/lib/migrate-config.ts, viber/skills/setup/scripts/migrate.ts, viber/skills/setup/scripts/bootstrap.sh, viber/skills/setup/SKILL.md, tests/skills/setup/scripts/lib/migrate-config.test.ts
Blocked-by: T5
Produces: `migrate.sh check` prints a line whenever the configuration or the registry file is left to migrate and nothing otherwise; `bootstrap.sh` turns it into the `migrate` option of its `ASK: viber.yml` line
TDD: optional
Tests: unit
Model: opus
DoD:
- A migration in a project with the registry file copies it to the directory the contract "Findings registry" names, then deletes it, and says so in a result line (R46.3, R53).
- With an outdated `viber.yml` and the registry file the one `migrate` call does both.
- With a `viber.yml` at the present schema and the registry file the check call reports something to migrate, and the migration removes the file and leaves `viber.yml` byte for byte (R54).
- A failed backup leaves the registry file in place and reports the failure.
- The check call writes and deletes nothing.
- `bootstrap.sh` offers `migrate` also when `viber.yml` matches its template and only the registry file is left, without offering a reset then.
- The headers of both scripts and the setup skill describe the removal and its backup (R57.4).
Verify: node --test tests/skills/setup/scripts/lib/migrate-config.test.ts => all tests pass

### T7 - Keep the log candidates of a Full build in its state
Delivers: The state of a Full run holds every finding, judged test, bug cause, trap and contradicted instruction of the build, over an interruption too.
Covers: R1, R2, R3, R4, R5, R6, R7, R8, R10, R48, R57, D1
Files: +viber/scripts/lib/log-candidates.ts, +tests/scripts/lib/log-candidates.test.ts, viber/skills/full-implementor/scripts/lib/build-tasks.ts, viber/skills/full-implementor/scripts/lib/build-state.ts, viber/skills/full-implementor/scripts/lib/build-close.ts, viber/skills/full-implementor/scripts/build.ts, viber/agents/task-coder.md, viber/agents/task-reviewer.md, viber/agents/final-reviewer.md, viber/skills/full-implementor/CLAUDE.md, tests/skills/full-implementor/scripts/lib/build-tasks.test.ts, tests/skills/full-implementor/scripts/lib/build-close.test.ts, tests/skills/full-implementor/scripts/lib/build-run.test.ts
Blocked-by: T1
Produces: `viber/scripts/lib/log-candidates.ts`: `Candidate` = `{ kind: "critical" | "minor" | "pre-existing" | "nit"; review: string; text: string; state: "open" | "fixed" | "refuted" }` or `{ kind: "test" | "cause" | "trap"; path: string; text: string }` or `{ kind: "instruction"; path: string; quote: string; actual: string }`; `withCandidates(known: Candidate[], more: Candidate[]): Candidate[]`, each once, a later state of a finding replacing the earlier one; `reportedIn(text: string): Candidate[]` for the lines `CAUSE | <path or -> | <cause>`, `TRAP | <path or -> | <trap>`, `INSTRUCTION | <path> | <quote> | <actual state>`; `judgedTests(judged: string[]): Candidate[]` for entries `<test> | <kind> | <reason>`; optional state field `candidates?: Candidate[]`
TDD: optional
Tests: composite
Model: opus
DoD:
- Each finding of a task review (R1.1), the final review (R1.2) and the code review (R1.3), nits and `pre_existing` included, stands once in the candidates of the saved state, `Critical` and `important` both as `critical`.
- A `Minor` that a task's fix round repaired is a candidate with its text, state fixed (R2).
- A finding of a task review that the next review of the task does not repeat is fixed, or refuted when the coder's notes dispute it (R8.1); one disputed with no later review of the task stays open.
- After the final repair each finding handed to it is fixed, open or refuted as its coder's notes say (R8.2), and open when that coder was stopped or returned no `DONE`; a nit or `pre_existing` finding stays open.
- The tests judged old or unstable are candidates of kind `test` (R3), those judged parallel are none.
- `reportedIn` reads the three line forms with a bullet, blanks and `\r` around them tolerated and skips a line off the form; the lines in the notes of a task coder (R5.1) and of the coders of the final fix, the test repair and the judgement (R5.3) become candidates, whatever word the coder returned.
- `task-coder.md` tells the coder when to write each line: the cause of a bug it fixed (R4.1), a trap from outside the code (R4.2), an instruction the change contradicted (R4.3); neither it nor a reviewer prompt lets a coder correct a rule, a `CLAUDE.md` or a `PROJECT.*.md` for that.
- The `Root cause` section of the plan gives one candidate of kind `cause` (R6), and a plan without it none; a `DECISION` line never gives one (R7.3).
- The candidates are the same after an interruption and a resumed `start`, with none added twice (R10).
- A state of the old version without the field gives the findings and judged tests it does hold as candidates, nothing for the rest, and no error (R48).
- The header of `build.ts` and the list of labels to change together name the three line forms (R57.4), and the tests naming the old use of the kept findings are changed (R57.5).
Verify: node --test tests/scripts/lib/log-candidates.test.ts tests/skills/full-implementor/scripts/lib/build-tasks.test.ts tests/skills/full-implementor/scripts/lib/build-close.test.ts tests/skills/full-implementor/scripts/lib/build-run.test.ts => all tests pass

### T8 - Keep the log candidates of a Simple build in its state
Delivers: The state of a Simple run holds every finding of its review and every judged test, bug cause, trap and contradicted instruction its coders reported, over an interruption too.
Covers: R1, R3, R4, R5, R6, R7, R8, R10, R48, R57, D1
Files: viber/skills/simple-implementor/scripts/lib/simple-report.ts, viber/skills/simple-implementor/scripts/lib/simple-run.ts, viber/skills/simple-implementor/scripts/lib/simple-state.ts, viber/skills/simple-implementor/scripts/simple.ts, viber/scripts/lib/prompts.ts, +viber/prompts/simple-coder/log-report.md, viber/prompts/simple-coder/judged-report.md, viber/agents/simple-coder.md, tests/scripts/lib/prompts.test.ts, tests/skills/simple-implementor/scripts/lib/simple-report.test.ts, tests/skills/simple-implementor/scripts/lib/simple-run.test.ts
Blocked-by: T7
Produces: optional field `candidates?: Candidate[]` of the Simple state
TDD: optional
Tests: composite
Model: opus
DoD:
- Each readable finding of the code review stands once in the candidates of the saved state, nits and `pre_existing` included (R1.4).
- After the fix an `important` finding is fixed, open or refuted as the coder's report says (R8.2), and open when the fix was stopped, did not finish or was never sent; a nit or `pre_existing` finding stays open.
- The tests judged old or unstable are candidates of kind `test` (R3), those judged parallel are none.
- The lines for a cause (R4.1), a trap (R4.2) and a contradicted instruction (R4.3) in the report of a stage coder (R5.2) and of the coders of the final test run and the fix (R5.3) become candidates, whatever word the coder returned.
- A simple coder with a `report:` line gets the prompt part `log-report.md` with those line forms, one without that line does not, and a report rewritten after a test run keeps the lines.
- `simple-coder.md` lets no coder correct a rule, a `CLAUDE.md` or a `PROJECT.*.md` because the change contradicted it.
- The `Root cause:` line of the plan gives one candidate of kind `cause` (R6); a deviation or decision of a coder never gives one (R7.3).
- The candidates are the same after an interruption and a resume, with none added twice (R10).
- A state of the old version without the field gives the findings and judged tests it does hold as candidates, nothing for the rest, and no error (R48).
- The header of `simple.ts` names the line forms and the field (R57.4), and the prompt tests hold the new part (R57.5).
Verify: node --test tests/scripts/lib/prompts.test.ts tests/skills/simple-implementor/scripts/lib/simple-report.test.ts tests/skills/simple-implementor/scripts/lib/simple-run.test.ts => all tests pass

### T9 - Turn log candidates into a valid log file
Delivers: From the candidates of a build and the return of `memory-writer` one call writes the build's log file by the rules of the log and tells what did not get in.
Covers: R7, R8, R9, R15, R16, R17, R18, R19, R20, R21, R22, R23, R24, R25, R28, R29, R30, R31, R39, R41, R42, R57, D2, D3, D4
Files: +viber/scripts/lib/findings-log.ts, +tests/scripts/lib/findings-log.test.ts, viber/skills/full-implementor/scripts/lib/ports.ts, viber/skills/full-implementor/scripts/lib/adapters/fs.ts, tests/fake-ports.ts, viber/scripts/lib/step-subjects.ts, tests/scripts/lib/stop.test.ts, viber/agents/memory-writer.md, viber/CLAUDE.memory.md
Blocked-by: T3, T7
Produces: `viber/scripts/lib/findings-log.ts`: `LOG_DIR`, `logFile(build: string): string` (repo-relative), `isLogFile(path: string): boolean`, `LogRun { root: string; build: string; work: string }`, `LogStep` (plain JSON for the state), `startLog(fs: Fs, run: LogRun, candidates: Candidate[]): { step: LogStep; lines: string[] } | null` (null: no candidate left to log), `judgeLog(fs: Fs, run: LogRun, step: LogStep, candidates: Candidate[], now: Date): { kind: "again"; step: LogStep; lines: string[] } | { kind: "done"; step: LogStep }`, `logReport(candidates: Candidate[], step: LogStep | null): { instructions: LogInstruction[]; missed: number }`, `LogInstruction` = `{ checked: true; path: string; quote: string; correction: string } | { checked: false; path: string; quote: string; actual: string }`; `lines` are the brief of a dispatch of `viber:memory-writer`, which returns `WRITTEN` or `NONE`; `Fs.list(dir: string): string[]`, the entry names, none for an absent directory; the subject `MEMORY` of `step-subjects.ts` reads `Write findings log`
TDD: optional
Tests: unit
Model: opus
DoD:
- `startLog` hands the writer the candidates without the refuted ones (R7.1), and gives null when none is left.
- The brief holds every class name of all files in the log directory, each once, and none of their sentences, paths or counts (R18); files that git ignores are read too (R24).
- `judgeLog` writes the valid entries to the build's file, each with the fields of the contract "Log entry", the build and the local day of `now` added by the script (R21, R22).
- An entry's state is fixed for `cause` (R23.1), open for `test`, `trap` and `instruction` (R23.2), and that of its candidate for every other kind (R23.3), whatever the writer wrote.
- Two entries of the same class and path become one by the order and the open-before-fixed rule of R9 (R7.2).
- Of more than 10 entries the 10 first by the order of R28 are saved; more than 10 open `critical` ones are all saved and nothing else (R29).
- An entry with a sentence over the limit (R30.1), with code characters (R30.2), with `|` in its sentence (R30.3) or with an unknown kind or state (R30.4) is not saved.
- The first return with rejected entries saves the valid ones and gives `again` with the rejected entries and the reason of each; an entry rejected in the second return is skipped, the corrected ones are saved with the earlier ones under the same limit (R31).
- An entry off the line form, and a candidate that the writer neither logs nor names as left out, count as rejected.
- Saving the same build again replaces its file and leaves those of other builds as they are (R25).
- `missed` counts the candidates left out by the limit (R41.1) and by a rejection (R41.2), and with no step all those not refuted (R41.3); it counts none that R7 leaves out and no contradicted instruction the writer found untrue (R42).
- `logReport` gives each instruction the writer confirmed with its proposed correction, also when its entry did not get into the log, none the writer found untrue, and with no return of the writer each reported one as unchecked (R39).
- `memory-writer.md` tells the writer to name a class (R16) by the contract and R19, to write the sentence, to leave out what the code or a comment shows (R7.4) and a coder's decision (R7.3), to check a contradicted instruction in the code first (R17) and propose its correction, never to search the changed files (R15), never to read the log and to write no file but its own output (R20).
- `viber/CLAUDE.memory.md` describes the log writer in place of the old memory writer (R57.4).
- `stop memory` finds its step over by a completed `Write findings log` entry, and the test holding the old subject is changed (R57.5).
Verify: node --test tests/scripts/lib/findings-log.test.ts tests/scripts/lib/stop.test.ts => all tests pass

### T10 - Write the findings log at the end of a Full build
Delivers: A completed Full build commits its log file with its closing commit, and nothing that happens to the writer stops the build.
Covers: R11, R12, R13, R14, R26, R27, R32, R33, R34, R37, R47, R50, R57
Files: viber/skills/full-implementor/scripts/lib/build-close.ts, viber/skills/full-implementor/scripts/lib/build-state.ts, viber/skills/full-implementor/scripts/lib/build-list.ts, viber/skills/full-implementor/scripts/build.ts, viber/skills/full-implementor/CLAUDE.md, tests/skills/full-implementor/scripts/lib/build-close.test.ts, tests/skills/full-implementor/scripts/lib/build-run.test.ts, tests/skills/full-implementor/scripts/lib/build-list.test.ts
Blocked-by: T5, T7, T9
Produces: optional field `log?: LogStep` of `Close`, the `close` of the Full state: set when the writer is sent, replaced by the step each `judgeLog` returns, deleted when the writer ends before any return was judged; absent once the step is over means that no return of the writer was judged (turned off, no candidates, stopped, lost or an error), and `logReport` then gets `null`
TDD: optional
Tests: composite
Model: opus
DoD:
- After the last extension and before the finalizer a Full build with candidates sends `viber:memory-writer` under the id `memory.<n>`, with its own entry in the task list (R13.1); the finalizer is sent once the log is settled.
- With no candidates the writer is not sent and the finalizer follows (R14); with `build.memory: false` neither the writer nor a log file appears (R50).
- Entries sent back go to the writer once more, under a new id, before the finalizer.
- The closing commit holds the log file (R26), whose name follows the contract "Log directory".
- A resume that finds only the log file changed since the final test run does not repeat that run (R27).
- An error of the writer (R32.1), the user's stop (R32.2) and a second loss in a row (R32.3) each lead to the finalizer; a first loss sends the writer once more, and the second does not interrupt the run (R33).
- When one of these comes in the correction round, the entries saved from the first return stay and the rejected ones are skipped.
- `stop memory` stops the writer and records no problem for the supplementary phase (R34).
- A run interrupted before or in this step writes its log once, after the resume (R11); one resumed at the finalizer sends no second writer.
- An abandoned run leaves no log file, also when the file was already written before the interruption (R12).
- With the log directory ignored by git the file stays on disk, the closing commit is made without it, and END says that the log did not get into the commit (R37).
- A state of the old version saved at the extensions or the finalizer is completed without an error (R47.3).
- The header of `build.ts` and the skill's `CLAUDE.md` describe the step, its state fields and its END line (R57.4), and the tests on the order of the close are changed (R57.5).
Verify: node --test tests/skills/full-implementor/scripts/lib/build-close.test.ts tests/skills/full-implementor/scripts/lib/build-run.test.ts tests/skills/full-implementor/scripts/lib/build-list.test.ts => all tests pass

### T11 - Report instructions and missed findings of a Full build
Delivers: END and the outcome of a Full build name each invalidated instruction with its correction, and END gives the number of findings missing from the log.
Covers: R38, R39, R40, R41, R42, R43, R57
Files: viber/skills/full-implementor/scripts/lib/build-close.ts, viber/skills/full-implementor/scripts/lib/build-state.ts, viber/skills/full-implementor/scripts/build.ts, tests/skills/full-implementor/scripts/lib/build-close.test.ts, tests/skills/full-implementor/scripts/lib/build-state.test.ts
Blocked-by: T5, T7, T9, T10
TDD: optional
Tests: composite
Model: opus
DoD:
- END lists each instruction the writer confirmed with its file, quote and proposed correction (R39.1), and `## Notes` of `outcome.md` holds the same (R39.2).
- With the writer turned off (R40.1), stopped (R40.2) or lost twice (R40.3) both places list the coders' reports with the actual state of things, named as unverified; an error of the writer gives the same.
- END gives the number of findings that did not get into the log, by the limit (R41.1), by a rejection (R41.2) or with no writer (R41.3), without what R7 leaves out (R42).
- With `build.memory: false` END has no such line (R43).
- END still has one line for each unresolved finding, nits and `pre_existing` included (R38.1).
- The header of `build.ts` describes the new lines of END and the outcome (R57.4), and the tests on END hold them (R57.5).
Verify: node --test tests/skills/full-implementor/scripts/lib/build-close.test.ts tests/skills/full-implementor/scripts/lib/build-state.test.ts => all tests pass

### T12 - Write the findings log at the end of a Simple build
Delivers: A completed Simple build hands its log file to its closing commit, and nothing that happens to the writer stops the build.
Covers: R11, R12, R13, R14, R26, R27, R32, R33, R34, R37, R47, R50, R57
Files: viber/skills/simple-implementor/scripts/lib/simple-run.ts, viber/skills/simple-implementor/scripts/lib/simple-state.ts, viber/skills/simple-implementor/scripts/lib/simple-list.ts, viber/skills/simple-implementor/scripts/simple.ts, tests/skills/simple-implementor/scripts/lib/simple-run.test.ts, tests/skills/simple-implementor/scripts/lib/simple-writers.test.ts, tests/skills/simple-implementor/scripts/lib/simple-extensions.test.ts
Blocked-by: T5, T8, T9
Produces: optional field `log?: LogStep` of the Simple state: set when the writer is sent, replaced by the step each `judgeLog` returns, deleted when the writer ends before any return was judged; absent once the step is over means that no return of the writer was judged (turned off, no candidates, stopped, lost or an error), and `logReport` then gets `null`
TDD: optional
Tests: composite
Model: opus
DoD:
- After the last extension and before the finalizer a Simple build with candidates sends `viber:memory-writer` under the id `memory.<n>`, with its own entry in the task list (R13.2); the finalizer is sent once the log is settled.
- With no candidates the writer is not sent and the finalizer follows (R14); with `build.memory: false` neither the writer nor a log file appears (R50).
- Entries sent back go to the writer once more, under a new id, before the finalizer.
- The paths of the closing commit hold the log file (R26), whose name follows the contract "Log directory".
- A resume that finds only the log file changed since the final test run does not repeat that run (R27), and a repeated final test run does not commit the file.
- An error of the writer (R32.1), the user's stop (R32.2) and a second loss in a row (R32.3) each lead to the finalizer; a first loss sends the writer once more, and the second does not interrupt the run (R33).
- When one of these comes in the correction round, the entries saved from the first return stay and the rejected ones are skipped.
- `stop memory` stops the writer and records no problem for the supplementary phase (R34).
- A run interrupted before or in this step writes its log once, after the resume (R11); one resumed at the finalizer sends no second writer.
- An abandoned run leaves no log file, also when the file was already written before the interruption (R12).
- With the log directory ignored by git the file stays on disk, the closing commit is asked for without it, and END says that the log did not get into the commit (R37).
- A state of the old version saved at the extensions or the finalizer is completed without an error (R47.3).
- The header of `simple.ts` describes the step, its state fields and its END line (R57.4), and the tests on the order of the close are changed (R57.5).
Verify: node --test tests/skills/simple-implementor/scripts/lib/simple-run.test.ts tests/skills/simple-implementor/scripts/lib/simple-writers.test.ts tests/skills/simple-implementor/scripts/lib/simple-extensions.test.ts => all tests pass

### T13 - Report open findings and instructions of a Simple build
Delivers: END of a Simple build names every unresolved finding, each invalidated instruction and the number of findings missing from the log, and the README and the diagram describe the log of both flows.
Covers: R38, R39, R40, R41, R42, R43, R57
Files: viber/skills/simple-implementor/scripts/lib/simple-run.ts, viber/skills/simple-implementor/scripts/simple.ts, tests/skills/simple-implementor/scripts/lib/simple-run.test.ts, tests/skills/simple-implementor/scripts/lib/simple-writers.test.ts, README.md, docs/viber-flow.svg
Blocked-by: T5, T7, T8, T9, T11, T12
TDD: optional
Tests: composite
Model: opus
DoD:
- END lists each unresolved finding of the review on a line of its own, nits and `pre_existing` included, and no fixed or refuted one (R38.2).
- END lists each instruction the writer confirmed with its file, quote and proposed correction (R39.1), and `## Notes` of `outcome.md` holds the same, also when an extension had the outcome written earlier (R39.2).
- With the writer turned off (R40.1), stopped (R40.2) or lost twice (R40.3) both places list the coders' reports with the actual state of things, named as unverified; an error of the writer gives the same.
- END gives the number of findings that did not get into the log, by the limit (R41.1), by a rejection (R41.2) or with no writer (R41.3), without what R7 leaves out (R42).
- With `build.memory: false` END has no such line (R43).
- The README (R57.1) and the diagram (R57.2) show the log step before the finalizer in Full and Simple, the log directory, and what END lists; the header of `simple.ts` describes the new lines (R57.4), and the tests that asserted counts alone are changed (R57.5).
Verify: node --test tests/skills/simple-implementor/scripts/lib/simple-run.test.ts tests/skills/simple-implementor/scripts/lib/simple-writers.test.ts => all tests pass

### T14 - Prove the setup migration on a real project
Delivers: The setup scripts, run in a real repository, offer and make the migration to schema 8 and the removal of the registry file.
Covers: R49, R51, R53, R54, R57
Files: tests/skills/setup/scripts/checks-install.test.ts
Blocked-by: T5, T6
TDD: none (integration)
Tests: integration
Model: opus
DoD:
- In a repository whose `viber.yml` matches the template and that holds the registry file, `bootstrap.sh` offers `migrate`, the offered command removes the file and leaves its backup, and the next `bootstrap.sh` offers nothing to migrate (R53, R54).
- The existing test of an outdated `viber.yml` holds schema 8 and a `build.rules` key that the migration removes with its comment (R49, R51, R57.5).
Verify: node --test tests/skills/setup/scripts/checks-install.test.ts => all tests pass

### T15 - Prove the log of a Full build in a real repository
Delivers: `build.ts`, run in a real git repository, commits the log file of a completed build and copes with an ignored log directory.
Covers: R18, R26, R37
Files: tests/skills/full-implementor/scripts/build.test.ts
Blocked-by: T11
TDD: none (integration)
Tests: integration
Model: opus
DoD:
- A build closed in a repository that holds a log file of another build hands the writer the class name of that file (R18), and its closing commit in git holds the new log file (R26).
- With `.claude/memory/log/` in `.gitignore` the closing commit is made without the log file, the file is on disk, and END says that it did not get into the commit (R37).
Verify: node --test tests/skills/full-implementor/scripts/build.test.ts => all tests pass

### T16 - Prove the log of a Simple build in a real repository
Delivers: `simple.ts`, run in a real git repository, names the log file for the closing commit and leaves an ignored one out.
Covers: R26, R37
Files: tests/skills/simple-implementor/scripts/simple.test.ts
Blocked-by: T13
TDD: none (integration)
Tests: integration
Model: opus
DoD:
- The block of the closing commit names the log file, and after that commit is made END reports it with no file left uncommitted (R26).
- With `.claude/memory/log/` in `.gitignore` the block names no log file, the file is on disk, and END says that it did not get into the commit (R37).
Verify: node --test tests/skills/simple-implementor/scripts/simple.test.ts => all tests pass
