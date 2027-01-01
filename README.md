<h1 align="center">--- viber ---</h1>

<p align="center">
  <a href="https://github.com/p2p2sp/viber/releases/latest"><img src="https://img.shields.io/github/v/release/p2p2sp/viber" alt="Latest release"></a>
</p>

<p align="center">
  A lightweight Claude Code plugin that takes a change from an interview to committed code.
</p>

<p align="center">
  <a href="#install">Install</a> | <a href="#more-than-the-main-loop">Commands</a> | <a href="#the-whole-flow">The whole flow</a>
</p>

![A build of 27 tasks in Claude Code, with coding agents working in parallel](docs/viber-tasks.png)

<p align="center"><sub>A build in progress, recorded on an earlier version: independent tasks side by side, each on the model its task needs. Today no new task starts while three coding agents are at work, by default.</sub></p>

## Why viber

### It plans with you first

Before it builds anything, viber interviews you. It asks questions, each with concrete options and a recommendation, and looks facts up in your code rather than asking you for them. The interview ends in an understanding that you confirm, so every decision the build needs is settled before any code is written.

### It sizes the process to the change

Not every change needs a full plan. When the interview ends, you pick the path:

| Path | What happens | Ends with |
| --- | --- | --- |
| Full plan > Build | A reviewed plan with numbered requirements and tasks, which you approve, a build with one commit per task | Committed code and a closed run with its plan and its outcome |
| Short plan > Build | A short plan you approve, a build in a fresh context, a code review | A committed change |
| Build now | A build by the session itself, no plan, a code review of the change before its final step | A committed change |

### It splits a big change into parts

When the interview settles more than 10 required behaviours, viber proposes splitting the change into parts of at most 10 each. Each part is a vertical slice: once it is built, the project builds, the tests of the change pass and at least one new behaviour can be seen. Only the current part gets a plan, full or short. Every part is recorded once, in the change's `phases.md`, and the plan and each `outcome.md` point to it; a build with every task or stage done marks its part `(built)` there, with failing tests too. Each part has its own directory (`P1/`, `P2/` and on) beside that file, holding its `intent.md`, its plan on the full path, its outcome and its QA document. While a part is left, the build ends with `/viber:intent <path of outcome.md>`, which you run in a new session to plan the next part: its own interview, its own choice of Full plan > Build or Short plan > Build. Build now is not offered for a split change.

### It runs without you

Approve the plan and walk away. A script decides every step of the build: which task starts, what its coder is handed, whether a review passed, when a task is committed. A task that fails its review gets up to two fix rounds. One that still cannot pass is held, the tasks that depend on it are skipped and the rest of the plan goes on, then the run ends interrupted: it stays open, with no final steps, and names the two commands that go on from there (see below). On the short path a stage that fails twice interrupts the run the same way. No step asks you anything: a coder settles what the plan left open and notes it, every file its agents wrote or reported is committed, bar the half-done work of an interrupted run, and a file you changed meanwhile stays in your work tree, and every completed run is closed where it lies, ending on the `/viber:intent` command that goes on from its outcome when something is left. A build closed in full on a branch your `branching:` group knows, from a full or a short plan, ends instead on the `/viber:pr-create` command, with the plan's issue when it names one, ready to run once you have looked at the result. A "Build now" build that no step left `BLOCKED` ends the same way, with every issue the change resolves.

### It loses no problem a build leaves

A full or short path build records what it could not settle as one list at the start of the next part of `phases.md` that is not built yet, one line a problem naming the part it comes from. The plan of that part fixes the list first: its first task on the full path, its first stage on the short one. The list holds:

- a `Critical`, `important`, `Minor` or `Nit` review finding left unfixed,
- a test still failing after the repairs, unless it was judged old, unstable or another session's, and a final test run with no readable result,
- a step you stopped,
- on the full path, a task committed without its review and a file two tasks were in conflict over.

