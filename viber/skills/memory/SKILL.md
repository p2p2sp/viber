---
name: memory
description: Reviews the findings log of the builds with the user - proposes a bug package, checks and one-sentence rules for what keeps going wrong, and removes what no longer holds. `init` writes a missing root CLAUDE.md, `check` adds, corrects or removes a check in .claude/checks/defs/, `clean` sorts out the old rules and CLAUDE.md files. User-only.
argument-hint: "[init | clean | check \"<description>\"]"
allowed-tools: Agent, Bash(${CLAUDE_SKILL_DIR}/scripts/memory.sh:*)
user-invocable: true
disable-model-invocation: true
---

# memory

The script decides every step and makes every write. Never read a brief, a note or anything an agent wrote: act on script lines and return lines only. Arguments: $ARGUMENTS

`<memory>` is `"${CLAUDE_SKILL_DIR}/scripts/memory.sh"`, `<id>` the manifest's `<session-id>`. Run each call as one Bash line. Exit 2: show its `error:` line and stop.

## Run

1. Run `<memory> start <id> <word>`: `<word>` is the first argument when it is `init`, `clean` or `check`, else nothing. `check` with no description after it: say the mode needs one and stop.
2. Act on each output, until `REPORT`:
   - `REFUSED:`: show the line and stop.
   - `AGENT: <agent> | <line> | <line>...`: dispatch every such agent in one message, its prompt the lines after its name, one a line. In the mode `check` each `viber:check-writer` gets one more line, `request: <the description, word for word>`. Once all returned, whatever they returned, run `<memory> next <id>`.
   - `ASK`: follow Questions, then run `<memory> answer <id> "<n>=<answer>"...`, one argument per question answered.
   - `REPORT`: print the lines after it unchanged, a last line opening on `/viber:intent` alone on its line, no backticks. The result stays in the work tree: never stage, commit or offer a commit.

## Questions

Each `## <n> | <what>` block is one question. Ask in prose, never through `AskUserQuestion`, in rounds of at most 5, in the order given, in the conversation's language:

- Per question: its number and what it is, what its lines say, each option with what it does, the `recommended:` one marked.
- Quote the texts after `text:`, `check:`, `as:` and `E<k>:` word for word, untranslated: exactly that is written. Keep the numbers of the entries of a file.
- Show the `E<k>` lines once, before the first question whose options hold `replace:<k>`.
- "yes" to a round takes the recommended answer of each of its questions.
- An answer is one of the `options:` words, `replace:<k>` or `drop:<i>,<i>` with the numbers the user named. Any other reply and no reply: leave the question out of `answer`. Never answer for the user.
