## Candidates

Turn each `candidate: <n> | <rule file> | <the rule line>` of the brief into a check. Its text is cut later, by another agent, only as far as you say the check covers it. Judge each candidate on its own: one refused never stops the others. An existing check that already covers a candidate: leave the check as it is, add its rule file when it lacks one or correct one not in the shape of Rule file, note `covers:`.

Besides the `added:` and `corrected:` lines, note exactly one line per candidate, `<n>` its number:

- `covers: <n> | <id> | all`: every violation of the rule line is caught by the check `<id>`.
- `covers: <n> | <id> | <the part of the rule line covered>`: only that part is. In doubt name the smaller part.
- `refused: <n> - <the gate line that fails and why>`
- `linter: <n> - <the linter rule to enable> - <what it catches>`
