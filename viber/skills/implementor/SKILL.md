---
name: implementor
description: Run only by the intent skill.
allowed-tools: Agent, Skill, TaskCreate, TaskUpdate, TaskList, Bash(${CLAUDE_SKILL_DIR}/scripts/direct.sh:*)
---

# implementor

Build what the conversation settled, in this session, through sub-agents: you split and dispatch, they read and write the code. The user's choice of this path approves the edits. Never read or edit a project file yourself: everything you read stays in your context. Never run git: `direct.sh` and the skills it names (`code-review`, `viber:commit`) review and close the build. Never ask the user and never offer a choice: the conversation settled every decision, a coder settles what it left open.

## Stages

1. Split the change into stages: each one a part a sub-agent can finish and check alone, ordered so a stage needs only the stages before it. A change that fits one stage gets one. No stage is only tests and no goal names a test, bar a test the conversation settled: an integration test is its own stage, and only then.
2. Run the `start` call, then dispatch one `viber:simple-coder` per stage, in order. Dispatch several stages in one message only when the conversation named the files of each, they share none, and no stage needs another's result.
3. A dispatch returned `BLOCKED`, here or in Finish: dispatch it once more with the return added. `BLOCKED` again: dispatch no further stage and go to step 3 of Finish, handing `BLOCKED` to `done`, so what the agents built is committed.

## Stage prompt

It is all the sub-agent will know. Carry these lines:

- `goal:` the goal of the stage, with the files the conversation named for it.
- `decisions:` every settled decision that binds it.
- `assumed:` every fact the understanding lists under `Assumed` that touches it, never among `decisions:`.
- `changed:` the files the earlier stages changed.
- `outdated:` the check ids of the `OUTDATED` lines the returns so far gave, joined with commas; no `outdated:` line with none.
- `mockup:` the path of the last `Mockup: <path>` line of the conversation, as it is, in every stage prompt; no `mockup:` line when the conversation has none.

It returns `STATUS: DONE` or `STATUS: BLOCKED`, with `FILES:`, `CHECK:`, one line `OUTDATED | <check id> | <reason>` for each project check the ordered change breaks on purpose, a `DEVIATION:` line for each assumed fact it broke, each choice it made where the prompt left one open and each part of the goal it delivered narrower or by another method and, for `BLOCKED`, `REASON:`.

## Outdated checks

An `OUTDATED` line, in any return, `BLOCKED` included, is a report for the user, never a reason to stop. Go on as without it and pass it on to `done` (Calls). Never judge it, never dispatch an agent to correct, remove or rule on the check.

## Returns

A return is interim when the harness note in its completion notification ends with the sentence "the result below may be interim."

- An interim return with a `STATUS:` line is final: take that word as the agent's return.
- An interim return with no `STATUS:` line is not its return: wait for the agent's next return, which is its return. Never time out, nudge or message a waiting agent, and never dispatch it again.

## Finish

After the last stage returned `DONE`:

