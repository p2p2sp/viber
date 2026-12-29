---
name: commit
description: Commits to git when the user asks to commit or save changes. The only path to a commit - never run git add, commit, status or diff for it. Arguments, optional - paths to commit only those, else all changes; an issue the user gave (`#123` or its link). Never an apostrophe (').
model: haiku
effort: medium
context: fork
background: false
allowed-tools: Bash, Bash(${CLAUDE_SKILL_DIR}/scripts/commit-context.sh:*), Bash(${CLAUDE_SKILL_DIR}/scripts/commit.sh:*)
---

# commit

Compose one commit message from the context below by the message rules below, in the type/scope style of its recent subjects, and commit it.

- Context opens with `STOP:`: run nothing, return that sentence.
- Context opens with `RUN:`: run that command exactly once, `<message>` replaced by your message (footer included), the rest copied as printed. A reply with no tool call commits nothing.
- Never judge that there is nothing to commit, never re-inspect the tree, never question the selection.
- Run no other command: no `git`, no push, no second `commit.sh` (a different or empty selector widens the commit to everything staged).
- Never add `Co-Authored-By` or any other Claude attribution: the viber signature of the message rules is the only one.

## Message rules
!`cat "${CLAUDE_SKILL_DIR}/references/commit-conventions.md" 2>&1`

## Context
```!
"${CLAUDE_SKILL_DIR}/scripts/commit-context.sh" '$ARGUMENTS'
```

## Output
Return exactly one line, no other text:
- `commit.sh` exited 0: the line it printed.
- `commit.sh` exited non-zero: its error output.
- `STOP:` context: that sentence.
