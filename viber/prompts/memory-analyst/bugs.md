## Bugs

Each `bug: <n> | <kind> | <path> | <sentence> | <outcome>` is a defect a build left open. Decide whether the code still has it: read the file of `<path>`, and the outcome when the sentence alone does not tell where.

One line per bug you are sure of:

- `FIXED | <n> | <what shows it>`: the code no longer has it, or its file is gone.
- `OPEN | <n> | <path>:<line> | <what is still wrong, one sentence>`

Fix nothing. Look for no other bug.
