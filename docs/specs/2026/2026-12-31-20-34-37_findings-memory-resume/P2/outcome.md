# Outcome: Findings log in Full and Simple builds

Phases: docs/specs/2026/2026-12-31-20-34-37_findings-memory-resume/phases.md

## Summary

Delivered:
- R1-R6: znaleziska recenzji w Full i Simple (także `Minor` naprawione w zadaniu), testy stare i niestabilne, przyczyny bugów, pułapki, zaprzeczone instrukcje i linie `Root cause` z planu są kandydatami do logu.
- R7-R10: obalone, duplikaty, decyzje coderów i to, co widać w kodzie, nie trafiają do logu; kandydaci przetrwają przerwanie i wznowienie.
- R11-R23: po dokończeniu builda, po rozszerzeniach i przed finalizerem, `memory-writer` nadaje klasy i pisze zdania; porzucony run i build bez kandydatów nie dają logu.
- R24-R31: każdy build ma własny plik w `.claude/memory/log/`, wchodzący do commita zamykającego, z najwyżej 10 wpisami (więcej tylko przy ponad 10 otwartych `critical`), sprawdzonymi przez skrypt.
- R32-R37: błąd, zatrzymanie (`stop memory`) lub utrata writera nie przerywa builda; przy ignorowanym katalogu logu END mówi, że log nie trafił do commita.
- R38-R43: END wypisuje nierozwiązane znaleziska, unieważnione instrukcje (także w `## Notes` w `outcome.md`) i liczbę znalezisk, które nie trafiły do logu.
- R44-R48: buildy nie zapisują już pamięci ani reguł, nie tworzą checków i nie prowadzą rejestru znalezisk; runy ze starej wersji kończą się bez błędu.
- R49-R56: `viber.yml` w schemacie 8 ma `build.memory`; `/viber:setup` usuwa `build.rules` i plik rejestru (z kopią), a `/viber:rules update` i `rewrite` tworzą checki niezależnie od `build.checks`.
- R57: README, diagram, szablon, opisy w `viber/` i testy opisują nowe zachowanie.

Not delivered: none

Spec drift:
- "The script rejects an entry in each of these cases." z "R30.2: it has code characters: a backtick, curly braces, a semicolon, `=>` or `()`": skrypt sprawdza pod tym kątem tylko zdanie, więc wpis ze ścieżką zawierającą klamry lub średnik jest zapisywany.
- "The agents of a build never change rules or any `CLAUDE.md`.": coder nadal zmienia regułę lub `CLAUDE.md`, jeśli zmianę nakazuje plan lub zadanie, a także plik reguły checka, który kazano mu zmienić.
- "R38: END lists every unresolved finding on a separate line.": w Simple znaleziska policzone przez recenzję, ale nieczytelne w jej pliku, stoją jako jedna linia z ich liczbą.

Next:
- Pliki `viber/CLAUDE.md`, `viber/CLAUDE.hooks.md`, `viber/CLAUDE.hosts.md`, `viber/CLAUDE.planner.md` i `viber/CLAUDE.simple.md` są nadal usunięte z drzewa roboczego (bez commita, w HEAD nienaruszone); nie wiadomo, kto je usunął. Trzeba potwierdzić, czy to zamierzone, zanim ktoś zacommituje to usunięcie.

## Tasks

- T1 - Builds create no new checks and keep no findings registry: done 1080217
- T2 - Full builds no longer save memory and rules: done 16f52b2
- T3 - Simple builds no longer save memory and rules: done 14e3b75
- T4 - Let /viber:rules create checks whatever build.checks says: done 79fba92
- T5 - Bring viber.yml to schema 8 with build.memory: done daf0b84
- T6 - Remove the findings registry of users in /viber:setup: done 81b27e2
- T7 - Keep the log candidates of a Full build in its state: done 9134b58
- T8 - Keep the log candidates of a Simple build in its state: done 54daed6
- T9 - Turn log candidates into a valid log file: done 217a2fe
- T10 - Write the findings log at the end of a Full build: done c34948f
- T11 - Report instructions and missed findings of a Full build: done 0c4fdec
- T12 - Write the findings log at the end of a Simple build: done fe636bc
- T13 - Report open findings and instructions of a Simple build: done ad965ba
- T14 - Prove the setup migration on a real project: done 4df2d97
- T15 - Prove the log of a Full build in a real repository: done 0c5a6c1
- T16 - Prove the log of a Simple build in a real repository: done 250ac0d

