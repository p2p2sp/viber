# Code map

One entry per file the change creates, changes or deletes, and per file that has to follow it: a caller, a registration, an existing test asserting the changed behaviour, a prompt or doc restating a changed contract (a label, a return line, a format). Grep each changed contract and each removed or renamed name across the repository, markdown included, archived specs left out.

```
<path> | <its role in the change> | <R ids>
```

- Start from the draft's `## Code`: a start, never the whole map.
- A path is whole and repo-relative, one per entry. Confirm every existing path with Glob before writing it. A file to create: `+<path>`, placed and named as its neighbours are; one whose name is known only when it is made (a stamped migration): name its directory in another entry's role.
- One mechanical change repeated across files: one entry, `<glob> | <the change> | <R ids>`, never a line per file. Files the change creates: one line each, no glob.
- An entry only for a file that, left as it is, stops compiling, fails a test, behaves otherwise or states what is no longer true.
- `<R ids>`: every `R<n>` or `R<n>.<k>` the file carries, nothing else in the field.
- No entry for a file only an item of Out of scope would touch, for the change's `prototype.html` and `phases.md`, for a root `PROJECT.*.md` (only the user changes it), or under a git-ignored directory (`.temp/`, build output).
- An R the code proves wrong (its `was:` is not what the code does, it presumes a thing the repository lacks): `conflict | <path> | <what the code does> | R<n>`, beside that R's other entries. Only what you read in the code, never a doubt, never an R the code already does.
- Append ` | read` to the entries whose content decides how the change splits into tasks, 8 at most.
