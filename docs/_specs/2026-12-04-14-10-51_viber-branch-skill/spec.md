# viber:branch skill (phase P2)

A new skill creates a local branch from a branch type of the `branching:` group of the project's `viber.yml`.

## Goal

A user of the viber plugin has branch types in the `branching:` group of the project's `viber.yml` (written by setup in P1) but no way to create a branch from them: today the plugin never creates a branch and builds on the branch the user is on. This spec covers phase P2 only; P1 is built and archived, and this run has no `Issue:` line and no mockup.

## Requirements

- R1: `/viber:branch <type> [#issue] [text]`, and the user's explicit request in a sentence (D1), creates a local branch from the remote base of the type. It does not push and shows no preview.
- R2: On success the skill reports the branch name, the base and the start commit.
- R3: The type is the first word of the argument equal to a type's key in the `branching:` group. When no first word equals a key, the whole argument is text and the skill asks for the type through `AskUserQuestion`: the first 4 types in file order as options, any other type by free text.
- R4: The issue is given as `#N` or as an issue link `https://<host>/<owner>/<repo>/issues/<N>`; a bare number is part of the text (D2).
- R5: Without text and without an issue, the skill asks in prose what the branch is for.
- R6: The slug comes from the text; with an issue and no text, from the issue's title. A failed title lookup stops the script without a change.
- R7: Slug rules: lowercase; diacritics folded to ASCII, including the folds `ł`->`l`, `ø`->`o`, `đ`->`d`, `ß`->`ss`, `æ`->`ae`, `œ`->`oe` that `slugOf` of the `e2e` skill uses; every run of characters outside `a-z0-9` becomes one hyphen; no hyphen at either edge; cut to at most 40 characters at a word boundary.
- R8: When the first word of the slug is longer than 40 characters, it is cut hard to 40 characters, with no hyphen at the end (D3).
- R9: An empty slug (the text or title holds no `a-z0-9` character after folding) stops the script without a change; the script says no slug came out of the text, and the skill asks the user in prose for another text (D4).
- R10: The branch name is the type's `name` with `{slug}` replaced by the slug and `{issue}` by the issue number (digits only).
- R11: Without an issue, the token `{issue}` disappears together with one `-`, `_` or `.` standing directly after it.
- R12: With an issue and a `name` without `{issue}`, the number does not go into the name, the issue title still gives the slug when there is no text (R6), and the skill's report says the type has no `{issue}` (D6).
- R13: The remote is `branch.<base>.remote` of the local branch `<base>`; when that is empty or `.`, `origin` (D7).
- R14: The script fetches only the base, `git fetch <remote> <base>`. After a successful fetch it checks the branch name's existence on the remote with `git ls-remote --exit-code --heads <remote> <name>`, exit 2 meaning absent (D8).
- R15: When the fetch fails, the branch is cut from the last known `refs/remotes/<remote>/<base>`, the remote check of R14 is skipped, and the skill says plainly that the base was not refreshed and the remote was not checked. With no such ref the script stops without a change.
- R16: The new branch is created without an upstream (`--no-track`); the first push sets it (D9).
- R17: Uncommitted changes move to the new branch; when git refuses (a conflict with the base), the script reports git's error and creates nothing.
- R18: The script stops without a change when:
  - the `branching:` group is missing (the message points to `/viber:setup`);
  - the chosen type lacks a key among `base`, `name`, `target` (the message names the missing key);
  - the branch already exists locally or on the remote (R14).
