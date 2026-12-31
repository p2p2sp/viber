# Outcome: Resume interrupted builds in Full and Simple

Phases: docs/specs/2026/2026-12-31-20-34-37_findings-memory-resume/phases.md

## Summary

Delivered: Przerwany build w Full i Simple można wznowić albo porzucić; wszystkie 20 zadań jest gotowych, testy: PASS.
- R1, R2, R4: „stop” bez nazwy kroku, zatrzymane lub nieukończone po dwóch próbach zadanie albo etap oraz agent utracony dwa razy z rzędu przerywają run; „stop” z nazwą kroku końcowego pomija tylko ten krok.
- R3: w Full przed przerwaniem budowane są wszystkie zadania niezależne od nieukończonego.
- R5, R7, R16: przerwany run zostaje otwarty, bez finalizacji; połowiczna praca zostaje w drzewie, a run wypisuje powód, stan zadań oraz polecenia wznowienia i porzucenia.
- R6, R12: utrata agenta nie zużywa próby, a wznowienie daje nieukończonym zadaniom i etapom dwie nowe.
- R8, R9, R10, R11: wznowienie nie powtarza gotowej pracy, nowy coder dostaje listę połowicznych plików, a pliki użytkownika spoza planu nie trafiają do commitów.
- R13, R14, R15: Simple trzyma stan i kopię planu w `work/` i commituje je z etapami, więc run można wznowić w nowej sesji i na innym komputerze.
- R17, R18: `abandon` kończy run bez agentów; kod zostaje, a faza jest niezbudowana.
- R19, R20: przerwana naprawa jest kończona w tej samej rundzie, a pliki ukończonych zadań trafiają do commita.
- R21, R22: przy uszkodzonym lub brakującym `state.json` run odtwarza gotowe zadania i etapy z commitów; `start` odmawia, gdy na branchu brakuje commitów.
- R23: `/viber:intent` na otwartym runie odmawia od razu i podaje polecenie wznowienia.
- R24: README i pozostałe opisy opisują nowe zachowanie.
- R25, R26: run przerwany w krokach końcowych wraca do przerwanego kroku, a po zmianie kodu najpierw powtarza końcowe testy.

Not delivered: none

Spec drift:
- „A coder's half-done work stays in the working tree, uncommitted, when the run is interrupted.” (R7): plik, którego commit ukończonego zadania lub etapu nie zabrał, a który zmienił też coder nieukończonego, jest przed przerwaniem commitowany w całości.
- „When commits of the run are missing on the branch, `start` refuses and gives the reason.” (R22): w Simple brak commita końcowych testów lub poprawki znalezisk nie powoduje odmowy; wznowienie traktuje to jako zmianę kodu i powtarza końcowe testy.
- „A run interrupted during the final steps resumes at the interrupted final step and does not repeat a final step completed before the interruption, except as R26 says.” (R25): w Simple stan kroków końcowych jest commitowany tylko z końcowymi testami i poprawką, więc na innym komputerze run rusza od tego miejsca i może powtórzyć późniejsze, już ukończone kroki.
- „`/viber:intent` on an open run refuses at once and gives the command that resumes the run.” (R23): gdy `work/` nie ma `plan.md` albo plan nie ma nagłówka zadania ani etapu, odmowa nie podaje polecenia.

Next: nothing

## Tasks

- T1 - Interrupt a Full run on a stop that names no step: done 6b65fd5
- T2 - Interrupt a Full run once its independent tasks are built: done 760426f
- T3 - Send a lost agent of a Full run again without an attempt: done f57102d
- T4 - Resume the uncompleted tasks of a Full run: done 42f6484
- T5 - Resume a Full run at its interrupted final step: done 2d02e71
- T6 - Finish an interrupted repair of a Full run: done 717f6c0
- T7 - Recover a Full run from its commits on the branch: done 03edb47
- T8 - Abandon an interrupted Full run: done 5941444
- T9 - Keep the state of a Simple run in its work directory: done 35e16a3
- T10 - Interrupt a Simple run on a stop or an uncompleted stage: done cd1c94c
- T11 - Send a lost agent of a Simple run again without an attempt: done 7c7ddee
- T12 - Resume the stages of a Simple run from its work directory: done 7fbd938
- T13 - Resume a Simple run at its interrupted final step: done 6f8a607
- T14 - Recover a Simple run from its commits on the branch: done 5b3bbc1
- T15 - Abandon an interrupted Simple run: done 8f9ccaa
- T16 - Refuse an interview on an open run at once: done b2ee3c9
- T17 - Prove the recovery reads against a real git repository: done 920e2d9
- T18 - Prove a Full run resumes and is abandoned in a real clone: done f6a331a
- T19 - Prove a Simple run resumes and is abandoned in a real clone: done 4d2975d
- T20 - Prove the open-run refusal through spec-paths.sh: done f0ed75b