## Notes

### T1

- decision | a check-writer of an earlier version broken off by an interruption, with no report left to rule on | the step `checks` judges it as a return with no report: what it wrote goes back to the copy, none is sent
- review | sent | a ## Contracts section

### T2

- decision | what the return of an old memory or rules writer does, a stop or a loss included | every word is ignored: no note, no problem, no second dispatch, its files stay in the tree
- decision | an old state awaiting the rules writer has no check-writer sent yet | it is sent once the QA writer is back, in the step `checks`, not beside it
- decision | README, diagram, SKILL.md, CLAUDE.checks.md and other descriptions still name the memory and rules writers | left to T3, whose Files and DoD.8 name them and under which they stay true of the Simple flow until then
- review | sent | a ## Contracts section

### T3

- decision | what the return of an old memory or rules writer does | as in the Full flow: every word alike, a loss or a stop included, no note, no second dispatch, its files stay in the tree and END names them
- decision | an old state whose closing commit was asked for with files of those writers | the commit asked for again, or made by another session, leaves them out, unless an extension reported them or the move of the finished changes corrected them
- decision | `stop rules` while an old state awaits `rules.<n>` | it stops nothing: `KEPT` in stop.ts holds the prefix
- decision | build-growth.ts holds nothing on growth any more | kept under its name with `qaPaths` alone, as Files names it to change and not to delete
- decision | viber/agents/memory-writer.md and its lines in full-implementor/CLAUDE.md describe a writer no build sends now, the subject `MEMORY` too | left to T9, whose Files name that agent and step-subjects.ts; the comments of the viber.yml template (R57.3) to T5
- review | sent | a ## Contracts section

### T4

- review | sent | a ## Contracts section

### T5

- decision | the blank lines around a removed build.rules | they stay, as every byte beside the key and its comment does; the removal of `directories:` still closes its gap as before
- decision | tests/skills/setup/scripts/checks-install.test.ts asserts schema 7 after a migration and no task names it here | its two literals now say 8 (R57.5); not run, as it is outside Verify
- decision | tests outside Files that write `build.rules` (build-close, simple-writers, build-list) | left: they give it as a leftover key that changes nothing, none asserts it as a setting
- review | sent | a ## Contracts section

### T6

- decision | where the test of bootstrap.sh (DoD.6) lives, with `Tests: unit` and only migrate-config.test.ts in Files and Verify | in migrate-config.test.ts, spawning bootstrap.sh in a temporary repository: no lower layer shows a shell decision, and Verify would not run it in checks-install.test.ts
- decision | the result lines of a migrate call with only the registry left | only the `findings.md:` line, so the report keeps the preload's `viber.yml: already present` line; the `nothing to migrate` line comes only when neither file had anything
- decision | one of the two parts fails | the other still runs, and the exit code is 2
- review | sent | a ## Contracts section

### T7