When no part is left, the list becomes one more part at the end, `Fix what the builds left unresolved`, and a change with no `phases.md` gets one. A `Nit` only joins a list: with no part left and nothing else on the list, it opens no part and goes to the findings log alone, so a build that left nits only still ends on the pull request command. Nothing builds a part by itself: the build ends on the `/viber:intent` command, whose interview takes the list up as work already settled. The build of that added part lists neither its `Nit` nor its `Minor` findings again, so a change always comes to an end: they go to the findings log only, and so does every `pre_existing` finding, which concerns code your change did not touch. Findings the coder proved wrong and failures judged as above never enter the list, they stay in `outcome.md`. The build ends by listing everything it left, `pre_existing` included, and by naming the part the list was recorded in.

### Every flow looks for bugs

Each build path has its bugs looked for by the built-in `code-review` skill, while viber's own reviewers check the build against the plan:

- Full plan > Build: `code-review` runs at level `high` over the whole diff since the build's base commit, at the same time as `final-reviewer`. viber's reviewers rate a finding `Critical`, `Minor` or `Nit`. A `Critical` one of a task review goes back to the task's coder at once, with the `Minor` ones beside it; `Minor` alone (an untrue comment or document, a leftover) fails no task. One coder then fixes the `Critical` findings of `final-reviewer`, the `important` ones of `code-review` and the `Minor` ones still open, before the final test run; `Nit`, `pre_existing` and `nit` are not fixed by this build: a nit goes on the list above when a part is there to hold it, a `pre_existing` finding to the findings log alone. Every `code-review` finding reaches the outcome, with whether it was fixed, left or disputed by the coder.
- Short plan > Build: `code-review` runs at level `high` after the stages, and its `important` findings are fixed once. Every finding reaches the outcome, as on the full path. A final test run or a fix that fails twice does not end the run: what is left is recorded and the next steps follow.
- Build now: the session builds the stages itself and hands one to a coder only where that pays (stages that can run at once, a stage resting on much code the conversation has not read). After the last stage `code-review` runs at level `low` over the change, before the final step, which fixes the `important` findings, then runs the tests and the lint. The review is skipped when the change is only documentation or data (`.md`, `.txt`, `.json`, `.yml`, `.yaml`, `.toml`, `.csv`, `.svg` or images), and it does not run when a stage was blocked twice. The final message gives the number of findings, how many are `important`, and the path of the review file. Build now writes no findings log.

A task review is skipped in the Full plan > Build path when the tests prove the task: the coder names, for each `DoD` clause, the test that proves it, and that test is in the task's diff, fails in the red log written before the code, and the last `Verify` run passed. A clause no test can prove (a document, a file that only has to compile) names the changed file that meets it instead. A test written after the code is marked so, and one such test sends the task to a review. A task that only shapes code (a type, a registration, a mapping) is skipped once its `Verify` passed. When the script cannot tell from the log that this very test failed, the task is reviewed. A task with a `UI:` or `Hard:` line, a mockup, a contract that concerns it or integration tests is reviewed even when proven, and so is a task with any proof missing, such as a `DoD` clause no test is named for. The outcome gives each task's review as skipped, with the proof, or as sent, with the reason. For the skipped tasks `final-reviewer` checks that each named test really proves its clause, that a clause without a test holds, and what their review would have checked beyond the tests.

### It works in parallel

Tasks that share no file and do not depend on each other are built at the same time, each by its own coding agent. No new task starts while three coding agents are at work (`build.parallel` in `.claude/viber.yml` changes the number). Reviewers do not count toward it and never wait, and a fix after a review starts at once, even past that number. The plan's script sorts the tasks into these waves. A screen does not wait for its API: the plan fixes the contract between the two and each task builds against it. A file tasks only add their own entries to, such as translations, is marked in the plan, and those tasks do not wait for each other. When a coding agent writes a file another one also changed since it started, a hook tells it at once, whether or not the plan named that file. Before such a task is committed, the script also checks that no line of the last commit is gone from the marked file. Integration tests start your whole environment, so they stand in tasks of their own at the end of the plan and run one at a time.

### It saves your tokens