## Notes

### T1

- decision | a task in review when the whole run is stopped | held with `review stopped by the user`, not committed `unreviewed` as after a stop by name: a resume goes on with it
- decision | a return other than STOPPED (a DONE that crossed the stop) in an interrupted run | counts as STOPPED: acting on it would commit or dispatch
- decision | the files a stopped writer of the close changed | left in the tree, not restored to HEAD as after a stop by name: the resumed step takes them up
- review | sent | a ## Contracts section

### T2

- decision | a file the session record holds that no coder reported, written while a completed and an uncompleted task were both at work | counts as half-done and stays in the tree, unless the completed task was done with no other in flight: the record names no writer and a stopped coder returns no FILES
- decision | a path in conflict that an uncompleted task changed too | committed whole: commits go per file
- decision | an interruption during the close | commits nothing: the tasks' files were committed on entering it, what is left is the half-done work of a step
- decision | `close.partial` and the end of a run with a held task | kept readable, never set any more: a state an earlier version saved in its finalizer still closes
- review | Critical by kind | DoD 2
- decision | a file the session record holds that no coder reported, written while two coders were at work | the coder that returns DONE is asked for it once, also when the other was stopped before; one it leaves out counts as the half-done work of the uncompleted task and stays in the tree. With no other coder at work it is the returning task's, kept in `untaken` before the next dispatch
- review | Critical by kind | DoD 2
- decision | a recorded file in the `Files` of a task still at work or in review that the returning coder does not name | taken as that other task's, not asked: `busy:` keeps every other coder off it, and asking would cost a round on each parallel return. Only a glob match of both tasks is asked
- review | sent | an earlier review found a Critical

### T3

- decision | a `LOST` return whose report file holds findings | counted as a loss, the file is not read: it may be half-written
- decision | an agent of a joint step lost twice while others of the step are at work | the run is interrupted at once: the call prints `STOP` with the ids still awaited, as `stop ""` does, `END` follows the last of them
- decision | the model of a coder sent again after a loss | opus at high effort, as every later coder of a task
- decision | the repair round of a test-fix coder lost twice | given back: a resume enters the tests again, which open the round anew
- decision | a count of losses over a resume | starts anew, for a task and for the close
- review | sent | the red log does not show the test of DoD.3 failing

### T4

- decision | a run whose session died with no END, resumed by `start` | counts as interrupted: the half-done files of the tasks at work are read from its session record before `beginRecord` closes it, and saved first
- decision | a half-done file two tasks may have left | named to both, their coders never at work at once: the first commit takes it whole, the later coder is not told a file that no longer differs from HEAD
- decision | a file of `before` an interrupted coder wrote | named and committed only when the task's literal `Files` hold it, as before; any other is the user's
- decision | which coders of a resumed task get `half-done:` | each until one returns `DONE`; a fix round has its `fix:` file instead
- decision | viber/agents/task-coder.md in `Files` | not changed: `half-done:` is explained by the part prompts/task-coder/half-done.md alone, as `shared:` is
- review | Critical by kind | DoD 1
- review | sent | an earlier review found a Critical

### T5

