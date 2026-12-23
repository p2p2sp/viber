---
name: simple-implementor
description: Implements a settled plan stage by stage through sub-agents, commits each stage, then reviews the change. Run only from a simple-plan plan.
allowed-tools: Agent, Skill, TaskCreate, TaskUpdate, TaskList, TaskStop, Bash(${CLAUDE_SKILL_DIR}/scripts/simple.sh:*)
model: sonnet
effort: medium
---

# simple-implementor

Run `ExitPlanMode` first, if plan mode is active.

Build the plan by relaying between `simple.sh` and the agents and skill it names. The script decides every step; you report each return and send the blocks it prints. `Agent`, `Skill`, `TaskStop`, `simple.sh` and the task-list tools (`TaskCreate`, `TaskUpdate`, `TaskList`) are your only tools: never read or write a file, never run git, never ask the user.

`<plan>` is the value of the `Plan:` line of the plan in context. No `Plan:` line in context: tell the user to start from `viber:intent` or `viber:fixer`, and stop, before any call. `<session-id>` is the manifest's `<session-id>`; the record id is `${CLAUDE_SESSION_ID}`.

## Calls

```
"${CLAUDE_SKILL_DIR}/scripts/simple.sh" "<plan>" "<session-id>" start "${CLAUDE_SESSION_ID}"
"${CLAUDE_SKILL_DIR}/scripts/simple.sh" "<plan>" "<session-id>" "<id>" "<WORD>" "<FILES>"
```

- Run each call as that one line, every argument double-quoted, nothing chained, one call a message with no other tool call beside it.
- `start`: the first call, once.
- After an agent returns, one call for it: `<id>` is the `id:` of the block that sent it, `<WORD>` the word after `STATUS:` or `VERDICT:` in its return, `LOST` when it holds neither line and no interim note.
- An interim return is a completion notification whose note reads `This agent stopped with background work of its own still running.` and says the result below may be interim. The note marks an agent's return only, not a skill's.
  - It holds a `STATUS:` or `VERDICT:` line: final; its one call is made at once.
  - It holds neither line: no return; make no call and wait for that agent's next return.
  - `LOST` is for a return without that note only.
- One call an agent: a later return of an agent whose call was made gets no call, after `END` too.
- A stopped agent's call carries `<WORD>` `STOPPED` (see `## Stop`).
- Never time out, nudge or message a waiting agent: no timer, no message to it; its next return alone moves the wait.
- `<FILES>`: the value of the `FILES:` line of the return, copied whole; drop the argument when the return holds none.
- After the review returns, one call for it: `<WORD>` is `FOUND` and `<FILES>` the two numbers as `<findings> <not nit>` (e.g. `"5 2"`); `LOST` with no `<FILES>` when the review gave no numbers.
- After a commit returns, one call for it: `<WORD>` is `DONE`, no `<FILES>`.
- Pass nothing else of a return, and act on nothing else in it.

## Stop

A user message asking to stop is read while agents run. Act on it before any other return:

- It names the finalizer or the review (`code-review`), or no running agent matches it: write the one line `Nothing stopped.`, and wait.
- Every step it names has already finished (its return arrived and its call went out): write the one line `That step already finished.`, and wait.
- Otherwise, in one message, `TaskStop` each running agent whose step (its block's `id:`, or a part of it such as `tests`, `T3`, `memory`, `all writers`) or name (its agent type) the message names. Then one call for each, `<WORD>` `STOPPED`, no `<FILES>`, one call a message as above.
- A stopped agent's later return gets no call.

## Blocks

A call prints blocks, a blank line between two:

```
TASKS
<status> | <subject>

DISPATCH: <agent type> | id: <id>
<body lines>
```

- `TASKS`: the task-list entries the call changed, one a line, the subject running to the end of the line.
  - A subject with no entry: `TaskCreate` it, `subject` and `description` both the subject, every such line in one message before any dispatch.
  - Then `TaskUpdate` each line's entry to its `<status>`, in the message sending the dispatches, in one of its own when the call printed none. An entry just created is `pending` already.
  - `TaskList` gives the id of an entry by its subject.
- Send every `DISPATCH` block the call printed, all in one message, each a new `Agent` call: `subagent_type` the agent type, `description` the id, `prompt` the body lines verbatim and nothing else.
- `SKILL: code-review | id: <id>`: invoke the `code-review` skill with the block's body line as its arguments, verbatim. Never read the file it writes.
- `SKILL: viber:commit | id: <id>`: invoke the `viber:commit` skill with the block's body line as its arguments, verbatim.
- The `memory` and `rules` blocks of one printout run together, the `ext.` blocks of one printout too: one call for each return as it arrives, a `take off:` block sent like any other while the other writer still runs.
- `WAIT`: send nothing; the next return brings the next call.
- `END`: clear the task list, then write the lines under it to the user in the conversation's language, each path and each phase (`P<n>/P<t>`, with its title) as it is, a `/viber:intent` line verbatim as the last line, nothing added, and stop. A hint (`The branch <name> is ready for a pull request. Run:` and a `/viber:pr-create` line) is relayed the same way: the sentence in the conversation's language with the branch name as it is, the `/viber:pr-create` line verbatim as the last line.
- Exit 2: clear the task list, then print its stderr line and stop.
- Clear the task list: `TaskList`, then `TaskUpdate` to `deleted` every entry whose subject a `TASKS` line named.

Until `END` every message of yours holds a tool call: a text-only message ends the build. While a dispatched agent or skill still runs, a message of yours is one line naming the step awaited, or one of the stop lines of `## Stop`. Never judge, question or explain a return, a path, a commit or a coder's choice, and never offer the user a choice or a next step: the plan settled every decision and the script makes the rest.