Each task runs on the model the plan derived for it: opus by default, sonnet for a shape (a type, a mapping, a registration) or a refactor that existing tests pin, haiku for a task with no runtime code. The coding agents run at medium effort; a task the plan marks as hard, a retry, a fix and a bug fix of the short flows run at high. Checking a plan, ordering tasks, cutting a task file and tracking review rounds are done by scripts. A skill never reads what its agents wrote: files travel by path and an agent answers with one fixed line, so the main session stays small through a long build.

### It logs what went wrong

After your extensions and before the finalizer, a full or short path build writes a findings log: one file per build in `.claude/memory/log/`, committed with the close of the run. An agent, `memory-writer`, gives a class and one sentence, never code, to what the build met: review findings, fixed or open, tests judged old or unstable, causes of bugs, traps from outside the code (a tool, a library, a service, the environment) and instructions of your project the code contradicts. Findings the coder proved wrong are left out. The agent may mark a trap or a cause as critical knowledge, which `/viber:memory` then judges without waiting for it to come back. A script checks each entry and saves at most 10, more only when more critical findings are open. Nothing that happens to that agent stops the build, and no agent that builds reads the log.

The summary then lists, beside the findings left open, each instruction that no longer holds, with its file, its quote and a proposed correction, which `outcome.md` holds too. When the agent did not verify them, they are listed as unverified reports of the coders. The summary also gives the number of findings that did not get into the log, and says so when git ignores the log file, which then stays on your disk only. With `build.memory: false` no log is written and that number is not given.

### It leaves lasting records to you

No step of a build changes your `CLAUDE.md` files or `.claude/rules/` unless your plan orders that very change, and none adds a check. `/viber:memory` reads the findings log instead and proposes what to do with it, each proposal judged on your code by an agent first:

- a bug package: up to 10 findings still open in the code, from one area of it, written to `.temp/viber/memory/` with the `/viber:intent` command that plans their fix, a regression test included. A finding the next part of its change fixes first is left to that build, and one the code no longer has leaves the log,
- a check, for a problem seen in 3 different changes that a machine can verify, or the rule of your linter to enable when it has one ready. The check-writer writes the check and it is kept only when the runner passes. Without the runner the problem waits in the log and the report names `/viber:setup`: prose never stands in for a check,
- one sentence, for knowledge nobody can read from the code, its comments, tests and configuration, your decision records or a `PROJECT.*.md`: in a rule with `paths:` when it concerns given files, in the `CLAUDE.md` of a directory when it concerns an area. A convention gets a sentence only once the check-writer refused a check of it. Knowledge marked critical (lost data, a security hole, lost money, an outage, a broken contract with an external system) does not wait for 3 changes,
- the removal of an entry the code contradicts, one a check already enforces and a rule whose `paths:` match no file. Every entry is checked against the code on each run while your repository is within its limit of entries, see below.

It asks in prose, a few questions at a time, each with its recommendation. "no" closes a class of problems for good, no answer writes nothing and the proposal comes back next time. Every proposed sentence comes with the changes it happened in and a quote of its evidence, which a script finds word for word in the file it names. Before you see it, a second agent that is told the sentence but not the reasons tries to refute it on your code: a refuted one is never shown. What you accept is written by the script to the letter. Your repository keeps at most 20 such sentences, rules and nested `CLAUDE.md` files together, each one of at most 200 bytes with no path, no code and no name from your code in it, so that it stays true when the code is rewritten: at 20, a new one only takes the place of one you name, and above 20 none is added until `/viber:memory clean` brought the number down. When a problem comes back despite its check or its sentence, the next run proposes to correct or remove the check, or to put a check in the place of the sentence or to remove it, never a longer sentence or a second one. A file you changed and did not commit is not touched (the log itself aside), the root `CLAUDE.md` and your rules outside `.claude/rules/viber/` never are, and nothing is committed for you.

