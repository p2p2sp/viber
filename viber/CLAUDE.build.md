# Full flow, tests, QA, e2e: change together

A rule named below as standing in `task-coder`, `simple-coder`, `task-reviewer`, `final-reviewer`, `final-tester`, `check-writer`, `plan-writer` or `full-plan-reviewer` stands in the agent or in its parts, `prompts/<agent>/` and `prompts/shared/`.

`header` is that of `build.ts`, `skill` the full-implementor's, `lib` files are its own.

## Build lines

- Block format, body labels, return words: header, skill, the agents.
- Review line `- Critical | <place> | <kind> | <what> | <fix>`, `- Minor | <place> | <Docs or Leftover> | <what> | <fix>`, `- Nit | <place> | <what>`: `task-reviewer`, `final-reviewer`, `final-tester`, `task-coder`, `build-findings.ts`, header.
- Final review step: `final-reviewer` and `code-review` start in one printout, the step goes on after the last return, one `final-fix` coder gets the findings of both: `build-close.ts`, header, skill.
- Three levels. `Critical` goes back to the task's coder at once. `Minor`, a flaw with no effect on behaviour: beside a `Critical` in the task's fix round, alone it waits in `state.minor` for the `final-fix` coder, never in the register; a round of fix, review and tests for one comment line costs more than it proves. `Nit` is fixed by nobody, only reported. `task-reviewer`, `final-reviewer`, `verify.md` of `task-reviewer`, `fix.md` of `task-coder`, `finalizer`, `reviewBack` (`build-tasks.ts`), `build-close.ts`, `closing` lines (`build-state.ts`), header, README.
- END lists all a run leaves (`leftLines`), the nits and `pre_existing` ones read back from the outcome notes by their form (`reportedOnly`, `build-close.ts`): header, README.
- `proven: T<n>, T<m>` in the brief of `final-reviewer`, the tasks the proof skipped, and `notes: <work>/notes`, neither line without one; for them alone it checks that each paired test proves its `DoD` clause, leftovers, `Out of scope`, `Must not change`, `Decisions` and test quality: `provenLines` (`build-close.ts`), `final-reviewer`, header.
- Outcome lines of that step, the findings indented under each: `- final review | <result>:` and `- code review | <result>:` once the `final-fix` coder returned (`fixed, not reviewed again`, `not fixed, stopped by the user`, `not fixed, the coder returned <word>`, `not fixed, disputed by the coder`, `not fixed, left by the coder`, with a `- dispute |` or `- unfixed |` line for each `DISPUTE |` or `UNFIXED |` line of the coder), `- code review | not fixed, pre_existing:` and `not fixed, nit:`: `build-close.ts`, `simple-run.ts`, `reviewNotes` (`simple-review.ts`), headers of `build.ts` and `simple.ts`.
- `UNFIXED | <place> | <reason>`, `DISPUTE | <place> | <proof>`, matched to findings by place: `task-coder` (`notes:`), `simple-coder` (`report:`), `fixResults` (`simple-report.ts`), `build-close.ts`, `simple-run.ts`, both headers. A finding neither names counts as fixed, as do all of one place with fewer `DISPUTE` lines than findings.
- `SKILL: code-review | id: <id>` with one line of arguments, level first, then `REVIEW_KINDS` (`simple-review.ts`), never the plan, the spec or the mockup; returns `FOUND "<findings> <important>"` or `LOST`: `build-close.ts`, `printed` (`scripts/lib/build-call.ts`), header, skill (words as in the Simple skill).
- Review file of `code-review`, `- <severity> | <path>:<line> or - | <problem>`, shared with the Simple flow: `simple-review.ts` (`REVIEW_FORMAT`, `reviewFindings`), `build-close.ts`, `task-coder` (only `important` in `fix:`), header.
- `spec:` in the bodies and briefs of the close: `<work>/plan.md`, the same file as `plan:`; for a plan with a `Spec:` line its `spec.md` (`ctx.spec`, `build-run.ts`). Kept as a label because extensions in users' repositories read it. `end` leaves the plan as `plan.md` beside `intent.md`: `build-close.ts`, header, the close agents, `memory-editor`, extension template.
- A false `Assumed` fact, `DECISION | assumed: <fact> | <what was built>`: `task-coder`, `task-reviewer`, `final-reviewer`.
- `DECISION |`: `task-coder`, `memory-writer`, `decisionsOf` (`build-state.ts`), header.
- `JUDGED |` and its kinds `old`, `parallel`, `unstable`: `task-coder`, `simple-coder`, direct-implementor skill, `build-close.ts`, `build-state.ts`, `simple-report.ts`, headers of `build.ts` and `simple.ts`.
- Pair `DoD.<k> -> <test name>` in `notes/T<n>.md`, one line a test, the name exactly as in the test file and the log: `task-coder`, `pairsIn` (`build-tasks.ts`), header.
- The proof that skips `task-reviewer`: a pair for every clause, each name whole in a changed file of the task and reported failed, never passed, in the red log (`build-proof.ts`: an unknown runner's lines are no proof), that log ending in `exit=` other than 0, the last `Verify` log in `exit=0`, `Verify` declaring `=> all tests pass` (`plan-template.md`). Its exceptions: `UI:`, `Hard:`, `## Mockup`, `## Contracts`, `Tests: integration`, `TDD: none (refactor | shape | integration)`, an earlier `Critical` of its review. `missingProof`, `exceptionOf` (`build-tasks.ts`), `task-coder`, `task-reviewer`, header, README.
- `Verify` logs `blocked/T<n>.md.<k>.log`, the highest `<k>` the last, removed on each dispatch of the coder: `task-coder`, `build-tasks.ts`, header.
- Outcome lines of that decision, one a task, none for `no-runtime`: `- review | skipped, proven`, `- review | sent | <the exception or the missing proof>`: `settleReview` (`build-tasks.ts`), header, `docs/review-data.md`.
- `T<n>.md.red.log`: `build-tasks.ts`, header, `tdd.md`, `task-coder`.
- `ran:`, the coder's last passing `Verify` log, read by the reviewer of an integration task: `ranLine` (`build-tasks.ts`), `prompts.ts`, `verify-log.md`, header.
- Mark `~` of `Files`, label `shared:`: a file two tasks both mark is no edge between them, they change it at once. `fileEntries`, `addedFiles`, `sharedFiles`, `orderOf` (`plan-order.ts`), `plan-check.ts`, `sharedPaths`, `treeCheck` (`build-tasks.ts`), `prompts.ts`, `shared-files.md` of both agents, `plan-writer`, `full-plan-reviewer`, `task-coder`, template, headers of `plan.ts` and `build.ts`, README. Lines gone from such a file: `lostLines`, note `- lines gone |` (`build-tasks.ts`), header. It judges the result, so a change made by a script is seen, which the hook's note (`write-record.ts`) misses; it sees no line lost before its task was committed, and none in a file git holds as binary. The note names no culprit: any coder at work may have taken the lines out, and the record misses a script's change. Rejected: checking once no other task holds the file, as the first commit takes the loss into HEAD. Rejected: globs in `viber.yml`, no user knows them before the plan. The commit takes the file whole, lines of another task included: accepted for lists each task only adds to.
- A coder's changes under `.claude/checks/` go back to HEAD on its return, only those the session record or its `FILES:` names (the user may write a check meanwhile), bar a file of `before` or a literal `Files` path of any task: `scripts/lib/checks.ts` (exempt test, notes, END sentences), `build-tasks.ts`, `build-close.ts`, header.
- `OUTDATED | <check id> | <reason>`, a check the ordered change breaks on purpose: written by `task-coder`; read, matched to a violation's test name and worded for END and the outcome by `scripts/lib/checks.ts`; kept by `keepOutdated` (`build-state.ts`) for `build-tasks.ts` and `build-close.ts`; header.
- The instruction to a held coder, fix the code or report the check as `OUTDATED`: `HOLD_INSTRUCTION` (`hooks/scripts/lib/check-gate.ts`), section `Checks` of `task-coder`, `simple-coder`, `hooks.json`, README. It names no place for the line: each coder has its own. The hook reads `STATUS: DONE` from the return.
- `outdated:`, `spec:`, `changes:` in the brief of the check-writer, its note lines `ruled: <id> | corrected | known: <n> | <reason>`, `| removed |`, `| kept |` and its `FILES:` line: `check-writer`, `rulingsIn`, `outdatedNotes`, `keptSentences` (`scripts/lib/checks.ts`), `build-close.ts`, header.
- `findings:`, `register:`, `build:` in the same brief and the note line `class: <class> | <file>`: `check-writer`, `build-close.ts`, `classesIn` (`scripts/lib/findings-register.ts`), header. The findings come from the `- Critical |` lines of `task-reviewer` and `final-reviewer` and from `code-review` (all but `nit`, as `- <severity> | <file> | <problem>`), kept by `keepFindings` (`build-state.ts`): the reports are gone at the close of a resumed run.
- Register `.claude/checks/findings.md`, line `- <class> | <file> | <date> | <build>`: `findings-register.ts`, `check-writer`, header, README. The script alone writes it.
- A class with a line of another build recurs: note line `recurring: <class> | written | <id> | known: <n>`, `| covered | <id>`, `| refused | <reason>`, at most 2 new checks a build, the line leaves once the check stands after the run of the checks: `check-writer`, `recurrencesIn`, `withoutClasses`, `MAX_NEW_CHECKS` (`findings-register.ts`), `checksEvent` (`build-close.ts`), header, README.
- The check-writer starts on the last return of the rules writer, never beside it: both write `.claude/rules/viber/`. Its own return waits (`close.checks.back`) for the memory and QA writers: the script runs the runner on it, which must see no other writer at work. A check red without its work too (`failingWithout`, `scripts/lib/checks.ts`) is not its fault: else an old violation, or one a writer beside it made, would undo every correction. Rejected: the red checks taken before it starts, the writers beside it still change files then.
- Its changes are undone from a copy under `.temp/viber/<name>/`, not from HEAD: HEAD lacks the user's uncommitted checks.
- The rule file of a check it settles, `.claude/rules/viber/check-<id>.md`, is claimed, put back, undone and committed with the check, and a mismatch `check <id> fails: <what>` is red like a failing check: `check-writer`, `mismatches`, `checkIdOf`, `saveChecks` (`scripts/lib/checks.ts`), `Runner` (`ports.ts`), its adapter and `fakeRunner`, `checksEvent` (`build-close.ts`), header, README. Its shape is listed in `CLAUDE.memory.md`.
- Whether a failure is old is the coder's judgement, not a proof: "in doubt it is new" is the only guard, keep it.

## Supplementary phase

- `### P<n> - Fix what the builds left unresolved`, line `- <kind> | <detail> | from <P dir>`, its kinds: `scripts/lib/unresolved-phase.ts`, `unresolved` of `build-close.ts` and of `simple-run.ts`, headers of `build.ts` and `simple.ts`, `intent/references/next-phase.md`, README.
- Found by title, never by number: the full-planner's split renumbers phases.
- The run's phase is marked built first, then the problems are appended: else the build of a supplementary phase would add to the phase it just built.
- `Nit` and `pre_existing` never open it, they only join one that is there or opened by another problem (`isReportedOnly`; Full flow only): a review always finds something, the change would never end. Never in it: disputed findings, judged failures.

## Final test run

- Its scope sentence ("the full suite is left to CI"): `scripts/lib/final-test-run.ts`, `plan-writer`, `full-plan-reviewer`, `task-coder`, `task-reviewer`, `intent/references/parts.md`.
- `TEST_RUN_GOAL`, `FIX_RUN_GOAL` (also the Direct final coder with `findings:`): copied literally in the header of `simple.ts`; what the run is: `prompts/simple-coder/final.md`, `run-checks.md`.
- With the runner installed it also runs all checks, on the whole repository, whatever `build.checks` says: `CHECKS_COMMAND` (`final-test-run.ts`), `build-close.ts`, `final-tester`, `simple-coder`, `viber-checks-action.yml`.
- The test name of a violation, `check <id> in <path>`: `final-tester`, `simple-coder`, `isOutdated` (`scripts/lib/checks.ts`), header. Per file, so judging one old does not hide a new one elsewhere.
- Lint: the command of item 7 of `claude-md-root.md`, read by the agent from the root, so no script adds it to `commands:`. Its rule, and the name `lint <rule> in <path>`: `final-tester`, `task-coder`, `simple-coder`, headers of `build.ts` and `simple.ts`. No `:` in any test name, `final-tester` writes each as `-`: `build-close.ts` cuts the name there.
- Labels `report:`, `commands:` (`run:`, `expect:` lines), `changes:`: `final-tester`, `build-close.ts`, header.
- `UNKNOWN`: `final-tester`, `build-close.ts`, `build-state.ts`, header. It is no `FAIL`: a coder cannot repair a run nobody could read.
- `- Not started |`, a `test` problem of the supplementary phase: `final-tester`, `build-close.ts`, `build-state.ts`, header; when it applies: `test-run.md`.
- `test-run.md` stands in the prompts of `final-tester`, `task-reviewer`, `task-coder`, `simple-coder`: a new agent that runs tests gets it there.

## QA and e2e

- `qa-writer` labels, `VERDICT: WRITTEN | NONE`, `qa.md`, `qa.e2e.md`, marker `<!-- viber:qa <path> -->`: the agent, `build-close.ts`, header, skill. The skill adds `language:`, no script does.
- Handoff grammar: `references/qa-format.md`, `e2e-run.ts`.
- `e2e` script lines, brief labels, `GREEN`, `RED`, `VERDICT: PASS | BLOCKED | FAIL`: header of `e2e.ts`, `e2e-run.ts`, the e2e skill, `e2e-writer`.

## Mockup

- `prototype.html`, one a change, beside its phase directories, never copied into one: `mockupFileOf` (`scripts/lib/phase-dir.ts`), `plan-run.ts`, header of `plan.ts`, `build-state.ts`, `build-run.ts`, `build-close.ts`, header of `build.ts`, `spec-paths.sh`, intent skill, `plan-writer`, `lens-code.md`, template, `full-plan-reviewer`, `build-cut.ts`, `simple-run.ts`, header of `simple.ts`, simple-planner skill, `intent/references/next-phase.md`.
- The words of a stop and the ids they mean: `scripts/lib/stop.ts`, both implementor skills.
- What binds (`structure, order, texts, states, interactions, layout, proportions and visual hierarchy`), `viber:notes` with `Keep:` and `Free:`: `prototype-writer`, `task-coder`, `simple-coder`, `task-reviewer`, `simple-run.ts`, header of `simple.ts`; the list also `plan-writer`.
- Label `notes:` on `settle`, its labels `Goal:`, `Decided:`, `Keep:`, `Free:`: `ui-prototype` skill, `prototype-writer`.
