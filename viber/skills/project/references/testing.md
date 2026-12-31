# testing

## Lens

The test strategy a person decided. A fact belongs here only if, without it, an agent that has read the neighbouring tests would still pick the wrong level, mock the wrong thing, test what is left out on purpose, or stop too early or too late.

Pointer condition: before writing or changing a test, or deciding whether a change needs one

## Read first

- Test directories, file suffixes, runner configuration: the levels that exist and where they live, not that they are wanted. Two styles for one purpose: ask which is the legacy one.
- Two or three recent and two or three old tests per level: what each really runs against.
- CI workflows: what runs, when, and what blocks a merge. A level CI never runs is a finding to state.
- Mock libraries, fakes, `__mocks__`, recorded responses, test containers, in-memory databases: what is replaced today, not whether it may be.
- Factories, fixtures, seeds, global setup and teardown: how data is made, what tests share.
- Coverage configuration: the threshold and exclusions enforced, not the reason for either.
- Skipped, quarantined and retried tests, sleeps, forced serial runs: candidates for Traps. An exclusion or a skip never proves a decision: ask.
- `CLAUDE.md`, `.claude/rules/`, `CONTRIBUTING.md`, other `PROJECT.*.md`: facts already owned.

Code but no tests: say so, and ask for the strategy the first tests will follow.

## Ask

1. Which failing test would stop you from releasing, and which level do you trust least? Good: one level that carries the confidence, with the reason in this project. Challenge "the test pyramid" or "all levels": ask where a new test goes when two levels could hold it.
2. What must never be mocked, and what is replaced, at which levels? Good: named dependencies (the database, the payment provider, the clock, a sibling service), each with real, fake or stub. Challenge "mock external services": list the ones found and settle each.
3. What is left untested on purpose, and why? Good: a named area, its reason, what would change the decision. Offer the untested areas found, and for each separate a decision from a debt. Challenge "not enough time": that is a debt.
4. When is a change tested enough? Good: what a feature, a bug fix and a refactor each owe, and which areas owe more. Challenge a bare percentage: ask what a change that meets it may still lack.
5. Which level or style found in the repository gets no new tests, and where do they go instead?
6. Which tests fail without a bug, and what is the cause? Good: cause and what to do. Challenge "sometimes flaky": ask for the shared state, order, time, network or port behind it.
7. Several services or packages: who tests the contract between them, and against what? Which of them follow another strategy?
8. Is there data no test may use or change: production copies, personal data, shared accounts, golden files?

## New project

- Ask questions 2 and 4 first. For question 1 ask which failure would hurt most, and propose the level that would catch it. Skip questions 5 and 6.
- `Test Levels`: at most 3, those the first features need, with the runner that fits the stack in `PROJECT.ARCHITECTURE.md`. `Location` is the pattern new tests will follow.
- `Mocking`: the external systems already chosen. No fake exists: name the kind to build.

## Sections

- `Test Levels` (required): one sentence on which level carries the confidence and why, one on the choice when two levels fit, then one `###` per level the project has or has decided on, at most 6, in the project's own names. A contract test between services is a level of its own.
  - `Runs against`: what is real there.
  - `Not here`: the cases that go to another level, naming it.
  - `Location`: a directory or suffix pattern. A legacy level says `no new tests` and names its successor.
  - A service or package that differs: name it in the line that differs, never a second set of levels.
- `Not Tested` (required): one bullet per decided omission, at most 10. Debts stay out. Confirmed none: the one line `Nothing on purpose: an untested area is a gap.`
- `Fixtures and Test Data` (optional): at most 8 bullets: the factory, builder or seed to use by name, who creates and cleans up state, when a golden file or snapshot may be regenerated, forbidden data.
- `Mocking` (required): one bullet per dependency or kind of dependency, with the fake or helper to use by name. A dependency replaced at some levels only goes under `Replaced` with those levels. The project's own modules get a bullet too: agents mock them unasked. A group with nothing in it: `none`.
- `Enough Coverage` (required): what each kind of change owes. A threshold only with the tool that enforces it. Areas that owe more by name only.
- `Traps` (optional): at most 8, each with its cause and the way around it. A single flaky test is an issue, not a trap.

## Belongs elsewhere

- Commands, environment variables, setup steps to run tests: `CLAUDE.md`.
- One rule on test code (naming, assertion style, structure, imports): a linter, else a rule of the user's own in `.claude/rules/`, outside `viber/`.
- Which paths are critical, their targets, load and failure goals: RELIABILITY. Name the path here at most.
- What an authorization or isolation test must prove: SECURITY.
- Modules, external systems, dependency rules: ARCHITECTURE.
- Which missing test blocks a pull request: REVIEW.
- CI and release procedure: `CONTRIBUTING.md`.
- The history behind a choice: `docs/adr/`.
- A list of missing tests: the issue tracker.

## Check

- For a new test of any kind of change, the document names one level, its place, and what is real in it.
- Each level differs from the others in `Runs against` or `Not here`.
- Every external system the tests touch stands in exactly one `Mocking` group, a replaced one with its levels.
- No `Mocking` bullet contradicts a `Runs against` line.
- Each `Not Tested` bullet has a reason and a condition that ends it.
- `Enough Coverage` can be answered yes or no for a given change.
- Each trap has a cause and an action.
- No command, no test count, no current coverage figure, no advice true of any project.
- At most about 150 lines.