- R19: The README's skill table (rows `| <when you want to> | `/viber:<skill>` |`) gets a row for `/viber:branch`.
- R20: The README sentence "It builds on the branch you are on and never creates one." becomes "It builds on the branch you are on and creates one only through `/viber:branch`, on your request." (D11).
- R21: The plugin's `CLAUDE.md` names the shared `branching-rules.ts` reader on its line about what `scripts/` shares (`arg-kind`, `pr-*`), and its `## Cross-skill code` list names `linesOf` of spec-implementor's `build-config.ts` and the `Gh` port and `ghCommand` of spec-implementor, each with its importers from P1 (the shared reader, setup's `branching.ts` and `branching-detect.ts`) and the new skill's own imports (D10).

## Out of scope

- The behaviours of P1 and P3 and the items the phases share as out of scope: see `## Phases`.

## Must not change

- The rule "Never create a git branch unless the user explicitly asks." of the plugin's manifest.
- The setup skill and its branching detection, `pr-facts.sh`, `pr-create.sh`, `e2e` (D5), the setup template `viber.yml`, and the behaviour of intent, spec, planner, simple-plan and both implementors.

## Decisions

- D1: The model may invoke the skill (no `disable-model-invocation`). Rejected: a user-only skill (`disable-model-invocation: true`), because the phase requires invocation on an explicit request in a sentence.
- D2: An issue is accepted only as `#N` or as an issue link. Rejected: also accepting a bare number, because a number in free text is ambiguous.
- D3: A first slug word over 40 characters is cut hard. Rejected: stopping the script.
- D4: An empty slug stops the script. Rejected: a fallback slug `branch`.
- D5: The slug function lives in the new skill's own code; `e2e` stays unchanged. Rejected: a shared function that `e2e` switches to, because it changes `e2e`.
- D6: An issue given for a `name` without `{issue}` is reported, not refused. Rejected: stopping the script.
- D7: The remote follows the rule `pr-facts.sh` and `pr-create.sh` already use; nothing in the plugin runs `git remote`. Rejected: always `origin`.
- D8: Fetch only the base and check the remote with `ls-remote`. Rejected: a full `git fetch <remote>` with a check of `refs/remotes/<remote>/<name>` only.
- D9: No upstream on creation. Today a branch created from a remote-tracking ref with default `branch.autoSetupMerge` gets that ref as its upstream, and `pr-facts.sh` reads `branch.<branch>.merge`. Rejected: git's default tracking.
- D10: The `CLAUDE.md` update also covers the P1 importers. Rejected: adding only the new skill's imports and leaving the two Minor findings of P1.
- D11: The README sentence of R20. Rejected: "It builds on the branch you are on; `/viber:branch` cuts a new one of a `branching` type from its remote base, without pushing it."

## Contracts

The skill's call and frontmatter:

```
/viber:branch <type> [#issue] [text]

description: Creates a local git branch of a viber.yml branch type. Only on the user's explicit request.
argument-hint: <type> [#issue] [text]
```

The `branching:` group it reads and the tokens of `name`: see the shared facts in `## Phases`.

## Constraints

- The script reads the group through the shared reader `branchingRules(yaml: string | null)` built in P1 (returns `{present, types}`, each type `{type, base?, name?, target?}` in file order); it does not validate, so the caller finds a missing key (R18).
- Today no git adapter of the plugin has `fetch`, `switch`/`checkout -b`, `ls-remote` or a branch existence check. The script follows the plugin's skill-script pattern (a `<name>.sh` running `exec node <name>.ts`, an entry with a `Contract:` header, ports and adapters, logic apart, as in the setup skill). A new skill needs no manifest entry, only its `SKILL.md` with the literal `Bash(${CLAUDE_SKILL_DIR}/scripts/<name>.sh:*)` in `allowed-tools`.
- `.ts` runs directly on Node 22.18+ with `.ts` import extensions and erasable syntax only; bash scripts target bash 3.2.
- Skill descriptions load into every session: keep the description minimal.
- Assumed (not verified, does not bind the build): the issue title is fetched with `gh issue view <N> --json title` through the `Gh` port and `ghCommand` of spec-implementor; without `node` the script prints a stop line.

## Tests

`node --test "tests/**/*.test.ts"`, tests mirroring the plugin path under `tests/`, with the existing fake ports (`fakeFs`, `fakeGit`, `fakeGh`) and temporary-repository helpers (`tempDir`, `writeFiles`, `runEntry`, `removeDir`). No test today builds a remote; the script's git behaviour can be tested with a temporary repository and a local bare repository as its remote.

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
