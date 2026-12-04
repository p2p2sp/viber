# Outcome: The viber:branch skill: a local branch of a viber.yml branch type

## Summary

Delivered: R1-R21. `/viber:branch <type> [#issue] [text]` (also on an explicit request in a sentence) creates a local branch without upstream from the remote base of a `branching:` type, with no push and no preview, and reports the name, the base and the start commit. It covers the type question and the prose questions for missing text or an empty slug, the slug rules, the issue as `#N` or a link (title lookup through `gh`), the `{issue}` handling and its report for a `name` without it, the remote rule and the fetch fallback to the last known ref, the carry of uncommitted changes, the stops (missing group, incomplete type, taken name), the README row and sentence, and the `CLAUDE.md` lists. 12 of 12 tasks done, tests PASS.
Not delivered: none
Spec drift: none
Next: one Minor finding stands from the final review: the Contract argv line of `viber/skills/branch/scripts/branch.sh:8` omits the optional issue (`#N` or an issue link) that `branch.ts` and `SKILL.md` pass between the type and the text.

## Tasks

- T1 - Create a branch of a type from a text: done 440be4a
- T2 - Cut a first slug word over 40 characters hard: done aa9dfbc
- T3 - Stop on a missing group, an incomplete type or a taken name: done 7ceefeb
- T4 - Cut from the last known base when the fetch fails: done 642ac13
- T5 - Carry uncommitted changes to the new branch or create nothing: done db20d05
- T6 - Put an issue given as #N or a link into the branch name: done 9f4b555
- T7 - Take the slug from the issue title when no text is given: done 37e78bc
- T8 - Ask for the type when the first word names none: done 6fc3dae
- T9 - Ask what the branch is for when no text or issue is given: done 4ff3569
- T10 - Ask for another text when no slug comes out: done 20e832a
- T11 - Document /viber:branch in the README: done abbea35
- T12 - Name the shared branching code in the plugin's CLAUDE.md: done a229305

## Notes

### Close

- final review | Minor | viber/skills/branch/scripts/branch.sh:8 | the Contract argv line "the type, then the words of the text, passed on to branch.ts." omits the optional issue (`#N` or an issue link) that branch.ts:7-11 and SKILL.md:13 pass between the type and the text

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

### P3 - pr-facts.sh with the rules

- For a branch matching a type, `TARGET` is that type's `target`, with no question about the target.
- A number standing in the branch name at the place of `{issue}` joins the `ISSUE=` list.
- An incomplete type is skipped.
- When the branch matches nothing, or the group or `node` is missing, everything works as today, with `ASK=target`.
