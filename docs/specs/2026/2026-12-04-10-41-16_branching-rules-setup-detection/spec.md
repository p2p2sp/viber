# Branching rules in viber.yml and their detection in setup (phase P1)

The place where a repository's branching rules live, the one reader of them, and their detection and writing by the `setup` skill.

## Goal

The old viber had built-in branch handling; viber 1.x has none, and `viber.yml` has no `branching:` group in the setup template or in any reader. The plugin's owner, a developer who uses viber in several repositories, wants viber to know each repository's rules for creating branches, so that later, separate skills can create a correct branch (feature, hotfix, release) and open a pull request against the right target without asking. The owner requires this as separate elements the user invokes consciously. This spec covers phase P1 only (see Phases).

## Requirements

- R1: `viber.yml` can carry a top-level group `branching:`, under it `types:`, under it one entry per branch type, named by the type's key, each with the keys `base` (the branch a new branch of this type is cut from), `name` (the pattern of its name) and `target` (the branch its pull request targets). The shape is in Contracts.
- R2: A `name` pattern holds literal text and the tokens `{issue}` (an issue number, digits only) and `{slug}`. No other token exists.
- R3: One reader of the group exists in the plugin, among the plugin's shared scripts. It returns the types of the group in file order, each with the keys it carries, so that a later caller can tell which of `base`, `name`, `target` a type lacks.
- R4: The reader reads `viber.yml` by the plugin's existing line grammar (D3): a value such as `feature/{issue}-{slug}` is returned intact, unquoted or single-quoted.
- R5: Setup, the group present in `viber.yml`: it prints the line `branching: present (left untouched)`, makes no network call and asks nothing about branching.
- R6: Setup, the group absent: it runs the detection (R11-R15) through `gh`, shows the detected types in its question and offers two answers, write or keep. Its directive line is `ASK: branching | write -> <command> | keep`. [CHANGED - was: setup made no network call, `gh` was checked for existence only and never run]
- R7: The answer write appends the `branching:` group with the detected types at the end of `viber.yml`.
- R8: The answer keep writes nothing: the file stays as it is and the group stays absent, so the next setup run detects again.
- R9: Setup, the detection impossible (no `gh` on PATH, no network, or no GitHub repository): it prints `branching: not detected (<reason>)` and asks nothing about branching.
- R10: To detect again the user deletes the group from `viber.yml` and runs setup.
- R11: Detection source: the 100 most recently merged pull requests of the repository, without the pull requests authored by bots.
- R12: Detection, the types: a type is the prefix of a pull request's head branch name before its first `/`, when that prefix occurs in at least 3 of the pull requests of R11. The type's key is that prefix. A head branch name with no `/` gives no type.
- R13: Detection, `target` and `base`: `target` is the most frequent target branch of the pull requests of that prefix; when two or more target branches are equally frequent for a prefix, the one targeted by the most recently merged pull request of that prefix among the tied ones wins. `base` equals `target`.
- R14: Detection, `name`: `<prefix>/{issue}-{slug}` when in more than half of the head branches of that prefix digits followed by a hyphen stand directly after the `/`; otherwise `<prefix>/{slug}`.
- R15: Detection, the fallback: when no prefix reaches 3 pull requests, the detected types are `feature` with `name` `feature/{slug}` and `fix` with `name` `fix/{slug}`, both with `base` and `target` set to the repository's default branch.
- R16: The setup skill's text covers the option name `write` and the `branching:` lines of R5 and R9. Today it gives fixed meanings to the option names `merge`, `reset` and `keep` only, and its close names the line kinds it drops (`CLAUDE.md:`, `refs:`, `ASK:`, `RUN:`).
- R17: The documentation is corrected with this phase:
  - the list of `viber.yml` switches in the README (`build.qa`, `build.rules`, `build.extensions`, `directories`) gains `branching`;
  - the plugin's `CLAUDE.md` no longer says that `branching:` of the setup template has no reader in the plugin, which is stale: the template has no such key;
  - the migration document no longer lists branching as undecided and no longer calls the `branching` key dead;
  - the statement that `viber.yml` has exactly three writers (the seed copy, the reset, the extension line), the "existence only - never run" line about `gh` in the contract of the setup preload script, and the setup skill's option names and its description, which enumerates what setup does, become false with this phase and are corrected.
- R18: Setup's comparison of an existing `viber.yml` with the template leaves the `branching:` group out: a file that differs from the template only by that group counts as matching, and setup prints no `ASK: viber.yml` line for it. Reset, offered for any other difference, works as today (see Must not change), so it removes the group with the rest of the file, and the next setup run detects the rules again. [CHANGED - was: the comparison was byte for byte, and any difference printed the `ASK: viber.yml` line]

## Out of scope

- Clean-up after a merge, the double merge of git-flow (a release or hotfix into two branches), and a `Resolves` footer derived from the branch name in the `commit` skill: left out of the whole change.
- The `viber:branch` skill (P2) and every change to `pr-facts.sh` (P3).
- The setup template of `viber.yml` (D7).
- Reading protected branches (D6).
- A merge for `viber.yml`: a group that is present is never updated by setup (R5).

## Must not change

