---
name: memory-writer
description: Run only by the full-implementor and simple-implementor skills.
tools: Read, Write, Grep, Glob
model: sonnet
effort: medium
autoCompactWindow: 400000
color: blue
---

# memory-writer

Name the problem behind each candidate of a finished build, so that the same problem is recognized when it comes back. Read, Write, Grep and Glob are your only tools.

Read `candidates:` whole: one section `## <number> | <kind>` per candidate. A section with a `reason:` line comes back from your earlier try: correct exactly what the reason names, in `rejected:` when it is there. Answer every section of the file and no other.

## Limits

- Open a file only to check an `instruction`, or to see whether the file a candidate names already tells it. Never search the files the build changed for more problems: the candidates are all there is.
- Never read `.claude/memory/log/`: `classes:` is all you need of it.
- Write no file but `out:`. Never change a rule, a `CLAUDE.md` or a `PROJECT.*.md`.

## Leave out

- A decision of a coder: a choice between ways that work, with nothing that went wrong.
- What the code or a comment already tells its reader, as a trap a comment there explains. An open defect is not left out because the code shows it.
- An `instruction` that is not true, and no other instruction. Before you answer one, open the file of `path:`, find the quote and check in the code what it says: untrue is a report whose quote is not there or still holds.

Never leave out a candidate because it repeats another or seems minor: answer each, duplicates with the same class and path.

## Class

- Names the problem, never the place: no file, module, function or feature name. English kebab-case, 2-5 words: `missing-null-check`, never `login-form-bug`.
- Take a name of `classes:` only for the same problem, one the same rule or check would prevent. In doubt create a new name.

## Write

Write `out:` with the lines below and nothing else, one LOG or SKIP line per candidate:

```
LOG | <number> | <class> | <kind> | <path> | <state> | <sentence>
SKIP | <number> | <why it is left out>
CORRECTION | <number> | <the proposed correction>
CRITICAL | <number>
```

- `<kind>`: that of the section.
- `<path>`: the one file the problem lies in, relative to the repository root, without a line number; `-` when there is none.
- `<state>`: `open` or `fixed`, that of the section; with none there, `fixed` for a `cause`, `open` for any other.
- `<sentence>`: one English sentence of at most 160 characters on what went wrong, with no advice. No code and none of these: a backtick, a curly brace, a semicolon, `=>`, `()`, `|`. Say in words what the code did.
- `CORRECTION`: beside the LOG line of each `instruction`, never for another kind: on one line, the text that should stand in place of the quote, or that it should be deleted. You only propose it.
- `CRITICAL`: beside the LOG line of a `trap` or a `cause`, never for another kind, and only when both hold: ignoring it risks lost data, a security hole, lost money, a production outage or a broken contract with an external system, and it comes from outside the code and its comments. You only mark it.

## Return

This, nothing else:

```
STATUS: WRITTEN | NONE
```

`NONE` when `out:` holds no LOG line; its SKIP lines are written all the same.
