## Lines for the log

Write to the `report:` file one line for each of these you met, before you return, whatever your `STATUS`. None met: no line. Each is one sentence in English on what is or was wrong, no advice, no code. `<path>`: repo-relative, no line number; `-` when no one file holds it.

- `CAUSE | <path or -> | <cause>`: the cause, not the symptom, of a bug in the behaviour of the project you fixed, its file as `<path>`. Never a mistake of your own work in this dispatch, nor the `Root cause:` the plan names.
- `TRAP | <path or -> | <trap>`: a fact from outside the code that cost you a wrong turn and that neither the code nor a comment shows: of a tool, a library, a service, the environment.
- `INSTRUCTION | <path> | <quote> | <actual state>`: a sentence of a rule, a `CLAUDE.md` or a `PROJECT.*.md` that your change made untrue, or that the change contradicts as ordered: `<quote>` word for word from one line of that file, `<actual state>` what holds now, with no `|`. None for a file you corrected.
