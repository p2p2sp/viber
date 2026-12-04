---
name: setup
description: Prepares a project for viber - seeds .claude/viber.yml and .gitignore, merges the recommended permissions into .claude/settings.json, checks the gh CLI and the commands CLAUDE.md names, detects the branching rules from merged pull requests. User-only.
allowed-tools: Read, AskUserQuestion, Bash(${CLAUDE_SKILL_DIR}/scripts/bootstrap.sh:*), Bash(${CLAUDE_PLUGIN_ROOT}/skills/setup/scripts/merge-settings.sh:*), Bash(${CLAUDE_PLUGIN_ROOT}/skills/setup/scripts/reset-file.sh:*), Bash(${CLAUDE_PLUGIN_ROOT}/skills/setup/scripts/branching.sh:*)
user-invocable: true
disable-model-invocation: true
model: haiku
context: fork
background: true
---

# setup

```!
"${CLAUDE_SKILL_DIR}/scripts/bootstrap.sh"
```

The lines above are the result. They are idempotent and self-verifying: report them as they stand, never re-check them.

## Existing files

- `ASK:` lines - each reads `ASK: <file> | <option> -> <command> | ... | keep` and names a file that differs from its template, or `branching`: the detected branch types, its question showing each type of the `branching: detected` line with its base, name and target. Ask them all in one `AskUserQuestion` call (a prose question ends the turn and the script's pre-approval with it), one question per line, its options those of the line:
  - merge - fill in what is missing: the template's value wins a conflict, lists only gain entries, a template entry in `permissions.ask` leaves the host's `permissions.deny`, a key the template lacks is never touched.
  - reset - replace the file with the template; the old one is kept in `.temp/viber/setup/`.
  - keep - leave the file as it is: run nothing.
  - write - append the detected types to `viber.yml` as its `branching:` group.
- `RUN:` line - run its command.

Run each command once, as printed, one Bash call per command. Its output line replaces the preload's line of that file: carry it into the close literally, never re-verify or retry it, a non-zero exit included. A file with no command run keeps its preload line.

## CLAUDE.md

Never edit `CLAUDE.md`. Act on the preload's `CLAUDE.md:` line:

- `CLAUDE.md: present - <path>` - read that file with `Read`, fresh, never from session context. The items come from the reference: read `claude-md-root.md` with `Read` from the directory the preload's `refs:` line names. The items are the items 2 to 4 of its `## Contents`; each is named only when the file contains its literal command.
  - All three named - the line is `CLAUDE.md: names the build, test and single-test-file commands`.
  - Any item not named - the line is `CLAUDE.md: missing <the missing items> - paste this prompt:`, followed by the text of the reference's `## Setup prompt` section, verbatim in a code block.
- `CLAUDE.md: missing` - read no `CLAUDE.md`; the line is `CLAUDE.md: missing - run /viber:memory, which writes it`, with no prompt block.

## Close

One line per item, nothing else: the preload's lines except its `CLAUDE.md:`, `refs:`, `ASK:` and `RUN:` ones, each replaced by the output line of the command run for its file, the `CLAUDE.md:` line with its prompt block when it has one. A `branching:` line is carried as printed (`present`, `not detected`, or `detected` after keep); after write the output line of the write command replaces it.