- decision | an interrupted agent's result that comes in after the stop | it counts as not returned, its agent is sent again
- decision | the interrupted step when a coder of the final review or of the final test run was at work | that coder is sent again with its findings; the reviews and, with no change, the tester are not repeated
- decision | whether a half-done repair of the final test run is a change of the code | yes, it is an uncommitted edit after the run: the tester goes first, and a half-done repair that passes is committed
- decision | whether a commit of an extension after the test run is a change of the code | yes, unless it holds only files of the run, memory, rules or checks: the tester runs once more
- decision | the writers' own files | any memory file below the root, .claude/rules/viber/ and .claude/checks/, whoever changed them: a user's edit there is not told apart
- decision | a state saved before `close.tested` | what the test run saw is unknown: no tester is sent
- Nit | viber/skills/full-implementor/scripts/lib/build-close.ts:920 | the comment "A file of then committed as it stood is no change" is hard to read
- review | Critical by kind | DoD 1
- review | sent | an earlier review found a Critical

### T6

- decision | the code changed by the user during the interruption of a repair | the repair coder still goes first on the same failures; the tester runs after it anyway
- decision | a state with a repair coder at work and no `close.failing` (an older version) | the failures are unknown: the tester runs again, and a half-done repair it finds good is committed without a repair coder
- decision | a file of `before` a fix coder wrote and did not report, with no interruption | not committed, as before: only the half-done files of an interrupted one are covered
- review | Critical by kind | DoD 1
- review | sent | an earlier review found a Critical

### T7

- decision | which commits are of this run | those that changed its own work/state.json, back to the one that removed work/plan.md too, with the base of the newest; a run directory outside the repository has none, so nothing of it is recovered
- decision | a task done with `no-change`, which has no commit | completed when the newest committed state says so: that state is of this run, and building it again repeats a completed task (R11)
- decision | a task the newest state calls done, with neither a commit nor `no-change` | built anew
- decision | ids the lost state issued after its last commit, unknown on another machine | numbering goes on above the time of the start in milliseconds (`issued` in state.json, `close.seq`), so ids after a recovery have 13 digits
- decision | the half-done files of a coder at work when the state was lost | a task whose turn had come, with dirty literal `Files` or files the session record holds since its coder, counts as left at work: its next coder gets them as `half-done:`
- decision | a recovered state that records commits not on the branch | refused as one with its state file is (R22); a rebased task commit is found by its subject and is no missing one
- decision | how the user hears what was recovered | a `SAY:` line before the blocks; full-implementor/SKILL.md said to wait after a `SAY:`, now it sends the blocks below it. simple-implementor/SKILL.md still says to wait: T14 needs the same
- decision | an event other than `start` on an unreadable state file | still exit 2, its line now names `start` as the way to recover
- review | sent | a Hard: line
- Nit | viber/skills/full-implementor/scripts/build.ts:243 | "of a commit that changed <work>/state.json alone" can be read as a commit that changed nothing else; it means only commits that changed that file count
- Nit | viber/skills/full-implementor/scripts/build.ts:1078 | the exit list does not name the `start` refused with "nor the commits of the run in git to recover it from" (git history unreadable)

### T8

- decision | abandoning a run whose commits are not on the branch, which `start` refuses | it goes through and names them in the outcome and END: a rebased run could otherwise never be ended
- decision | what the abandoned run left unresolved | recorded in the supplementary phase as at the end, the run's own phase staying unbuilt
- decision | what the changes of done tasks no commit took become | they stay in the tree and END names them: one abandon commit, taking no code
- decision | a dirty qa.md in the phase directory | left in the tree and out of the commit: it is half-done work of the QA writer
- decision | the abandon command repeated once work/plan.md is gone | that path then reads the plan.md beside work/, so the run is refused as closed, or a commit a call was killed in is finished
- review | Critical by kind | Test 1
- review | sent | an earlier review found a Critical

### T9

