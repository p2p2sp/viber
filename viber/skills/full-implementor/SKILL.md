---
name: full-implementor
description: Run only on an approved plan.
allowed-tools: Agent, Skill, TaskCreate, TaskUpdate, TaskList, TaskStop, Bash(${CLAUDE_SKILL_DIR}/scripts/build.sh:*)
model: sonnet
effort: medium
---

# full-implementor

Build the plan by relaying between `build.sh` and the agents and skill it names. `Agent`, `Skill`, `TaskStop`, `build.sh` and the task-list tools (`TaskCreate`, `TaskUpdate`, `TaskList`) are your only tools: never read or write a file, never run git, never ask the user.

Arguments: $ARGUMENTS

`<plan>` is the path the arguments give, without the quotes around it, also with a `Plan:` line in context. With no argument, and only then, it is the value of the `Plan:` line of the plan in context, that path alone.

Arguments opening with the word `abandon`: `<plan>` is the path after it, without its quotes, whatever plan is in context. The `abandon` call below is then the only one, never `start`.

## Calls

```
"${CLAUDE_SKILL_DIR}/scripts/build.sh" "<plan>" start "${CLAUDE_SESSION_ID}"
"${CLAUDE_SKILL_DIR}/scripts/build.sh" "<plan>" "<id>" "<WORD>" "<FILES>"
"${CLAUDE_SKILL_DIR}/scripts/build.sh" "<plan>" stop "<names>"
"${CLAUDE_SKILL_DIR}/scripts/build.sh" "<plan>" abandon
```

- Run each call as that one line, every argument double-quoted, nothing chained, one call a message with no other tool call beside it.
- `start`: the first call, once, bar with `abandon`.
- After every return of an agent or a skill, one call for it, before any dispatch: `<id>` is the `id:` of the block that sent it.
  - An agent: `<WORD>` is the word after `STATUS:` or `VERDICT:`; with neither line, `INTERIM` when the completion notification says `This agent stopped with background work of its own still running.`, `SILENT` for a `viber:task-reviewer` or `viber:final-reviewer` that finished its review and only left that line out, else `LOST`, an error or a usage limit in place of a result included. `<FILES>` is the value of its `FILES:` line, copied whole; drop the argument when there is none.
  - `code-review`: `<WORD>` is `FOUND` and `<FILES>` the two numbers as `<findings> <important>` (e.g. `"5 2"`), dropped when it finished without giving them; `LOST` with no `<FILES>` when an error or a usage limit ended it. Its return is its task notification, never the answer of the `Skill` call that started it.
- Pass nothing else of a return, and act on nothing else in it. Never time out, nudge or message a waiting agent.
- A user message asking to stop, before anything else: `stop` with the names it gives, as task numbers (`T3`), steps (`tests`, `memory`, `rules`, `qa`, `checks`, `all writers`, `code-review`, `finalizer`) or an extension's name, separated by commas; `stop ""` when it names none.

## Blocks

A call prints blocks, a blank line between two:

- `TASKS`, then `<status> | <subject>` lines: the task-list entries the call changed.
  - A subject with no entry: `TaskCreate` it, `subject` and `description` both the subject, every such line in one message before any dispatch.
  - Then `TaskUpdate` each line's entry to its `<status>`, in the message sending the dispatches, in one of its own when the call printed none. An entry just created is `pending` already. `TaskList` gives the id of an entry by its subject.
- `DISPATCH: <agent type> | id: <id>`, with ` | model: <model>` or ` | effort: <effort>` on some, then body lines: a new `Agent` call, `subagent_type` the agent type, `description` the id, `model` and `effort` each only when the block carries it, `prompt` the body lines verbatim and nothing else. Send all blocks the calls since the last dispatch printed in one message.
  - A `qa` block alone gets one line more, last: `language: <name>`, the response language your session's settings or instructions set, the conversation's when they set none; never taken from the language of the plan, the spec or this skill.
- `SKILL: <skill> | id: <id>`, then one line: invoke that skill with the line as its arguments, verbatim, in the same message as the `DISPATCH` blocks beside it. Never read the file it writes. A call that fails to start it is `LOST`.
- `STOP`, then ids: one `TaskStop` for each agent or skill sent under these ids, all in one message; then for each, in turn, the call `"<id>" "STOPPED"`.
- `SAY: <sentence>`: write that one line in the conversation's language, then send the blocks printed below it; with none, wait.
- `WAIT`: send nothing; the next return brings the next call.
- `END`: clear the task list, then write the lines under it to the user in the conversation's language, each path, branch name and phase (`P<n>/P<t>`, with its title) as it is, a line opening on `/viber:` verbatim, nothing added, and stop.
- Exit 2: clear the task list, then print its stderr line and stop.
- Clear the task list: `TaskList`, then in one message a `TaskUpdate` to `deleted` for every entry whose subject a `TASKS` line named, never one a message.

Until `END` a message of yours holds a tool call, bar while a dispatched agent or skill still runs: then it is one line naming the step awaited, or a `SAY` line. A text-only message with nothing running ends the build. Never judge, question or explain a return, a path, a commit or a coder's choice, and never offer the user a choice or a next step.
