# Outcome: pr-facts.sh with the branching rules (phase P3)

## Summary

Delivered: a user of `/viber:pr-create` with branching rules in `viber.yml` now gets `TARGET` from the matching type with no `ASK=target` (R1, R2, R4, R5); incomplete types are skipped (R3); `--target` still wins (R6); a type target resolving to no ref falls back to `ASK=target` (R7); an open issue number read from the branch name joins `ISSUE=` first, and one already in a `Resolves` footer stays unchecked (R8 to R13); no match, a missing group or any `node` failure gives today's block (R14, R15); the `Contract:` header and the `CLAUDE.md` section follow (R16); the `branch.sh` argv line names the optional issue (R17). All 7 tasks done, tests PASS.
Not delivered: none
Spec drift: none
Next: nothing

## Tasks

- T1 - Take TARGET from the branch's matching type in pr-facts.sh: done 15d7e34
- T2 - Skip an incomplete type when matching the branch: done e9541e4
- T3 - Join the open issue number of the branch name to ISSUE: done e121c88
- T4 - Keep a branch number found in a Resolves footer unchecked: done 51d259f
- T5 - Ask for the target when the type's target resolves to no ref: done 62bc5c6
- T6 - Print today's block when no type matches or node fails: done a9694c7
- T7 - Name the optional issue in the argv line of branch.sh: done 7c44103

## Notes

### Close

- rules | notes:
  - .claude/rules/viber/windows-paths.md | checked: the new pr-branch scripts take a branch name, no path; rule still holds

## Phases

Shared by the phases:

- The group in `.claude/viber.yml`: `branching:` > `types:` > `<type>:` with the keys `base`, `name`, `target`.
- One reader of the group, in `viber/scripts/lib/`, importing `linesOf` from `build-config.ts`, where only the word `export` is added.
- The tokens of `name`: `{issue}` (digits only) and `{slug}`.
- Matching a branch to a type: the literal text of `name` before its first `{`; the longest matching prefix wins; a pattern with no literal prefix matches nothing.
- Unchanged: the setup template `viber.yml`, `TYPE` in `pr-facts.sh`, and the behaviour of intent, spec, planner, simple-plan and both implementors.
- Out of scope: clean-up after a merge, the double merge of git-flow, a `Resolves` footer from the branch name in `commit`.

### P1 - Branching rules in viber.yml and their detection in setup (built)

- The reader returns the types of the `branching:` group.
- With the group present, setup prints `branching: present (left untouched)` and makes no network call.
- With the group absent, setup detects the types through `gh`, shows them in its question and offers write or keep; write appends the group at the end of `viber.yml`.
- Without `gh`, a network or a GitHub repository, setup prints `branching: not detected (<reason>)` and asks nothing.
- A type is the prefix before the first `/` of a head branch name that occurs in at least 3 of the 100 most recently merged pull requests, bot-authored ones excluded; its key is that prefix.
- `target` is the most frequent target branch of the prefix's pull requests; `base` equals `target`.
- `name` is `<prefix>/{issue}-{slug}` when in more than half of the prefix's branches digits and a hyphen stand directly after the `/`, otherwise `<prefix>/{slug}`.
- When no prefix reaches 3 pull requests, the types are `feature` (`feature/{slug}`) and `fix` (`fix/{slug}`), both from and to the default branch.
- Documentation: the `viber.yml` switches in the README, `viber/CLAUDE.md` line 16, `docs/viber-migration.md`.

### P2 - The viber:branch skill (built)

- `/viber:branch <type> [#issue] [text]`, also on the user's explicit request in a sentence, creates a local branch from the remote base of the type; it does not push, shows no preview and reports the name, the base and the start commit.
- The slug: lowercase, diacritics folded to ASCII, every run outside `a-z0-9` as one hyphen, no hyphen at the edges, cut to 40 characters at a word boundary.
- The slug comes from the text, and with an issue alone from its title; a failed title lookup stops the script.
- Without an issue the token `{issue}` disappears together with one `-`, `_` or `.` standing directly after it.
- Uncommitted changes move to the new branch; when git refuses, the script reports git's error and creates nothing.
- A failed fetch: the branch is cut from the last known `<remote>/<base>`, which the skill says plainly; with no such ref the script stops.
- The type is the first word equal to a type's key; otherwise the whole argument is text and the skill asks for the type (the first 4 types as options).
- The script stops without a change when the group is missing (it points to `/viber:setup`), the type is incomplete (it names the missing key) or the branch already exists locally or on the remote.
- Without text and issue the skill asks in prose what the branch is for.
- Documentation: the README's skill table and its sentence "never creates one".

### P3 - pr-facts.sh with the rules (built)

- For a branch matching a type, `TARGET` is that type's `target`, with no question about the target.
- A number standing in the branch name at the place of `{issue}` joins the `ISSUE=` list.
- An incomplete type is skipped.
- When the branch matches nothing, or the group or `node` is missing, everything works as today, with `ASK=target`.
