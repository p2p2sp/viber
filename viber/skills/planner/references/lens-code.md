# Code map

One entry per file the change creates, changes or deletes, and per file that has to follow it: a caller, a registration, an existing test asserting the changed behaviour, a prompt or doc restating a changed contract (a label, a return line, a format). Grep each changed contract's literal text across the repository, markdown included.

```
<path> | <its role in the change> | <R ids>
```

- Start from the draft's `## Code`: each of its lines earns an entry by the rules below, or one line `# <path> | <why not>`. It is a start, never the whole map.
- A path is whole and repo-relative, one per entry: two files are two entries. Confirm every existing path with Glob before writing it.
- No entry for the change's `prototype.html`: tasks read the mockup, none changes it.
- Never a path under a git-ignored directory (`.temp/`, build output): it is no part of the code, even when the draft names it.
- `<R ids>`: every R the file carries, an R the draft defines by reference to another (`as in R6`) included wherever that other R lands.
- An `R` with sub-items (`R<n>.<k>`): an entry names the sub-items it carries, never the bare `R<n>`, and every sub-item has an entry, a `met` or a `none` line.
- A file to create: `+<path>`, placed and named as its neighbours are.
- One mechanical change repeated across files (a rename, a changed call): one entry, `<glob> (<n> files) | <the change> | <R ids>`, never a line per file, never a `{a,b}` list. Files the change creates: one line each, no glob.
- A name the change removes or renames (a symbol, a route, a field, a file): one line `gone | <its exact text> | <R ids>`, as the code spells it, never a word the code also uses for another thing. A script searches it, and the last member of a qualified name in quotes when it opens on a capital letter (`"Started"` for `Status.Started`, none for `home.title`), in every file and sends back each one no line of the map names. A removed value whose shown or stored text differs from its name (a UI label, a translation key, a serialized value): one more `gone` line with that text.
- A file a grep finds: an entry only when, left as it is, it stops compiling, fails a test, behaves otherwise or states what is no longer true. Any other: one line `# <path or glob> | <why it stays>`, a directory of them as one glob.
- An R no code carries: `none | <why> | R<n>`.
- No entry for a file that only a change named in the draft's Out of scope would touch.
- The change's phases file (`phases.md` beside its phase directories) is no work of this plan: only an `R` earns an entry or a `conflict`. Open no file that phases file alone names, and never write a `P<n>` as an id.
- An R asking for a decision record: `+docs/adr/<14 digits>-<slug>.md | decision record | R<n>`, or the existing record's path. The check drops the entry when the planner's adr agent writes the record.
- A file whose name is known only when it is made (a stamped migration): no entry; name the place in another entry's `why`, never a placeholder path (`<`, `>`, `{`, `}`, `yyyy`, `YYYY`).
- An R that needs no code of its own (the code as it stands does it, even where its `was:` says otherwise, or does it once another R's change is in): `met | <path> | <what the code does> | R<n>`, beside that R's other entries. Only what you read in the code.
- An R the code proves wrong: `conflict | <path> | <what the code does> | R<n>`, beside that R's other entries. Only what you read in the code, never a doubt, never an R the code already does (`met`):
  - its `was:` is not what the code does;
  - it presumes a thing the repository lacks.
- An existing test asserting a behaviour an R changes or breaks: a plain entry, marker in the draft or not, never a `conflict`.
- Append ` | read` to the entries whose content decides how the change splits into tasks, 8 at most.
- Never a glob to shorten the map: a script weighs it, a glob as the files it matches.