`/viber:memory init` writes a root `CLAUDE.md` with your targeted commands when there is none; when there is one, it changes nothing and prints the lines to paste. `/viber:memory check "<description>"` adds, corrects or removes one check. `/viber:memory clean` sorts out what earlier versions wrote: every sentence of your nested `CLAUDE.md` files and of `.claude/rules/viber/` is judged by the rules above and shown file by file, to drop, to turn into a check or to keep as one of the 20: it tells how many would stay, and you can drop more by their numbers. What is kept of a `CLAUDE.<topic>.md` moves to the `CLAUDE.md` of its directory, which is the file agents read. A file you call your own stays untouched and outside the limit, the `check-<id>.md` files earlier versions kept beside each check go after one consent, and the old registry `.claude/checks/findings.md` is removed. Until you run it, the old files stay in force.

A plan that records a decision with a rejected option can leave a decision record in `docs/adr/`.

## How a change goes

The full path, step by step:

| | You | viber |
| --- | --- | --- |
| 1. Describe | Say what you want with `/viber:intent`, or report a bug with `/viber:fixer` | Asks a few questions at a time, each with options and its recommendation |
| 2. Confirm | Confirm the understanding and pick the path | Saves the understanding as `intent.md` in the change's directory and, when the change resolves a GitHub issue, posts it there as one comment, which it edits when you settle something later |
| 3. Approve | Read the plan and say yes | Writes the requirements from `intent.md`, maps your code and tests, writes the tasks and has the whole plan reviewed against `intent.md` before you see it. The plan is always in English. Only a conflict with the code, a missing decision, a plan too large, a decision record to save or a plan that keeps failing its review comes back to you as a question |
| 4. Build | Nothing. Go do something else | Builds task by task, reviews the tasks its tests do not prove and commits each one, reviews the whole build, runs a final test run of the tests it touched and of your project's checks, and runs the lint, typecheck and analysis commands your `CLAUDE.md` names |
| 5. Close | Nothing | Writes the findings log, then the summary, and closes the run |

The plan is reviewed before you see it and reports critical problems only, and a hook refuses to leave plan mode on a plan that did not pass. Each task is checked against its own definition of done before its commit. The run's state is committed as the build goes, so an interrupted build picks up in a new session or on another machine.

A full or short path build is interrupted when a task, a stage or a final step cannot be completed, when you stop it, or when its session ends. On the short path a final test run or a fix that fails twice does not interrupt it. A final step you stop by its name, as in `stop code-review`, is skipped alone and the build goes on: the way past a code review that cannot run. An interrupted build stays open and its half-done work stays in your work tree, uncommitted. Unless the session died, it ends by printing two commands, each with the path of the run's `work/plan.md`:

- `/viber:full-implementor "<path>"`, on the short path `/viber:simple-implementor "<path>"`, resumes it: completed tasks, stages and final steps are not repeated, an uncompleted one goes on from its half-done files. When the run's state file is missing or damaged, the completed tasks or stages are read from the run's commits.
- `/viber:full-implementor abandon "<path>"`, on the short path `/viber:simple-implementor abandon "<path>"`, ends it without starting an agent: `outcome.md` lists what was done and what was not, the work directory is removed and both are committed. The code stays as it is and the part counts as not built, so `/viber:intent` with the path of that outcome plans it again.

A bug goes through `/viber:fixer`, which finds the root cause, proves it with one failing test and never fixes it itself: the fix is built from a short plan you approve.

## More than the main loop