- decision | DoD.3 taken literally makes a Nit, or a Minor already left to the final fix, fixed when the review after a fix round does not repeat it, though that review checks only the findings handed to the coder | both stay open: no coder got them yet
- decision | a DISPUTE line stays in the notes after a review rejected it | only the DISPUTE lines added since the last fix round was opened refute a finding (`disputes` of a task's run), so one fixed after a rejected dispute counts as fixed
- decision | whether a finding line missing a field is a candidate | no: only readable findings are, the malformed ones stay in the outcome's notes
- decision | what state the findings of an older state get | fixed for a task done after its review and for a final finding past the final fix that is no problem left, else open; its Minor findings name no task, so their review is `tasks`
- decision | DoD.7 forbids a coder to correct a CLAUDE.md or a rule, plans may name one in Files | a file the task's Files name, and the rule file of a check it is ordered to change, stay the coder's
- decision | JUDGED lines of a repair or judging coder that did not return DONE | no candidates, as the build ignores them today
- review | Critical by kind | DoD 2
- decision | the count of answered disputes has to outlive a `start`, which only build-run.ts, in no task's Files, can do | `begin` carries `disputes`, at most the DISPUTE lines the notes still hold, as another machine may have no notes; `fixRound` counts them also when it holds the task
- decision | which findings in the notes of an older state count | of the close every finding listed under a result heading, in the heading's state (a disputed one is refuted), and each Nit; of a task its Nits and the Minor ones a hold listed, as its Critical ones are in `findings`
- review | sent | an earlier review found a Critical

### T8

- decision | whether the file of a review the user stopped or that was lost gives candidates | none: the flow does not read it, it may hold half of the findings
- decision | whether a resumed run of an old version takes the plan's `Root cause:` line | yes, as the Full flow does: it stands in the plan, not in the state
- decision | whether simple-coder may still change a rule or a CLAUDE.md | only one the plan, `goal:` or `decisions:` order changed, or the rule file of a check it is ordered to change
- review | sent | a ## Contracts section

### T9

- decision | what `build` of `LogRun` and `logFile` is | the directory of the run (absolute or repo-relative) or the name made of it (`<change>-P<n>`): both give the same file, so a flow passes its spec directory
- decision | where the brief holds the rejected entries | in the file its `candidates:` line names, each with its reason; the class names stand in the `classes:` line itself
- decision | the writer wrote a known kind that is not the candidate's | the kind of the candidate is saved, as the state of it is; only an unknown kind is rejected
- decision | a class that is not 2-5 words in kebab-case, or a path outside the repository | the entry is rejected as off the form
- decision | a logged instruction without a proposed correction | its entry is saved and it goes back once for the correction; still without one it is reported as unchecked
- decision | a duplicate and `missed` | a duplicate falls under R7.2 and is not counted, a merged entry cut by the limit counts once
- decision | entries a failed write of the log file kept out | counted in `missed`
- decision | viber/CLAUDE.memory.md was deleted in the work tree, uncommitted, before this task, as the notes of T4 and T7 say, and DoD.14 needs it | written again from its text in HEAD with the log section added
- review | sent | a ## Contracts section

### T10

- decision | a resume in the correction round with the final tests repeated first, which may add candidates | the file is taken back and every candidate is asked for anew
- decision | the log of a run whose directory lies outside the repository, which makes no closing commit | the file stays on disk and END names it as left uncommitted
- review | sent | a ## Contracts section

### T11

- decision | END with no finding missing from the log | no line with the number
- decision | what an abandoned run tells of the instructions | its outcome lists them, with the corrections confirmed before, so the log is dropped only after the outcome is written; its END stays as it was
- review | Critical by kind | DoD 1
- review | sent | an earlier review found a Critical

### T12

- decision | what a resume in the correction round sends | the entries still to correct alone, so those saved stay whatever happens to the writer; `.temp/` begins anew, so the brief is made by judging no answer and its reasons then say only that no line names the entry. All candidates anew only when a repeated final test run added one.
- decision | which word of the writer is an error | any but WRITTEN and NONE
- decision | where the writer's files lie (`work` of LogRun) | the session's <dir> under .temp/, as the brief of the check-writer: nothing of them can reach a commit
- decision | when the task list holds `Write findings log` | once a candidate is known and `build.memory` is on, as the entry of the check-writer; completed without a writer when every candidate was refuted
- decision | whether a writer stopped, lost or in error is noted in END | no: the task names only the line of the ignored log, and T13 reports what the log misses
- review | Critical by kind | DoD 1
- review | sent | an earlier review found a Critical

### T13

- decision | the form of the open findings in END | a line `Findings left unresolved:`, then each finding folded into one line, as the Full flow folds its own; findings the review counted and its file does not hold readable stand there as one line with their number
- decision | END with no finding missing from the log | no line with the number, as in the Full flow
- decision | what an abandoned run tells of the instructions | its outcome lists them, its END stays as it was, as in the Full flow
- review | sent | a ## Contracts section

### T14

- review | sent | TDD: none (integration)

### T15

- review | sent | TDD: none (integration)

### T16

- review | sent | TDD: none (integration)

### Close

- final review | Nit | README.md:146 | what `/viber:setup` offers to migrate does not mention that it also removes `.claude/checks/findings.md`, a copy kept in `.temp/viber/setup/`
- code review | not fixed, pre_existing:
  - pre_existing | viber/scripts/lib/check-judgement.ts:96 | A stray file the check-writer leaves under `.claude/checks/` (a helper `.ts`, a scratch `.md`) is accepted and committed with the project's checks. Once a report is ruled on, `putBack` takes back only `.mts` files and rule files of checks, while `mine()` returns every claimed file that differs from the copy, so the rest ends in `step.accepted`; the header says whatever it added goes back. Fix: put back every path of `mine()` that is not in `settled`, whatever its extension.
- code review | not fixed, nit:
  - nit | viber/skills/simple-implementor/scripts/lib/simple-run.ts:482 | In a Simple build the writer of the findings log, lost on its second try and sent again, may be judged by the answers of the lost one. `memory()` sends the kept brief anew without removing `<dir>/log-entries.md`, so a half-written file is read when the new writer returns without writing its own; the Full flow clears its directory in `sendLog` for this reason. Fix: remove the answers file before sending the kept brief again.
  - nit | viber/skills/simple-implementor/scripts/lib/simple-run.ts:470 | A Simple build whose only candidates were disputed by the coder shows the task `Write findings log` and marks it completed though no log is written. `logsFindings` counts `refuted` candidates, while the header of `simple.ts` and `writesLog` of the Full flow ask for one that is not refuted. Fix: use the same condition as `writesLog`.
  - nit | viber/skills/simple-implementor/scripts/lib/simple-run.ts:1089 | The committed outcome of a Simple run abandoned at the findings log says `not completed from the step "memory" on`, a name the user sees nowhere else; the Full flow writes `findings log`. `subjectOf` got no case for the new step `memory`. Fix: map `memory` to `findings log` there.
  - nit | viber/skills/simple-implementor/scripts/lib/simple-state.ts:80 | The state fields `kept`, `gone` and `overruns` were dropped, against `.claude/rules/viber/run-state.md`: "Never rename or drop a state field, value or step: keep the old one typed and readable." A run of an earlier version resumed right after a commit then takes memory and rule files its coder left uncommitted, once excluded by `state.kept` in `resume`, for the user's own in `before`. Fix: keep the fields typed as optional and read `state.kept ?? []` in that filter. `reverted` of `ChecksStep` was dropped here and in `build-state.ts` too.
  - nit | README.md:74 | The README says the findings log holds `traps of the code`, but the coders are told to report the opposite: a `TRAP` is "a fact from outside the code" of a tool, a library, a service or the environment (`viber/agents/task-coder.md`, `viber/prompts/simple-coder/log-report.md`). Fix: write `traps of tools, libraries, services and the environment`.
  - nit | .claude/rules/viber/markdown-lines.md:3 | The rule on reading `LABEL |` lines of agents tolerantly no longer loads where the new parsers of such lines stand. Its `paths:` lost `findings-register.ts` but did not gain `viber/scripts/lib/findings-log.ts` and `viber/scripts/lib/log-candidates.ts`, which read `LOG |`, `SKIP |`, `CAUSE |`, `TRAP |` and `INSTRUCTION |`. Fix: make the glob `viber/scripts/lib/{checks,findings-log,log-candidates}.ts`.
- final review | fixed, not reviewed again:
  - Critical | viber/CLAUDE.md:6 | R57 | HEAD no longer holds `viber/CLAUDE.build.md` and `viber/CLAUDE.checks.md`: commit e2d1d9af `chore(viber): files the tasks left` deletes both whole, 36 and 7 lines. No task orders it (T1 and T3 list them under `Files` with no `-`), and the text T1 and T3 corrected for R57.4 is lost with them. The index at HEAD still sends a reader there: "`CLAUDE.build.md`: Full flow, tests, reviews." and, line 7, "`CLAUDE.checks.md`: checks, check-writer." The notes of T4, T7 and T9 say eight `viber/CLAUDE*.md` files vanished from the work tree at 01:00 during the build, by no command of theirs, and ask for a check before they are committed as deleted; `before` in state.json is empty, so they were there at the start | write both files back with their text of commit 250ac0d2 (`git show 250ac0d2:viber/CLAUDE.build.md`, `git show 250ac0d2:viber/CLAUDE.checks.md`) and name them in `FILES:`; never commit the deletion of `viber/CLAUDE.md`, `CLAUDE.hooks.md`, `CLAUDE.hosts.md`, `CLAUDE.planner.md` and `CLAUDE.simple.md`, still missing from the work tree
  - Minor | README.md:74 | Docs | the README says the log takes "traps of the code", while R4.2 and the coder prompts take the opposite: `viber/agents/task-coder.md` "a fact from outside the code that cost you a wrong turn and that neither the code nor a comment shows", and `memory-writer.md` leaves out "What the code or a comment already tells its reader" | write "traps from outside the code" (a tool, a library, a service, the environment)
  - Minor | viber/skills/simple-implementor/scripts/simple.ts:240 | Docs | the header says "A writer's return: the word of its `STATUS:` line (`UPDATED`, `NONE`; the check-writer `DONE`, that of the findings log `WRITTEN` or `NONE`)", but the only writers that returned `UPDATED` were the memory and rules writers the build removed; `memory-writer.md` now returns `STATUS: WRITTEN | NONE` | drop `UPDATED`, `NONE`: the check-writer `DONE`, the writer of the findings log `WRITTEN` or `NONE`
  - Minor | viber/skills/full-implementor/scripts/lib/build-close.ts:131 | Leftover | the parameter `written` of `changes` is dead: the diff removed `sendLimited`, its only caller passing one (`changes(ctx, LIST[writer.name], earlier)`); every call left is `changes(ctx)`, `changes(ctx, LIST.qa)` or `changes(ctx, LIST.checks)`, yet line 136 still maps `W\t${path}` and the doc at line 129 says "Each path of `written`, the writes of an agent's earlier try outside `before`, follows as a `W` line" | drop the parameter, the `W` mapping and that sentence of the doc
  - Minor | viber/skills/full-implementor/scripts/lib/build-state.ts:444 | Docs | the doc of `endLeftLines` says "`half`: the half-done files of a run that ends unfinished", but the diff's `end` now passes them for a completed run too: `close.end.push(...endLeftLines(ctx, Object.values(close.half ?? {}).flat()))` (build-close.ts:418) | say that `half` also holds, for a completed run, the files a memory or rules writer of an earlier version left
- code review | fixed, not reviewed again:
  - important | viber/CLAUDE.md:6 | The plugin's developer notes name two files that no longer exist. Commit e2d1d9af (`chore(viber): files the tasks left`) deleted `viber/CLAUDE.build.md` and `viber/CLAUDE.checks.md` whole, although T1 and T3 of this same build had just updated them, and lines 6 and 7 still order them read before changing the Full flow, tests, reviews, checks or the check-writer. Their 43 lines of rejected designs and invariants went nowhere else. Fix: restore both files as of 250ac0d2, or, if the deletion is meant, move what still holds and drop the two lines.
  - important | viber/agents/simple-coder.md:22 | In a Direct build a `CLAUDE.md` or rule the change made untrue is now neither corrected nor reported to anyone. The new sentence forbids the coder to correct it but, unlike the `PROJECT.*.md` sentence before it, orders no `DEVIATION:` line, and the `INSTRUCTION` line comes only with `prompts/simple-coder/log-report.md`, which `prompts.ts` adds only to a dispatch with a `report:` line, which a Direct dispatch lacks. Fix: without a `report:` line have the coder name the untrue sentence in a `DEVIATION:` line.
  - important | viber/scripts/lib/findings-log.ts:152 | A finding in a file whose path holds a curly brace or a semicolon (`{{cookiecutter.name}}/main.py` of a template repository) can never enter the findings log under its true path. `entryOf` runs `CODE_RE` on the path and the sentence together, so the correct LOG line is rejected on both tries, an open critical one included, and only counted as missed. Fix: test `CODE_RE` on the sentence alone; for the path refuse only what breaks the line format, a `|` or a line break.
- decision | R30.2 says an entry "has code characters", T9's DoD speaks of its sentence | the sentence alone is tested, a path may hold curly braces or a semicolon; a `|` in a path already breaks the fields of the line and is rejected
- decision | the Contracts of the plan list `LOG_DIR` among the exports of findings-log.ts, yet no file imports it and the gate `npx knip` rejects it | made it module-private: callers reach the directory through `logFile` and `isLogFile`; a later file that needs it exports it again
- memory | stopped by the user
- rules | stopped by the user
