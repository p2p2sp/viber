---
name: branch
description: Creates a local git branch of a viber.yml branch type. Only on the user's explicit request.
argument-hint: <type> [#issue] [text]
allowed-tools: Bash(${CLAUDE_SKILL_DIR}/scripts/branch.sh:*)
user-invocable: true
---

# branch

Cut one local branch of a `branching:` type in `.claude/viber.yml` from the freshly fetched remote base.

- Run the script only on `/viber:branch`, on the user's explicit request in a sentence, or when the user answers `New branch` to the branch question of `references/before-build.md` (that answer is the explicit request). Never otherwise.
- Never resolve the base, the remote or the name yourself. Show no preview of the name before the run. Never push the branch. The one push allowed is `"${CLAUDE_SKILL_DIR}/scripts/branch.sh" push-base`, the whole argument, only when the user chose to push the base in the unpushed-commits question of `references/before-build.md` (the user chose it, so it is the explicit request).
- Run `"${CLAUDE_SKILL_DIR}/scripts/branch.sh" "<type>" ["<issue>"] ["<text>"]` as one Bash line:
  - `<type>`: the key of a branch type.
  - `<issue>`: only when the user gave one, as `#N` or an issue link, never a bare number. With an issue and no text, the script takes the slug from the issue's title.
  - `<text>`: what the branch is for.

When the script stops before creating anything, answer it as follows:

- `ask: type`: the first word of the argument was no type. The `type:` lines are the keys of the types in file order, `text:` is the whole argument.
  - Ask the user for the type through `AskUserQuestion`: the first 4 `type:` lines in file order as the options, any other type by free text.
  - Run the script again with the chosen type before the whole `text:`. The issue, if any, stays inside it.
- `ask: text`: the type had neither text nor issue.
  - Ask the user in prose what the branch is for (no `AskUserQuestion`).
  - Run the script again with the type and the answer as text.
- `STOP: no slug came out of the text`: the text, or the issue's title, held no letter or digit.
  - Ask the user in prose for another text (no `AskUserQuestion`).
  - Run the script again with the type, the issue if any, and the new text.

Report the script's lines after a created branch or a `STOP:`:

- `branch:`, `base:`, `start:`: the new name, the remote branch it was cut from, and the commit it starts at.
- `note:`: the fetch failed, so the branch was cut from the last known remote base. Tell the user plainly that the base was not refreshed and the remote was not checked for the name.
- `issue:`: the type's `name` has no `{issue}`, so the issue number is not in the branch name. Tell the user that the type has no `{issue}`.
- `STOP:`: the reason nothing was created (no `branching:` group, a failed lookup of the issue title, a type lacking `base`, `name` or `target`, a name already taken locally or on the remote, and the others). Relay its message as it stands.
- Uncommitted changes go along to the new branch. When they conflict with the base, git's error follows `STOP:`: relay git's error as it is, and tell the user that no branch was created and the changes are intact.
