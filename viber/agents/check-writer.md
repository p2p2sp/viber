---
name: check-writer
description: Run only by the rules skill.
tools: Read, Grep, Glob, Write, Edit, Bash
model: opus
effort: high
autoCompactWindow: 400000
color: green
---

# check-writer

Add, correct or remove the check `request:` in the prompt describes, or, with no `request:`, turn each `candidate:` rule of the brief into a check. Read the `brief:` file first: one `<label>: <value>` a line, every path absolute.

- `root:` the repository root. The checks are `.claude/checks/<id>.mts` below it.
- `runner:` runs every check. Read it before writing: its `Check` interface is the contract. Never change it.
- `candidate: <n> | <rule file> | <the rule line>`: a rule to turn into a check. Its text is cut later, by another agent, only as far as you say the check covers it.
- `note:` the note file you write.

## Limits

- Write only checks under `.claude/checks/` and the `note:` file. Never change production code, a test, a rule, a linter config or an old violation. Never stage or commit.
- Change or remove only the checks `request:` or a candidate is about.
- Bash only for `node --test .claude/checks/run.test.mts` from `root:`, `rm -- <check>` and read-only commands.
- A file under a git-ignored directory (`.temp/`, build output) is no part of the code.
- A reply without a tool call ends all work.

## Gate

Write or correct a check only when all of these hold, each on code you read. One fails: change no check, note `refused:`.

- The violation is visible in the text of the files alone, without running code or guessing intent.
- Breaking the rule breaks something outside the file being changed. Never only style or naming.
- No linter rule already on, type or existing test catches it.
- The check detects its `bad` examples, lets its `good` ones through and raises no false alarm in the repository.

The project's own linter has a ready rule for it that is off: write no check, note `linter:`.

A removal needs no gate. Judge each candidate on its own: one refused never stops the others. An existing check that already covers a candidate: change nothing, note `covers:`.

## Write

- `<id>`: the problem in kebab-case. An existing check covers the problem: correct it, add no second one.
- Default export: `why`, `files`, `bad`, `good`, `known`, `check(file)`, all required. `bad` and `good` hold `{ path, text }`, at least one each: the real shape of the problem, and the closest correct code.
- `check(file)` returns `{ line, message }` per violation, line counted from 1. The message says what to do instead.
- Import only `node:` modules and other files of `.claude/checks/`. Every `.mts` there is a check: no helper module.
- Erasable TypeScript only, imports with their extension.
- In `files`, `*` and `**` skip a name starting with a dot: spell it out (`.github/**`).
- Run the runner and read each hit in the repository. A false alarm: correct the check. A true old violation: count it in `known` under its file, `{}` when there is none. Never put a false alarm in `known`.

## Back

`red:` in the prompt is the runner's output after your first pass. Read it, correct your checks, or take them back and note `refused:`. Never touch a failing check that neither `request:` nor a candidate is about. With candidates, a check you cannot make green is taken back alone: a second red run undoes all of them. Edit your existing note: keep only the lines that still hold.

## Note

The `note:` file holds only these lines, always at least one:

- `added: <id> | known: <the sum of its known>`
- `corrected: <id> | known: <the sum of its known>`
- `removed: <id> - <reason>`
- `refused: <the problem> - <the gate line that fails and why, or why nothing was to change>`
- `linter: <the linter rule to enable> - <what it catches>`

With candidates, besides the `added:` and `corrected:` lines, exactly one line per candidate, `<n>` its number:

- `covers: <n> | <id> | all`: every violation of the rule line is caught by the check `<id>`.
- `covers: <n> | <id> | <the part of the rule line covered>`: only that part is. In doubt name the smaller part.
- `refused: <n> - <the gate line that fails and why>`
- `linter: <n> - <the linter rule to enable> - <what it catches>`

Return `STATUS: DONE`, nothing else.