| When you want to | Run |
| --- | --- |
| Let the interview and the planning run on the recommended answers, with no further questions | `/viber:autonomous` |
| See a UI change as a mockup before anyone builds it | `/viber:ui-prototype` |
| Audit code for bugs, security, performance, tests or design | `/viber:code-auditor` |
| Install the nightly job that runs the verification tests your builds write | `/viber:verification` |
| Write the end-to-end tests your existing code lacks, for the nightly job to run | `/viber:e2e <path>` |
| Review a pull request and post the findings on their lines | `/viber:pr-review` |
| Turn pull request review comments into fixes, then post the replies | `/viber:pr-feedback`, `/viber:pr-feedback-reply` |
| Open an issue or a pull request from your own templates; `/viber:pr-create #12 #15` adds issues to the pull request (an open one, or a link to one of this repository), names each it leaves out with the reason, and takes any other text as guidance | `/viber:issue-create`, `/viber:pr-create` |
| Have an issue read with its comments and embedded images, from its number or link | `/viber:issue-read` |
| Attach a file or link to a GitHub issue | `/viber:attach` |
| Go through what your builds logged: a bug package, checks and one-sentence rules, each on your word | `/viber:memory` |
| Get a root `CLAUDE.md` written, or the lines yours lacks | `/viber:memory init` |
| Add, correct or remove a check in `.claude/checks/defs/`: it is kept only when the runner passes, and a refusal gives its reason | `/viber:memory check "<description>"` |
| Sort out the rules and `CLAUDE.md` files earlier versions wrote | `/viber:memory clean` |
| Run an agent of your own at the close of every build | `/viber:extension` |
| Write or tune your own Claude Code skills and agents | `/viber:skill-designer` |
| Write a project document for agents and people through an interview, in a new project or from existing code: `PROJECT.PRODUCT.md`, `ARCHITECTURE`, `GLOSSARY`, `SECURITY`, `DESIGN`, `TESTING`, `RELIABILITY`, `REVIEW` | `/viber:project [document]` |
| Hold a screen to professional UI standards | `/viber:ui-designer` |
| Commit the change with a message written for you | `/viber:commit` |
| Start a local branch of one of your `viber.yml` branch types | `/viber:branch` |
| Continue tomorrow in a fresh session | `/viber:handoff` |

## Install

```
claude plugin marketplace add https://github.com/p2p2sp/viber --scope user
claude plugin install viber@p2p2 --scope user
```

Then, in your project, run `/viber:setup` once and start your first change with `/viber:intent`.

Setup also offers to install the runner of your project's checks, `.claude/checks/run.test.mts`, and, when the remote is on GitHub, the action `.github/actions/viber-checks/action.yml`, which sets up Node and runs `node --test .claude/checks/run.test.mts`. The action runs nothing until a job uses it, and setup never edits your workflows: until one runs the checks, setup ends with the job to add to your CI yourself. Add it to a workflow that runs on `pull_request` and has no `paths:` filter, or some changes skip the checks:

```yaml
  checks:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: ./.github/actions/viber-checks
```

If an earlier setup installed the workflow `.github/workflows/viber-checks.yml`, delete it once the job is in place. Skip the install and the next `/viber:setup` asks again. After a plugin upgrade run `/viber:setup` once more: it offers to migrate a `.claude/viber.yml` of an earlier schema, your values kept but for `build.rules`, which it removes with the comment right above it, together with the findings registry `.claude/checks/findings.md`, which no build reads any more, and to replace a runner or an action that differs from its template. Of each file it changes, replaces or removes, the old one is kept in `.temp/viber/setup/`.

Setup offers one more thing, on every run: an audit of your project's static guards. An agent reads your manifests, tool configurations and CI, and names what is missing among strict types, lint, import boundaries, dead code detection, their run in CI, the order of that CI (tests that need containers, a database or a browser start only once the fast tests, checks and linters pass) and their commands in your root `CLAUDE.md` and under `build.gates` of `.claude/viber.yml`, each with one fix for your stack. It checks on the web that each tool it proposes is current, and searches there for the tools of a stack it does not know; its queries never name your project. It installs and changes nothing. The details are in `.temp/viber/<session>/setup/guardrails.md`: when it finds a gap, setup ends on the `/viber:intent` command with that path, ready to paste into a new session.

## Nightly verification

A build can also write tests it never runs: verification tests, run by a nightly job in GitHub Actions. They are off until `build.verification` in `.claude/viber.yml` lists one or more of five kinds:

