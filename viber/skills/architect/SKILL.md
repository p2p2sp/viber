---
name: architect
description: Reviews the code under a path for modules worth deepening, then offers the candidates to pick one to plan with intent, or none. User-only: use when an architecture review of a path or of the repository is wanted.
argument-hint: "[path]"
allowed-tools: Agent, AskUserQuestion, Skill(viber:intent *), Bash(${CLAUDE_SKILL_DIR}/scripts/scope.sh:*)
user-invocable: true
disable-model-invocation: true
---

# architect

One review, one agent, one question. Arguments: $ARGUMENTS

The text after the command is the path, passed on as one double-quoted argument. No text: the review covers the whole repository. `<session-id>` is the manifest's `<session-id>`. `<out dir>` is `.temp/viber/<session-id>/architect` and `<report>` is `<out dir>/report.md`, both relative to the repository root.

## 1. Scope

Run once, as one literal Bash line, every argument double-quoted, the path only when one was given:

`"${CLAUDE_SKILL_DIR}/scripts/scope.sh" start "<out dir>" ["<path>"]`

- `STOP=no-path`: say in one line that the path `<path>` does not exist and that nothing was reviewed. End.
- Otherwise the output holds `HISTORY=yes` or `HISTORY=no`, and with `HISTORY=yes` also `FILES=<files.txt>`. Keep both values for step 2.

## 2. Review

Dispatch one `viber:architect` agent. Its prompt is these lines:

- `report: <report>`
- `history: yes` or `history: no`, as `HISTORY=` gave it
- `scope: ${CLAUDE_SKILL_DIR}/scripts/scope.sh`
- `path: <path>`, only when a path was given
- `files: <files.txt>`, only with `history: yes`, the value of `FILES=`

The agent returns one of these, nothing else:

- `NO CODE`: say in one line that there is no code under `<path>`, or in the repository when no path was given, so nothing was reviewed. End.
- `brak`: say that the review found no candidate and give the path `<report>`. End.
- One line per candidate, `<title> | <files> | <strength>`, at most 5, strongest first: show the user every one of them, with its files and strength, and the path `<report>`. Take these from the returned lines alone: never read the report.

## 3. Pick

One `AskUserQuestion` call, in the conversation's language. Its question lists every candidate, numbered from 1 in the order returned, and asks which one `intent` should plan, or none.

- Options: the first 3 candidates, each labelled by its title and described by its strength and files, then `None`. Four options at most.
- A candidate past the third is not an option: the user types its number or its title as the free answer.
- `None`, or no answer: say that no candidate was chosen and that nothing is recorded. End.
- A typed answer that names no candidate: ask once more with the same question. A second answer that names none ends as `None`.

Record nothing about the candidates that were not chosen. Write no file for them.

## 4. Intent

Invoke the skill `viber:intent` with the arguments `<report> <title>`: `<report>` is the repository-relative path of the report, `<title>` the title of the chosen candidate, whole. The chosen candidate settles the direction, so pass nothing else. Once `viber:intent` is invoked, this skill has no further step.
