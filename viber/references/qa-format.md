# QA document formats

Two documents per build, both in the build's own run directory: `qa.md`, which a person performs by hand, and `qa.e2e.md`, which an agent turns into Playwright tests.

## Scenario IDs

- `QA-<nn>`, zero-padded, sequential from `QA-01`, numbered once per build across both documents together. Past 99 the numbering keeps counting.
- Exactly one tag per ID, `ui` or `api`, never written as a field: it is expressed by where the entry lands - `ui` in `qa.md` and under `## UI scenarios`, `api` under `## API scenarios` only. A requirement observable both on screen and through an endpoint yields two scenarios and two IDs, one of each tag, never one scenario carrying both.
- The same ID names the same case in both documents and in the generated test's title, and `Covers:` cites its requirement as `R<n> <requirement text>`.

## Acceptance document `qa.md`

- Write `qa.md` for a human only, with `ui` scenarios only: manual API testing is out of scope.
- Write it whole, every heading, label and column name included, in the document's language: the one the brief's `language:` line names, the specification's when there is none, never the English of this plugin's files. Translate a requirement text written in another language.
- Never translate the IDs, nor a UI label the application shows: quote it as it is on screen.

```
# <build title>

## What changed
<2-3 plain sentences: what a person can now do, or what behaves differently. No file names.>

## Preparation
- Environment: <URL>
- Accounts: <role> (<login>)
- Data: <what must already exist before the first scenario>

## QA-01 <scenario title>
- [ ] <the word "done" in the document's language>

Covers: R<n> <requirement text>

Preconditions: <one sentence - the state the tester starts from>

| # | Step | Expected result |
| --- | --- | --- |
| 1 | <one action> | <one observable outcome> |

## Out of scope
- <what this document deliberately does not cover, and why>
```

- Write those sections in that order.
- Write each scenario block as the unticked checkbox a tester ticks once the scenario is performed, `Covers:`, preconditions, step table, with nothing between them but the one blank line separating each: without that blank line, Markdown folds the lines into the checkbox's label.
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
