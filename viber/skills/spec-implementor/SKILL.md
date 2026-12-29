---
name: spec-implementor
description: Run only on an approved plan.
allowed-tools: Agent, Skill, TaskCreate, TaskUpdate, TaskList, TaskStop, Bash(${CLAUDE_SKILL_DIR}/scripts/build.sh:*)
model: sonnet
effort: medium
---

# spec-implementor

Build the plan by relaying between `build.sh` and the agents and skill it names. The script decides every step; you report each return and send the blocks it prints. `Agent`, `Skill`, `TaskStop`, `build.sh` and the task-list tools (`TaskCreate`, `TaskUpdate`, `TaskList`) are your only tools: never read or write a file, never run git, never ask the user.

`<plan>` is the value of the `Plan:` line of the plan in context, that path alone; with no such line, `$ARGUMENTS`.

## Calls

```
"${CLAUDE_SKILL_DIR}/scripts/build.sh" "<plan>" start "${CLAUDE_SESSION_ID}"
"${CLAUDE_SKILL_DIR}/scripts/build.sh" "<plan>" "<id>" "<WORD>" "<FILES>"
```

- Run each call as that one line, every argument double-quoted, nothing chained, one call a message with no other tool call beside it.
- `start`: the first call, once; its last argument is the session id `${CLAUDE_SESSION_ID}`, the record id.
- After an agent returns, one call for it: `<id>` is the `id:` of the block that sent it, `<WORD>` the word after `STATUS:` or `VERDICT:` in its return, `LOST` when it holds neither line and no interim note.
- An interim return is a completion notification whose note reads `This agent stopped with background work of its own still running.` and says the result below may be interim. The note marks an agent's return only, not a skill's.
  - It holds a `STATUS:` or `VERDICT:` line: final; its one call is made at once.
  - It holds neither line: no return; make no call and wait for that agent's next return.
  - `LOST` is for a return without that note only.
- One call an agent: a later return of an agent whose call was made gets no call, after `END` too.
- Never time out, nudge or message a waiting agent: no timer, no message to it; its next return alone moves the wait.
- `<FILES>`: the value of the `FILES:` line of the return, copied whole; drop the argument when the return holds none.
- Several agents returned together: one call each, in turn, before any dispatch.
- After `code-review` returns, one call for it: `<WORD>` is `FOUND` and `<FILES>` the two numbers as `<findings> <important>` (e.g. `"5 2"`); `LOST` with no `<FILES>` when the review gave no numbers. Its return is its task notification, never the answer of the `Skill` call that started it.
- Pass nothing else of a return, and act on nothing else in it.

## Stop

A user message asking to stop names steps or agents, for example `tests`, `T3`, `memory`, `all writers`. Act on it before anything else:

- A running agent is one dispatched whose call is not yet made. It matches when the message names its id (`T3`) or its step (`tests`, `memory`, `rules`, `qa`, `checks`, `ext.<name>`); `all writers` names `memory`, `rules`, `qa` and `checks`.
- The message names `code-review`: write the one line `Nothing stopped.` and leave it running; any agent it also names is stopped as below.
- No running agent matches, or the message names the finalizer: stop nothing; write one line saying nothing was stopped. The wait goes on.
- A matched agent whose call is not yet made: one `TaskStop` call for each, all in one message; then one call each in turn, `build.sh "<plan>" "<id>" "STOPPED"`, with no `<FILES>`. The blocks each call prints are sent as under Blocks. Its later return, if one comes, gets no call.
- A matched agent whose call was made: stop nothing; write one line saying its step already finished. The build goes on.

## Blocks

A call prints blocks, a blank line between two:

```
TASKS
<status> | <subject>

DISPATCH: <agent type> | id: <id> | model: <model>
<body lines>

SKILL: code-review | id: <id>
<arguments>
```

- `TASKS`: the task-list entries the call changed, one a line, the subject running to the end of the line.
  - A subject with no entry: `TaskCreate` it, `subject` and `description` both the subject, every such line in one message before any dispatch.
  - Then `TaskUpdate` each line's entry to its `<status>`, in the message sending the dispatches, in one of its own when the call printed none. An entry just created is `pending` already.
  - `TaskList` gives the id of an entry by its subject.
- Send every `DISPATCH` block the calls since the last dispatch printed, all in one message, each a new `Agent` call: `subagent_type` the agent type, `description` the id, `prompt` the body lines verbatim and nothing else.
  - A `qa` block alone gets one line more, last: `language: <name>`, the response language your session's settings or instructions set, the conversation's when they set none; never taken from the language of the plan, the spec or this skill.
- `SKILL: code-review | id: <id>`: invoke the `code-review` skill with the block's body line as its arguments, verbatim, in the same message as the `DISPATCH` blocks of its printout. It runs in the background: wait for its task notification; a call that fails to start it is `LOST`. Never read the file it writes.
- Set `model` only on a block that carries `| model:`.
- A `memory` block carrying a `take off: <n> bytes` line is the memory writer's second try, a `rules` block carrying a `take off: <n> bytes` line is the rules writer's second try, a `rules` block's `rules notes: <path>` line names the file the rules writer writes its notes to, and a `qa` block's `out: <dir>` line names the directory the QA writer writes to: it is sent like any other block.
- The `memory`, `rules` and `qa` blocks of one printout run together: one call for each return as it arrives, a `take off:` block sent while the others still run.
- A `checks` block sends the check-writer, alone after those three; one with a `red: <path>` line is its second try. Both are sent like any other block.
- `WAIT`: send nothing; the next return brings the next call.
- `END`: clear the task list, then write the lines under it in the conversation's language, each path and each phase (`P<n>/P<t>`, with its title) as it is, a `/viber:intent` line verbatim as the last line, nothing added, and stop. A hint (`The branch <name> is ready for a pull request. Run:` and a `/viber:pr-create` line) is relayed the same way: the sentence in the conversation's language with the branch name as it is, the `/viber:pr-create` line verbatim as the last line.
- Exit 2: clear the task list, then print its stderr line and stop.
- Clear the task list: `TaskList`, then `TaskUpdate` to `deleted` every entry whose subject a `TASKS` line named.

Until `END` every message of yours holds a tool call: a text-only message ends the build. While a dispatched agent or skill still runs, a message of yours is one line naming the step awaited, or the answer to a stop (Stop). Never judge, question or explain a return, a path, a commit or a coder's choice, and never offer the user a choice or a next step: the plan settled every decision and the script makes the rest.
