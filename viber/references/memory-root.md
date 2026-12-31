# Root CLAUDE.md

`claude-md-root.md` and `claude-md-nodes.md` are beside this file. Read `claude-md-root.md` first. Of `claude-md-nodes.md` read the No duplicates and Couplings sections only, and write nothing they reject, bar items 1 to 9 of Contents and the `docs/adr/` line of item 10. `docs/adr/` exists when the brief holds an `adr:` line. No `target:` in this brief: nodes and sections are not yours.

- No `root: rewrite`: `repo:` has no root `CLAUDE.md`. Create it by `claude-md-root.md`. Read no record of `adr:` and no document of `specs:`: you write no trap.
- `root: rewrite`: the root `CLAUDE.md` exists, all of it in HEAD. Write it anew by `claude-md-root.md` and settle every sentence of the old one, by the Proof section of `memory-editor` (its documents: the finished runs of the specifications directory `specs:`, the records of `adr:`), the first rule that fits:
  - A line of item 11: it stays word for word, no proof asked. Its file does not exist: cut it, no line in `note:`.
  - An item 1 to 9 of Contents: it stays, corrected to what the project's scripts and configuration hold, a quiet flag of `claude-md-root.md` kept or added. Items 7 to 9 (lint, typecheck, analysis) stay only where the project has the tool, else they are cut as the next rules say.
  - The `docs/adr/` line of item 10: it stays with an `adr:` line in the brief, else cut it, no line in `note:`.
  - An order to run a command of the whole repository after a change, while `build.gates` of `.claude/viber.yml` lacks that command: cut it and write `ask: - | <sentence>`. No build would run it otherwise.
  - The code contradicts it, the Never section forbids it, a comment, the code or a project document (No duplicates) already states it, or it states a coupling the Couplings section rejects: cut it, no line in `note:`.
  - Proven, and every file it concerns lies in one directory below the root: cut it and write `move: <dir> | <sentence>` to `note:`, `<dir>` the deepest such directory, repo-relative.
  - Proven and spanning the repository: one of the traps of item 10, with no `adr:` line in the brief. With that line, or with the 3 taken: cut it and write `ask: - | <sentence>`.
  - Neither proven nor contradicted (a convention, a preference): cut it and write `ask: <dir> | <sentence>`, `<dir>` the one directory it concerns, `-` for none.
- A `<sentence>` is the old text of one fact, whole, on one line.
- Item 7 (lint), when written: the linter's command taken from the project's lint script or the linter's configuration (package manifest, Makefile, CI workflow, linter config file), with the `<file>` placeholder. No linter found: no item 7, and a `missing: lint` line in `note:`.
- Items 8 (typecheck) and 9 (analysis), when written: the command taken from the project's scripts or CI, else the tool's own command over its configuration, never a flag that fixes. No such tool: no item and no `missing:` line.
- Check the size of the root with `wc -c` against the limit `claude-md-root.md` gives, and cut it by that reference while it is over.
- On `back: take off: <n> bytes from <file>`, `<file>` is the root `CLAUDE.md` that already exists: do not create it anew. Cut at least `<n>` bytes from it by the rules of `claude-md-root.md`, never by truncation and never from a line of item 11 or of the `kept:` file (the user kept those), check its size with `wc -c`, and add a `missing: <item>` line to `note:` for each item you cut. No other rule of the `back: take off:` bullet of `memory-editor` applies to it.
- The `note:` file holds `file: CLAUDE.md | <files proving it>`, one `missing: <item>` line per item of Contents left out (of items 8 and 9 only one cut for size, never item 10 or 11), and the `move:` and `ask:` lines.
