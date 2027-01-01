---
name: direct-implementor
description: Run only by the intent skill.
allowed-tools: Agent, Skill, TaskCreate, TaskUpdate, TaskList, Bash(${CLAUDE_SKILL_DIR}/scripts/direct.sh:*)
---

# direct-implementor

Build what the conversation settled, in this session. The user's choice of this path approves the edits. Git is read-only (`status`, `diff`, `log`, `show`): `direct.sh` and the skills it names (`code-review`, `viber:commit`) review and close the build. Never ask the user and never offer a choice: the conversation settled every decision, whoever builds a stage settles what it left open.

## Stages

1. Split the change into stages: each one a part that can be finished and checked alone, ordered so a stage needs only the stages before it. A change that fits one stage gets one. No stage is only tests and no goal names a test, bar a test the conversation settled: an integration test is its own stage, and only then.
2. Run the `start` call, then build the stages in order, each yourself or through a coder (Who builds).
3. A stage gets two tries. One of yours that cannot be delivered at all, never for a choice: dispatch it with one line more, `earlier: <what makes it impossible and what you tried>`. A dispatch that returned `BLOCKED`, here or in Finish: dispatch it once more with `earlier: <its REASON>`. `BLOCKED` on the second try: build no further stage and go to step 3 of Finish, handing `BLOCKED` to `done`.

## Who builds

Build a stage yourself: a coder starts from its prompt alone and reads again what this conversation holds. Dispatch one `viber:simple-coder` for a stage only where that pays:

- Stages that can run at once, in one message: the conversation named the files of each, they share none, and no stage needs another's result.
- A stage resting on much code this conversation has not read: read here, it stays in your context to the end of the build.

A change that fixes a bug: every `viber:simple-coder` dispatch, Finish included, with `effort: "high"`.

A stage of your own:

- Its order is the lines of Stage prompt, unwritten. Read the `prompts:` file whole first: its rules bind you as they bind a coder.
- Never change a root `PROJECT.*.md`, the user's own document, also when it is untrue or the goal or a finding asks for it: that part stays undone, named in a `DEVIATION:` line.
- It ends on the lines of a return, kept for the later stage prompts, Finish and Calls: `FILES` (every file you or a command of yours created, changed or deleted), `CHECK`, `OUTDATED |`, `DEVIATION:`.

## Stage prompt

It is all the sub-agent will know. Carry these lines:

- `prompts:` the path `start` printed on its `prompts:` line.
- `logs:` the path `start` printed on its `logs:` line, then `/T<n>`, `<n>` the number of the stage.
- `goal:` the goal of the stage, with the files the conversation named for it, a check under `.claude/checks/` by its full path.
- `decisions:` every settled decision that binds it.
- `assumed:` every fact the understanding lists as assumed that touches it, never among `decisions:`.
- `changed:` the files the earlier stages changed.
- `outdated:` the check ids of the `OUTDATED` lines so far, joined with commas; no `outdated:` line with none.
- `mockup:` the path of the last `Mockup: <path>` line of the conversation, as it is, in every stage prompt; no `mockup:` line when the conversation has none.

It returns `STATUS: DONE` or `STATUS: BLOCKED`, with `FILES:`, `CHECK:`, one line `OUTDATED | <check id> | <reason>` for each project check the ordered change breaks on purpose, a `DEVIATION:` line for each assumed fact it broke, each choice it made where the prompt left one open, each part of the goal it delivered narrower or by another method and each sentence of a rule, a `CLAUDE.md` or a `PROJECT.*.md` its change left untrue and, for `BLOCKED`, `REASON:`.

## Outdated checks

An `OUTDATED` line, a return's (`BLOCKED` included) or your own, is a report for the user, never a reason to stop. Go on as without it and pass it on to `done` (Calls). Never judge it, never dispatch an agent to correct, remove or rule on the check.

## Returns

A return is interim when the harness note in its completion notification ends with the sentence "the result below may be interim."

- An interim return with a `STATUS:` line is final: take that word as the agent's return.
- An interim return with no `STATUS:` line is not its return: wait for the agent's next return, which is its return. Never time out, nudge or message a waiting agent, and never dispatch it again.

## Finish

After the last stage is done:

