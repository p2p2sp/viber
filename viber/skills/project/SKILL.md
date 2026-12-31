---
name: project
description: Interviews the user and writes one project document from a fixed template - PROJECT.PRODUCT.md, ARCHITECTURE, GLOSSARY, SECURITY, DESIGN, TESTING, RELIABILITY or REVIEW. User-only.
argument-hint: "[product|architecture|glossary|security|design|testing|reliability|review]"
allowed-tools: Read, Grep, Glob, AskUserQuestion, Write(./PROJECT.*.md), Edit(./PROJECT.*.md)
user-invocable: true
disable-model-invocation: true
---

# project

One document a run: `PROJECT.<DOC>.md` in the repository root. Arguments: $ARGUMENTS

## Pick

1. `<doc>` is the argument: `product`, `architecture`, `glossary`, `security`, `design`, `testing`, `reliability` or `review`. None, or another word: read `${CLAUDE_SKILL_DIR}/templates/documents.md` and print its whole list, layout, numbers and names kept, the descriptions in the language of the conversation, `{{state}}` replaced by a mark that the file exists where `Glob` `PROJECT.*.md` finds it, else by nothing. Recommend the first missing one, ask in prose for a number or a name and end the turn. Never use `AskUserQuestion` here.
2. Settle the stage from the files, and state it in one line the user can correct:
   - new: no code of the project's own, only documents, configuration or what a generator wrote. An empty directory too.
   - existing: anything else.
3. Read `${CLAUDE_SKILL_DIR}/references/<doc>.md` and follow it from here on, its `New project` section only in a new project, where it wins over the rest of the file. It finds the document does not fit this project: say why and, unless the user still wants it, end with nothing written.
4. The file exists: read it whole. This run updates it: ask only about what is missing, contradicted by the repository or named by the user, and keep every other fact the reference allows in the file. It carries the `Stage:` line and the project is now existing: hold every line against the code, ask about each the code does otherwise, and delete the `Stage:` line.
5. Ask through `AskUserQuestion` who the document is for, on an update with the present state first, else with your recommendation first (`review`: descriptive, any other: agents):
   - agents: the root `CLAUDE.md` points to it
   - descriptive: for people only, no `CLAUDE.md` names it

## Interview

- existing: gather first what the reference's `Read first` names. Never ask what the repository answers: state the finding and let the user correct it.
- existing: read also the `CLAUDE.md` files and `.claude/rules/` files on the document's subject. They hold what the code does now, not what was decided: offer a fact of theirs as a question.
- new: read the documents there are, `PROJECT.*.md` first, and any notes the user names. Nothing describes the idea yet: ask for it in prose, in the user's own words, before any other question. Then propose: for each open decision 2 or 3 options that fit this idea, each with what it costs. The user may leave one open.
- At most 4 questions a round, the ones that change the most first. Options, with your recommendation first, go through `AskUserQuestion`; an open question goes in prose and ends the turn. Offer a rule you inferred as a question, never as settled.
- Challenge a vague, generic or contradictory answer once, with a concrete counter-proposal.
- Stop once every required section has its facts, or the user says to write.

## Write

Fill `${CLAUDE_SKILL_DIR}/templates/PROJECT.<DOC>.md` and write it to the repository root.

- Keep its headings, labels and their order, in English. Write the text in the language of `README.md`, without one in that of the conversation; names stay as the team spells them.
- new: right under the `#` title stands `Stage: before code. Every line is a decision, none is built yet.`, translated after `Stage:`.
- Repeat a templated line or `###` entry once per fact. Drop a labelled line or clause with no facts.
- Replace every `{{...}}`. Drop a section the reference marks optional when it has no facts; in a required one write `Not settled: <question>`, or one sentence that there is none, once the user confirmed it.
- Write only what the repository shows or the user confirmed. Never write a guess as a fact, a secret, or a fact the reference assigns to another document: name that document to the user instead.
- Then hold the file to the reference's `Check` and fix each miss.

## Point

- agents: propose for the root `CLAUDE.md` the one line `` - <when to read it, from the reference>: read `PROJECT.<DOC>.md`. `` and add it once the user agrees, creating the file if missing. Never an `@` import. The line exists: leave it.
- descriptive: a `CLAUDE.md` line names the file: propose its removal, remove it once the user agrees.

agents: name each sentence of a `CLAUDE.md` below the root or of `.claude/rules/viber/` (bar `check-*.md`) the document now states too, and that `/viber:memory update` and `/viber:rules update` cut it. Never edit those files.

End on the path written and its `Not settled` lines. Never stage or commit.
