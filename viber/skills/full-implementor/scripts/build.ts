/*
 * build.ts - drives the build of an approved plan one event at a time. The
 * entry holds no logic: lib/build-run.ts routes the call.
 *
 * It exists because everything a build decides between two agents is a fact of
 * the plan, the tree and the files the agents wrote: which task starts, what a
 * coder is handed, whether a review passed, when a task is committed or held,
 * which step closes the run. A model that decides these drifts over a long
 * run; here the full-implementor skill only reports each agent's return and sends
 * the blocks printed in answer, a skill to start among them. Free text never passes through the skill:
 * reasons, findings and notes travel in files.
 *
 * Contract:
 *   argv   : <plan> start <record-id>
 *            <plan> <id> <WORD> [<FILES>]
 *            <plan> stop <names>
 *            <plan> abandon
 *            <plan>  : the landed plan (plan.sh land); a relative path resolves
 *                      against the cwd, then the project root. Its `Intent:` line
 *                      names the `intent.md` whose directory is the run's; a
 *                      plan of an older version has a `Spec:` line in its
 *                      place, naming the `spec.md` its requirements and
 *                      technical sections lie in. Its `ADR:` lines name the decision records
 *                      staged for it, its `Issue:` line (`#<n>` or an issue
 *                      link, none on a pull request link) the run's issue.
 *                      An argument that is no readable file but holds a
 *                      `Plan: <path>` field (the landed plan's lines, on one
 *                      line with blanks between the fields or on lines of
 *                      their own) is read as the path of its last such field.
 *                      One with neither (bare paths, `<intent> <plan>`) is read
 *                      as its first blank-separated word that is a readable
 *                      file holding an `Intent:` or `Spec:` line. These
 *                      lines and the `Issue:`, `ADR:` and `Phases:` ones are
 *                      read only above the first `## ` heading of the plan.
 *            start   : opens the run, or resumes one a session left before
 *                      its `END` or an interruption (a run that ended
 *                      any other way is closed, see end): a
 *                      task that is done stays done (its commit finished, see
 *                      git), every other starts over, a held one included,
 *                      with two new attempts and its half-done files (see
 *                      `interrupted` below), and a run interrupted in a step
 *                      of the close goes on there (see `resumed` below).
 *                      On another machine the run resumes from its commits:
 *                      <plan> is then <work>/plan.md. So does one whose
 *                      state file is lost (see `recovered` below); one whose
 *                      commits are not on the branch is refused (see exit).
 *                      <record-id> is the session id the skill hands
 *                      (`${CLAUDE_SESSION_ID}`): `start` opens the session
 *                      record of that id (lib/build-record.ts, through
 *                      scripts/lib/session-record.ts: <root>/.temp/viber/
 *                      records/<id>, begun with the one line `# run: <name>`,
 *                      no entry, unless the id kept by an earlier `start` has
 *                      its file still) and every `END` closes it. The record is
 *                      the run's while that first line names it: one another
 *                      run opened since for the same session (the Simple and
 *                      Direct flows open theirs empty, a Full flow run under
 *                      its own name) is read as none and is neither marked
 *                      nor closed. The id is kept between two calls in
 *                      <root>/.temp/viber/<name>/record.json, beside the lock,
 *                      never committed, removed with that directory; state.json
 *                      holds no record field. A `start` with no record id, one
 *                      naming no file (anything but letters, digits, `.`, `_`,
 *                      `-`, or only dots) or one whose record cannot be written
 *                      exits 2 with one stderr line and writes no state.
 *                      After a resume only the session of the current `start`
 *                      counts, once the half-done files were read from the
 *                      record of one that died: a `start` whose id differs from the kept one
 *                      removes the record file of the kept id while it is the
 *                      run's, opens a record with no entry for the new id and
 *                      keeps the new id; a `start` with the kept id whose
 *                      record is still the run's leaves every entry of it in
 *                      place, and begins anew one another run opened since.
 *            <id>    : the `id:` of the block that sent the agent returning.
 *            <WORD>  : the word of the `STATUS:` or `VERDICT:` line of its
 *                      return, `LOST` when it returned none, `SILENT` for a
 *                      reviewer that finished and left the line out (its
 *                      report decides, see review), `STOPPED` when
 *                      the user stopped the agent (the skill sends it for an
 *                      agent it stopped with TaskStop at the user's word).
 *                      For the `code-review` skill: `FOUND`, `LOST` when it
 *                      did not start or failed, or `STOPPED`.
 *            <FILES> : the value of its `FILES:` line, when it returned one:
 *                      repo-relative paths separated by commas. With
 *                      `FOUND` the two numbers `<findings> <important>`,
 *                      none when the review gave none.
 *            stop    : the user's word to stop, <names> separated by commas or
 *                      blanks (scripts/lib/stop.ts). Prints `STOP` and the ids of
 *                      the running agents it means, one a line, for the skill to
 *                      stop and report as `STOPPED`, or one line `SAY: Nothing
 *                      stopped.` or `SAY: That step already finished.`. Never
 *                      names the finalizer. Changes nothing.
 *                      With no name (`stop ""`) it interrupts the run (see
 *                      `interrupted` below).
 *            abandon : ends an open run with no agent (see `abandoned` below),
 *                      printing `END`.
 *            INTERIM : as <WORD>, an agent that will return again: `WAIT`,
 *                      nothing changes.
 *            A return no step awaits (a repeat, an unknown id) changes nothing
 *            but the commits every call finishes first (see git).
 *   cwd    : any directory inside the host project, a git repository with a
 *            commit.
 *   reads  : the plan, for one with a `Spec:` line that spec, the phases file
 *            the `Phases: <path>` line of the plan (of that spec) names (absolute, or relative to the
 *            project root; none: a change never split), the tree,
 *            .claude/viber.yml (`build.rules`, `build.qa`, `build.parallel`,
 *            `build.checks` and `build.extensions` only) and the files the agents wrote under
 *            <work>.
 *   writes : <spec dir> is the directory of `intent.md` (of the spec), the run directory: the
 *            phase directory docs/<specifications>/<year>/<change>/P<n>[-<k>] of its
 *            change (lib/phase-dir.ts and lib/spec-years.ts of scripts/; a change begun before the
 *            year directories: docs/<specifications>/<change>/P<n>[-<k>]); <name> is the run's key,
 *            `<change>-P<n>[-<k>]` (a run directory that is no phase directory:
 *            its own name), <work> is <spec dir>/work. Commit subjects name
 *            the run `<change>/P<n>[-<k>]`. A state file holds no path of
 *            this machine.
 *            <work>/plan.md        : the plan as started, <spec dir>/plan.md
 *                      from the end on.
 *            `spec:` of a close agent's body or brief names the document
 *                      of the requirements: <work>/plan.md, the same file as
 *                      its `plan:`; for a plan with a `Spec:` line that spec.
 *            <spec dir>/outcome.md : the state of each task and the notes of
 *                      the run, rewritten on every call until the finalizer
 *                      returned; each `DECISION | <open> | <chosen>` line of
 *                      a coder's notes file as the note `- decision | <open>
 *                      | <chosen>`, once, read when that coder returns `DONE`
 *                      (a final-review fix coder: on any return); the line `Issue: <#n or link>` under its
 *                      title when the run has an issue; the
 *                      `Phases: <path>` line under it (or under the title)
 *                      when the change has one, added at `end` when that
 *                      creates it, its path relative to the root.
 *            phases file : a run whose every task is done, whatever its
 *                      tests, appends ` (built)` at `end`
 *                      to the `### P<n> - <title>` heading of its phase (n of
 *                      <spec dir> `P<n>` or `P<n>-<k>`; a run in no phase
 *                      directory: the first heading without it) when it lacks
 *                      it.
 *                      Then what the run leaves unresolved is recorded (see
 *                      `phase` below). With no file it is created, beside the
 *                      phase directory (a run in no phase directory: inside
 *                      it), as `### P1 - <title of the outcome>`, for a run
 *                      with a problem to record or an abandoned one, whose
 *                      heading stays unbuilt.
 *            <work>/state.json     : the run between two calls: `base` (HEAD
 *                      at the first start), `before` (the files that differed
 *                      from HEAD then), each task's state (todo, coder,
 *                      review, done, held, skipped) and counters, the close
 *                      step, `started` (the time of the last `start`), the
 *                      optional `started` and `ended` of a task (the time its
 *                      first coder was sent and that of its commit or hold), the
 *                      optional `proven` of a task (see `proof` below), the
 *                      optional `close.problems` and `close.phase` (see `phase` below), the
 *                      optional `close.tidy` (see `end` below), the
 *                      optional `cut`, `half`, `resume`, `tested` and
 *                      `failing` of `close` (see `resumed` below), the
 *                      optional `close.commit` (see git), the
 *                      optional `untaken` and `half` of a task (see `interrupted` below), the
 *                      optional `interrupted` (see `interrupted` below), the
 *                      optional `issued` (see `recovered` below), the
 *                      optional `outdated` (see `outdated` below) and the
 *                      optional `findings` (see `register` below).
 *            <work>/tasks/T<n>.md  : the cut of a task: its block without
 *                      `Model:`, `Blocked-by:` and `Consumes:`, each DoD clause as
 *                      `- DoD.<k>:`, the `R` items its `Covers`
 *                      names, whole, `## Mockup` with the path of <change>/prototype.html (the
 *                      directory above <spec dir>; <spec dir>/prototype.html
 *                      in a run of an earlier version) when that file exists, an `R` names it and
 *                      the task covers that `R` or carries `UI:`,
 *                      the sections Out of scope, Must not change,
 *                      Decisions, Constraints, Root cause and Assumed whole,
 *                      of Contracts each contract that names a covered `R`
 *                      or a sub-item of one (`R1-R3`, `R1-3` and `R1 to R3` name all three) and
 *                      each that names no declared `R` outside a code block.
 *                      A contract is a `###` heading with all below it, else a
 *                      paragraph with the lists, tables and code blocks below
 *                      it, else a top-level list item with what is below it.
 *                      All of it is cut from the plan; for a plan with a
 *                      `Spec:` line from that spec, its Contracts whole into
 *                      every task. Last, under `## Built before`, the title,
 *                      `Delivers`, `Files` and `Produces` of each `Blocked-by`
 *                      task and, under `## Built beside`, the title and
 *                      `Produces` of each `Consumes` task.
 *            <work>/diff/T<n>.diff : the task's work against HEAD, built on a
 *                      copy of the index.
 *            <work>/fix/           : what a coder is handed to fix.
 *            <work>/changes.md, facts.md : the inputs of the close agents;
 *                      memory-changes.md, rules-changes.md, qa-changes.md : the
 *                      change list of each writer of the trio.
 *            <work>/checks-brief.md, checks-changes.md, checks-findings.md :
 *                      the inputs of the check-writer, checks.md its note (see
 *                      `settle` and `register`).
 *            <root>/.claude/checks/findings.md : the register of recurring
 *                      problems (see `register`).
 *            docs/adr/<name>       : on `start`, each file an `ADR:` line of
 *                      the plan names (repo-relative or absolute) is moved
 *                      here under its own name, a record of that name
 *                      replaced (lib/build-adr.ts). A file that is gone with
 *                      no record of its name here, or that cannot be moved, is
 *                      noted in the outcome.
 *            <root>/.temp/viber/<name>/record.json : `{"record": "<id>"}`,
 *                      the record id of the last `start`, and `marks`, the
 *                      record length when a coder of a task (`T<n>`) or a step
 *                      of the close was last sent.
 *            <root>/.temp/viber/<name>/prompts/<id>.md : the prompts of a dispatch
 *                      (scripts/lib/prompts.ts), the first line of its body,
 *                      `prompts: <path>`: the parts of its agent's instructions that
 *                      hold for it, by its labels, its task file and whether the
 *                      runner of the checks is installed. None for an agent whose prompt is whole.
 *                      A task of `TDD: none (verify)` gives its coder and its
 *                      reviewer the parts on a verification test and on the kind
 *                      its definition in `Files` names
 *                      (`.claude/verification/defs/<kind>-<slug>.mts`): no step
 *                      of the build runs that test, its `Verify` runs none.
 *            <root>/.temp/viber/<name>/lock/ : held for the length of
 *                      one call; it names a process, so it is never committed.
 *            <root>/.temp/viber/<name>/checks-before/, checks-before-rules/,
 *                      checks-red.log : the copies of .claude/checks/ and of the
 *                      rule files of checks made before the check-writer, and the
 *                      output of its red run with the mismatches of its pairs.
 *            <root>/.temp/viber/<name>/qa-comment.md : the body of the
 *                      qa comment, removed once gh returned.
 *            git    : `chore(viber): start <change>/P<n>` on the first `start`,
 *                      of <spec dir> whole when it lies in the repository and
 *                      of the phases file when one exists,
 *                      once its files are written, before
 *                      the records; a `start` finding <work>/state.json at
 *                      HEAD makes none, and a refusal is noted in the outcome
 *                      and retried on the next `start`. Then
 *                      `docs(viber): decision records` on `start`, of the
 *                      records under docs/adr/ the plan names that differ from
 *                      HEAD; a refusal is noted in the outcome and the records
 *                      stay in the tree, for the next `start` or the close
 *                      commit below. One commit a task, `T<n> - <title>`,
 *                      of its literal `Files` paths, the paths its coder
 *                      reported, its half-done files (`half`) and, of the files a glob of its `Files`
 *                      matches, only those the session record of the call
 *                      holds, bar the half-done work of another task
 *                      (`claimed`, `half`), or a `FILES:` value named (a path a glob of its
 *                      own `Files` matches is kept as named; one in the
 *                      `Files` or the reports of another unfinished task is
 *                      noted as `conflict` and left out, bar one those tasks
 *                      mark `~`): a parallel edit of
 *                      a glob match neither recorded nor named stays out of
 *                      the commit, of `diff/T<n>.diff` (cut over the same
 *                      paths) and of the note `- left in the tree | ...` of a
 *                      held task. None when they hold no
 *                      change. Every call, before its event, finishes the
 *                      commit of each task done with no sha and no
 *                      `no-change` (a call killed in that commit): its sha is
 *                      read from the line of its subject in `git log
 *                      <base>..HEAD`, of a commit that changed
 *                      <work>/state.json alone, as every commit of this run
 *                      does and none of another; with none and its paths still differing
 *                      from HEAD it is committed now, a refusal opening a fix
 *                      round; clean paths leave it as it is. On `start` it
 *                      runs after the work files are cleared: that commit
 *                      carries the task's notes alone. A commit of the close is
 *                      kept in `close.commit` while git makes it: a call killed
 *                      in it leaves it to the next return or `start`, which
 *                      makes it, none when it went through, and goes on past
 *                      the agent whose files it takes. Then, on entering
 *                      the close, `chore(viber): files the tasks left`, of
 *                      the paths of the run that differ from HEAD and no task
 *                      commit took, none of `before`, of <spec dir> or of
 *                      .temp/: a path is the run's when the session record
 *                      holds it, a task's coder reported it outside its
 *                      `Files` or it is noted as `conflict`, or it is a
 *                      literal `Files` path of a task whose coder was sent (another
 *                      task's only by the record or a report; a glob match
 *                      only by the record or a report) or the docs/adr/ path
 *                      of an `ADR:` line of the plan. Any other dirty path,
 *                      a parallel edit of the user, stays uncommitted and no
 *                      commit is made when no path of the run is left; a
 *                      refusal is noted in the outcome. An interrupted run
 *                      makes it before its `END`, of what its done tasks left
 *                      alone (see `interrupted`). Then
 *                      `fix(viber): final review`,
 *                      `fix(viber): post-test repair`, `docs(viber):
 *                      project memory`, `docs(viber): project rules`,
 *                      `docs(viber): qa scenarios`,
 *                      `chore(viber): project checks` and
 *                      `chore(viber): extension <name>` at the close, each
 *                      only when its agent changed a
 *                      file; then `chore(viber): close <change>/P<n>`, or, for an abandoned run,
 *                      `chore(viber): abandon <change>/P<n>` alone. When <spec dir>
 *                      lies in the repository, every other commit also takes
 *                      its work/plan.md, outcome.md,
 *                      <work>/state.json (the state as of that commit) and
 *                      <work>/tasks/, and of <work> only the step's own files:
 *                      a task's notes, blocked, diff, review and fix files, the
 *                      fix coder's report, fix, notes and blocked files, the
 *                      code review's result file, the
 *                      memory writer's suggest.md, the rules writer's rules.md,
 *                      the check-writer's checks.md,
 *                      each writer's own change list, an extension's
 *                      ext/<name>; never the work of another agent in flight.
 *                      The qa commit takes of <spec dir> beyond those only the
 *                      qa.md its writer reported. `close`
 *                      takes <spec dir> whole, the phases file and the mockup
 *                      when they differ from HEAD, and the changes `end` moves
 *                      with the files it corrects. Each commit takes its
 *                      paths alone through a private index and runs the hooks.
 *                      The phases file and the mockup are the build's own, as <spec dir> is:
 *                      no change list, `before` or `Left uncommitted` line
 *                      names them.
 *            end    : every run lying in the repository, one with
 *                      failing tests too, none that is
 *                      interrupted: <work> and
 *                      <root>/.temp/viber/<name> are removed, of the run nothing is
 *                      moved but <work>/plan.md to <spec dir>/plan.md (not that
 *                      of a plan with a `Spec:` line), and <spec dir> is
 *                      committed where it lies (`close`). It keeps intent.md,
 *                      plan.md (or spec.md), outcome.md and qa.md.
 *                      Before the removal, each finished change that lies in
 *                      docs/<specifications>/ itself is moved to its <year>/ and
 *                      named by its new path in the tracked .md files below docs/
 *                      that do not differ from HEAD: lib/spec-years.ts of
 *                      scripts/ says which are. `close.tidy` holds the moves
 *                      and the files, saved before the first one: a call killed
 *                      there is finished by the next end. <root>/.temp/viber/<name>/close.json
 *                      holds the `close` commit and the lines of `END` from
 *                      before the removal until that commit returned: the next
 *                      call of a run killed between makes it and prints `END`.
 *   stdout : blocks, a blank line between two, after a recovery the line
 *            `SAY: The state file of the run could not be used. ...` before
 *            them (see `recovered` below):
 *              TASKS
 *              <status> | <subject>
 *            first, when the call changed the session's task list (lib/
 *            build-list.ts): one line for each entry whose status it changed,
 *            every entry on `start`, none with `END`. <status> is `pending`,
 *            `in_progress` or `completed`. An entry is a plan task, its
 *            subject that of its commit (`T<n> - <title>`; a held or skipped one reads
 *            `pending`), or a close step: `Final review`, `Final
 *            test run`, `Update project memory`, `Update project rules` (not
 *            with `build.rules: false`), `Write QA scenarios` (only with
 *            `build.qa: true`), `Settle outdated checks` (only with a report
 *            or a finding of a review, the runner installed and `build.checks` on), `Run extensions` (only with a
 *            `build.extensions` step), `Finalize`. The three writers' entries
 *            turn `in_progress` together, each `completed` on the last return
 *            of its own writer; `Settle outdated checks` turns `in_progress` as
 *            the check-writer is sent, beside them, `completed` once its work
 *            is judged.
 *            Then
 *              DISPATCH: <agent type> | id: <id> [| model: <model>] [| effort: high]
 *              <body lines: the agent's prompt, verbatim>
 *            and, with the final reviewer's,
 *              SKILL: code-review | id: <id>
 *              <one line: the arguments of the skill, verbatim>
 *            or the single line `WAIT` (agents are in flight, nothing to
 *            send), or `END` followed by the summary lines, plain sentences
 *            the skill writes in the conversation's language: first `Tasks:
 *            <total>. With problems: 0.`, `The tests fail.`
 *            on FAIL, `The test result could not be read.` on UNKNOWN,
 *            `The user stopped the tests.` on STOPPED,
 *            `Changes of a coder to checks restored to HEAD: <paths>.` and
 *            `Changes of a coder to checks git could not restore: <paths>.`
 *            (each only with a path, see `checks` below), `The checks failed
 *            after the correction of the check-writer too, so its changes were
 *            undone: <paths or none>.`, for each check it kept although
 *            violated `The check <id> was kept although the code violates it
 *            (<reason>).`, for each check reported as outdated it did not rule
 *            on `The check <id> is outdated and was left as
 *            it is (<reason>). To settle it, run: /viber:rules check "The check
 *            <id> is outdated, correct or remove it: <reason>"` (each `"` of
 *            the reason in the command written as `'`),
 *            `The outcome has no summary.`, `Moved to the directory of their
 *            year: <n> changes.` when `end` moved some, `Git refused the commit:
 *            <dir> is left uncommitted.` (`..., with the changes moved to the
 *            directory of their year.` with such moves) when the `close` commit
 *            was refused, up to four lines naming the files that differ from
 *            HEAD, none of <spec dir> or .temp/ (a group with no path prints
 *            no line): `Left uncommitted: <paths>` (the run's own paths: the
 *            session record holds them, or a `FILES:` line, a conflict note,
 *            a literal `Files` entry of a task or an `ADR:` line of the plan
 *            named them), `Left
 *            uncommitted, changed before the run too: <paths>` (a file of
 *            `before` the record holds or a `FILES:` line named; it is only
 *            named, never committed or restored), `Left uncommitted, project
 *            documents only the user commits: <paths>` (each root
 *            PROJECT.*.md none of `before`, whoever wrote it: no commit of
 *            the run takes one, none is restored) and `Left uncommitted,
 *            written by no agent of this run: <paths>` (every other file,
 *            none of `before`; the phase is still
 *            marked built and the pull request hint stays), when the run
 *            leaves something (see `phase` below) `Left unresolved: <count>
 *            <kind>, ...`, a line `- <kind> | <detail>` each and `Recommended:
 *            build the supplementary phase P<n> - <title>, which fixes these.`,
 *            or `None of these needs a phase of its own.` with only `Nit` and
 *            `pre_existing` ones, `Outcome: <spec dir>/outcome.md`, the table of the tasks'
 *            times, one row a task in plan order: `| Task | Time |`, `| ---
 *            | --- |`, `| T<n> - <title> | [<h> h ][<m> min ]<s> s |` (each
 *            `|` of the title as `\|`), from the first coder of the task to
 *            its commit or its hold, its reviews and fix rounds included,
 *            `-` for a task never sent, closed by the row `| Total time |
 *            [<h> h ][<m> min ]<s> s |`, from the last `start` (none from a
 *            state saved before that field; from a state that holds no task
 *            time, `Build time: <time>.` in place of the table), and last `/viber:intent <spec
 *            dir>/outcome.md`, when a phase heading without ` (built)` is left,
 *            the supplementary phase included:
 *            the next intent run goes on from the outcome,
 *            no step is handed to the user. The line before it says why: `Phase P<n>/P<t> is built. Left to build: P<m>/P<t> - <title>.
 *            Run:` for a phase left (P<n> the phase marked built, P<m> the
 *            first heading without ` (built)`, <t> the number of
 *            `### P<n> - <title>` headings), `A phase is left
 *            to build. Run:` when either heading is off `### P<n> - <title>`.
 *            A run with no phase left, on a git
 *            branch matching a type of the `branching:` group of
 *            .claude/viber.yml (by the prefix rule of `pr-create`, lib/
 *            build-hint.ts), ends instead on two lines after the table: `The
 *            branch <name> is ready for a pull request. Run:` and `/viber:pr-create`
 *            with the run's issue (`#<n>`, or its link as it is) when the
 *            plan's `Issue:` line holds one. No group, a detached HEAD, a
 *            branch of no type or a run outside a repository: no hint. A file
 *            left uncommitted does not hold it back, and no `gh` call is made
 *            for it. A run with the `/viber:intent` line has no hint.
 *            The rules behind the blocks:
 *              start  : a task starts once every task it runs after is done
 *                       (its `Blocked-by`, each lower-numbered task sharing
 *                       a file, each whose glob matches a literal path of
 *                       the other and each whose glob matches a literal path
 *                       of an earlier task that a glob of it matches too; a
 *                       file both tasks mark `~` holds neither back),
 *                       and fewer than `build.parallel` coders are at work (3
 *                       with no such key or no whole number from 1 up), one
 *                       `Tests: integration` task at a time. A reviewer takes
 *                       no place and never waits, nor does a later coder of a
 *                       started task, which may pass that number. Its coder runs on its
 *                       `Model:`, with `effort: high` only on a `Hard:` line,
 *                       every later coder of the task on opus at high effort,
 *                       as are the coders of the close.
 *                       A task not started yet also waits while another is at
 *                       work and a file of its `Files`, not marked `~`,
 *                       differs from HEAD by a change of the session.
 *                       The body of a coder has the line `busy: <root>/.temp/
 *                       viber/<name>/busy.md`, rewritten by every call: the
 *                       files of each task at work, `T<n> | <path>, <path>`.
 *                       The bodies of a coder and a reviewer have the line
 *                       `shared: <path>, <path>` with the files the task
 *                       and another one both mark `~`, and those its coder
 *                       reported that another one marks so, none without one.
 *                       The body of the reviewer of a `Tests: integration` task has the
 *                       line `ran: <log>`, the last `Verify` log of the coder,
 *                       when it ends with `exit=0`: it is read, the tests are
 *                       not run again.
 *              coder  : after `DONE` the tree is held to `Files` (a `+` path
 *                       exists, a `-` path is gone, any other exists) and
 *                       `FILES` to files of the repository outside .temp/ (a
 *                       directory fails); a `FILES` path in the `Files` of
 *                       another task at work, or that one reported, is
 *                       noted as `conflict` and left out of the commit (the
 *                       close commits it, see git), unless each such task
 *                       marks it `~`: it is then this task's too, as is
 *                       one of a task not at work. A path a glob of `Files`
 *                       matches that differs from HEAD, none of `before`,
 *                       while neither the session record nor `FILES` names it
 *                       (a command's change, or a parallel edit) fails the
 *                       check once a path (`asked` in the task's state): one
 *                       the coder leaves out again stays out of the commit. So
 *                       does a path that differs from HEAD, none of `before`,
 *                       which no task's `Files` hold and neither the session
 *                       record nor a coder names, a blocked one too: asked of one
 *                       task alone, once a task, and only on a return with no other coder at work, who may
 *                       still name it. One an agent of the run wrote and
 *                       nobody named is asked of a task, once a path, on a
 *                       return with another coder at work, or when an
 *                       uncompleted task counts it as its own (`claimed`) and
 *                       it was written since the returning coder was sent. A
 *                       file of `shared:`, none of `before` that no task of
 *                       the run committed yet, whose diff against HEAD takes
 *                       out a line and does not put it back in the same place,
 *                       no unchanged line between (a comma or semicolon added
 *                       at its end or an entry added in it aside) fails it
 *                       once too, the lines named; still gone after that, they
 *                       are the note `- lines gone | <path> | ...`. A failed
 *                       check and `BLOCKED` each send the coder once
 *                       more; the second in a row holds the task (`LOST` is
 *                       none of them, see `lost`). A
 *                       `BLOCKED` whose reason has a line `WAIT | <path>`
 *                       for a file of another task counts as none, once a
 *                       path: the task goes back to `todo` and starts again
 *                       once the tasks then at work on it are not. A check that
 *                       fails only on paths of `asked`, each for the first
 *                       time, sends the coder too and counts as none of them.
 *                       `STOPPED` holds the task at once, with the reason
 *                       `stopped by the user` and no second try: every task
 *                       running after it is skipped and the independent tasks
 *                       go on.
 *              checks : on every return of a coder, whatever its word (a task's,
 *                       `final-fix`, `test-fix`, `test-judge`), before its diff,
 *                       review or commit, every file under .claude/checks/ that
 *                       differs from HEAD and that the session record holds or
 *                       the `FILES:` of the return names is restored to it, a
 *                       new one removed. Left as they are: any other, a
 *                       parallel edit of the user, a file of `before` and one a task of the plan, any of them,
 *                       names literally in `Files` (a glob match is restored). A
 *                       restored path is dropped from the `FILES:` of the return.
 *                       The outcome notes each once under that coder's task or
 *                       `### Close`: `- checks | restored to HEAD | <path>`, or
 *                       `- checks | git could not restore it to HEAD, the change
 *                       is left in the tree | <path>`; the build goes on and no
 *                       commit takes a refused one.
 *              outdated : a check the ordered change breaks on purpose. A coder
 *                       (a task's, `final-fix`, `test-fix`, `test-judge`) notes
 *                       it as one line `OUTDATED | <check id> | <reason>` in its
 *                       `notes:` file, read on its every return, whatever the
 *                       word; the task or step goes on as without it. Kept in the
 *                       optional `outdated` of state.json (`{ check, reason }`,
 *                       each check once, its first report, read with `?? []`),
 *                       which a resumed `start` leaves in place. A failure of
 *                       the final test run named `check <id> in <path>` of such
 *                       a check goes to no repair or judging coder and with no
 *                       other failure `tests` is `PASS`: the report is no
 *                       problem of the supplementary phase. Reported by a `test-fix` or
 *                       `test-judge` coder that returns another word than
 *                       `DONE`, it leaves `tests` `FAIL` as before. The step
 *                       `checks` rules on the reports (see `settle`). One no
 *                       check-writer ruled on stays as it is, `END` names it
 *                       with the reason and the command (see stdout) and
 *                       `### Close` notes `- checks | outdated, left as it is |
 *                       <id> | <reason> | <command>`: with `build.checks:
 *                       false`, without the runner and after the writer was stopped or its change undone.
 *              settle : once the rules writer returned for the last time (it
 *                       shares .claude/rules/viber/), together with the memory
 *                       and QA writers when none is sent: with a report of a check that
 *                       exists, .claude/checks/run.test.mts installed and
 *                       `build.checks` not `false`, the script copies
 *                       .claude/checks/ and the rule file of each check,
 *                       .claude/rules/viber/check-<id>.md, and sends one `viber:check-writer` (id
 *                       `checks.<n>`). Its body is `brief: <work>/checks-brief.md`,
 *                       a file of the lines `root:`, `runner:`, `spec:`,
 *                       `changes:`, one `outdated: <id> | <reason>` a report and
 *                       `note:`. It writes to `note:` one line a report: `ruled:
 *                       <id> | corrected | known: <n> | <reason>`, `ruled: <id> |
 *                       removed | <reason>` or `ruled: <id> | kept | <reason>`; one
 *                       the tree contradicts counts as none. Its files are those
 *                       under .claude/checks/ and the rule files of checks that
 *                       differ from the copy and the
 *                       session record holds since it was sent, its
 *                       `FILES:` line names or a report is about, with either
 *                       file of a pair the other. A return that comes while the
 *                       memory or the QA writer is at work is kept in the
 *                       optional `close.checks.back` and handled after the last
 *                       of them, in the step `checks`: the runner must see no
 *                       other writer at work. On each return
 *                       but `STOPPED`, whatever the word, the script puts back
 *                       the runner and both files of each check of its files not
 *                       ruled corrected or removed nor written for a problem that
 *                       recurs (see `recur`), then runs the checks itself and
 *                       verifies the pair of each check left to it: the rule file
 *                       exists, or is gone with its check, its `paths:` equal the
 *                       check's `files`, its text is one line of at most 150
 *                       bytes. The
 *                       result is red unless every failing check is one it kept
 *                       or one no report is about that is red without its files
 *                       too (they go back to the copy for one more run, then
 *                       return); a red run
 *                       naming no check is red, and so is a mismatch, on a green
 *                       runner too, its line `check <id> fails: <what>` in the
 *                       log. A mismatch on any other check is not looked at. Red first: it is sent once more,
 *                       its body with the line `red: <log>`. Red again: its files
 *                       go back to the copy, noted `- checks | red after the
 *                       correction too, the changes of the check-writer undone |
 *                       <paths> | failing: <ids>`, and only its `kept` rulings
 *                       stand. Else its files, none of `before`, are committed,
 *                       both of a pair or neither: one whose other file is of
 *                       `before` is noted as not committed.
 *                       `### Close` notes each ruling: `- checks | corrected |
 *                       <id> | old violations: <n> | <reason>`, `- checks | removed
 *                       | <id> | <reason>`, `- checks | kept | <id> | <reason>`
 *                       (`kept although violated`). `STOPPED` notes `- checks |
 *                       stopped by the user` and puts its files back. None of
 *                       these leaves the phase unbuilt. State: the optional
 *                       `ruling` of an entry of `outdated` and the optional
 *                       `close.checks`. A run resumed before the
 *                       writer returned sends it again, on the same copy when it is still there;
 *                       a kept return is judged against that copy, without it the writer is sent again;
 *                       and one that died in the commit makes that commit alone.
 *              register : the Critical findings of every task review and of the
 *                       final review, and the `important` and `pre_existing`
 *                       findings of `code-review` as `- <severity> | <file> | <problem>`, are kept in
 *                       the optional `findings` of state.json (`{ review, text }`,
 *                       `review` being `T<n>`, or `final` for both reviews of the
 *                       final step, read with `?? []`), one a later round of the same
 *                       review repeats once; a resumed `start` leaves them in
 *                       place. With one, the runner installed and `build.checks`
 *                       not `false`, the step `checks` sends the check-writer also
 *                       with no report, its brief with the lines `findings:
 *                       <work>/checks-findings.md`, `register:
 *                       <root>/.claude/checks/findings.md` and `build: <name>`
 *                       before `note:`. It
 *                       notes one line `class: <class> | <file>` per class of
 *                       problem a check could catch; a finding of no class
 *                       gets no line. On its last return but `STOPPED`, red or
 *                       not, the script (scripts/lib/findings-register.ts) adds
 *                       to the register, which it alone writes, one line `- <class>
 *                       | <file> | <YYYY-MM-DD> | <name>` for each class it lacks,
 *                       the day that of the last `start`; past 50 lines the oldest
 *                       drops out. The register rides in the commit
 *                       `chore(viber): project checks`, not when it is of
 *                       `before`. With no report and no check of `recur` every
 *                       file the writer changed is put back and no run of the
 *                       checks sends it again.
 *              recur  : a class the register holds a line of from another build
 *                       (another <name>) recurs; several findings of it in one
 *                       build count once, and one whose line dropped out is new.
 *                       The check-writer compares the findings with the lines
 *                       and notes, besides `class:`, one line a class that
 *                       recurs: `recurring: <class> | written | <id> | known:
 *                       <n>`, `recurring: <class> | covered | <id>` (a check
 *                       that was there catches it as it is; one the writer
 *                       changed for it is put back and does not count) or
 *                       `recurring: <class> | refused | <reason>`. A line of
 *                       a class that does not
 *                       recur or naming no check of the tree counts as none. Of
 *                       the new checks the first 2 stay, each further one is
 *                       taken back. They are proven, sent back once, undone and
 *                       committed as in `settle`. Once the checks are proven,
 *                       every line of a class written or covered leaves the
 *                       register; refused, taken back or undone, it stays.
 *                       `### Close` notes `- checks | written for a recurring
 *                       problem | <id> | <class> | old violations: <n>`,
 *                       `- checks | a recurring problem is already caught | <id>
 *                       | <class>` and `- checks | no check for a recurring
 *                       problem | <class> | <reason>`.
 *              proof  : on a coder's `DONE` the script decides whether the task
 *                       is reviewed; `TDD: none (no-runtime)` never is and gets
 *                       no line. A task its tests prove is committed with no
 *                       review, `proven: true` in its state, when all hold:
 *                       every `DoD` clause has a line `DoD.<k> -> <test name>`
 *                       in <work>/notes/T<n>.md or `DoD.<k> -> no
 *                       test | <path> | <reason>` for a clause no test can
 *                       prove, that path one the task changed, and one clause
 *                       at least names a test; no line is `DoD.<k> after ->
 *                       <test name>`, a test nobody saw fail; the name of each test
 *                       stands, as a whole string or as a function, in a
 *                       file of the task that differs from HEAD; the red log
 *                       <work>/blocked/T<n>.md.red.log reports that test, by
 *                       its whole title, as failed and never as passed (the
 *                       result lines of the runners build-proof.ts knows, any
 *                       other form is no proof);
 *                       that log ends with an `exit=` code other than 0; the
 *                       last `Verify` log, the highest <k> of
 *                       <work>/blocked/T<n>.md.<k>.log, ends with `exit=0`
 *                       (these logs are removed on each dispatch of the coder,
 *                       the red log never); `Verify` declares `=> all tests
 *                       pass`, any other result needing a reader. Reviewed despite the proof: a
 *                       `UI:` or `Hard:` line, a `## Mockup` or `## Contracts`
 *                       section in its task file, `Tests: integration`,
 *                       `TDD: none (refactor | integration | verify)`, and a task a review found a Critical
 *                       in. `TDD: none (shape)` needs no line and no red log:
 *                       with none of these exceptions, a last `Verify` log
 *                       that passed and `=> all tests pass` or `=> the build
 *                       passes` declared, it is committed with no review,
 *                       `proven: true` too. The outcome holds one line a task, of the last
 *                       decision: `- review | skipped, proven`, `- review |
 *                       skipped, shape` or `- review |
 *                       sent | <the exception or the missing proof>`.
 *              review : a task the proof does not skip is reviewed.
 *                       The report decides, the word only helps: its Critical
 *                       lines holding all five fields become the fix file, and
 *                       the task passes when that file is empty. Its `Minor`
 *                       lines, a flaw with no effect on behaviour, join
 *                       that file beside a Critical one; alone they fail no
 *                       task and go to the final fix coder (`minor` in the
 *                       state; the outcome lists them until then). Nit and
 *                       malformed lines go to the outcome, and for each review
 *                       the note `- review | Critical by kind | <kind> <count>,
 *                       ...` of its Critical findings the round before did not
 *                       hold (`DoD.<k>`, `R<n>` and `D<n>` under `DoD`, `R`
 *                       and `D`). No report twice, the reviewer not lost:
 *                       the task is committed `unreviewed`. `STOPPED`
 *                       commits it `unreviewed` at once, whatever a report
 *                       holds and with no second review: the tasks running
 *                       after it start.
 *              lost   : an agent that returns `LOST` is sent again under a new
 *                       id, at the cost of no attempt, alone: the others of its
 *                       step go on. What it wrote stays in the tree and is that
 *                       of the next one, a report it left is not read. A second
 *                       `LOST` in a row of the same agent, any other return of
 *                       it between starting the count anew, holds its task,
 *                       never committed `unreviewed`; in the close it keeps `The
 *                       step "<step>" was not completed: its agent was lost
 *                       twice in a row.` in `interrupted` and prints `STOP`
 *                       with the ids still awaited, `END` with none. Kept in the
 *                       optional `justLost` of a task and of `close`, dropped by
 *                       a `start`.
 *              fix    : a failed review, or a commit a hook refused (its
 *                       output is the finding), opens a fix round, at most 2 a
 *                       task. Past them the task is held.
 *              held   : the outcome takes the findings left and the paths left
 *                       in the tree, every task running after it is skipped,
 *                       the rest of the plan goes on, a task not started yet
 *                       included, and then the run is interrupted.
 *              interrupted : once no task is in flight and none can start,
 *                       a run with a held task keeps `T<n> - <title> was not
 *                       completed: <cause>.` of each in `interrupted` and ends
 *                       at once: no step of the close, no finalizer, no
 *                       `close` commit. `stop ""` keeps the reason in `interrupted` and
 *                       prints `STOP` with every id awaited, a reviewer,
 *                       code-review and the finalizer included. Until the
 *                       next `start`, which removes the field, or `abandon`, no call
 *                       dispatches anything, and every return, whatever
 *                       its word, counts as `STOPPED`: a coder's task and one
 *                       in review are held, a step of the close stays the one
 *                       the run is at. Each prints `WAIT`, the last one `END`
 *                       with the reason, `T<n> - <title>: <state>` for each
 *                       task and the commands that resume and abandon the run
 *                       (scripts/lib/run-interruption.ts). <work> stays, no
 *                       phase is marked, what the agents changed is left in the
 *                       tree, bar a check a coder may not change, restored to
 *                       HEAD as on every return of one. Interrupted before the close, the run
 *                       first commits (`files the tasks left`, see git) what its
 *                       done tasks changed and their commits did not take: the
 *                       optional `untaken` of a task, its paths in conflict no
 *                       commit took since and those nobody named when its
 *                       coder returned DONE with no other coder at work, and each other path
 *                       of the run no unfinished task explains. What an
 *                       unfinished task changed is left in the tree: its
 *                       `Files`, what its coders reported and what nobody had
 *                       named when its coder failed or was stopped, or its
 *                       review was interrupted (`claimed`). A resumed `start`
 *                       keeps of these, and of what the record of a session
 *                       that died with no `END` holds, each that still differs
 *                       from HEAD as `half` of its task, none of `before` that
 *                       its `Files` do not name. The body of its coders has
 *                       them, until one returned `DONE`, in the line
 *                       `half-done: <path>, <path>`, none without one, and the
 *                       commit of the task takes them as they stand. A task
 *                       waits while one at work shares such a file with it.
 *              resumed : a `start` on a run interrupted in a step of the
 *                       close goes on at that step, none before it repeated.
 *                       Of agents sent together (the two final reviews, the
 *                       writers, the extensions of one step) only those that
 *                       had not returned are sent again (`close.cut`, the
 *                       dispatches broken off, and those still awaited when a
 *                       session died); what the others returned stands. A fix
 *                       coder is sent the same findings again (`close.failing`
 *                       those of the repair coder), in the same repair round
 *                       and before any tester, with the line `half-done:`
 *                       naming the files the one before it left (`close.half`,
 *                       none of `before` no task committed): no commit holds
 *                       them until it returns `DONE`, its own then takes them
 *                       all. At any later step, when the code is no longer what
 *                       the last final test run was sent on (`close.tested`:
 *                       HEAD and a hash of each file that differed from it; a
 *                       commit or an uncommitted edit since, none of the run's
 *                       own files, the memory, the rules under
 *                       .claude/rules/viber/ and the checks), the tester runs
 *                       once more first and the run then goes on at the
 *                       interrupted step, kept in `close.resume` meanwhile, its
 *                       repair rounds counted anew. A state with no `tested`
 *                       sends no tester. One with a repair coder at work and no
 *                       `failing` runs the tester again; the half-done repair
 *                       it finds good is committed as `fix(viber): post-test
 *                       repair`.
 *              abandoned : `abandon` on an open run sends no agent. Each task not
 *                       done reads `held` or `skipped` with `the run was
 *                       abandoned`, one done whose commit a killed call never
 *                       made `held (its changes were not committed)`.
 *                       outcome.md is written anew with `- run | abandoned by
 *                       the user, its phase is not built` and, with every task
 *                       done, `- run | not completed from the step "<step>" on`.
 *                       The phase stays unbuilt (the mark of an end cut off is
 *                       taken back), what the run leaves unresolved is recorded
 *                       (see `phase`), a missing phases file is created and
 *                       <work>/plan.md moves as at `end`. <work> and
 *                       <root>/.temp/viber/<name> are removed; the `abandon`
 *                       commit takes the removal, the other files of <spec dir>
 *                       bar a dirty qa.md, the phases file, the mockup when it
 *                       differs from HEAD and the moves of an end cut off. Every
 *                       other file stays as it is, committed or not. A lost
 *                       state is recovered first (see `recovered`); commits not
 *                       on the branch refuse nothing, they are named. `END`
 *                       holds `The run is abandoned. Its code stays and its
 *                       phase counts as not built.`, those two facts if any,
 *                       `T<n> - <title>: <state>` for each task, the `Left
 *                       uncommitted` lines, `Outcome: <path>` and the
 *                       `/viber:intent` command. Killed in the commit, it is
 *                       finished by close.json (see `end`).
 *              recovered : a `start` that finds in <work>/state.json no state
 *                       (cut off, a merge conflict), or no such file beside
 *                       <work>/plan.md, takes the newest state the commits of
 *                       the run on the branch carry: those that changed
 *                       <work>/state.json, back to one that removed
 *                       <work>/plan.md too (an earlier run closed there) and
 *                       none with another `base`. A task is done when such a
 *                       commit has its subject and a state that says so, when
 *                       that newest state holds its commit or says
 *                       `no-change`; every other starts over. With no such
 *                       commit every task does, from HEAD as `base`. A task whose turn
 *                       had come and with changes in its literal `Files`, or
 *                       written since its coder was sent, is taken as one left
 *                       at work (see `interrupted`). Ids go on above the time
 *                       of that `start` in milliseconds (`issued` for the
 *                       tasks, `close.seq` for the close): what the lost state
 *                       issued after its last commit is not known. The
 *                       `SAY:` line names the tasks recovered.
 *              close  : once every task is done. The final review: with
 *                       a change, `viber:final-reviewer` and the `code-review`
 *                       skill (id `code-review.<n>`) start in one printout,
 *                       their returns come in any order and the step goes on
 *                       after the last. The body of the first has the line
 *                       `proven: T<n>, T<m>`, the tasks the proof skipped
 *                       (`proven: true` in the state), and `notes:
 *                       <work>/notes`, whose T<n>.md pairs their `DoD` clauses
 *                       with tests, neither without one: for
 *                       them alone it also checks that each paired test really
 *                       proves its clause, that a clause named `no test` holds
 *                       and needs none, the clauses of a shape, leftovers, `Out of scope`,
 *                       `Must not change`, `Decisions` and the quality of the
 *                       tests. Plain bugs are left to `code-review`.
 *                       The line of `code-review` is the level
 *                       `high`, `--include-pre-existing --include-nits`
 *                       (`REVIEW_KINDS`: newer models leave both kinds out
 *                       without them), the whole diff from `base` to HEAD without
 *                       <spec dir> and the phases file, the result file
 *                       <work>/review/code-review.md and its format, shared
 *                       with the Simple flow (`REVIEW_FORMAT` of
 *                       simple-review.ts): `- <severity> | <path>:<line> or -
 *                       | <problem>`, <severity> important, pre_existing or
 *                       nit. It gets neither the plan (or spec) nor the
 *                       mockup. The
 *                       Critical and Minor findings of the first, the
 *                       `important` of the second and the Minor ones the task
 *                       reviews left go into one file, fix/final-review.md, to
 *                       one `final-fix` coder, handed the mockup of the change
 *                       (`mockup:`) and, with a task carrying `UI`, the UI
 *                       rules (`ui: yes`); with none the tests follow. A
 *                       review with no result, its agent not lost, is not sent again and leaves the
 *                       findings of the other: `- final review | returned no
 *                       report`, `- code review | returned no result` (no
 *                       finding to read and no `FOUND` with 0 important).
 *                       Numbers of `FOUND` that differ from the findings read
 *                       leave `- code review | returned <n> findings, <m>
 *                       important; its file holds <n> readable, <m> important`, each
 *                       list line off the format `- code review | malformed |
 *                       <line>`. (The
 *                       findings are fixed once, not reviewed again; a
 *                       fix coder's return notes the findings it was sent, those
 *                       of each review under its own line, `- final review |
 *                       <result>:` and `- code review | <result>:`, <result>
 *                       `fixed, not reviewed again` on `DONE`, `not fixed,
 *                       stopped by the user` on `STOPPED`, else `not fixed, the
 *                       coder returned <word>`; on `DONE` a finding whose
 *                       place a `DISPUTE | <place> | <proof>` line of
 *                       notes/final-fix.md names stands under `not fixed,
 *                       disputed by the coder` and leaves the register (with
 *                       fewer such lines than findings of that place, all of
 *                       them count as fixed), one
 *                       whose place an `UNFIXED | <place> | <reason>` line
 *                       names (it wins over a `DISPUTE` of the same place)
 *                       under `not fixed, left by the coder`, and
 *                       each such line is noted as `- dispute | <place> |
 *                       <proof>` or `- unfixed | <place> | <reason>`; any word but `DONE` commits
 *                       nothing, and the tests follow; each `pre_existing` and
 *                       `nit` stands under `- code review | not fixed,
 *                       pre_existing:` or `- code review | not fixed, nit:`,
 *                       with no fix coder too; the
 *                       run directory stays out of the changes it is handed;
 *                       the word `STOPPED` of one of the two, the user
 *                       stopped it, notes
 *                       `- final review | stopped by the user` or
 *                       `- code-review | stopped by the user` whatever its
 *                       file holds; the findings of the other still
 *                       go to the fix),
 *                       the tests (at most 2 repair rounds), the memory, rules
 *                       and QA writers together (one printout, their returns in
 *                       any order, told by the id prefix `memory.`, `rules.`,
 *                       `qa.`; the next step waits for the last of them, a
 *                       send-back included), the check-writer beside them once the
 *                       rules writer is done (see `settle`),
 *                       each extension step (the entries of `build.extensions`
 *                       together, one named `<name>!` alone, after those above it
 *                       and before those below), the finalizer, the end. A run resumed
 *                       from a state whose close step is `memory` or `rules`
 *                       sends the trio again. The commit of a fix coder (final
 *                       review, post-test repair) takes the files it reported
 *                       and each file that differs from HEAD after its return,
 *                       did not when it was sent (those of `before`, of <spec
 *                       dir> and of .temp/ left out) and that the hook recorded
 *                       after it was sent: only the entries appended to the
 *                       session record since its dispatch count, the record
 *                       length of that moment kept in `<root>/.temp/viber/
 *                       <name>/record.json` (never in `state.json`, each
 *                       repair round counting from its own dispatch). A parallel
 *                       edit nothing records stays in the tree; with no
 *                       readable record the commit takes the reported files only.
 *                       Neither it nor the commit of an extension takes a
 *                       reported file of `before` no task committed: noted as
 *                       not committed, it stays in the tree.
 *                       The brief of `final-tester` names `report:`,
 *                       `commands:`, the file `verify-commands.md` of the work
 *                       directory, written on each entry of the step: the
 *                       `Verify` command of every task, whatever its `Tests`,
 *                       as `run: <command>` (the text before the first ` => `),
 *                       each once, then one `expect: <result>` line (the text
 *                       after it) per different result the tasks declare, then,
 *                       with `.claude/checks/run.test.mts` in the repository and
 *                       whatever `build.checks` says, `run: node --test
 *                       .claude/checks/run.test.mts` (once, also when a task
 *                       names it), which runs all checks on the whole
 *                       repository: a violation is a failure like any other,
 *                       named `check <id> in <path>`; and
 *                       `changes:`, the file `changes.md` of the changed
 *                       paths, written on each entry too. The tester builds
 *                       the packages holding those paths, never the whole
 *                       repository, then runs each `run:` command, and no
 *                       other test command: one passes when its output meets
 *                       every `expect:` line under it, whatever its exit
 *                       code; one with no `expect:` line, and every build,
 *                       must end with `exit=0`. Last it runs those of
 *                       the lint, typecheck and analysis commands the root
 *                       `CLAUDE.md` names, with or without the runner of the
 *                       checks, the lint on the existing files of `changes:`;
 *                       no script adds them to `commands:`. With an entry
 *                       under `build.gates` of .claude/viber.yml the brief
 *                       has the line `gates: <root>/.claude/viber.yml` too:
 *                       those commands of the whole repository are then the
 *                       typecheck and analysis runs, in place of any the root
 *                       `CLAUDE.md` names. Only an error is
 *                       a failure (of the analysis only one in a file of
 *                       `changes:`), named `<run> <rule> in <path>`, `<run>`
 *                       one of lint, typecheck, analysis, never a warning; the
 *                       repair coder judges `old` one the build did not
 *                       introduce. Each repair round sends the
 *                       tester the same commands again, the change list
 *                       written afresh with the repair's files. Integration
 *                       tests of a `run:` command that cannot start (Docker
 *                       off, no start command, the command failing) are
 *                       reported as `- Not started | <command> | <reason>`
 *                       lines, no failure and no repair round: the script
 *                       keeps the last run's lines in the optional
 *                       `close.notStarted`, `END` says once `Integration tests
 *                       did not run: <command> (<reason>); ...`, and the
 *                       outcome's `### Close` notes each as `- tests |
 *                       integration tests did not run | <command> | <reason>`,
 *                       each a `test` problem (see `phase`). At the step
 *                       `tests` its word `UNKNOWN` (the run stayed unread
 *                       after a second try) sets the close's `tests` to
 *                       `UNKNOWN`, notes `- tests | the tester could not read
 *                       the result:` and the text of `report:` in the outcome,
 *                       opens no repair round and enters the writers: `END`
 *                       says `The test result could not be read.`. Its word `STOPPED`
 *                       (the user stopped it) sets `tests` to `STOPPED`, notes
 *                       `- tests | stopped by the user`, opens no repair round
 *                       and enters the writers: `END` says `The user stopped the tests.`.
 *                       A repair coder (`test-fix`, returning `DONE`) judges each
 *                       failure old, parallel or unstable and notes for each one line
 *                       `JUDGED | <test> | old|parallel|unstable | <reason>` in its
 *                       `notes:` file instead of repairing it, `<test>` as the finding
 *                       names it (the text before the `:` of its fourth field). The
 *                       script keeps the lines in the optional `close.judged` (each
 *                       `<test> | <kind> | <reason>`, once over the rounds, read
 *                       with `?? []`); the next tester report's findings of those
 *                       tests are dropped from the next `fix:` file and, with no
 *                       other failure, no repair round opens and `tests` is `PASS`.
 *                       `END` says once, after the test sentences,
 *                       `Failures not repaired: <test> (<kind>: <reason>); ...`, and
 *                       the outcome's `### Close` notes each as `- tests | not
 *                       repaired | <test> | <kind> | <reason>`, whatever `tests` is;
 *                       a failure not judged left after the last round leaves `FAIL`
 *                       as before. The tests every final test run reported are kept
 *                       in the optional `close.seen` (`<test>`, once each, read with
 *                       `?? []`). A failure the run after the last repair round
 *                       reports and no earlier run did, not judged, sends the
 *                       step `test-judge` instead: one `viber:task-coder` (id
 *                       `test-judge.<n>`, task list entry the Final test run)
 *                       with `spec:`, `fix:` (`fix/tests-judge.md`, those
 *                       failures only), `base:`, `changes:`, the line `judge:
 *                       only`, `notes:` and `blocked:`: it judges each by the
 *                       same three rules, notes `JUDGED | ...` lines the same
 *                       way and changes no code. Returning `DONE`, the judged
 *                       ones join `close.judged`; with no unjudged failure of
 *                       the last report left `tests` is `PASS` (the
 *                       failures listed as above), else `FAIL` with the
 *                       failures left noted `- tests | failing after <round> repair
 *                       rounds:`. Any other word notes `- tests | failing, the
 *                       judging coder returned <word>:` and every unjudged
 *                       failure of that run, `tests` stays `FAIL`. Either way the
 *                       writers follow: no tester, no repair round, no commit.
 *                       When every failure of that run was reported by an earlier
 *                       one no coder is sent: the run closes by them as before.
 *                       The failures sent and every unjudged one of that run are
 *                       kept in the optional `close.judging` (`{ unseen, failing }`)
 *                       until the return: a state saved at `test-judge` writes
 *                       `fix/tests-judge.md` from it and sends the judgement again.
 *                       The word `STOPPED` of the repair coder (`test-fix`, the
 *                       user stopped it) notes `- tests | failing, the repair
 *                       coder was stopped by the user:` and the failures of
 *                       `fix/tests-<round>.md`, commits nothing, leaves `tests`
 *                       `FAIL` and enters the writers.
 *                       The word `STOPPED` of a writer of the trio (`memory.`,
 *                       `rules.`, `qa.`; the user stopped it) is told by the id:
 *                       whatever it reported is ignored, nothing is committed
 *                       or posted to the issue, `- <memory|rules|qa> | stopped by
 *                       the user` is noted and its paths are restored to HEAD,
 *                       none of `before`: the memory nodes, the rules, and
 *                       <spec dir>/qa.md, each by that same rule
 *                       (recorded since the entry of the step or named by the
 *                       `FILES:` line of its return). The other writers finish
 *                       as usual and the extensions follow the last return.
 *                       The word `STOPPED` of an extension (`ext.<name>.`; the
 *                       user stopped it) is told by the id: whatever it
 *                       reported is ignored, nothing is committed, `- extension
 *                       <name> | stopped by the user` is noted and only its
 *                       `out:` directory (<work>/ext/<name>) is restored or
 *                       removed. Its other changes stay uncommitted in the
 *                       tree and `END` lists them under `Left uncommitted`.
 *                       The other extensions of the step finish as usual, the
 *                       next step or `finalize` follows the last return.
 *              phase  : what the run leaves unresolved goes at `end`, once its
 *                       phase is marked, to the end of the unbuilt phase `### P<n>
 *                       - Fix what the builds left unresolved` of the phases file,
 *                       found by its title, else to a new one after the last phase
 *                       (scripts/lib/unresolved-phase.ts), a line `- <kind> |
 *                       <detail> | from <P dir>` each, folded into one, none twice:
 *                       `Critical`, `important` and `Minor`, a finding an `UNFIXED` line
 *                       names, every one when the fix coder returned another word
 *                       than `DONE`, and a `Minor` no fix coder was sent; `Nit`
 *                       (the `nit` of `code-review` too) and `pre_existing`,
 *                       which join the phase and never open one; `test`, a failure left and not judged, or a
 *                       final test run with no readable result or no verdict,
 *                       or integration tests that did not start;
 *                       `stopped`, a step the user stopped (tests, final review,
 *                       memory, rules, qa, checks, an extension); `unreviewed`, a
 *                       task committed so; `conflict`, a path of a conflict note,
 *                       once. Never a disputed finding, a judged failure or a
 *                       review with no result. The steps keep
 *                       theirs in the optional `close.problems` of state.json, one
 *                       that runs again drops its own; `close.phase`, the number
 *                       of the run's phase, is kept on entering `finalize`, so an
 *                       `end` run again after an interruption marks the same phase,
 *                       adds nothing and prints the same lines.
 *              memory : sent when the run changed a file. The body names
 *                       `spec:`, `notes:`, `changes:` and `suggest:`, then one
 *                       `over: <n> bytes in <path>` line per node above a
 *                       changed path, or section it names, past 3000 bytes.
 *                       A reported file of zero bytes is removed. The net growth in
 *                       bytes of the nodes and sections below the root against
 *                       HEAD, a deleted file negative, a new one whole (lib/
 *                       build-growth.ts), is held to 300 bytes a build. Over
 *                       it, the first return is sent back once, on a counter of
 *                       its own: a DISPATCH whose body has the line `take off:
 *                       <n> bytes`, the bytes to take off. A second overrun in
 *                       a row restores those paths to HEAD, commits nothing
 *                       and notes `<n> bytes over the limit` in the
 *                       outcome. Only the reported node files are committed.
 *                       The writer reads the phases through the `Phases:`
 *                       line of `spec:`, as the rules writer does.
 *                       The suggestions reach the outcome on every return.
 *                       A file of `before` is the user's: never measured,
 *                       listed as `W`, restored, removed or committed; a
 *                       reported one is noted as not committed and its edit
 *                       stays in the tree. The same holds for rules. Of the
 *                       memory files and the paths under .claude/rules/viber/
 *                       that differ from HEAD and are none of `before`, a
 *                       writer's step takes only the run's files (R14,
 *                       `writerPaths` of lib/build-growth.ts): those the hook
 *                       recorded after the step `writers` was entered (the
 *                       record length of that moment kept in `<root>/.temp/
 *                       viber/<name>/record.json`, never in `state.json`; a
 *                       retry carrying `take off:` counts from that same
 *                       entry) or that a `FILES:` line of that writer's return
 *                       named. The growth measure, the `W` lines of a retry,
 *                       the restore after a second overrun and the restore
 *                       after a stop take no other file: a file the user edited
 *                       meanwhile, one the record held before the entry that
 *                       changes with no new entry, stays as it is. With no
 *                       readable record only the files a `FILES:` line named
 *                       count.
 *              rules  : beside memory, not with `build.rules: false`. A
 *                       changed path that a rule under .claude/rules/ covers
 *                       (its `paths:` globs, lib/build-rules.ts) sends the
 *                       rules writer: a DISPATCH whose body has the line
 *                       `rules notes: <path>`, the file its notes go to. None
 *                       matches: no dispatch. The rule file of a check,
 *                       .claude/rules/viber/check-<id>.md, is none of this
 *                       step's: it matches no path, counts toward no growth and
 *                       is never listed as `W`, restored, removed or committed;
 *                       a reported one is noted as not committed. The net growth in bytes of
 *                       .claude/rules/viber/ against HEAD (lib/build-growth.ts)
 *                       is held to 200 bytes a build.
 *                       Over it, the first return is sent back once, on a
 *                       counter of its own: a DISPATCH whose body has the line
 *                       `take off: <n> bytes`, the bytes to take off. A second
 *                       overrun in a row restores the files of that directory
 *                       outside `before` to HEAD,
 *                       commits nothing and notes
 *                       `<n> bytes over the limit` in the outcome. On `UPDATED`,
 *                       each reported file of length 0 under .claude/rules/viber/
 *                       is removed, then that directory once no entry is left
 *                       (a rule the writer left with no convention). Only the
 *                       reported files under that directory that existed at HEAD
 *                       are committed, removals included; every other path is
 *                       noted as not committed. The notes reach the outcome on
 *                       every return.
 *              qa     : beside memory, only with `build.qa: true`. The body
 *                       names `spec:`, `notes:`, `changes:` and `out:`
 *                       (<spec dir>); the skill adds `language:`, the session's
 *                       language, which no script knows. On `WRITTEN`, the
 *                       reported <spec dir>/qa.md is committed; on `NONE` nothing; any
 *                       other word is noted in the outcome. Never sent back.
 *                       With an issue, a reported qa.md that HEAD holds as it
 *                       stands after that commit is posted to it as one
 *                       comment: `gh issue view <issue> --json comments`, then,
 *                       when no comment holds the marker `<!-- viber:qa
 *                       <repo-relative path of qa.md> -->` (a resumed run),
 *                       `gh issue comment <issue> --body-file` with that marker
 *                       line, then qa.md verbatim.
 *                       No issue: nothing posted, nothing noted. No gh, or gh
 *                       exiting non-zero: one outcome line with the cause,
 *                       never retried, the build goes on.
 *   stderr : one line naming the cause when the exit is 2, the usage on a call
 *            that matches neither form.
 *   exit   : 0 with blocks on stdout; 2 on bad usage, a `start` with no
 *            usable record id (see argv), an unreadable plan, intent or spec,
 *            an unreadable state on any call but `start` and `abandon`, a `start` on a run
 *            whose base or a recorded commit of a done task is not on the
 *            branch (`build.sh: not on this branch: ...`, naming each, nothing
 *            written), a plan with neither an `Intent:` nor a `Spec:` line or no task, an event before
 *            start, changes from base that git cannot read (a base the
 *            repository lacks: the call writes no state, its stderr line
 *            names the remedy), a lock another call holds past 90 seconds, or
 *            a call on a run already closed: <spec dir> holds outcome.md and
 *            neither <work>/state.json nor <work>/plan.md, with no
 *            close.json left (see `end`), refused with `build.sh: the run is
 *            closed: <repo-relative path of outcome.md>` and nothing written (stdout
 *            empty).
 */

import { projectTree } from "../../full-planner/scripts/lib/adapters/tree.ts";
import { nodeFs } from "./lib/adapters/fs.ts";
import { ghCommand } from "./lib/adapters/gh.ts";
import { gitCommand } from "./lib/adapters/git.ts";
import { checksRunner } from "./lib/adapters/runner.ts";
import { runBuild } from "./lib/build-run.ts";

const result = runBuild(process.argv.slice(2), process.cwd(), { fs: nodeFs, git: gitCommand, gh: ghCommand, runner: checksRunner, tree: projectTree });
process.stdout.write(result.stdout);
process.stderr.write(result.stderr);
process.exitCode = result.exit;
