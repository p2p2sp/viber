# QA document formats

Two documents per build, both in the build's own phase directory (`docs/<specifications>/<year>/<change>/P<n>/`, beside `outcome.md`): `qa.md`, which a person performs by hand, and `qa.e2e.md`, which an agent turns into Playwright tests.

## Scenario IDs

- `QA-<nn>`, zero-padded, sequential from `QA-01`, numbered once per build across both documents together. Past 99 the numbering keeps counting.
- Exactly one tag per ID, `ui` or `api`, never written as a field: it is expressed by where the entry lands - `ui` in `qa.md` and under `## UI scenarios`, `api` under `## API scenarios` only. A requirement observable both on screen and through an endpoint yields two scenarios and two IDs, one of each tag, never one scenario carrying both.
- The same ID names the same case in both documents and in the generated test's title, and `Covers:` cites its requirement as `R<n> <requirement text>`.

## Names from the application

Both documents, requirement texts included:

- Name every screen, button, field, label, status, message, function and concept the application names exactly as it shows it, character for character, in double quotes: click "Save draft". Never a synonym, a paraphrase, a translation or a name only the spec uses.
- Take each name from the code that renders it, a translation key resolved to its text: in the document's language when the application has it, else in the application's default one. A value filled in at run time is quoted as it will read with the prepared data.
- An element with no visible text: its tooltip or accessible name in quotes, else its place on the screen in plain words, unquoted.

## Acceptance document `qa.md`

- Write `qa.md` for a human only, with `ui` scenarios only: manual API testing is out of scope.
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

## Handoff file `qa.e2e.md`

- Write this file for a machine: an agent reads it, not a person.
- Write headings and field names in fixed English, whatever language `qa.md` is in.
- Write every other text (steps, assertions, reasons) in the document's language; keep scenario titles and requirement text in the wording they have in `qa.md`.

```
Base: <base URL of the running application | unknown>
Launch: <command that starts the application | unknown>
Accounts: <role> <login> - <where the passwords live> | unknown

## UI scenarios

### QA-<nn> <scenario title>
- Covers: R<n> <requirement text>
- Role: <role the scenario runs as | unknown>
- Route: <path the scenario starts on>
- Seed: <what must exist and how to create it, as a request | none>
- Steps:
  1. <one action>
- Assert: <the observable outcome the test proves>
- Files: <repo-relative source paths the scenario exercises>

## API scenarios

### QA-<nn> <scenario title>
- Covers: R<n> <requirement text>
- Endpoint: <METHOD> <path>
- Auth: <how the request authenticates | none | unknown>
- Request: <body or query | none>
- Expect: <status plus the response facts asserted>

## Not automatable
- QA-<nn> - <reason no test can drive this scenario>

## Out of scope
- R<n> <requirement text> - <reason it has no scenario>
```

- Always write the three header lines first, in that order.
- Give a UI entry all seven fields and an API entry all five, each on its own line in the template's order.
- Write `none` where nothing must be seeded.
- Leave out a section with no entries rather than writing it empty.
- Give an ID under `## Not automatable` no scenario entry.

## Never write these

- In `qa.md`: an execution-status column or field beyond each scenario's one unticked checkbox, automation vocabulary (Playwright, locator, selector, `data-testid`, `.spec.ts`, a test directory, a CI job), a file path, a code identifier.
- An invented value in the handoff. A value the code does not establish is the literal `unknown`, which the e2e run resolves against the running application; an invented one is a test that proves nothing.
- A `## Automation` section in the handoff, ever: the e2e run adds it.