- decision | which files of the run move to `work/` | only `state.json` and `plan.md`, as the Contracts table says; changed.md, stages/, report/, kept/ and the rest stay in `.temp/viber/<session>/simple/` (`<dir>`), and `<dir>/work.md` names the work directory to later calls and to the check hook
- decision | where the state lies while the closing commit removes its directory | in `<dir>/state.json`, saved before the removal; when both exist `<dir>/state.json` wins (`stateFileOf`), `saveState` removes the other place on every save
- decision | a stage that changed no file | no commit, as before: the state and the plan ride with the files of a step, never alone; the commits of the final test run, the fix and a stage that did not finish carry them too
- decision | a run with a stage that did not finish (closed until T10 interrupts it) | keeps `work/` (R15), its closing commit does not take the two files, and no finished change is moved to its year directory then: that commit would name `docs/<specifications>` whole and take `work/` along
- decision | a closing commit returned with the removal still not in HEAD | asked for once more under the same id, a second such return ends the run with `Left uncommitted: ...`
- decision | "exempt checks" of DoD.3 | the checks in `outdated` of the state, the only field the hook reads for a Simple coder; the `before` list is read for a Full task alone, as it was
- Nit | tests/skills/simple-implementor/scripts/lib/simple-run.test.ts:5 | The header lost its joining word: "the checks a coder reports as outdated / what END names as left uncommitted" reads as one item, a comma is missing.
- review | Critical by kind | DoD 1
- review | sent | an earlier review found a Critical

### T10

- decision | `stop ""` once the closing commit is asked for | stops nothing (`SAY: Nothing stopped.`): every step is over, the phase marked and the work directory gone, as in Full at its `end`
- decision | "no further dispatch" of DoD.1 against the commit of DoD.5 | no agent is sent, but one `viber:commit` block may precede END, asked for once an interruption; END follows it even when git did not make it
- decision | a file a completed stage's commit did not take that the interrupted coder changed too | committed whole: commits go per file and R20 says always, as Full does
- decision | the files a stopped writer or extension of the close changed | left in the tree, not restored as after a stop by name, as in Full
- decision | a run an earlier version saved while closing it with an unfinished stage (`failed`) | still closes as that version did, its work directory removed with the closing commit; nothing sets `failed` any more
- decision | the END of an interrupted run | only the lines of `interruptedLines`: no deviations, commit lines, `Left uncommitted` or time table, as in Full; the state keeps them for the close of the resumed run
- review | sent | a ## Contracts section

### T11

- decision | a review that gave no numbers, which the skill reports as `LOST` | a loss like any other, as in Full: sent again, a second in a row interrupts; its file is removed first, it may be half-written. The old "no numbers" close stays for a return of another word without two numbers
- decision | an agent lost twice while others of its step are at work | the run is interrupted at once: the call prints `STOP` with the ids still awaited, `END` follows the last of them, as in Full
- decision | a `LOST` commit | no loss: the word of a commit is not read, HEAD tells whether it was made
- decision | the count of losses over an interruption | dropped when the run is interrupted, so a resumed run counts anew
- review | sent | nobody saw the test of DoD.1 fail

### T12

- decision | a run whose session died with no END | counts as interrupted, as in Full: what its record holds is read and saved before that record is closed
- decision | `before` after a resume | drops what no longer differs from HEAD, so a coder's change to it is committed; resumed from a commit nothing was sent after, it is what differs from HEAD then (the user's files of the other computer)
- decision | the mockup once the first stage took it | committed as the phases file is: a later change of it goes with the next commit, and a first stage with no file of its own still commits it
- decision | deviations of the completed stages | kept in the state beside `changed`: with .temp/ empty the writers and END would lose them
- decision | a resumed run whose state cannot be read | exit 2 with `simple.sh: cannot read <file>`, until T14 recovers it
- decision | viber/agents/simple-coder.md in `Files` | not changed: `half-done:` is explained by the part prompts/simple-coder/half-done.md alone, as in Full
- review | Critical by kind | Bug 1
- review | Critical by kind | Bug 1
- review | sent | an earlier review found a Critical

### T13

- decision | the code changed and the fix of the findings was interrupted | the fix is sent at once, with no test run before it: its half-done files are such a change themselves, a tester's commit could take them (DoD.3), and the fix runs the final test run again itself
- decision | what "completed" means for the test run a change is measured against | one that returned DONE: a run the user stopped, or one that failed twice, is not repeated; a fix that did not return DONE leaves the measure at the test run before it, so its commit counts as a change
- decision | a file an extension wrote | a change of the code, as in Full: the final test run goes once more before the interrupted extension or the finalizer
- decision | a user's edit of a memory file, a viber rule or a check | no change of the code, as in Full: not told apart from the writers' files
- decision | an agent's result that comes in after the stop | it counts as not returned, its agent is sent again
- decision | a file an earlier commit left out and the interrupted repair changed | half-done, kept out of the commit before END (DoD.3); in a stage it still rides along, as T10 has it
- decision | where the copies the writers are judged against lie | `.temp/viber/<change>-<P dir>/` as in Full, since a new run clears the directory of its session; on another computer they are gone and are made anew from the tree there
- review | Critical by kind | Bug 2
- review | sent | an earlier review found a Critical