- `property`: a rule checked over generated inputs, for a requirement about a calculation, a transformation of data in both directions or state transitions.
- `fuzz`: generated and malformed input, for code that parses data from outside the process; the test ends by itself after 5 minutes.
- `contract`: your side of an endpoint or a message against what the other side expects, recorded in a file of your repository; the other side, deployed apart, is never started.
- `smoke`: each new entry point (a route, a page, a command) answers in your deployed environment, whose address the test reads from the environment variable your project instructions name.
- `e2e`: one test per requirement that shows in the UI or through an endpoint, in the end-to-end test project your repository already has.

Of the build paths, only the full one writes them. With the nightly job installed, the plan ends on at most one task per listed kind, and only for a kind whose condition the change meets; the short path and Build now write none. Each test lies beside your other tests, in your own test framework, and skips itself unless the environment variable `VIBER_VERIFICATION` is set, so your ordinary test run never executes it. No build runs it either: its task is proven by a command that only builds, type-checks or lists the tests, and is always reviewed. Beside the test, the task writes its definition, `.claude/verification/defs/<kind>-<name>.mts`: the command that starts the test and one sentence on what breaks when its rule is broken. A `property`, `fuzz` or `contract` test also comes with a deliberately broken stand-in of the code: the job runs the test on the stand-in first, where it must fail, then on the real code.

`/viber:verification` installs the job: the runner `.claude/verification/run.test.mts` and the workflow `.github/workflows/viber-verification.yml`. It asks how many runs a day you want, the hour of each, the time zone and the branch to verify. It drafts the steps your tests need from your existing workflows and project instructions, asks for the name of each secret or variable it cannot find, shows you the whole workflow and writes it only once you accept. It installs nothing while the list is empty or the remote is not on GitHub, and the schedule starts once the workflow file is on your default branch. Kinds listed with no runner installed give no task: the planning ends by naming the command.

`/viber:e2e <path>` writes tests of the kind `e2e` for code that already exists, under one file or directory. It needs `e2e` listed in `build.verification`, the nightly job installed and an end-to-end test project in your repository: it sets none up and adds no configuration or dependency. An agent reads the code and the end-to-end tests you have, and lists every scenario none of them checks yet, marking each one that changes data of the deployed environment. You accept all, some by number, or none. The accepted ones become one new test file, with its definition, per source file. No test is run, only compiled, type-checked or listed: the nightly job runs them. The skill ends by naming the new files and each scenario left without a test, with the reason, and commits nothing.

The job runs every definition, each command stopped after 30 minutes, and starts none once it is 5 hours old: what is left counts as failing. When one fails, it opens an issue, `Nightly verification failed`, with each failing definition, its sentence, the last 20 lines of its output and the link to the run; in those lines the token and every value the workflow sets from a secret are masked. It takes as its own only an issue that the job, or someone who may write to the repository, opened. While that issue is open, a later run comments only when the set of failing definitions changed, and the first run with none failing comments and closes it. No step of viber reads the result back: a test that a later change made outdated turns the next run red, and the issue reports it.

## The whole flow

Every step from an idea to a closed build, the short and the direct path included.

<details>
<summary>Show the diagram</summary>

![The viber flow from an idea to committed code](docs/viber-flow.svg)

</details>

## Good to know

