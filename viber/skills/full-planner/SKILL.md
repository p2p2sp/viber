---
name: full-planner
description: Run only by the intent skill.
allowed-tools: Agent, SendMessage, AskUserQuestion, EnterPlanMode, ExitPlanMode, Bash(${CLAUDE_SKILL_DIR}/scripts/plan.sh:*), Bash(${CLAUDE_PLUGIN_ROOT}/skills/intent/scripts/understanding.sh:*)
---

# full-planner

Turn the confirmed interview at `$ARGUMENTS`, the `intent.md` of a phase, into a checked, reviewed plan by relaying between `plan.sh` and the agents it names. Never read a map, the draft, the plan or a review yourself, and never write plan text. Plan mode's own workflow does not apply: explore nothing.

## Calls

`<plan.sh>` is `"${CLAUDE_SKILL_DIR}/scripts/plan.sh"`, `<intent>` the path `$ARGUMENTS`:

```
<plan.sh> start "<intent>" ["<issue>"]
<plan.sh> next "<intent>" "<id>" "<line>" ...
<plan.sh> next "<intent>" reject "<the user's words>"
```

- One `plan.sh` call a message, several returns one after the other. Run each call as one line, every argument double-quoted, nothing chained; inside an argument each `"` and backtick written as `'`, a `\` put before each `$` and `\`.
- `start`: the first call, once. `<issue>`: the GitHub issue the conversation names (`#123`, a number or an issue link, never a pull request); none, no argument.
- `next`: one call for each block that carries an `id:`, once it is answered. After an agent: every line of its return, one argument each; `LOST` when it failed or returned nothing.
- `reject`: the user rejects the plan at `ExitPlanMode` and asks for a change.
- Exit 2: show its stderr line and stop.
- The harness refuses a call: ask the user through `AskUserQuestion` whether to retry it or stop, never write the plan yourself.

## Blocks

A call prints blocks, a blank line between two. Act on them in order, the dispatches of one printout in one message:

- `DISPATCH: <agent type> | id: <id>`, then body lines: a new `Agent` call, `subagent_type` the agent type, `prompt` the body lines verbatim and nothing else.
- `MESSAGE: <agent type> | id: <id>`, then body lines: `SendMessage` with them, verbatim, to the last agent of that type you dispatched (`to`: the agent id its `Agent` call returned; load a deferred tool with `ToolSearch` first). Its answer arrives as that agent's next result: wait for it. The message fails: `LOST`.
- `ASK | id: <id>`: one `AskUserQuestion` call holding every `header:`, `question:` and its `option: <label> | <description>` lines, in the conversation's language, a `?` field verbatim. Then `next` with one argument a question, in order: the English label of the option taken, else the user's own words; `DISMISSED` for a dismissed one.
- `OPEN | id: <id>`: settle each `OPEN:` line, then `next` with one argument a line, in order: its answer.
  - A gap asking how the code works today is never the user's: have `Explore` read it from the code (a file under a git-ignored directory is no part of the code), its finding is the answer. The code already does what the line asks for: say so in the answer and tell the user.
  - Any other: put it to the user, through `AskUserQuestion` when you can name its options, else in prose. An answer removing or changing what another answer or the interview relies on: ask what replaces it, that goes into the answer too. A question dismissed or left unanswered: `DISMISSED` as its answer.
- `RECORD`, then decisions: for each one the user made (none you read from the code), run `"${CLAUDE_PLUGIN_ROOT}/skills/intent/scripts/understanding.sh" add "<intent>" "<decision>" "<issue>" ...` before going on: `<decision>` one self-contained sentence in the conversation's language, then each issue the change resolves, none with none. An `ERROR` line: tell the user in one line and go on, never retry.
  - With `STAGED: <dir>` and record lines below: a decision that changes one of these records drops it, `<plan.sh> drop "<dir>" "<the file of its line>"`.
- `SAY`: tell the user the lines under it, in the conversation's language.
- `PLAN MODE | id: <id>`: call `EnterPlanMode` unless plan mode is already on, then `next` with the path of the plan file its notice names.
- `LANDED: <plan>`: the plan file is written, nothing to do.
- `EXIT | id: <id>`: call `ExitPlanMode`, and no `next` for it. A refusal of its hook: do the step its reason names. The user approves: do what the plan's first line says.
- `WAIT`: send nothing, the next return brings the next call.
- `END`: show the user the lines under it and stop, asking and invoking nothing.