### T14

- decision | how a stage commit is told, its subject being free text | by the state it carries: step `stage`, a commit awaited, not one that settles an interruption; the newest readable state on the branch decides, so a reverted stage is built again
- decision | a stage the recovered state is past, which has no commit (it changed nothing, or git refused its commit and a later one took its files) | completed
- decision | ids the lost state issued after its last commit | numbering goes on above the time of the start in milliseconds, as in Full
- decision | half-done files of a coder at work when the state was lost | the stage gone on at counts as sent: its dirty `Files`, and what the session record or the changed.md of the same session names, go to its next coder as `half-done:`
- decision | the user's files with no commit and no state | the before.md of the session that lost the state; in any other session all that differs from HEAD bar the run's own files and the `Files:` of the first stage
- decision | which recorded commits must be on the branch | the base and those of the stages; a missing commit of the final test run or the fix is a change of the code, which already repeats the final test run (R26)
- decision | how the user hears what was recovered | a `SAY:` line before the blocks, as in Full; simple-implementor/SKILL.md said to wait after a `SAY:`, now it sends the blocks below it
- review | sent | a Hard: line
- Nit | viber/skills/simple-implementor/scripts/lib/simple-state.ts:52 | the comment of `before`, "one from a stage commit alone takes what differs then", does not say that a recovery keeps the list of the recovered state (`committed && !lost` in resume)

### T15

- decision | abandoning a run whose commits are not on the branch, which `start` refuses | as in Full: it goes through and names them in the outcome and END
- decision | what the abandoned run left unresolved | recorded in the supplementary phase as at the close, at the fix the `important` findings too, the run's own phase staying unbuilt
- decision | a stage whose commit was awaited when its session died | done when HEAD moved since, else not completed: its files are in no commit
- decision | an abandoning killed in its commit | finished from .temp/viber/<change>-<P dir>/abandon.json by the next `abandon` or `start` of that path; every later one exits 2
- decision | `abandon` with a plan that is no work/plan.md, such as the plan-mode file | exit 2: the commands an interrupted run prints name work/plan.md
- review | sent | a ## Contracts section

### T16

- decision | an open run whose work/ holds no plan.md, or one with neither a task nor a stage heading | the refusal stands without a command: nothing tells the flow
- decision | an Understanding line beside an outcome.md already written and no Phases line, its change holding an open run (an interrupted Full run writes outcome.md) | refused too, where the start went on into a new change
- decision | an open run of the old layout (work/ in the change itself) on the start of a Simple run | refused as in spec-paths.sh, by openRun itself
- review | sent | a ## Contracts section
- Nit | viber/scripts/lib/spec-years.ts:73 | `fs.exists(`${at}/work`) ||` is needless now: `openRun` itself answers a change that holds `work/`
- Nit | viber/skills/simple-implementor/scripts/simple.ts:201 | "while a phase directory of it holds `work/`" leaves out the old layout, where `work/` in the change itself now refuses the start too

### T17

- review | sent | TDD: none (integration)

### T18

- review | sent | TDD: none (integration)

### T19

- review | Critical by kind | Test 1
- review | sent | TDD: none (integration)

### T20

- review | sent | TDD: none (integration)

### Close

