## Candidates

Each `candidate: <n> | <order>` of the brief is one order: a problem a new check has to catch, a check to correct so that it catches what it missed, or a check to remove. Judge each on its own: one refused never stops the others. An existing check already catches a candidate's problem: leave it as it is, note `covers:`. A removal needs no gate.

Besides the `added:`, `corrected:` and `removed:` lines, note exactly one line per candidate that is no removal, `<n>` its number:

- `covers: <n> | <id> | all`: the check `<id>` catches every violation of what the candidate states.
- `covers: <n> | <id> | <the part covered>`: only that part. In doubt name the smaller part.
- `refused: <n> - <the gate line that fails and why>`
- `linter: <n> - <the linter rule to enable> - <what it catches>`