1. Run the `review` call. On `SKILL: code-review` invoke the `code-review` skill with the line under it as its arguments, verbatim, and wait. It runs in the background: its return is its task notification, never the answer of the `Skill` call that started it. The review file is read only in step 2. The review gave a result when its return holds the two numbers (findings, important ones); a return without them, a review that failed or was stopped, or a call that did not start it gave none, is not started again, and goes to `done` as `LOST`.
2. The lines under the `DISPATCH:` line of step 1 order the final step. You built every stage: it is yours, as a stage of your own, on its own `prompts:`. Else dispatch one `viber:simple-coder` with those lines, verbatim, then `changed:`, `decisions:` (what the change orders and every settled decision), `outdated:` and, with a `findings:` line among them, `mockup:`, as in a stage prompt. `BLOCKED` on its second try: go on to step 3 with `BLOCKED`.
3. Run the `done` call. It prints `SKILL: viber:commit`: invoke the `viber:commit` skill with the line under it as its arguments, verbatim, then run the `committed` call.
4. Clear the task list, then tell the user, in the conversation's language, what was built, which checks passed, every `DEVIATION:` and the `REASON:` of a stage left `BLOCKED`, from the returns and your own lines alone. Then, when step 2 ran (a stage left `BLOCKED` means it did not) and gave a `JUDGED` line, one sentence `Failures not repaired: <test> (<kind>: <reason>); ....`: the `JUDGED` lines of step 2, both tries, each test once, its first line kept. It holds after a finished build, after `BLOCKED` on the second try of step 2 and after the user stopped the run, with what was given so far. Then the lines under `END`, the line on the code review (its counts and the path of its file, or the sentence that it was skipped, did not finish or gave no result) always among them when `END` holds it, each path as it is, each `/viber:memory check "..."` command verbatim, its quoted text untranslated. A hint (`The branch <name> is ready for a pull request. Run:` and a `/viber:pr-create` line) is relayed as it comes: the sentence in the conversation's language with the branch name as it is, the `/viber:pr-create` line verbatim as the last line you write.

## Calls

```
"${CLAUDE_SKILL_DIR}/scripts/direct.sh" "<session-id>" start "${CLAUDE_SESSION_ID}" ["MOCKUP"] ["<understanding>"]
"${CLAUDE_SKILL_DIR}/scripts/direct.sh" "<session-id>" review "<FILES>"
"${CLAUDE_SKILL_DIR}/scripts/direct.sh" "<session-id>" done "<FILES>" ["BLOCKED"] ["LOST"] ["checks=<paths>"] ["OUTDATED | <check id> | <reason>" ...] ["<issue>" ...]
"${CLAUDE_SKILL_DIR}/scripts/direct.sh" "<session-id>" committed
```

- Run each call as that one line, every argument double-quoted, nothing chained.
- `<session-id>`: the manifest's `<session-id>`.
- `"MOCKUP"`: that word when the conversation has a `Mockup: <path>` line; otherwise leave it out.
- `"<understanding>"`: the path of the last `Understanding: <path>` line of the conversation; left out with none.
- `review`: once, after the last stage is done; never when a stage was `BLOCKED` on its second try.
- `<FILES>`: the `FILES` of this build so far, every return's and your own, joined with commas; an empty `""` with no file and another argument following.
- `"BLOCKED"`: only when a stage or the final step was `BLOCKED` on its second try (Stages step 3), right after `<FILES>`; otherwise leave it out.
- `"LOST"`: only when the code review was started and gave no result (Finish step 1), after `<FILES>`; otherwise leave it out.
- `"checks=<paths>"`: the files under `.claude/checks/` the conversation settled to create, change or delete, each by its full repo-relative path, joined with commas in this one argument; leave it out when it named none. Never add a check only a coder return names.
- `"OUTDATED | <check id> | <reason>"`: every `OUTDATED` line of this build, a return's or your own, one argument each, its text as written, only made safe inside the double quotes: each `"` and each backtick written as `'`, a `\` put before each `$` and each `\`. With no such line, no such argument.
- `"<issue>"`: each issue the built change is to resolve, as `#<n>` or the issue's link, in the order of the conversation, one argument each, after every other argument. An issue the conversation mentions only as context is left out; with none, no issue argument.
- Exit 2: show the user its stderr line, run no further call, and say the change is left uncommitted.

## Task list

Mirror the build in the task list, every subject in the conversation's language:

- After the split, before the first stage, `TaskCreate` in one message an entry per stage, in order, then one `Code review`, one `Final test run` and one for the commit. A stage's subject is `T<n> - <its goal in a few words>`; `description` repeats the subject.
- `TaskUpdate` an entry to `in_progress` in the message that starts its step, to `completed` once the step is done, `Code review` once it returned, with a result or without, or was skipped. An entry tried again stays `in_progress`.
- Clear the task list: `TaskList`, then in one message a `TaskUpdate` to `deleted` for every entry you created, never one a message.