- final review | Nit | viber/scripts/lib/spec-years.ts:73 | `fs.exists(`${at}/work`) ||` is needless since `openRun` itself answers for `<change>/work` (phase-dir.ts:177)
- code review | not fixed, nit:
  - nit | viber/skills/full-implementor/scripts/lib/build-tasks.ts:430 | An interrupted build can commit half-done code of the task the user stopped. `untakenPaths` adds each path a done task noted as in conflict, also when a stopped task holds it in its `Files` and in `claimed`. That goes against `viber/skills/full-implementor/CLAUDE.md`: "An interrupted run commits what its done tasks left, never the half-done work of the others." Fix: leave out paths an unfinished task claims, or name this exception in the rule, since a test in build-run.test.ts pins the present behaviour.
    Scenario: T1 is done and reported src/b.ts, which T2 owns; the user stops the run while T2 is changing src/b.ts: `chore(viber): files the tasks left` takes the file as T2 left it.
- final review | fixed, not reviewed again:
  - Critical | viber/skills/full-implementor/SKILL.md:13 | R16 | the resume command the interrupted run prints, the README and the intent refusal give (`/viber:full-implementor "<plan>"`, viber/scripts/lib/run-interruption.ts:9) loses its path when the session holds another plan: "`<plan>` is the value of the `Plan:` line of the plan in context, that path alone; with no such line, `$ARGUMENTS`". `start` then goes to the plan in context, not to the interrupted run the command names. The Simple skill was corrected for this very case (viber/skills/simple-implementor/SKILL.md:17: "`<plan>` is the path the arguments give, ... also with a `Plan:` line in context"), the Full one was not | word line 13 as the Simple skill does: the path the arguments give, without its quotes, wins also with a `Plan:` line in context; the value of the `Plan:` line only when the skill was invoked with no argument
  - Minor | viber/skills/full-implementor/scripts/lib/build-state.ts:584 | Docs | the comment of `UNFINISHED_LINE` says "for a run closed unfinished: a stage not done", untrue since the build: `abandonRun` of both flows prints it for every abandoned run, one with all tasks done included (build-close.ts:1188 and simple-run.ts:1487: `UNFINISHED_LINE, `/viber:intent ...`), and a stage not done now interrupts the run | say it is printed for an abandoned run, and for one an earlier version was closing unfinished
  - Minor | viber/skills/full-implementor/scripts/build.ts:661 | Docs | The new contract says "<work> stays, no phase is marked, what the agents changed is left in the tree", and the comment of `interruptedEvent` in lib/build-close.ts "What the agent changed stays in the tree". Untrue for a check a coder may not change: `interruptedEvent` goes through `returned` and `taskEvent` -> `coderBack`, and both call `restoreCoderChecks`, which runs `restoreToHead(ctx.git, ctx.root, exempt, written)` | In both places add the exception: a coder's change to a check it may not change is restored to HEAD, as after every coder return
  - Minor | viber/skills/simple-implementor/scripts/lib/simple-run.ts:196 | Docs | The comment `The END lines every end carries before those of the commits` over `summary` is untrue since the diff: the END of an interrupted run is built by `interruptedAnswer` as `said(["END", ...interruptedLines(...)])` and carries none of these lines | Say `The END lines of a run that closed, before those of the commits: what ran and what it gave.`
  - Minor | viber/skills/simple-implementor/scripts/lib/simple-run.ts:869 | Docs | The comment of `fail` says "A coder step returned no `DONE` twice in a row", untrue since the diff: `lostEvent` returns before `state.tries += 1`, so BLOCKED, LOST does not reach `fail` while BLOCKED, LOST, BLOCKED does; the comment of `MAX_TRIES` was corrected ("a lost one not counted"), this one was not | Say "A coder step returned no `DONE` twice, a lost return not counted"
  - Minor | tests/skills/simple-implementor/scripts/lib/simple-run.test.ts:624 | Leftover | "BLOCKED: a second try, then the interruption" became a duplicate when the diff turned the test above it from `LOST` to `BLOCKED`: both send `stage1.1` BLOCKED, expect `id: stage1.2`, send `stage1.2` BLOCKED and expect the interruption with the reason of the blocked file | Merge the two: keep the first, move the `state(fs).interrupted` and `call("resume").exit` assertions into it if still wanted, and delete the second
- code review | fixed, not reviewed again:
  - important | viber/skills/full-implementor/scripts/lib/build-close.ts:1016 | A full build killed inside the commit of a close step resumes past that step and never commits its files. `commitFiles` saves the state before git runs, by then with the agent off `close.open` and `close.found` or `close.failing` emptied. `resumeClose` reads that as "the coder had returned" and goes to `tests`, and `testsOver` commits only the kept half-done files, which do not hold them. Fix: keep the paths of the pending commit in the state, as `close.checks.accepted` does for the check-writer, and make that commit first on a resume.
    Scenario: the final-fix coder returns DONE, the call dies in a slow commit hook, the user runs start again: the tests pass on the dirty tree, the phase is marked built and the fix is only named under `Left uncommitted`.
    The same holds for `test-fix` (line 1021), for a memory, rules or QA writer (`resume` of `writers` sends only the names of `close.cut`) and for an extension (line 869, `names.length === 0` moves on). Before this change these steps were entered again.
  - important | viber/skills/full-implementor/SKILL.md:13 | Resuming a full build by the command its END prints can start another plan. `<plan>` is the `Plan:` line of the plan in context, and `$ARGUMENTS` counts only when there is none, so the path the user typed is ignored in a session that holds another landed plan. Fix: let a path in `$ARGUMENTS` win over the plan in context, as the simple-implementor `SKILL.md` and the `abandon` line below already do.
    Scenario: build A is interrupted, plan B is approved in the same session, the user runs `/viber:full-implementor "<A>/work/plan.md"`: `start` is called with the plan of B.
  - important | viber/skills/simple-implementor/scripts/lib/simple-run.ts:1411 | Resuming an interrupted simple run can delete the session record of another run still at work. `resume` closes `state.record` without checking whose it is, though the END of the interruption closed that record and its session may have opened it again for a new run. Fix: skip the close when `endedInterrupted(state)` held on entry (`told`), as `abandonRun` does by dropping `state.record`.
    Scenario: session A interrupts run X and starts run Y, session B resumes X: the record of A is removed, the hook records nothing more for Y, and files its coders wrote and did not name in FILES stay out of its commits.
  - important | viber/skills/full-implementor/scripts/lib/build-close.ts:1095 | A build can never be completed where `/code-review` fails to start or gives no numbers. The skill reports both as `LOST`, the second `LOST` in a row now interrupts the run, and each resume sends the same review again; `stop "code-review"` answers `Nothing stopped`, so only `abandon` is left. Before this change the review was noted as `returned no result` and the build went on. Fix: after the second loss of the code review go on with the findings its file holds and the note, or let the user stop it by name.
    The simple flow does the same (viber/skills/simple-implementor/scripts/lib/simple-run.ts:1159). A readable review file is thrown away too when only the numbers are missing from the return; so is the finished report of a task reviewer whose return lacks its `VERDICT:` line (viber/skills/full-implementor/scripts/lib/build-tasks.ts:788).
  - important | viber/skills/simple-implementor/scripts/lib/simple-run.ts:1545 | A simple run whose session ends at its closing commit can be neither resumed nor abandoned. When that commit is asked for, `saveState` removes `<work>` and keeps the state in the directory of the session; a new session's `start` or `abandon` on `work/plan.md` then exits with `cannot read the plan`. The outcome, the phases file and the writers' files stay uncommitted, though the README promises a resume when a session ends. Fix: keep what the closing commit owes in `.temp/viber/<change>-<P dir>/`, as `abandon.json` does, and let any session finish it.
- decision | a code review that never starts would interrupt every resume, yet T3 and T11 have its second loss in a row interrupt the run | the interruption stays; the code review can now be stopped by its name in both flows, which skips it alone and leaves the stop for the supplementary phase
- decision | the skills reported a finished review without its numbers, or a finished reviewer without its `VERDICT:` line, as `LOST` | the review is reported `FOUND` with no numbers, the reviewer `SILENT`: both scripts already read the file or report on such a word; `LOST` is left for an agent that did not start or failed
- decision | who makes the closing commit of a Simple run whose session ended | the script itself, on `start` and `abandon` alike, as the Full end and an abandoning do; `abandon.json` became `close.json`, which serves both
- decision | T1 `Produces` lists `abandonCommand` beside the exported `resumeCommand`, knip rejects its export because nothing outside run-interruption.ts uses it | kept the function with its signature in the module, without `export`; `interruptedLines` prints the command