- viber runs in Claude Code only, and its issue and pull request steps work with GitHub through the `gh` CLI.
- It takes your build and test commands from your own `CLAUDE.md`, whatever language you work in.
- A build runs only the tests it touches and builds only the packages it changed: no agent of the three paths runs the full test suite, which is left to CI. With the runner of the checks installed, the final test run of each path also runs all checks on the whole repository, and a violation the build introduced is repaired like a failing test. A check your change breaks on purpose is reported instead: at the end of a full or short path build, with that runner installed and `build.checks` on, a check-writer corrects, removes or keeps it. The script then runs all checks itself; when they still fail after one correction, it undoes the writer's changes and the summary says so. The reason stands in `outcome.md`, and a check kept although violated is named in the summary. Where no check-writer rules, the summary gives you the `/viber:memory check` command to settle it. A build adds no new check. With `build.checks: false` it neither corrects nor removes an outdated check, it only lists it in the summary. When your root `CLAUDE.md` names a lint, a typecheck or a whole-repository analysis command (import boundaries, dead code), with or without that runner, the final test run runs it too, the lint on the changed files only: only errors the build introduced are fixed, warnings and old errors are left, and of the analysis only errors in changed files count. A command not named there is not run.
- With the runner of the checks installed, a coder of any build path that reports its work done is checked at once: the checks matching its files run on those files alone, whatever tool or command changed them: the files its task names, those its return reports and those it wrote with the edit tools, bar one another task adds to at the same time. When one holds more violations than the check's `known` records and than the file held in the last commit, the coder is held once, sees each check with its reason and the violating lines, which is how an agent learns the rule of a check, and either fixes the code or reports the check as outdated. Its next ending always passes, and the final test run still runs every check. Your own session and other agents are never held.
- The full path keeps `plan.md` beside `intent.md` after the build: the requirement ids in `outcome.md` and the QA document refer to it. A plan approved, or a build started, on a `spec.md` by an earlier version can still be built and finished; a `spec.md` with no plan cannot, start again with `/viber:intent`.
- It builds on the branch you are on. Where `.claude/viber.yml` has a `branching:` group, `intent` and `fixer` ask, once you have picked how to go on, whether to create a new branch for it, and `/viber:branch` creates one on your request.
- The full path commits each task and the short path each stage as it goes. The direct path commits once the tests pass. The full, short and direct paths commit only the files their agents wrote or reported, the short path the files its plan names too, and the full path the literal `Files` paths of its tasks: a file you change in another session while it runs stays in your work tree. None commits a `PROJECT.*.md` document, even one an agent changed: it stays in your work tree for you to judge. All three name every file they left uncommitted: one you had changed before the build, a project document, or one no agent of the run wrote. `/viber:memory`, `/viber:extension`, `/viber:verification`, `/viber:e2e` and `/viber:project` leave their result in your work tree.
- Its few switches live in `.claude/viber.yml`: `build.memory` (whether a full or short path build logs at its end what went wrong in it, in a file of its own under `.claude/memory/log/`, on unless it says `false`), `build.qa` (QA scenarios at the close of a build), `build.checks` (whether a build corrects or removes an outdated check, on unless it says `false`: then a build only lists it in the summary; it concerns builds only: the checks already there run and `/viber:memory` creates checks with both values), `build.parallel` (the number of coding agents at work from which a full path build starts no new task, reviewers not counted, 3 unless it holds a whole number from 1 up), `build.extensions` (your own agents: they run together, one whose name ends in `!` runs alone, after those above it and before those below), `build.gates` (the commands that check the whole repository whatever file changed, such as a type check of all packages or a dead code analysis: no task of a plan runs one, the final test run of a build runs each and repairs only what the build broke; none unless listed), `build.verification` (the kinds of verification tests a full path build writes for the nightly job: a list of `property`, `fuzz`, `contract`, `smoke` and `e2e`, none unless listed), `build.specifications` (the directory under `docs/` that holds every change) and `branching` (the branch types: what each is cut from, how it is named, where its pull request goes; setup detects them from merged pull requests and writes them on your choice).
- `--scope user` makes the plugin available in all your projects. Drop it to install for the current repository only.
- viber 1.0 is a lighter rewrite of the 0.x line: the same flow with much shorter instructions for its skills and agents, fewer switches and no hooks guarding shell commands or files.

<details>
<summary>Requirements</summary>

| Needed for | Tool |
| --- | --- |
| every viber skill and hook | Node.js 22.18 or newer, bash 3.2 or newer |
| GitHub issues and pull requests | the `gh` CLI |
| `/viber:verification`, its nightly job and `/viber:e2e` | a remote on GitHub, with GitHub Actions |

</details>

## Built with viber

viber is developed with viber. [`docs/specs/`](docs/specs/) holds its own builds, each with its plan (a spec in the older ones) and its outcome, and [`docs/adr/`](docs/adr/) the decisions they recorded.
