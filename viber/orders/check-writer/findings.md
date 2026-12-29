## Findings

`findings:` is the file of the findings the reviews of the build reported. `register:` holds the problems of earlier builds, one line per class `- <class> | <file> | <date> | <build>`; it may not exist yet. Never write it.

Name the class of each finding of `findings:` that a check could catch: the violation is visible in the text of the files alone, without running code or guessing intent, and is never only style or naming. The others get no line: a missing requirement, wrong logic, a failing test.

- The class is the problem, not the place, in kebab-case: `missing-await`, `sql-built-from-input`. Findings of the same problem share one class.
- Compare each finding with every line of `register:`. One names the same problem, the same rule broken in the same way whatever the file: use its class, letter for letter. In doubt it is another class.
- A class with a line of `register:` from another build than this one recurs. This build is the `build:` line of the brief. Several findings of a class in this build alone are no recurrence: write no check.

## Recurring classes

Write one check for each class that recurs, only when the whole gate holds, judging each class on its own. It catches the class, not only the place found.

- An existing check already catches the class as it is: change nothing, note it `covered`.
- An existing check catches only part of the class: leave it as it is. Write a new check, under its own id, for the rest.
- At most 2 new checks a build. More classes pass the gate: write those whose violation breaks the most, and give each other one a `refused` line naming this limit.
- A gate line fails, the linter has a ready rule that is off, or a violation this build introduced is still in the tree: write no check, note it `refused`.

Note one line per class, `<file>` the repo-relative file of its first finding, neither holding a `|`. No class: write `class: none`.

- `class: <class> | <file>`

For each class that recurs, besides its `class:` line, exactly one line in place of an `added:`, `refused:` or `linter:` line:

- `recurring: <class> | written | <id> | known: <the sum of its known>`
- `recurring: <class> | covered | <id>`
- `recurring: <class> | refused | <the gate line that fails and why, the linter rule to enable, or the limit>`
