# Outcome: Branching rules in viber.yml and their detection in setup (phase P1)

## Summary

Delivered: all of phase P1, tasks T1-T7 done and the tests PASS. A shared reader returns the `branching:` types of `viber.yml` in file order with the keys each carries (R1-R4). Setup prints `branching: present (left untouched)` for an existing group and makes no network call (R5). With the group absent, setup detects types from the merged pull requests through `gh` and asks `ASK: branching | write -> <command> | keep` (R6, R11-R15). Write appends the group at the end of `viber.yml`, and keep writes nothing (R7, R8, R10). Setup prints `branching: not detected (<reason>)` when detection cannot run (R9). The setup skill text and the documentation were corrected (R16, R17). The `viber.yml` comparison leaves the group out, so a file that differs from the template only by the group prints no `ASK: viber.yml` line (R18).
Not delivered: none
Spec drift: R11 "the 100 most recently merged pull requests": the build runs one `gh pr list --state merged --limit 100`, which gh orders by creation. It does not re-sort by merge time, and it drops bot authors after the fetch, so fewer than 100 may count. R9 names three causes: any other `gh` failure also prints `branching: not detected (gh failed)`. The `author.is_bot` field under Assumed was not verified. Failure classes are matched on a best guess at gh's messages.
Next: the P2 phase (`viber:branch` skill) and the P3 phase (`pr-facts.sh` with the rules), started with `/viber:intent` on this outcome. Two Minor findings from the final review stand: `viber/CLAUDE.md:21` (the `## Cross-skill code` list lacks the new imports of `linesOf`, `ghCommand` and the `Gh` port) and `viber/CLAUDE.md:8` (`scripts/` does not name `viber/scripts/lib/branching-rules.ts`). One Minor leftover stands in T5: the test at `tests/skills/setup/scripts/lib/branching-detect.test.ts:155` proves no DoD clause.

## Tasks

- T1 - Read the branching types of viber.yml: done 8bc6624
- T2 - Report a present branching group in setup: done d8d065f
- T3 - Detect branch types from merged pull requests: done fd5cdac
- T4 - Report a branching detection that cannot run: done 7ddb3f3
- T5 - Append the branching group to viber.yml on write: done 153c0fc
- T6 - Offer write or keep for the detected branch types: done ce92fc1
- T7 - Leave the branching group out of the viber.yml comparison: done 1e00f16

## Notes

### T5

- Minor | tests/skills/setup/scripts/lib/branching-detect.test.ts:155 | Leftover: the test "writeBranching creates viber.yml when it is absent, and writes nothing for no type" proves no DoD clause (DoD.1-5 name an existing viber.yml and at least one type)

### Close

- final review | Minor | viber/CLAUDE.md:21 | The `## Cross-skill code` list of imports from spec-implementor's `build-config.ts` and ports is now incomplete: `viber/scripts/lib/branching-rules.ts:7` imports `linesOf` from `../../skills/spec-implementor/scripts/lib/build-config.ts`, and `viber/skills/setup/scripts/branching.ts` / `lib/branching-detect.ts` import `ghCommand` and the `Gh` port of spec-implementor. The list does not name them.
- final review | Minor | viber/CLAUDE.md:8 | "`scripts/` holds what several skills share (`arg-kind`, `pr-*`)" does not name the new shared reader `viber/scripts/lib/branching-rules.ts`.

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

### P2 - The viber:branch skill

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

### P3 - pr-facts.sh with the rules

- For a branch matching a type, `TARGET` is that type's `target`, with no question about the target.
- A number standing in the branch name at the place of `{issue}` joins the `ISSUE=` list.
- An incomplete type is skipped.
- When the branch matches nothing, or the group or `node` is missing, everything works as today, with `ASK=target`.