1. Run the `review` call. It prints `SKIPPED`: go on to step 2. It prints `SKILL: code-review`: invoke the `code-review` skill with the line under it as its arguments, verbatim, and wait. It runs in the background: its return is its task notification, never the answer of the `Skill` call that started it. Never read the review file. The review gave a result when its return holds the two numbers (findings, important ones); a return without them, a review that failed or was stopped, or a call that did not start it gave none, is not started again, and goes to `done` as `LOST`.
2. Dispatch one `viber:simple-coder` with `findings:` (the path of the review file, as the line of step 1 names it; no `findings:` line when the review was skipped or gave no result), `changed:`, `before:` (`.temp/viber/<session-id>/direct/state.json`, the path of this run's state file, on the second try too), `decisions:` (what the change orders and every settled decision, so an ordered break of a check is told from a mistake), `outdated:` as in a stage prompt and `goal:` set to `run the build or typecheck of the packages holding the files of changed:, then the test files present in changed:, then node --test .claude/checks/run.test.mts when that file exists, then the lint command of the root CLAUDE.md on the existing files of changed: (no lint when it names none), then repair what the change broke`. Its return, on `DONE` and on `BLOCKED`, carries the `JUDGED` lines of its test runs: step 4 reads them. It returned `BLOCKED` twice: go on to step 3 with `BLOCKED`.
3. Run the `done` call. It prints `SKILL: viber:commit`: invoke the `viber:commit` skill with the line under it as its arguments, verbatim, then run the `committed` call.
4. Clear the task list, then tell the user, in the conversation's language, what was built, which checks passed, every `DEVIATION:` and the `REASON:` of a stage left `BLOCKED`, from the returns alone. Then, when step 2 returned at least once (a stage left `BLOCKED` twice means it did not) with a `JUDGED` line, one sentence `Failures not repaired: <test> (<kind>: <reason>); ....`: the `JUDGED` lines of every return of step 2, both tries, each test once, its first line kept. It holds after a finished build, after two `BLOCKED` of step 2 and after the user stopped the run, with what the returns so far gave. Then the lines under `END`, the line on the code review (its counts and the path of its file, or the sentence that it was skipped or gave no result) always among them when `END` holds it, each path as it is, each `/viber:rules check "..."` command verbatim, its quoted text untranslated. A hint (`The branch <name> is ready for a pull request. Run:` and a `/viber:pr-create` line) is relayed as it comes: the sentence in the conversation's language with the branch name as it is, the `/viber:pr-create` line verbatim as the last line you write.

## Calls

```
"${CLAUDE_SKILL_DIR}/scripts/direct.sh" "<session-id>" start "${CLAUDE_SESSION_ID}" ["<understanding>"]
"${CLAUDE_SKILL_DIR}/scripts/direct.sh" "<session-id>" review "<FILES>"
"${CLAUDE_SKILL_DIR}/scripts/direct.sh" "<session-id>" done "<FILES>" ["BLOCKED"] ["LOST"] ["checks=<paths>"] ["OUTDATED | <check id> | <reason>" ...] ["<issue>" ...]
"${CLAUDE_SKILL_DIR}/scripts/direct.sh" "<session-id>" committed
```

- Run each call as that one line, every argument double-quoted, nothing chained.
- `<session-id>`: the manifest's `<session-id>`.
- `start` opens the record of the files this session's agents write, `END` closes it: `done` hands `viber:commit` only the paths it holds or a `FILES:` value names, and `END` names the rest as written by no agent of this run.
- `"<understanding>"`: the path of the last `Understanding: <path>` line of the conversation, so `done` commits that file; left out with none.
- `review`: once, after the last stage returned `DONE`; never when a stage returned `BLOCKED` twice.
- `<FILES>`: the `FILES:` value of every return of this build so far, joined with commas; an empty `""` when no return named a file and another argument follows.
- `"BLOCKED"`: only when a stage or the final test run returned `BLOCKED` twice (Stages step 3), right after `<FILES>`; otherwise leave it out.
- `"LOST"`: only when the code review was started and gave no result (Finish step 1), after `<FILES>`; otherwise leave it out.
- `"checks=<paths>"`: the files under `.claude/checks/` the conversation settled to create, change or delete, each by its full repo-relative path, joined with commas in this one argument; leave it out when it named none. `done` puts every other check the build changed back to HEAD, and `END` names it: never add a check only a coder return names.
- `"OUTDATED | <check id> | <reason>"`: every `OUTDATED` line of every return of this build, one argument each, its text as the coder wrote it, only made safe inside the double quotes: each `"` and each backtick written as `'`, a `\` put before each `$` and each `\`. `END` names each check with its reason and the command that settles it. With no such line, no such argument.
- `"<issue>"`: each issue the built change is to resolve, as `#<n>` or the issue's link, in the order of the conversation, one argument each, after every other argument. An issue the conversation mentions only as context is left out; with none, no issue argument.
- Exit 2: show the user its stderr line, run no further call, and say the change is left uncommitted.

## Task list

Mirror the build in the task list, every subject in the conversation's language:

- After the split, before the first dispatch, `TaskCreate` in one message an entry per stage, in order, then one `Code review`, one `Final test run` and one for the commit. A stage's subject is `T<n> - <its goal in a few words>`; `description` repeats the subject.
- `TaskUpdate` an entry to `in_progress` in the message that starts its step, to `completed` once the step returned `DONE`, `Code review` once it returned, with a result or without, or was skipped. An entry dispatched again stays `in_progress`.
- Clear the task list: `TaskList`, then `TaskUpdate` to `deleted` every entry you created.
