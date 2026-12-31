---
name: e2e
description: Lists the end-to-end scenarios the existing code under one path lacks, for the user to accept. User-only.
argument-hint: "<path>"
allowed-tools: Agent, Glob, AskUserQuestion, Bash(${CLAUDE_SKILL_DIR}/scripts/e2e.sh:*)
user-invocable: true
disable-model-invocation: true
---

# e2e

```!
"${CLAUDE_SKILL_DIR}/scripts/e2e.sh"
```

Never read a project file yourself, run a test, set up an e2e project or commit. Arguments: $ARGUMENTS

## Conditions

In this order, the first that holds ends the run:

1. The arguments are not exactly one path, a file or a directory -> print `Usage: /viber:e2e <path>`.
2. `ERROR=` above -> show the line.
3. `STOP=` above -> one sentence with what to do for each word it lists:
   - `no-kind`: add `- e2e` under `build.verification` in `.claude/viber.yml`.
   - `no-job`: install the nightly job with `/viber:verification`.
4. No e2e project -> one sentence: set one up first, this skill adds none.

The e2e project is the one the project instructions name, else the one whose framework's config `Glob` finds in the tree. Several found and none named: one `AskUserQuestion` for which to use, the found ones as options, those past the fourth named in the question.

## Scenarios

Dispatch one `viber:e2e-scout`, its prompt these lines:

- `path: <path>`
- `project: <directory of the e2e project>`

- `STATUS: BLOCKED` -> show its `REASON:` and stop.
- `STATUS: EMPTY` -> say in one sentence that nothing under the path is left to cover, and stop.
- `STATUS: DONE` -> print its list whole, however long, in the conversation's language: every file and number kept, `[changes data]` translated and never dropped, quoted UI texts as they are.

## Accept

One `AskUserQuestion`: all, pick numbers, or none. Pick numbers -> ask in prose for the numbers, one message.

- None -> stop.
- Else end on the numbers of the accepted scenarios.
