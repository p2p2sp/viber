/*
 * simple.ts - drives the simple flow of a settled plan one event at a time.
 * The entry holds no logic: lib/simple-run.ts routes the call.
 *
 * It exists because what the flow decides between two agents is a fact of the
 * plan and of the returns: which stage runs next, what a coder is handed, when
 * a dispatch is retried, whether the findings are fixed, what is committed,
 * what is left in the tree, when the run ends. No user decides during a run:
 * a stage that does not finish and an agent lost twice in a row interrupt the
 * run, any other step is closed by the script, never by a question.
 * The simple-implementor skill only reports each return and sends the blocks
 * printed in answer. Free text never passes through the skill: reasons and
 * findings travel in files.
 *
 * Contract:
 *   argv   : <plan> <session-id> start <record-id>
 *            <plan> <session-id> <id> <WORD> [<FILES>]
 *            <plan> <session-id> stop <names>
 *            <plan> <session-id> abandon
 *            every argument double-quoted by the caller.
 *            <plan>       : the plan file (the plan-mode file, outside the
 *                           repository), or on a resume <work>/plan.md; a
 *                           relative path resolves against the cwd, else the
 *                           repository root. Read on every call. Its format: free lines (the
 *                           settled facts; a `Plan:` line among them is not
 *                           read, an `Issue: <#n, n or link>` line is, a
 *                           `Mockup: <path>` line is (the HTML mockup of the
 *                           change; a relative path resolves against the
 *                           repository root, a Git Bash drive path `/x/...`
 *                           is read as `X:/...` too when it does not read as
 *                           it is; the line may be bulleted (`- `, `* `) and
 *                           its value wrapped in one pair of backticks,
 *                           quotes or angle brackets), a `Test: <path>` line
 *                           is (the fixer's failing test, repo-relative, read
 *                           as `Mockup:` is: left out of `before`, so a
 *                           commit takes it), a `Phases: <path>` line is (the
 *                           phases file of the change of a later phase or a
 *                           run of gaps, absolute or relative to the root,
 *                           read as `Mockup:` is; see phase), a `Gaps of:
 *                           <title>` line is (the title of the outcome a run
 *                           of gaps started from, with `Phases:` only; see
 *                           phase), an `Understanding: <path>` line is (the
 *                           intent.md the interview wrote, absolute or
 *                           relative to the root, read as `Mockup:` is; see
 *                           phase); then, on a plan with no `Phases:` line,
 *                           optionally a `## Phases` section (a change split
 *                           into phases: the shared facts, then its phases as
 *                           headings `### P<n> - <title>`, a built one ending in
 *                           ` (built)`), then one heading `## <n>. <goal>` per stage in
 *                           order, each optionally followed by a line
 *                           `Files: <paths>` (comma-separated), a line
 *                           `Screen: <what of the mockup it builds>` and the
 *                           facts of that stage alone (see cut). A fact above
 *                           the headings binds every stage, one opened by
 *                           `[stage <n>]` or `[stages <n>, <n>-<m>]` those only.
 *                           A code block never closed fails the start.
 *            <session-id> : the manifest's, letters, digits, `.`, `_`, `-`.
 *            <record-id>  : `${CLAUDE_SESSION_ID}`, the key of the session
 *                           record (viber/scripts/lib/session-record.ts,
 *                           <root>/.temp/viber/records/<record-id>), kept in
 *                           state.json (see work). Missing, naming no file, or a record
 *                           that cannot be written: exit 2, no build runs.
 *            stop, and INTERIM as <WORD> : as in build.ts of the
 *                           full-implementor skill (scripts/lib/stop.ts), a
 *                           stop with no name (`stop ""`) too (see interrupted).
 *            abandon      : ends the open run of <plan>, a <work>/plan.md,
 *                           with no agent (see abandoned), printing `END`.
 *            prompts      : the first line of the body of a coder and of the
 *                           check-writer, `prompts: <dir>/prompts/<id>.md`
 *                           (scripts/lib/prompts.ts), as in build.ts too.
 *            start        : with <plan> the plan.md of a work directory
 *                           resumes its run (see resume); with any other plan
 *                           opens a new run at stage 1:
 *                           <dir> of an earlier run of the session and its
 *                           review file are removed first, its work directory
 *                           is left. With a
 *                           `Mockup:` line the file is kept as
 *                           <change>/prototype.html (see mockup); one that
 *                           cannot be read
 *                           (missing, no regular file) fails the start
 *                           with the line `cannot read the mockup: <path>`
 *                           and no build runs. It chooses the run's phase
 *                           directory and writes the phases file (see
 *                           phase); a refusal there fails the start with its
 *                           line and no build runs. It opens the record
 *                           anew; every END closes it.
 *            resume       : takes the run of <work>/state.json on in this
 *                           session, whatever session or computer began it, under
 *                           ids that go on. A commit awaited closes its step:
 *                           with the files of a stage commit alone that stage
 *                           is completed. The step not completed is sent anew
 *                           with two new tries, the ones before it are not.
 *                           Its coder is told in `half-done:` what the
 *                           interrupted one left differing from HEAD: the paths
 *                           it named, the hook recorded (the record of a session
 *                           that died with no END too) or the stage's
 *                           `Files:` name, none of `before` and none an earlier
 *                           commit left out; its commit takes them as they
 *                           stand. `before` drops what no longer differs from
 *                           HEAD; resumed from a commit nothing was sent after,
 *                           it is what differs from HEAD now, bar the run's
 *                           own files. Past the stages it goes on at the
 *                           interrupted step: of the writers or extensions
 *                           sent together only those that had not returned
 *                           (`cut`) are sent, a memory or rules writer with
 *                           what it wrote as `W` lines, a check-writer judged
 *                           against the copy of the checks from before its
 *                           interrupted try and, interrupted in its
 *                           correction, handed `red:` again; the review file
 *                           is written anew from the state. When the code
 *                           differs from what the last final test run or fix
 *                           that returned DONE left (`testedOn`: HEAD and a
 *                           hash of each file that differed from it), the
 *                           final test run is sent once first and the run
 *                           then goes on at that step, kept in `resume`
 *                           meanwhile. No such difference: the run's own
 *                           files, a memory file, a rule under
 *                           .claude/rules/viber/, a check, a commit of a file
 *                           as it stood. An extension's file is one. The
 *                           commit of that test run takes none of the files
 *                           of the steps after the review. An interrupted
 *                           final test run or fix is sent at once: it runs
 *                           the tests itself. <dir> is made anew:
 *                           changed.md and deviations.md from the state,
 *                           work.md, before.md and plan.md, the copy the calls
 *                           read once the closing commit removed <work>. The
 *                           record of the earlier session is closed. A state
 *                           that is lost: see recovered. Commits of the run
 *                           that are not on the branch: exit 2.
 *            recovered    : a resume that finds in <work>/state.json no state
 *                           (cut off, a merge conflict), or no such file beside
 *                           <work>/plan.md, takes the newest state the commits
 *                           on the branch carry: of those that changed that
 *                           file, back to one that removed <work>/plan.md too
 *                           (an earlier run closed there). Their subjects are
 *                           free text and are not read. A stage is completed
 *                           when that state is past it, or awaits the commit of
 *                           that stage: this is that commit; one that settled
 *                           an interruption or that the user made completes
 *                           none. With no such commit the run begins at stage 1,
 *                           from HEAD as `base`. Ids go on above the time of
 *                           that start in milliseconds: what the lost state
 *                           issued after its last commit is not known. The
 *                           stage it goes on at counts as sent, so what its
 *                           coder left is half-done; the session that lost the
 *                           state adds what its own <dir> tells. The `SAY:`
 *                           line names the stages recovered.
 *            work         : <work>, the work directory of the run, `work/` in its
 *                           phase directory (see phase), made on `start`. It
 *                           holds state.json and plan.md, the plan as started,
 *                           and stays while the run is open, an interrupted one
 *                           too, until the run closes or is abandoned. Every commit of a coder step
 *                           takes the two; no other file there is handed to a
 *                           commit, listed or named by END. On the finalizer's
 *                           return the state is
 *                           saved to <dir>/state.json, <work> is removed and the
 *                           closing commit takes the removal: a call killed on
 *                           either side of that commit is taken again from
 *                           there (see commits). A run an earlier version left
 *                           in flight in <dir>/state.json goes on from <work>.
 *            mockup       : one file a change, <change>/prototype.html, beside
 *                           the phase directories, read by every phase. The
 *                           plan's `Mockup:` file is written there on `start`
 *                           when its text differs (another mockup replaces
 *                           the earlier one); a plan naming that file writes
 *                           nothing. Left out of `before`, committed with the
 *                           first stage, later with the next commit, when it
 *                           differs from HEAD.
 *            cut          : what the coder of a stage reads instead of the
 *                           plan, <dir>/stages/stage<n>.md, written on each of
 *                           its dispatches (lib/simple-stages.ts): the title
 *                           `# Stage <n> - <goal>`, its `Files:` and `Screen:`
 *                           lines, `## Facts of this stage`, `## Shared facts`
 *                           (the lines above the headings and those of any
 *                           other `## ` section, without the first unindented
 *                           one of each the script reads (`Plan:`, `Issue:`, `Mockup:`,
 *                           `Understanding:`, `Phases:`, `Gaps of:`, the
 *                           hand-off line), the `## Phases` section and the
 *                           facts marked for other stages, each with the
 *                           indented lines and code block right below it; a
 *                           mark naming a stage the plan lacks, or a
 *                           range written backwards, counts as none),
 *                           `## Built before` (goal and files of each earlier
 *                           stage), `## Built later, not by you` (goals). A
 *                           section with no line is left out. Every other
 *                           agent is handed the whole plan.
 *            phase        : where the run writes, chosen on `start`, kept in
 *                           state.json. No `Phases:` line: a new change,
 *                           docs/<specifications>/<year>/<stamp>_<slug>/ (<stamp> the
 *                           local time to the second as `YYYY-MM-DD-HH-MM-SS`,
 *                           <year> its first four digits,
 *                           <slug> the first four words of stage 1's goal,
 *                           lowercased, diacritics folded to ASCII, joined by
 *                           `-`, `change` with none), phase directory `P1/`;
 *                           with a `## Phases` section, what lies below its
 *                           heading (leading blank lines cut) is written to
 *                           <change>/phases.md. A `Phases:` line: the change
 *                           is the directory holding that file; the start
 *                           fails with `the run is still open: <change>/<P
 *                           dir>/outcome.md - resume it with <command>`
 *                           while a phase directory of it holds `work/` (a
 *                           run not closed; no command when no `plan.md`
 *                           there tells the flow),
 *                           with `cannot read the phases file: <path>` when
 *                           the file is missing, no `outcome.md` of the old
 *                           layout in the change holds a `## Phases` section
 *                           (written to the file when one does) and no
 *                           `Gaps of:` line is there, with `the phases file lies in no change of
 *                           the repository: <path>` for one outside the
 *                           repository. With a `Gaps of: <title>` line and no
 *                           heading of the file without ` (built)`, the phase
 *                           of gaps is appended: `### P<n> - <stage 1's
 *                           goal>`, n one past the highest heading of the
 *                           file (2 with none), then each
 *                           stage's goal as a `- ` line; a missing file is
 *                           made with `### P1 - <title> (built)` first. The
 *                           phase directory: viber/scripts/lib/phase-dir.ts,
 *                           `P<n>` for the first heading without ` (built)`
 *                           (none: as for the phase of gaps), `P<n>-<k>`
 *                           with the lowest free k >= 2 while `P<n>` exists.
 *                           An `Understanding:` line: the run writes into the
 *                           phase directory of that file instead, and the file
 *                           is left out of `before`, unless the directory
 *                           holds an `outcome.md` already: chosen as above.
 *                           The start fails with `cannot read the
 *                           understanding: <path>`, with `the understanding
 *                           lies in no phase directory of a change: <path>`,
 *                           with `the understanding lies in another change
 *                           than the phases file: <path>`, and on an open run
 *                           of its change as above.
 *                           The phases file the start writes is written
 *                           after `before` is read: a path of the run.
 *            <id>         : the `id:` of the block that sent the return.
 *            <WORD>       : a coder's return: the word of its `STATUS:` line
 *                           (`DONE`, `BLOCKED`), `LOST` when it held none,
 *                           `STOPPED` when the user stopped it (see stopped).
 *                           The review's return: `FOUND`, `LOST` when it did
 *                           not start or failed. A writer's return: the
 *                           word of its `STATUS:` line (`UPDATED`, `NONE`; the
 *                           check-writer `DONE`).
 *                           An extension's return: the word of its `VERDICT:`
 *                           line (`WRITTEN`, `NONE`, `FAIL`).
 *                           A commit's return: `DONE`; the word is not read.
 *            <FILES>      : a coder's, a writer's or an extension's return: the value of its
 *                           `FILES:` line, paths separated by commas; left out
 *                           when it held none. The review's return with
 *                           `FOUND`: the two numbers as `<findings> <important>`
 *                           (e.g. `"5 2"`), none when the review gave none.
 *            A return whose <id> is not the one awaited (a stale or repeated
 *            return, an unknown id) changes nothing: it prints `WAIT`, the
 *            closing commit again for the finalizer's (see commits), or the
 *            END again once the run ended.
 *   cwd    : any directory inside the host project, a git repository with a
 *            commit.
 *   reads  : the plan, its mockup on `start`, the phases file and the
 *            phase directories of its change on `start` (the tree's files),
 *            the phases file at the close, the session record, git status, HEAD and HEAD sizes, the names `git diff`
 *            gives from <base> to HEAD, the files below <dir>,
 *            .claude/viber.yml (`build.rules`, `build.checks`, `build.extensions`,
 *            `build.specifications`, as lib/build-config.ts of
 *            full-implementor reads it), whether .claude/agents/<name>.md
 *            exists for each extension, the rule files under
 *            .claude/rules/ and the memory files and rule files the writers
 *            wrote.
 *   writes : <dir> is <root>/.temp/viber/<session-id>/simple/, never committed.
 *            <work>/plan.md : the plan, written on the `start` of a new run alone.
 *            <dir>/plan.md : its copy, written on a resume.
 *            <dir>/work.md : the repo-relative path of <work>, written on `start`:
 *                      by it the later calls of the session and the check hook
 *                      (viber/hooks/scripts/check-gate.ts) find the state.
 *            <work>/state.json, from the closing commit on <dir>/state.json
 *                      (see work) : the run between two calls: the step, the stage
 *                      in flight, the awaited ids and their sequence number,
 *                      the tries of the dispatch in flight, the optional
 *                      `justLost` (see lost), `before` (the
 *                      repo-relative paths that differed from HEAD at `start`:
 *                      the user's own files), `base` (HEAD at `start`), `kept`
 *                      (the memory files and files under .claude/rules/viber/
 *                      that differed from HEAD on entering the writers step,
 *                      none of `before` and no rule file of a check: a
 *                      coder of this run changed them and no commit took them) and `gone` (those of `kept`
 *                      absent from disk then), the change list, the
 *                      writers' overrun counters, the extension step in flight
 *                      and the paths the extensions reported, the review's
 *                      numbers, the
 *                      paths of the commit awaited and HEAD when it was sent,
 *                      every path a commit block named, the commits' lines,
 *                      the END lines, the optional `interrupted`, `settled`
 *                      and `untaken`, `untakenAs` (see interrupted), `half`,
 *                      `changed`, `deviations`, `cut`, `resume`, `testedOn`
 *                      and `reviewText` (see resume), `store` (the path of
 *                      <store>),
 *                      the optional `shas` (the commit of each completed
 *                      stage, by its index), `testsFailed` and `fixFailed` (the lines
 *                      of a final test run and of a fix that did not finish),
 *                      `reviewed` (the outcome's lines of the review) and
 *                      `unfixed` (the findings left, see problems),
 *                      `started` (the time of `start`), `times` (the start
 *                      and the end of each stage, by its index), `record` (the record
 *                      id; a state without it reads no record), `phaseDir`
 *                      and `phases` (the run's phase directory and the
 *                      change's phases file, repo-relative, see phase), the
 *                      optional `understanding` (see phase) and `mockup` (see mockup), the
 *                      optional `outdated` (see outdated), the optional
 *                      `findings` (see register), the optional
 *                      `checks` and the `ruling` of an `outdated` entry (see
 *                      settle), the optional `tidy` (see years).
 *            <root>/<change>/prototype.html : the mockup of the change (see
 *                      mockup), written on `start`.
 *            <dir>/stages/stage<n>.md : the cut of a stage (see cut).
 *            <store> is <root>/.temp/viber/<change name>-<P dir>/, keyed by the run,
 *                      so a resume in another session finds it; removed at
 *                      END. <dir> itself for a state an earlier version
 *                      saved.
 *            <store>/kept/<path> : the content of each `kept` path present on
 *                      entering the writers step, written on that entry.
 *            <dir>/memory-changes.md, <dir>/rules-changes.md : each writer's
 *                      own change list, rewritten on each of its dispatches
 *                      only: first the lines of `git diff --name-status
 *                      <base> HEAD` (what the commits of the run hold, both
 *                      paths of a rename), then one `<status>\t<path>` line a
 *                      repo-relative path, none of those, that differs from
 *                      HEAD on entering the writers step and is the run's:
 *                      not in `before` and recorded by the hook, named by a
 *                      FILES (changed.md, an extension's `WRITTEN`), named by
 *                      the plan or handed to a commit block; or in `before`
 *                      and recorded by the hook or named by a FILES (an entry
 *                      naming a directory covers the paths below it). No
 *                      other dirty path, never one under .temp/; <status> `A` (HEAD lacks it), `D`
 *                      (gone from disk) or `M`. On a retry and after a loss,
 *                      a `W\t<path>` line follows for each of that writer's
 *                      earlier writes (see limits, lost).
 *            <dir>/suggest.md, <dir>/rules.md : not written by the script:
 *                      the memory writer's suggestions for the root CLAUDE.md, the
 *                      sentences of PROJECT.*.md the build made false
 *                      and the rules writer's notes; removed before each of
 *                      that writer's dispatches.
 *            the work tree: a rule file under .claude/rules/viber/ the rules
 *                      writer reported at zero bytes is removed, then that
 *                      directory once empty; a memory file the memory writer
 *                      reported at zero bytes is removed; a writer's files are restored
 *                      on its second overrun, a `kept` one from its entry
 *                      snapshot (removed when `gone`), any other from HEAD.
 *                      Never a file of `before`. A coder's changes to checks
 *                      are restored to HEAD (see checks), the check-writer's
 *                      to the copy made before it (see settle).
 *            <root>/.claude/checks/findings.md : the register of recurring
 *                      problems (see register).
 *            <root>/<change>/phases.md : the phases file (see phase),
 *                      written on `start` from the plan's `## Phases`
 *                      section or with the phase of gaps; on the
 *                      finalizer's return, whatever the tests, ` (built)` is appended to the heading
 *                      `### P<n> - <title>` outside a code block of the run's
 *                      phase (the <n> of its phase directory) when it lacks
 *                      it, then the problems the run leaves are recorded (see
 *                      problems). With no file one is created, `### P1 -
 *                      <title of the outcome>`, for a run with a problem or an
 *                      abandoned one, whose heading stays unbuilt.
 *            <root>/<outcome> : <outcome> is <change>/<P dir>/outcome.md
 *                      (see phase); written
 *                      once, before the first extension
 *                      sent, else on entering the finalize step, and anew
 *                      after a final test run repeated on a resume:
 *                      `# Outcome: <change name>/<P dir>`, `Issue: <#n or link>`
 *                      when the plan has an `Issue:` line, `Phases:
 *                      <change>/phases.md` (repo-relative) when the change
 *                      has a phases file (added on the finalizer's return
 *                      when that creates it), `## Stages` with
 *                      one `- T<n> - <goal>: done` line a stage (`not completed`
 *                      or `todo` too in that of an abandoned run, see
 *                      abandoned), `## Notes` with the lines of a stopped
 *                      test run, fix or writer (see stopped), of a final test
 *                      run or a fix that did not finish (`- tests | <what did
 *                      not finish>`, its reason indented under it), the failures
 *                      not repaired of the report files, whenever a test run
 *                      took place: `- tests | not repaired | <test> | <kind> |
 *                      <reason>` (the lines of the Full flow's outcome), the
 *                      findings of the review (see findings), and
 *                      the restored checks (see checks), the outdated
 *                      ones (see outdated), the rulings on them (see
 *                      settle) and the checks of problems that recur (see
 *                      recur).
 *                      The finalizer inserts
 *                      `## Summary`.
 *            <dir>/outcome-changes.md : the writers' change list, written
 *                      for the finalizer on entering the finalize step.
 *            <dir>/checks-brief.md, <dir>/checks-changes.md,
 *                      <dir>/checks-findings.md : the inputs of the
 *                      check-writer, <store>/checks-before/ and
 *                      <store>/checks-before-rules/ the copies of
 *                      .claude/checks/ and of the rule files of checks made
 *                      before it, <dir>/checks-red.log the
 *                      output of its red run with the mismatches of its
 *                      pairs, <dir>/checks.md, not written by the
 *                      script, its note (see settle, register, recur); the
 *                      note and the log are copied to <store> on a return
 *                      judged later or red, for a resume.
 *            <dir>/ext-changes.md : the extensions' change list, rewritten
 *                      before each extension step by the rule of the writers'
 *                      lists, read then: what the writers and the steps
 *                      before it left in the tree is listed, the outcome,
 *                      the mockup and the phases file are not.
 *            <dir>/ext/<name>/ : not written by the script: the scratch
 *                      directory of the extension <name>.
 *            <dir>/before.md : one repo-relative path a line: `before`, written
 *                      on `start`, the `before:` of the final test run and the fix.
 *            <dir>/report/<id>.md : not written by the script: the `report:`
 *                      file of a coder's dispatch `<id>` (one file of its own
 *                      each), which the final test run's and the fix's coder
 *                      writes after every test run, a stage's only to report
 *                      an outdated check. Its lines, bar the `DISPUTE` and
 *                      `UNFIXED` ones of a fix (see findings):
 *                      `JUDGED | <test> | old|parallel|unstable | <reason>` (a
 *                      failure not repaired; not read from a stage) and
 *                      `OUTDATED | <check id> | <reason>` (see
 *                      outdated); every other line is ignored. The
 *                      script reads it on every return of that dispatch,
 *                      whatever the word, a missing file changing nothing: the
 *                      failures not repaired of every report are gathered, a
 *                      test once (the first entry kept); kept in state.json as
 *                      `judged`.
 *            <dir>/changed.md : one repo-relative path a line: the FILES of
 *                      every awaited coder return so far and of each writer's
 *                      `UPDATED`, each once, `\`
 *                      turned to `/`, a <root>/ prefix cut, paths under .temp/
 *                      dropped, and so are the checks no coder may change
 *                      (see checks). Written on `start` with the plan's `Test:`
 *                      path alone, empty with none; on a resume with its lines
 *                      so far, the paths of the commits asked for and the
 *                      half-done files.
 *            <dir>/blocked/<key>.md : not written by the script: the file a
 *                      coder appends its reason to on `BLOCKED`. <key> is
 *                      `stage<n>`, `tests` or `fix`; every dispatch of one
 *                      step shares it, so the second coder reads the first
 *                      one's reason and settles it.
 *            <dir>/deviations.md : not written by the script: one line for
 *                      each assumed fact of the plan (a line `Assumed: ...`)
 *                      a coder broke to deliver its goal, and for each choice
 *                      it made where the plan left one open.
 *            <root>/.temp/viber/<session-id>/code-review/review.md : not
 *                      written by the script: the file the review writes to,
 *                      one line for each finding:
 *                        - <severity> | <path>:<line> or - | <problem>
 *                      <severity> is important, pre_existing or nit, further
 *                      lines of a finding are indented under it. Read by the
 *                      coder of the fix, and by the script on the review's
 *                      return (see register) through
 *                      `reviewFindings` of lib/simple-review.ts: a line off the
 *                      format is no finding, a missing file holds none. The
 *                      numbers in END come from the review's return, not from
 *                      this file.
 *            <root>/.temp/viber/<change name>-<P dir>/close.json : what the
 *                      end or an abandoning still owes, its commit and its END,
 *                      while that commit is made. For the end also the <dir>
 *                      and the record of its session.
 *            git    : the commit skill commits the paths of each `SKILL:
 *                      viber:commit` block; the script commits only an
 *                      abandoned run, `chore(viber): abandon <change name>/<P dir>`,
 *                      and the close of a run whose session ended before it was
 *                      made, `chore(viber): close <change name>/<P dir>` (see
 *                      commits).
 *   stdout : blocks, a blank line between two, after a recovery the line
 *            `SAY: The state file of the run could not be used. ...` before
 *            them (see recovered):
 *              TASKS
 *              <status> | <subject>
 *            first, when the call changed the session's task list: one line
 *            for each entry whose status it changed, every entry on `start`,
 *            none with `END`. <status>
 *            is `pending`, `in_progress` or `completed`. The entries, in order: one a stage, subject
 *            `T<n> - <goal>` (of its heading); `Final test run`; `Code
 *            review`, `in_progress` through the fix of its findings too;
 *            `Update project memory`; `Update project rules`, unless
 *            `build.rules` of .claude/viber.yml is `false`; `Settle outdated
 *            checks`, only with a report or a finding other than `nit`, the
 *            runner installed and `build.checks` on, first printed by the call
 *            that read the first of them, `in_progress` from the dispatch of the
 *            check-writer until its work is judged; `Run extensions`,
 *            only with a `build.extensions` step, `in_progress` while an
 *            extension is awaited; `Finalize`,
 *            `in_progress` while the finalizer or the commit after it is
 *            awaited, never `completed`. The entry of a stage, of the full
 *            test run and of the review stays `in_progress` through the
 *            commit of its step. A writer's entry is `completed` once the writers
 *            step runs and no dispatch of its own is awaited, one never sent
 *            too. An entry dispatched again stays `in_progress`.
 *            Then one of:
 *              DISPATCH: viber:simple-coder | id: <id> [| effort: high]
 *              <body lines: the agent's prompt, verbatim>
 *            (`effort: high` on every coder of a plan with a `Root cause:` line)
 *            a stage, body:
 *              stage: <dir>/stages/stage<n>.md
 *              changed: <dir>/changed.md
 *              blocked: <dir>/blocked/stage<n>.md
 *              deviations: <dir>/deviations.md
 *              [mockup: <root>/<change>/prototype.html]
 *              [outdated: <check id>, ...]
 *              [half-done: <path>, <path>, ...]
 *              report: <dir>/report/<id>.md
 *            (`half-done:` on every dispatch of the step a resume goes on at,
 *            the final test run and the fix too, only with such a file;
 *            `mockup:` only for a stage with a `Screen:` line, or for every
 *            stage of a plan with no such line)
 *            the final test run, body (never a `mockup:` line), every dispatch
 *            of it, a second try included:
 *              plan: <plan, absolute, forward slashes>
 *              changed: <dir>/changed.md
 *              blocked: <dir>/blocked/tests.md
 *              deviations: <dir>/deviations.md
 *              goal: do the final test run your prompt file sets and repair what the change broke
 *              base: <HEAD at `start`>
 *              before: <dir>/before.md
 *              [gates: <root>/.claude/viber.yml]
 *              [outdated: <check id>, ...]
 *              report: <dir>/report/<id>.md
 *            (`gates:` only with an entry under `build.gates` of that file:
 *            those commands of the whole repository are then the typecheck
 *            and analysis runs, in place of any the root `CLAUDE.md` names;
 *            the fix of the findings carries the line too;
 *            the runner of the project's checks reads the whole repository,
 *            whatever `build.checks` says; a violation is a failure to repair,
 *            bar one of an outdated check (see outdated);
 *            the lint, the typecheck and the analysis run with or without
 *            that runner, each only when the root `CLAUDE.md` names its
 *            command: an error the run introduced is
 *            a failure to repair, a warning is skipped, an old error is judged
 *            `old`)
 *            the fix of the findings, body:
 *              plan: <plan>
 *              changed: <dir>/changed.md
 *              blocked: <dir>/blocked/fix.md
 *              deviations: <dir>/deviations.md
 *              [mockup: <root>/<change>/prototype.html]
 *              findings: <review file>
 *              goal: fix every important finding, then do the final test run your prompt file sets and repair what the change broke
 *              base: <HEAD at `start`>
 *              before: <dir>/before.md
 *              [outdated: <check id>, ...]
 *              report: <dir>/report/<id>.md
 *            or the writers, one block each, both in one printout when both
 *            are sent:
 *              DISPATCH: viber:memory-writer | id: memory.<seq>
 *              spec: <plan>
 *              changes: <dir>/memory-changes.md
 *              deviations: <dir>/deviations.md
 *              suggest: <dir>/suggest.md
 *              [over: <n> bytes in <path>], one a memory file past 3000 bytes
 *              [take off: <n> bytes]
 *              DISPATCH: viber:rules-writer | id: rules.<seq>
 *              spec: <plan>
 *              changes: <dir>/rules-changes.md
 *              rules notes: <dir>/rules.md
 *              [take off: <n> bytes]
 *            `take off:` only on the retry after a first overrun, a retry
 *            lost and sent again included;
 *            or the check-writer, in the printout of the memory writer when no
 *            rules writer is sent, `red:` only on its one correction attempt:
 *              DISPATCH: viber:check-writer | id: checks.<seq>
 *              brief: <dir>/checks-brief.md
 *              [red: <dir>/checks-red.log]
 *            or the extensions of one step, one block each, all in one
 *            printout, <name> the entry of `build.extensions` and the agent
 *            type:
 *              DISPATCH: <name> | id: ext.<name>.<seq>
 *              spec: <plan>
 *              plan: <plan>
 *              outcome: <root>/<outcome>
 *              notes: <dir>/deviations.md
 *              changes: <dir>/ext-changes.md
 *              out: <dir>/ext/<name>
 *            or the finalizer:
 *              DISPATCH: viber:finalizer | id: finalize.<seq>
 *              plan: <plan>
 *              outcome: <root>/<outcome>
 *              changes: <dir>/outcome-changes.md
 *              deviations: <dir>/deviations.md
 *            or
 *              SKILL: code-review | id: <id>
 *              <one line: the arguments of the skill, verbatim>
 *            its line: `high --include-pre-existing --include-nits
 *            review the diff that git diff <base> prints (the commits of the run and the work tree, without the files of the run itself under <work>/), write the result to one
 *            markdown file at <review file>, <the format>, and return only the
 *            number of findings and the number of them that are important`,
 *            `high` being the level of the review, the first argument of the
 *            skill, passed on every run, the two flags `REVIEW_KINDS` of
 *            lib/simple-review.ts (newer models leave both kinds out without
 *            them), <the format> being `REVIEW_FORMAT` of lib/simple-review.ts (the lines
 *            of the review file above, spelled out); with a
 *            mockup, `, check the diff against the mockup
 *            <root>/<change>/prototype.html (that file itself is not under review),
 *            its viber:notes comment first when it has one: every element
 *            without data-mock binds its structure, order, texts, states,
 *            interactions, layout, proportions and visual hierarchy, not its
 *            exact sizes and colours; a Keep: item of the notes binds as
 *            shown, a Free: item nothing; the plan wins over the notes, the
 *            notes over the markup` stands before `, and return`;
 *            or
 *              SKILL: viber:commit | id: <id>
 *              <one line: the arguments of the skill, verbatim>
 *            its line: the paths of one commit, separated by spaces;
 *            or the single line `WAIT` (nothing to send: a return not
 *            awaited, or one writer returned and another is awaited, or an
 *            extension returned and another of its step is awaited);
 *            or `END` followed by plain lines the caller shows the user, each
 *            path as it is, in this order:
 *              (that of an interrupted run holds the lines of interrupted alone)
 *              `Stages done: <k> of <total>.`;
 *              `Settled by the build, off the plan:` then each
 *              non-blank line of deviations.md indented by two spaces (only
 *              when it holds one);
 *              `The final test run is done: the test files the change
 *              touched ran and what the change broke was fixed.` (once the
 *              test run returned DONE, the same with or without a test file
 *              in `changed:`), or `The final test run did not finish after a
 *              second try.` and each non-blank line of its blocked file or
 *              `No reason was written.` (`The first try of the
 *              final test run did not finish.` when the user stopped the
 *              second), none once a fix returned DONE after it;
 *              then, with a failure not repaired, the sentence of the Full
 *              flow (viber/scripts/lib/final-test-run.ts, `resultSentences`),
 *              after a finished run, after two `BLOCKED` of the final test
 *              run or of the fix and after the user stopped either:
 *                `Failures not repaired: <test> (<kind>: <reason>); ....`;
 *              `Changes of a coder to checks restored to HEAD: <paths>.` and
 *              `Changes of a coder to checks git could not restore: <paths>.`
 *              (each only with a path, see checks);
 *              `- checks | stopped by the user` (the check-writer stopped);
 *              `The checks failed after the correction of the check-writer too,
 *              so its changes were undone: <paths or none>.`;
 *              for each check it kept although violated `The check <id> was
 *              kept although the code violates it (<reason>).`;
 *              for each check reported as outdated the check-writer did not
 *              rule on, `The check
 *              <id> is outdated and was left as it is (<reason>). To settle
 *              it, run: /viber:rules check "The check <id> is outdated,
 *              correct or remove it: <reason>"` (each `"` of the reason in
 *              the command written as `'`, see outdated);
 *              `Review findings: <n>, important: <m>. Review file: <review
 *              file>` and then `No finding needed a fix.`, `The important
 *              findings were fixed, and the final test run ran once more.`
 *              (`..., bar those the outcome notes as not fixed, and ...` with a
 *              finding the coder left) or `The findings were not fixed.`; or `The review gave
 *              no numbers, so no finding was fixed. Review file: <review
 *              file>` (once the review returned);
 *              `The fix of the findings did not finish after a second try.`
 *              and its reason as above (`The first try of the fix of the
 *              findings did not finish.` when the user stopped the second);
 *              the writers' lines, in the order their returns came, <name>
 *              `memory` or `rules`:
 *                `- memory | suggested for the root CLAUDE.md and the
 *                project documents:` then each non-blank line of
 *                suggest.md indented by two spaces, on each return that
 *                found it;
 *                `- rules | notes:` then each non-blank line of rules.md
 *                indented by two spaces, likewise;
 *                `- <name> | <n> bytes over the limit, the writer dispatched
 *                once more`;
 *                `- <name> | <n> bytes over the limit after the retry, the
 *                <nodes|rules> are restored to HEAD, any changed before the
 *                writers ran left as they are` when no `kept` file is
 *                restored, else `..., the <nodes|rules> are restored to
 *                HEAD, those a coder of this run changed to their state
 *                before the writers, any changed before the run left as they
 *                are`; then `- <name> | restore to HEAD failed, the
 *                <nodes|rules> are left in the tree` when git failed, and
 *                `- <name> | restore to the state before the writers failed,
 *                the <nodes|rules> are left in the tree` when a snapshot
 *                could not be written back;
 *                `- <name> | updated | <paths>`: the reported paths it may
 *                write, none of `before`;
 *                `- <name> | left in the tree, outside what this step may
 *                write | <paths>`: each reported path it may not write, or
 *                that is no file of the repository or lies under .temp/;
 *                `- <name> | nothing to update` (`NONE`);
 *                `- <name> | stopped by the user` (`STOPPED`, see stopped);
 *                `- <name> | the writer returned <WORD>` (any other word);
 *              the extensions' lines, <name> the entry:
 *                `- extensions | no agent name, not run | <entries>`;
 *                `- extensions | no .claude/agents file, not run | <names>`;
 *                `- extension <name> | written | <paths>`: the paths it
 *                reported with `WRITTEN`, none of `before`;
 *                `- extension <name> | not committed, the user's file before
 *                the run | <paths>`: the reported paths of `before`;
 *                `- extension <name> | left in the tree, outside what this
 *                step may write | <paths>`: each reported path that is no
 *                file of the repository or lies under .temp/;
 *                `- extension <name> | returned <WORD>` (any word but
 *                `WRITTEN`, `NONE` and `STOPPED`);
 *                `- extension <name> | stopped by the user` (`STOPPED`, see
 *                stopped);
 *              `Moved to the directory of their year: <n> changes.` when the
 *              close moved some (see years);
 *              the commits' lines, one for each commit block sent, in
 *              order: `<subject> committed: <short sha>.` when HEAD moved
 *              between its block and its return, `<subject> not committed.`
 *              when it did not; <subject> is `Stage <n> is`, `The fixes of
 *              the final test run are`, `The fix of the findings is`, `The
 *              files the completed steps left are` (see interrupted) or `The
 *              writers' files are`; or
 *              `Nothing to commit.` alone (no commit block sent);
 *              what still differs from HEAD, none under .temp/, paths
 *              separated by `, `:
 *                `Left uncommitted: <paths>`: the run's paths (see
 *                commits) and those a commit block named, none of `before`,
 *                of <work> only a removal the closing commit did not take;
 *                `Left uncommitted, changed before the run too: <paths>`:
 *                the paths of `before` the record holds or a coder reported;
 *                `Left uncommitted, project documents only the user commits:
 *                <paths>`: each root PROJECT.*.md none of `before`, whoever
 *                wrote it: no commit takes one, none is restored;
 *                `Left uncommitted, written by no agent of this run:
 *                <paths>`: the rest, none of `before`; the run stays clean.
 *              A path of `before` neither recorded nor reported is never
 *              named.
 *              The table of the stages' times, one row a stage in
 *              plan order: `| Stage | Time |`, `| --- | --- |`, `| <n>.
 *              <goal> | [<h> h ][<m> min ]<s> s |` (each `|` of the goal as
 *              `\|`), from the first coder of the stage to its close, its
 *              second try and its commit included, closed by the row `| Total time | [<h> h ][<m> min ]<s>
 *              s |`, from `start` to the end; from a state that holds no
 *              `times`, `Build time: <time>.` in place of the table.
 *              Last, when a phase heading of the phases file is left without
 *              ` (built)`, the supplementary phase included: the line
 *              saying why, then `/viber:intent <outcome>`. That line is `Phase P<n>/P<t> is built. Left to build: P<m>/P<t> -
 *              <title>. Run:` for a phase left (P<n> the phase marked built,
 *              P<m> the first heading without ` (built)`, <t> the
 *              number of `### P<n> - <title>` headings), or `A
 *              phase is left to build. Run:` when either heading is off
 *              `### P<n> - <title>`.
 *              Instead, a run closed in full
 *              with no phase left, on a git branch matching a type of the
 *              `branching:` group of .claude/viber.yml (by the prefix rule of
 *              `pr-create`, ../../full-implementor/scripts/lib/build-hint.ts),
 *              ends on two lines after every other line, the Left uncommitted
 *              ones included: `The branch <name> is ready for a pull request.
 *              Run:` and `/viber:pr-create`, followed by the plan's `Issue:`
 *              value (`#<n>`, or its link as it is) only when the whole value
 *              is one issue reference; several issues or free text give the
 *              bare command, the outcome's `Issue:` line as before. No group,
 *              a detached HEAD, a branch of no type or a run outside a
 *              repository: no hint. No `gh` call is made for it. A run with
 *              the `/viber:intent` line has no hint.
 *            <id> is `stage<n>.<seq>`, `tests.<seq>`, `review.<seq>`,
 *            `fix.<seq>`, `memory.<seq>`, `rules.<seq>`, `checks.<seq>`, `ext.<name>.<seq>`, `finalize.<seq>` or `commit.<seq>`,
 *            <seq> rising with every block of the run.
 *            The rules behind the blocks:
 *              order  : the stages one at a time in plan order, never two
 *                       together; after the last stage's `DONE` the final test
 *                       run; after it, `DONE` or not, the review; with
 *                       <important> above 0 or an `important` finding in its
 *                       file the fix, else the writers; after the fix, `DONE`
 *                       or not, the writers; beside them, once the rules writer
 *                       is done, the check-writer (see
 *                       settle), then the extensions; after
 *                       them the finalizer, any
 *                       return of it but `LOST` taken as done; after it the commit of
 *                       the writers' and extensions' files and the outcome. Each
 *                       stage, the final test run and the fix is followed by
 *                       its own commit before the next step. Never a second
 *                       review.
 *              retry  : a coder's return that is no `DONE` (`BLOCKED`)
 *                       prints the same block once more under a new
 *                       id, whose coder reads the first one's reason and
 *                       settles it; its FILES are added to changed.md either
 *                       way. The second, `LOST` not counted (see lost), is a
 *                       step that did not
 *                       finish, and no user is asked. A stage interrupts the
 *                       run (see interrupted). What the final test run or the
 *                       fix left in the tree is committed, the next step
 *                       follows and the run closes in full (see problems).
 *              lost   : an agent that returns `LOST`, any but a commit, is
 *                       sent again under a new id, at the cost of no try,
 *                       alone: the others of its step go on. What it wrote
 *                       stays in the tree; the review file is removed first, a
 *                       memory or rules writer gets its earlier writes as `W`
 *                       lines and, lost on its retry, `take off:` anew. A
 *                       second `LOST` in a row of the same agent, any other
 *                       return of it between starting the count anew,
 *                       interrupts the run at its step, `STOP` with the ids
 *                       still awaited, `END` with none (see interrupted).
 *                       Kept in the optional `justLost`, dropped once the run
 *                       is interrupted.
 *              interrupted: `stop ""`, a stage the user stopped, one that did
 *                       not finish and an agent lost twice in a row keep the
 *                       reason in `interrupted`: `Stage <n> was not completed:
 *                       its agent was lost twice in a row.` (`The step "<step>"`
 *                       past the stages), `The user
 *                       stopped the run.`, `Stage <n> was stopped by the user.`
 *                       or `Stage <n> did not finish after a second try.` with
 *                       each non-blank line of its blocked file or `No reason
 *                       was written.`. `stop ""` prints `STOP` with every id
 *                       awaited, the review, a commit and the finalizer
 *                       included; once the closing commit is asked for every
 *                       step is over and it stops nothing. From then on no
 *                       agent is sent and every return, whatever its word,
 *                       counts as `STOPPED`: `WAIT`, the last one `END` with the
 *                       reason, `T<n> - <goal>: done|not completed|todo` for
 *                       each stage and the commands that resume and abandon the
 *                       run (viber/scripts/lib/run-interruption.ts). <work>
 *                       stays, no phase is marked, no finalizer and no closing
 *                       commit follows, what the agents changed is left in the
 *                       tree, bar a check a coder may not change (see checks).
 *                       Before that END one commit block, asked for once,
 *                       takes what the commits of the completed steps did not:
 *                       `untaken`, the paths of the last one that still differed
 *                       from HEAD on its return, whole when the interrupted
 *                       coder of a stage changed one too; one that a final
 *                       test run or a fix changed since (`untakenAs`, their
 *                       hashes) is half-done work and left out. A run an earlier version was
 *                       closing with a stage that did not finish (`failed`)
 *                       still closes, its phase unmarked, on `The build did not
 *                       finish. To go on from its outcome, run:` and
 *                       `/viber:intent <outcome>`.
 *              abandoned: `abandon` on an open run sends no agent and no
 *                       skill. A commit awaited that was made completes its
 *                       step. The outcome is written anew with each stage as
 *                       `done`, `not completed` or `todo`, its notes headed by
 *                       `- run | abandoned by the user, its phase is not built`
 *                       and, with every stage done, `- run | not completed from
 *                       the step "<step>" on`; at the fix the `important`
 *                       findings are noted `not fixed, the run was abandoned`.
 *                       The phase stays unbuilt (the mark of a close cut off is
 *                       taken back), what the run leaves unresolved is recorded
 *                       (see problems) and a missing phases file is created.
 *                       <work>, <store> and the <dir> of its own session are
 *                       removed; the one commit takes the removal, the outcome,
 *                       the understanding, the mockup and the phases file by the
 *                       rule of the closing commit, and the moves of a close cut
 *                       off. Every other file stays as it is, committed or not. A
 *                       lost state is recovered first (see recovered); commits
 *                       not on the branch refuse nothing, they are named. `END`
 *                       holds `The run is abandoned. Its code stays and its phase
 *                       counts as not built.`, those two facts if any, `T<n> -
 *                       <goal>: <state>` for each stage, the `Left uncommitted`
 *                       lines, `Outcome: <path>` and the `/viber:intent` command.
 *                       Killed in the commit, it is finished by the next
 *                       `abandon` or `start` (close.json). From then on that
 *                       plan is gone: both exit 2.
 *              findings: the outcome notes the findings of the review file, each
 *                       indented under its line, in the lines of the Full flow:
 *                       `- code review | <result>:`, <result> being `not fixed,
 *                       pre_existing`, `not fixed, nit`, and for the
 *                       `important` ones `fixed, not reviewed again`, `not
 *                       fixed, left by the coder` (its place named by a line
 *                       `UNFIXED | <place> | <reason>` of the report file of the
 *                       fix that returned DONE), `not fixed, disputed by the
 *                       coder` (by a line `DISPUTE | <place> | <proof>`, one
 *                       for each finding of that place, else they count as fixed; the
 *                       finding leaves the register), `not fixed, stopped by the
 *                       user`, `not fixed, the coder returned <word>` or `not
 *                       fixed, the review returned no numbers`; each such line as
 *                       `- unfixed | <place> | <reason>` or `- dispute | <place>
 *                       | <proof>`; `- code review | returned no result` for no
 *                       numbers and no finding; numbers that differ from the
 *                       file and lines off its format as in the Full flow
 *                       (`reviewNotes` of lib/simple-review.ts).
 *              problems: what the run leaves unresolved goes, on the finalizer's
 *                       return, once the phase of the run is marked, to the end
 *                       of the unbuilt phase `### P<n> - Fix what the builds
 *                       left unresolved` of the phases file, else to a new one
 *                       after the last phase (viber/scripts/lib/unresolved-phase.ts),
 *                       a line `- <kind> | <detail> | from <P dir>` each, none
 *                       twice: `important`, a finding left by the coder, every
 *                       one when the fix did not return DONE or was stopped or
 *                       the review gave no numbers (with one line for those it
 *                       counted and its file does not hold readable); `test`, a
 *                       final test run that did not finish, with its reason,
 *                       unless a fix returned DONE after it, and a fix that did
 *                       not, the first try of either too when the user stopped
 *                       the second; `stopped`, the final test run, the review, a
 *                       writer, the check-writer or an extension the user stopped. Never a
 *                       disputed finding or a judged failure.
 *              stopped: a stage coder's `STOPPED` interrupts the run at once,
 *                       no second try (see interrupted). The `STOPPED` of the
 *                       final test run or of the fix is no step that did not
 *                       finish: no second try, what it left in the tree is
 *                       committed, the next step follows (the review, the
 *                       writers), the run closes in full, and the line
 *                       `- tests | stopped by the user` or `- fix | stopped
 *                       by the user` stands under END and under `## Notes` of
 *                       the outcome; END holds no test sentence for a stopped
 *                       test run and says `The findings were not fixed.` for a
 *                       stopped fix. The `STOPPED` of the review sends no fix:
 *                       its file is not read, the writers follow and the line
 *                       `- code review | stopped by the user` stands at both
 *                       places. The `STOPPED` of the memory or the rules
 *                       writer is no step that did not finish either: its
 *                       files are restored (a `kept` one to its entry
 *                       snapshot, any other to HEAD, none of `before`), so
 *                       none of them is in the writers' commit, its notes file
 *                       is not read, the line `- memory | stopped by the user`
 *                       or `- rules | stopped by the user` stands under END
 *                       and under `## Notes` of the outcome, the other writer
 *                       is handled as ever, the step after the writers follows
 *                       the last return, and the run closes in full. The
 *                       check-writer's `STOPPED` likewise (see settle). The `STOPPED` of
 *                       an extension is no step that did not finish either:
 *                       only its out: directory <dir>/ext/<name> is removed
 *                       (the files it reported stay in the tree, none of them
 *                       in the commit), the line `- extension <name> | stopped
 *                       by the user` stands under END and is added to `##
 *                       Notes` of the outcome, which the step wrote before
 *                       sending the extension, the other extensions of the
 *                       step are handled as ever, the next extension step or
 *                       the finalizer follows the last return, and the run
 *                       closes in full.
 *              checks : on every return of a coder (a stage, the final test run,
 *                       the fix), whatever its word, before its commit or a
 *                       second try, every file under .claude/checks/ that
 *                       differs from HEAD and that the record holds or the
 *                       FILES of the return names is restored to it, a new one
 *                       removed. Left as they are: any other, a file of
 *                       `before` and one the plan names by its full path, in a
 *                       `Files:` line or anywhere in its text (a glob or a
 *                       directory names none). A restored path is dropped from
 *                       the FILES of the return. The outcome notes each once
 *                       under `## Notes`: `- checks | restored to HEAD |
 *                       <path>`, or `- checks | git could not restore it to
 *                       HEAD, the change is left in the tree | <path>`; the run
 *                       goes on, no commit of a coder step takes a refused one,
 *                       and neither line is a problem.
 *              outdated : a check the ordered change breaks on purpose. A coder
 *                       (a stage's, the final test run's, the fix's) writes it
 *                       to its `report:` file as one line `OUTDATED | <check
 *                       id> | <reason>`, read on its every return, whatever the
 *                       word; the next step follows as without it, and every
 *                       later coder dispatch names the check on its `outdated:`
 *                       line, so that no coder repairs its violations. Kept in the
 *                       optional `outdated` of state.json (`{ check, reason }`,
 *                       each check once, its first report, read with `?? []`).
 *                       The check-writer rules on the reports (see settle). One
 *                       it did not rule on stays as it is, `END` names it with
 *                       the reason and the command (see stdout) and `## Notes`
 *                       of the outcome holds `- checks | outdated, left as it
 *                       is | <id> | <reason> | <command>`: with `build.checks:
 *                       false`, without the runner and after the writer was stopped or its change
 *                       undone. The report is no problem.
 *              settle : once the rules writer returned for the last time (it
 *                       shares .claude/rules/viber/), together with the memory
 *                       writer when none is sent:
 *                       with a report of a check that exists or a finding of the
 *                       review (see register),
 *                       .claude/checks/run.test.mts installed and
 *                       `build.checks` not `false`, the script copies
 *                       .claude/checks/ and the rule file of each check,
 *                       .claude/rules/viber/check-<id>.md, and sends one `viber:check-writer`, never while
 *                       a stage, the final test run or the fix runs. Its brief
 *                       holds the lines `root:`, `runner:`, `spec: <plan>`,
 *                       `changes:`, one `outdated: <id> | <reason>` a report,
 *                       with a finding those of register, and `note:`. It writes to `note:` one line a report: `ruled:
 *                       <id> | corrected | known: <n> | <reason>`, `ruled: <id> |
 *                       removed | <reason>` or `ruled: <id> | kept | <reason>`; one
 *                       the tree contradicts counts as none. Its files are those
 *                       under .claude/checks/ and the rule files of checks that
 *                       differ from the copy and the
 *                       session record holds since it was sent, its
 *                       FILES names or a report is about, with either file of a
 *                       pair the other. A return that comes while the memory
 *                       writer is at work is kept in the optional `checks.back`
 *                       and handled after it: the runner must see no other
 *                       writer at work. On each return but
 *                       `STOPPED`, whatever the word, the script puts back the
 *                       runner and both files of each check of its files not
 *                       ruled corrected
 *                       or removed nor written for a problem that recurs (see
 *                       recur), then runs the checks itself and verifies the
 *                       pair of each check left to it: the rule file exists, or
 *                       is gone with its check, its `paths:` equal the check's
 *                       `files`, its text is one line of at most 150 bytes. The
 *                       result is
 *                       red unless every failing check is one it kept or one no
 *                       report is about that is red without its files too (they
 *                       go back to the copy for one more run, then return); a red run naming no
 *                       check is red, and so is a mismatch, on a green runner too,
 *                       its line `check <id> fails: <what>` in the log. A
 *                       mismatch on any other check is not looked at. Red first:
 *                       it is sent once more with
 *                       `red:`. Red again: its files go back to the copy, noted
 *                       `- checks | red after the correction too, the changes of
 *                       the check-writer undone | <paths> | failing: <ids>`, and
 *                       only its `kept` rulings stand. Else its files, none of
 *                       `before`, wait for the commit after the finalizer, both
 *                       of a pair or neither: one whose other file is of
 *                       `before` is noted as not committed. The
 *                       outcome notes each ruling: `- checks | corrected | <id> |
 *                       old violations: <n> | <reason>`, `- checks | removed |
 *                       <id> | <reason>`, `- checks | kept | <id> | <reason>`
 *                       (`kept although violated`). None of these is a problem.
 *                       `STOPPED` puts its files back and, as for the other
 *                       writers, is a problem: `- checks | stopped by the user`
 *                       under END and `## Notes`.
 *              register : on the review's return, its word neither `LOST` nor `STOPPED`, the
 *                       findings of its file other than `nit` are kept in the
 *                       optional `findings` of state.json (`{ review, text }`,
 *                       `review` being `review`), each once. With one, the
 *                       runner installed and `build.checks` not `false`, the
 *                       check-writer is sent also with no report, its brief with
 *                       the lines `findings: <dir>/checks-findings.md`,
 *                       `register: <root>/.claude/checks/findings.md` and
 *                       `build: <change name>-<P dir>` before `note:`. It notes
 *                       one line `class: <class> | <file>` per class of problem
 *                       a check could catch; a finding of no class gets no line.
 *                       On its last return but `STOPPED`, red or not, the script
 *                       (scripts/lib/findings-register.ts) adds to the register,
 *                       which it alone writes, one line `- <class> | <file> |
 *                       <YYYY-MM-DD> | <build>` for each class it lacks, the day
 *                       that of `start`; past 50 lines the oldest drops out. The
 *                       register rides in the commit after the finalizer, not
 *                       when it is of `before`. With no report and no check of
 *                       recur every file the writer changed is put back and no
 *                       run of the checks sends it again.
 *              recur  : a class the register holds a line of from another build
 *                       recurs; several findings of it in one build count once.
 *                       The check-writer notes, besides `class:`, one line a
 *                       class that recurs: `recurring: <class> | written | <id> |
 *                       known: <n>`, `recurring: <class> | covered | <id>` (a
 *                       check that was there catches it as it is; one the writer
 *                       changed for it is put back and does not count) or
 *                       `recurring: <class> | refused | <reason>`. A line of a
 *                       class that does not recur or naming no check of the tree
 *                       counts as none. Of the new checks the first 2 stay, each
 *                       further one is taken back. They are proven, sent back
 *                       once, undone and committed as in settle. Once the checks
 *                       are proven, every line of a class written or covered
 *                       leaves the register; refused, taken back or undone, it
 *                       stays. The outcome notes `- checks | written for a
 *                       recurring problem | <id> | <class> | old violations:
 *                       <n>`, `- checks | a recurring problem is already caught |
 *                       <id> | <class>` and `- checks | no check for a recurring
 *                       problem | <class> | <reason>`. None of these is a problem.
 *              review : `FOUND` with two numbers records them; any other
 *                       word but `LOST` and `STOPPED` (see stopped) or a value
 *                       that is not two numbers is a review that gave no
 *                       numbers: no fix, the writers.
 *              writers: after the last code-changing step (the fix, or the
 *                       review when no fix runs or it gave no numbers),
 *                       before their commit. The
 *                       memory writer when the change list is not empty; the
 *                       rules writer when
 *                       `build.rules` of .claude/viber.yml is not `false` and
 *                       a listed path matches a `paths:` glob of a rule under
 *                       .claude/rules/, the rule files of checks
 *                       (.claude/rules/viber/check-<id>.md) not asked.
 *                       The check-writer follows the rules writer (see settle).
 *                       They return in any order; the extensions follow the last.
 *              extensions: the entries of `build.extensions` of
 *                       .claude/viber.yml, as the build of full-implementor
 *                       runs them: the entries run together, as one step, but
 *                       one named `<name>!`, a step of its own after those above
 *                       it and before those below; the steps run in file order,
 *                       the next step after the last
 *                       return of the one before. An entry that is no agent
 *                       name, or has no .claude/agents/<name>.md, is noted
 *                       and not run. A return's word is the one after
 *                       `VERDICT:`: `WRITTEN` with FILES records its paths,
 *                       none of `before`, for the commit after the finalizer;
 *                       `NONE` records nothing; any other word but `LOST` is noted and
 *                       the run goes on. No step, or none left: the
 *                       finalizer.
 *              protect: `before` is never the writers': never measured,
 *                       listed as `W`, restored or removed. The writer's
 *                       files are only those an agent of the run wrote: the
 *                       hook recorded them or a FILES (changed.md, which takes
 *                       a writer's `UPDATED` too, an extension's `WRITTEN`)
 *                       named them; a memory or rules file the user edits in
 *                       parallel and no agent of the run writes is never
 *                       measured, listed as `W`, restored or committed.
 *                       `kept` is taken as before, whoever changed its files.
 *              limits : on each return, the net growth in bytes since
 *                       entering the writers step of the writer's files, none
 *                       of `before`: the memory files (300) or the files under
 *                       .claude/rules/viber/ (200), the rule files of checks
 *                       not counted; a `kept` file counts
 *                       against its entry snapshot, any other against HEAD.
 *                       A first overrun sends that writer once more, on its
 *                       own counter, with `take off: <n> bytes` and the files
 *                       it changed as `W` lines (a `kept` one only when it
 *                       differs from its snapshot); a second restores those,
 *                       a `kept` one to its snapshot, any other from HEAD.
 *              may    : the memory writer may write memory files; the rules
 *                       writer files under .claude/rules/viber/ that exist
 *                       at HEAD, never the rule file of a check. Any other
 *                       reported path is left in the
 *                       tree and noted.
 *              commits: one block at a time, each only when it holds a
 *                       path. After the `DONE` of a stage, of the final test
 *                       run and of the fix, and after either of these two that
 *                       did not finish: the run's paths that differ from HEAD and are
 *                       none of `before`: those the record holds or a coder's
 *                       FILES (changed.md) names (an entry naming a directory
 *                       covers the paths below it), and those equal to a
 *                       `Files:` entry of a stage sent so far or to the
 *                       `Test:` path (a directory or glob entry names none),
 *                       and the phases file and the mockup; never a check no coder may
 *                       change (see checks); with them, never alone, the
 *                       two files of <work> (see work);
 *                       a run's path an earlier commit did not take rides
 *                       along;
 *                       the next step follows its return, or the `DONE` at
 *                       once when it holds no path. After the finalizer: the
 *                       files a writer changed since entering the writers
 *                       step and may write, none of `before`, an agent of the
 *                       run wrote (see protect), then the check-writer's and the
 *                       register (see settle, register), then the paths
 *                       the extensions reported that differ from HEAD, then
 *                       the outcome, the mockup and the
 *                       understanding, each when it differs from HEAD, then the phases
 *                       file, one the end created too, when it differs from
 *                       HEAD and is none of `before`, then the removal of the files of <work> HEAD holds,
 *                       then the changes of years. The finalizer's return
 *                       taken again prints that block once more under its id,
 *                       or END when git made it since; its own return with that
 *                       removal still to commit prints it once more too, a
 *                       second one ends the run. In another session, or on a
 *                       new `start`, <work> gone and the run without its END:
 *                       `start` or `abandon` on <work>/plan.md has the script make
 *                       that commit, none when git made it, and prints END
 *                       (close.json). A path holding
 *                       a blank, a comma or an apostrophe is in none: the
 *                       commit skill cannot read it in a list. The script never reads what the skill
 *                       returned: a commit is made when HEAD moved.
 *              years  : on the finalizer's return each finished change that
 *                       lies in docs/<specifications>/ itself is moved to its
 *                       <year>/ and named by its new path in the tracked .md
 *                       files below docs/ that do not differ from HEAD, bar one
 *                       whose path the commit skill cannot read:
 *                       viber/scripts/lib/spec-years.ts says which are. The
 *                       commit then names docs/<specifications> in place of
 *                       every path below it, so none is moved while a file
 *                       there differs from HEAD that the commit would not take:
 *                       a later build does it. `tidy` holds the moves and the
 *                       files, saved before the first one: the same return
 *                       taken again after an interruption finishes them.
 *   stderr : one line naming the cause when the exit is 2, the usage on a call
 *            that matches no form.
 *   exit   : 0 with blocks on stdout; 2 on bad usage, a bad session id, an
 *            unreadable plan, a plan with no stage heading, a `start` outside a
 *            git repository with a commit, a `start` with no record id, one
 *            naming no file or a record that cannot be written, a `start`
 *            whose mockup cannot be read or whose phase is refused (see
 *            phase), a return before `start`, a state that cannot be read
 *            on any call but `start` and `abandon`, or written, a lost one whose
 *            commits git cannot read, an `abandon` of a plan in no <work>, or a
 *            resume of a run whose base or a recorded commit
 *            of a completed stage is not on the branch (`simple.sh: not on this
 *            branch: ...`, naming each, nothing written) (stdout empty).
 */

import { projectTree } from "../../full-planner/scripts/lib/adapters/tree.ts";
import { nodeFs } from "../../full-implementor/scripts/lib/adapters/fs.ts";
import { gitCommand } from "../../full-implementor/scripts/lib/adapters/git.ts";
import { checksRunner } from "../../full-implementor/scripts/lib/adapters/runner.ts";
import { runSimple } from "./lib/simple-run.ts";

const result = runSimple(process.argv.slice(2), process.cwd(), { fs: nodeFs, git: gitCommand, runner: checksRunner, tree: projectTree });
process.stdout.write(result.stdout);
process.stderr.write(result.stderr);
process.exitCode = result.exit;
