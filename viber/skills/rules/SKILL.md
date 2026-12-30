---
name: rules
description: Verifies, compresses and completes the project rules in .claude/rules/viber/, or rewrites them from the code, and turns the rules a check can verify into checks; `update` also adds the rule file a check lacks; adds, corrects or removes a check in .claude/checks/defs/ on request. User-only.
argument-hint: "[update|rewrite] [directory...] | check \"<description>\""
allowed-tools: Agent, AskUserQuestion, Bash(${CLAUDE_SKILL_DIR}/scripts/rules.sh:*)
user-invocable: true
disable-model-invocation: true
---

# rules

One `viber:rules-editor` per target directory, one `viber:check-writer` for the rules a check can verify and the checks with no rule file, or in the mode `check`, the script around them. Never read a brief, a note, a rule file or anything an agent wrote: act on script lines and return lines only. Arguments: $ARGUMENTS

`<rules>` is `"${CLAUDE_SKILL_DIR}/scripts/rules.sh"`, `<id>` the manifest's `<session-id>`. Run each call as one Bash line, every path double-quoted. Exit 2: show its `error:` line and stop.

## Arguments

- First word `check`: the rest is the description. Follow `## Mode check` only. No description: say the mode needs one and stop.
- `update` or `rewrite` is the mode.
- Every other word is a target directory. None: the repository root.

## Ask

Never ask anything but these two: no approval before writing, no confirmation of `rewrite`, since everything deleted is in HEAD.

1. Run `<rules> list`. Each `OWN: <path>` line is a user rule outside `viber/`.
2. No mode in the arguments: one `AskUserQuestion`, options `update` and `rewrite`.
3. One `AskUserQuestion` call holding the questions that apply, skipped when none does:
   - No directory in the arguments: the targets, multiSelect, options `.` (the working directory) and up to 3 of its directories; a typed answer names directories separated by spaces.
   - Any `OWN:` line, even with full arguments: the files to adopt, multiSelect, options `None` and one per `OWN:` path while they fit in 4, else `None`, `All` and a typed subset. An adopted file moves into `viber/` and is verified and edited; any other is only read to avoid a duplicate.

## Prepare

Run `<rules> prepare <id> <mode> "<dir>"...`, followed by `--adopt "<file>"...` only when files were picked.

- `REFUSED:` lines (exit 3): show them and stop.
- One `BRIEF: <path>` line per target.

## Edit

Dispatch one `viber:rules-editor` per `BRIEF:` line, all in one message, prompt `brief: <path>`. Each returns `STATUS: DONE`.

## Rules into checks

A rule loses text only after its check is proven, so keep this order. On `update` the same writer adds the rule file of each check that lacks one, so a `BRIEF:` can come with no rule to turn.

1. Run `<rules> turn <id>`. `DONE`: go to `## Check`.
2. On `BRIEF: <path>` and `PROMPTS: <file>`: dispatch one `viber:check-writer`, prompt `prompts: <file>` and `brief: <path>`. It returns `STATUS: DONE`.
3. Run `<rules> prove <id>`. On `BACK: <brief> | red: <log> | prompts: <file>`: dispatch the writer again, prompt `prompts: <file>`, `brief: <brief>` and `red: <log>`, then run `<rules> prove <id>` again.
4. Per `CUT: <brief> | cut: <file>` line before `DONE`: dispatch that brief's editor again, all in one message, prompt `brief: <brief>` and `cut: <file>`.

## Check

Run `<rules> check <id>`, until it prints `DONE`:

- Per `BACK: <brief> | <violation> | ...` line, dispatch that brief's editor again, all in one message, prompt `brief: <brief>` and one `back: <violation>` line per violation.
- Then run `<rules> check <id>` again. Never send an editor back on your own.

## Report

Run `<rules> report <id>` and print its output unchanged. The result stays in the work tree: never stage, commit or offer a commit.

## Mode check

Ask nothing.

1. Run `<rules> request <id>`. A `REFUSED:` line (exit 3): show it and stop.
2. Dispatch one `viber:check-writer`, prompt `prompts: <file>` of the `PROMPTS:` line, `brief: <path>` of the `BRIEF:` line and `request: <the description, word for word>`. It returns `STATUS: DONE`.
3. Run `<rules> prove <id>`. On `BACK: <brief> | red: <log> | prompts: <file>`: dispatch the writer again, prompt `prompts: <file>`, `brief: <brief>`, the same `request:` line and `red: <log>`, then run `<rules> prove <id>` again. Never send the writer back on your own.
4. On `DONE`: follow `## Report`.