- The behaviour of the intent, spec, planner, simple-plan, spec-implementor and simple-implementor skills. They once carried branch handling and must not carry it again: nothing of this change goes into them. [REVERSED for `intent` by docs/specs/2026/2026-12-15-19-35-15_branch-before-build/spec.md (its D4): intent asks the branch question after the path is picked.]
- Every existing reader of `viber.yml` keeps working on a file that carries the group: the reader of `directories`, the reader of the extension map, the spec skill's reading inside `directories:` and the session-start check of the `schema:` line. An extra top-level group breaks none of them today.
- Every existing writer of `viber.yml` keeps working on a file that carries the group: the seed copy of the setup preload script (only when the file is absent), setup's reset (the whole template over the file, on the user's choice, the old file kept) and the one line the extension skill writes into `build.extensions`.
- Every line setup prints today and their order, bar the `ASK: viber.yml` line in the case of R18: one result line per item, then a `refs:` line, then the directive lines `ASK: <file> | <option> -> <command> | ... | keep` and `RUN: <command>`.
- Setup's handling of `ASK:` and `RUN:` lines: every `ASK:` line is asked in one question call, one question per line, and `merge`, `reset` and `keep` keep their fixed meanings.
- The setup preload script always exits 0.
- For every difference between an existing `viber.yml` and the template other than the one R18 leaves out, setup prints `ASK: viber.yml | reset -> ... | keep`; reset replaces the whole file with the template and so drops the project's `extensions` and `directories` values.

## Decisions

- D1: The rules are data in `viber.yml`. Rejected: a prose rule file under `.claude/rules/`. Reason: a prose rule is interpreted by the model on every use and no script can read it, while in viber scripts decide.
- D2: One map keyed by branch type answers three questions at once: what to cut from, how to name, where the pull request goes. Rejected: one skill per branch type with its own rules. Reason: the types are configuration, and every skill description loads into every session.
- D3: The reader of R3 imports the existing line reader of `viber.yml` (`linesOf`), which is made importable for it. Rejected: leave that module untouched and give the reader its own copy of the line rules. Reason: one grammar of `viber.yml` in the whole plugin instead of a second one to maintain.
- D4: Detection and writing happen inside `setup`. Rejected: setup only prints `branching: absent - run /viber:branch detect` and detection is a mode of the `viber:branch` skill. Reason: the user asked that setup read the repository and record the rules.
- D5: The convention is inferred from the history of merged pull requests. Rejected: no history analysis, setup always writes only `feature` and `fix` from the default branch. Reason: GitHub stores no branch naming convention (name patterns in rulesets exist only in Enterprise), so the repository's settings alone do not hold the rules; the history does.
- D6: Protected branches are not read, although the first proposal read them. Reason: the target comes from the pull request history, so nothing would read them.
- D7: The setup template of `viber.yml` stays unchanged. Reason: any change to the template makes setup offer reset or keep in every existing project, and reset loses the project's `extensions` and `directories`.
- D8: `base` equals `target` in what detection writes (R13). Reason: the pull request history shows the target, not the base; an exception (a release branch in git-flow) is corrected by hand in the file.
- D9: The change is built in three phases. Rejected: one change in one run.
- D10: A tie between the target branches of a prefix is settled by the most recently merged pull request (R13). Rejected: the default branch wins a tie it is part of.
- D11: The comparison of `viber.yml` with the template leaves the `branching:` group out (R18). Rejected: the comparison stays byte for byte, so that every setup run after a write offers reset or keep. Reason: the write itself would otherwise make setup ask about `viber.yml` on every later run, with a reset that removes the group.

## Contracts

The group of R1 in `viber.yml`:

```
branching:
  types:
    feature:
      base: develop
      name: feature/{issue}-{slug}
      target: develop
```

## Constraints

- `viber.yml` has no YAML parser: it is read line by line by one flat grammar, and nesting is the reader's work.
- The module that holds `linesOf` changes by the word `export` before `linesOf` only: no behaviour of the build changes.
- `.ts` runs directly on Node 22.18+: `.ts` import extensions, erasable syntax only. Bash scripts target bash 3.2.
- A shell script beside a `.ts` entry only starts that entry: logic sits in the `.ts` entry and its `lib/`, and the `Contract:` header of each entry is its contract.
- A skill runs a bundled script only as one literal Bash line matching its `allowed-tools` prefix; a new script needs that frontmatter line. A script that prints a command for the model spells the plugin root as it was invoked (`plugin_root_of`).
- The setup skill runs with `model: haiku`, `context: fork`, `background: true`.
- Never an em dash or an en dash in any file.
- Assumed, not verified: `gh pr list --json author` exposes a field `is_bot` by which the bot-authored pull requests of R11 can be excluded.

## Tests

The suite tests `.ts` entries and `lib/` modules, by direct import or by running an entry against a temporary repository, with the in-process fakes of the file system, git and `gh`. No test runs a shell script and there is no fake `gh` on PATH: the setup preload script and its reset script are untested today. The suite runs as `node --test "tests/**/*.test.ts"` from the repository root.

## Phases

Shared by the phases:

- The group in `.claude/viber.yml`: `branching:` > `types:` > `<type>:` with the keys `base`, `name`, `target`.
- One reader of the group, in `viber/scripts/lib/`, importing `linesOf` from `build-config.ts`, where only the word `export` is added.
- The tokens of `name`: `{issue}` (digits only) and `{slug}`.
- Matching a branch to a type: the literal text of `name` before its first `{`; the longest matching prefix wins; a pattern with no literal prefix matches nothing.
- Unchanged: the setup template `viber.yml`, `TYPE` in `pr-facts.sh`, and the behaviour of intent, spec, planner, simple-plan and both implementors.
- Out of scope: clean-up after a merge, the double merge of git-flow, a `Resolves` footer from the branch name in `commit`.

### P1 - Branching rules in viber.yml and their detection in setup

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
