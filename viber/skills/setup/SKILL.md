---
name: setup
description: Prepares a project for viber - seeds .claude/viber.yml and .gitignore, merges the recommended permissions into .claude/settings.json, offers the runner of the checks and its GitHub action, checks the gh CLI and the commands CLAUDE.md names, detects the branching rules from merged pull requests, offers an audit of the static guards (types, lint, boundaries, dead code) and of the CI order. User-only.
allowed-tools: Agent, Read, AskUserQuestion, Bash(${CLAUDE_SKILL_DIR}/scripts/bootstrap.sh:*), Bash(${CLAUDE_PLUGIN_ROOT}/skills/setup/scripts/merge-settings.sh:*), Bash(${CLAUDE_PLUGIN_ROOT}/skills/setup/scripts/reset-file.sh:*), Bash(${CLAUDE_PLUGIN_ROOT}/skills/setup/scripts/branching.sh:*), Bash(${CLAUDE_PLUGIN_ROOT}/skills/setup/scripts/migrate.sh:*)
user-invocable: true
disable-model-invocation: true
model: haiku
---

# setup

```!
"${CLAUDE_SKILL_DIR}/scripts/bootstrap.sh"
```

The lines above are the result. Report them as they stand, never re-check them.

## Existing files

- `ASK:` lines - each reads `ASK: <file> | <option> -> <command> | ... | keep` (`skip` on the `checks` line) and names one of:
  - a file that differs from its template; `viber.yml` also with only `migrate` and `keep`: the file of the findings registry, `.claude/checks/findings.md`, is left to remove;
  - `branching`: the detected branch types, its question showing each type of the `branching: detected` line with its base, name and target;
  - `checks`: the files its command names, not installed yet: `run.test.mts`, the runner of the project's checks (`.claude/checks/`), and `viber-checks`, the GitHub action a CI job runs it with.

  Ask with `AskUserQuestion` only (a prose question ends the turn and the script's pre-approval with it), one question per line, its options those of the line, in two calls, call 1 left out with no line:
  1. every line but those of call 2;
  2. the lines `checks`, `run.test.mts` and `viber-checks`, never joined with call 1, and always, with none of them too, the question of Guardrails.

  The options:
  - migrate - move the settings an earlier version kept elsewhere to where this one reads them, their values kept, and remove `build.rules` with the comment right above it, its value not carried over to `build.memory`, which is on while missing; every other line stays. It also removes `.claude/checks/findings.md`, the findings registry no build reads or writes any more. Of each file it changes or removes a copy is kept in `.temp/viber/setup/`.
  - merge - fill in what is missing: the template's value wins a conflict, lists only gain entries, a template entry in `permissions.ask` leaves the host's `permissions.deny`, a key the template lacks is never touched.
  - reset - replace the file with the template; the old one is kept in `.temp/viber/setup/`.
  - replace - as reset.
  - install - write the files the command names; no workflow is touched.
  - keep, skip - leave the project as it is: run nothing. The next setup asks again.
  - write - append the detected types to `viber.yml` as its `branching:` group.
- `RUN:` line - run its command.

Run each command once, as printed, one Bash call per command. Each output line, a `CI:` block aside, replaces the preload's line of the file it names: carry it into the close literally, never re-verify or retry it, a non-zero exit included. A file with no output line keeps its preload line.

## CLAUDE.md

Never edit `CLAUDE.md`. Act on the preload's `CLAUDE.md:` line:

- `CLAUDE.md: present - <path>` - read that file with `Read`, fresh, never from session context. The items come from the reference: read `${CLAUDE_PLUGIN_ROOT}/references/claude-md-root.md` with `Read`. The items are the items 3 and 4 of its `## Contents`; each is named only when the file contains a command for it.
  - Any item not named - the line is `CLAUDE.md: missing <the missing ones of: targeted test, targeted build> - run /viber:memory init, which prints the lines to paste`.
  - Both named, a test or build command of the file calling a runner of the reference's `## Commands` without the flag set there - the line is `CLAUDE.md: loud <those commands> - add the flag <the flag of each> yourself`.
  - Otherwise - the line is `CLAUDE.md: names the targeted test and build commands`.
- `CLAUDE.md: missing` - read no `CLAUDE.md`; the line is `CLAUDE.md: missing - run /viber:memory init, which writes it`.

## Guardrails

The question: whether an agent should look for the static guards the project lacks (strict types, lint, import boundaries, dead code, their run in CI) and whether its GitHub workflows run heavy tests (containers, databases, browsers) only after the fast checks pass. It reads the project, looks up current tools on the web and changes nothing. Options `audit` and `skip`.

- `audit` - after every command above and the `CLAUDE.md:` line are settled, dispatch one `viber:guardrails` with the prompt `report: .temp/viber/<session-id>/setup/guardrails.md`, `<session-id>` the manifest's. Close only once it returned `STATUS:`. Never read the report. The bullets of its section:
  - per `GAP:` line, `**<guard> - <stack>**: <what is missing>. Fix: <the fix>`;
  - no `GAP:` line - `no gaps`;
  - `BLOCKED` - `not audited (<its REASON:>)`; no `STATUS:` line or a failed dispatch - `not audited (the agent returned nothing)`. Never dispatch again.
- `skip` - `skipped`.

## Close

The report, nothing else: these sections in this order, a blank line between two, headings in the conversation's language, one bullet per item, never joined into prose:

```
### Files
- **viber.yml**: <text>
- **findings.md**: <text>
- **.gitignore**: <text>
- **settings.json**: <text>

### Project
- **CLAUDE.md**: <text>
- **gh**: <text>
- **branching**: <text>

### Checks
- **run.test.mts**: <text>
- **viber-checks**: <text>

<the `CI:` block>

### Guardrails
- <its bullets>

<lead line>
/viber:intent <the REPORT: path>
```

- `<text>`: what follows the name in the item's line, as printed: the preload's line, or the output line that replaced it; for `CLAUDE.md` the line of its section. An item with no line gets no bullet.
- `branching`: as printed (`present`, `not detected`, or `detected` after keep), one sub-bullet per detected type; after write, the output line of the write command.
- The `CI:` block, printed by the preload or by an install command: from its `CI:` line to the end of that output, fenced YAML included, copied as printed. It is the user's to do: never edit or delete a workflow yourself. No block printed: add nothing about CI.
- The last two lines only with a `GAP:` line: the lead in the conversation's language, `The audit found gaps. To close them, run:`, then the command verbatim, alone on its line, no backticks, no bullet, nothing after it: the user copies it into a new session.
