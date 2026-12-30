# QA document format

One document per build, in the build's own phase directory (`docs/<specifications>/<year>/<change>/P<n>/`, beside `outcome.md`): `qa.md`, which a person performs by hand.

## Scenario IDs

- `QA-<nn>`, zero-padded, sequential from `QA-01`. Past 99 the numbering keeps counting.
- `Covers:` cites the scenario's requirement as `R<n> <requirement text>`.

## Names from the application

Requirement texts included:

- Name every screen, button, field, label, status, message, function and concept the application names exactly as it shows it, character for character, in double quotes: click "Save draft". Never a synonym, a paraphrase, a translation or a name only the spec uses.
- Take each name from the code that renders it, a translation key resolved to its text: in the document's language when the application has it, else in the application's default one. A value filled in at run time is quoted as it will read with the prepared data.
- An element with no visible text: its tooltip or accessible name in quotes, else its place on the screen in plain words, unquoted.

## Acceptance document `qa.md`

- Write `qa.md` for a human only, with scenarios performed in the UI only: manual API testing is out of scope.
- Write it whole, every heading, label and column name included, in the document's language: the one the brief's `language:` line names, that of the build's `intent.md` when there is none, else the specification's, never the English of this plugin's files. Translate a requirement text written in another language.
- Never translate the IDs.

```
# <build title>

## What changed
<2-3 plain sentences: what a person can now do, or what behaves differently. No file names.>

## Preparation
1. Open <URL>.
2. Sign in as <role> (<login>).
3. <one action>

## <group number>. <what the scenarios of the group share>

**Preparation**

1. <one action>

---

- [ ] **QA-01 <scenario title>**

Covers: R<n> <requirement text>

| # | Step | Expected result |
| --- | --- | --- |
| 1 | <one action> | <one observable outcome> |

---

- [ ] **QA-02 <scenario title>**

...

## Out of scope
- <what this document deliberately does not cover, and why>
```

- Write those sections in that order.
- `## Preparation` holds the steps every scenario needs, a group's `Preparation` only what its scenarios need on top: never repeat a step, leave out a list with no step.
- Scenarios that start from the same state form one group, whatever requirement they cover. Order the groups and their scenarios so that each ID follows the one before, and put a scenario that uses up the prepared state last in its group; one after it that needs the state again names the preparation steps to repeat as its first row.
- What one scenario alone needs is its first rows, never a group of its own when it shares the rest of a preparation.
- Write preparation as numbered steps in short, plain sentences: one action each, in the order performed, with the exact value to enter. Never a paragraph, never a state to reach without the steps that reach it.
- The scenario's title is its unticked checkbox, with no heading and no second checkbox; keep the `---` above it and one blank line between its parts: without that line, Markdown folds the text into the checkbox's label.
- Write one row as one action and one outcome a tester can see: a step joining two actions with "and" is two rows. Never write a result nobody can observe as a row.
- Where the project's own instructions do not give a preparation value, write "settle with the team" in that same language: never a guess, never a placeholder.

## Never write these

- An execution-status column or field beyond each scenario's one unticked checkbox.
- Automation vocabulary (Playwright, locator, selector, `data-testid`, `.spec.ts`, a test directory, a CI job), a file path, a code identifier.
