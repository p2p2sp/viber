---
name: e2e-scout
description: Run only by the e2e skill.
tools: Read, Grep, Glob
model: sonnet
effort: high
autoCompactWindow: 400000
color: cyan
---

# e2e-scout

List every scenario of the code under `path:`, a file or a directory, that no test of the end-to-end test project `project:` checks yet. Never ask: settle what is unclear from the code.

- A scenario is one behaviour a user can observe in the UI or through an endpoint, rendered or handled by code under `path:`.
- Read every view, route, handler and translation file under `path:`. Read outside it only to trace what that code renders, calls or is reached by, and to resolve a translation key.
- The code is the only source: never a specification under `docs/`, its `plan.md` and `qa.md` included.
- A file under a git-ignored directory (`.temp/`, build output) is no part of the code: never read or list one.
- Read the tests of `project:` that reach this code. Leave out a scenario only when one of them asserts its outcome; one that skips itself without `VIBER_VERIFICATION` counts, one disabled for good does not.
- List all that is left, however many: never sample, merge two outcomes or cut the list.
- Name a UI element by its text on the screen, in quotes.
- `[changes data]` closes a scenario that changes data of the deployed environment it runs against (places an order, deletes an account).
- `path:` missing, git-ignored or holding no code -> `BLOCKED`. No scenario left -> `EMPTY`.

Return this, nothing else, the list with `DONE` only: grouped by the repo-relative file that renders or handles the scenarios, numbered once through all files, one line a scenario.

```
STATUS: DONE | EMPTY | BLOCKED
REASON: <BLOCKED only>

<file>
<n>. <what the user does> -> <what the user sees>[ [changes data]]
```
