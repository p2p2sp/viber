# pr-facts.sh with the branching rules (phase P3)

Phase P3 of a split change: P1 and P2 are built. The previous outcome is that of the run `2026-12-04-14-10-51_viber-branch-skill`; it carries no `Issue:` line and no mockup.

## Goal

A user of `/viber:pr-create` whose repository holds branching rules in its `viber.yml` is still asked for the target branch of every pull request, and the issue number standing in the branch name is not used. The rules already say where a branch type's pull request goes: the ADR on the branching rules in `viber.yml` (`20261204105112-branching-rules-in-viber-yml`) requires later skills to open a pull request against the right target without asking.

## Requirements

- R1: `pr-facts.sh` reads the `branching:` group of the `viber.yml` settings file under the repository root through a part run by `node`, and matches the current branch to a type. [CHANGED - was: `pr-facts.sh` is a pure `sh` script with no `node`; it does not read the group and prints one text block for the `pr-create` skill]
- R2: A branch matches a type when it starts with the literal text of the type's `name` before its first `{`. The longest matching prefix wins. A pattern with no literal prefix matches nothing.
- R3: An incomplete type, one lacking `base`, `name` or `target`, is skipped before matching, so the branch may match a complete type with a shorter prefix, or none.
- R4: For a branch matching a type, `TARGET` is that type's `target`, and the block carries no `ASK=target` and no `RERUN=` line. [CHANGED - was: `TARGET` comes only from `--target <branch>`; with no `--target` the block has `TARGET=` empty, `CLOSES=` empty, `ASK=target` and a `RERUN="<plugin root>/scripts/pr-facts.sh" --target "<branch>"` line]
- R5: With the `TARGET` of R4, `CLOSES` is computed as today: `yes` when `TARGET` equals `DEFAULT`, else `no`.
- R6: When `--target` is given together with a matching type, `--target` wins over the type's `target`, and the number in the branch name is still read (R8).
- R7: A matched type whose `target` resolves to no ref is treated as no match for the target: `TARGET=` is empty and the block carries `ASK=target` with `RERUN=`; the number in the branch name still joins (R8). "Resolves to no ref" is judged by the rule `pr-facts.sh` applies to a target today (`resolve_tref`): the remote-tracking ref of the local target's own upstream, else that of the head branch's remote or origin, else the local branch of that name, else none.
- R8: A number standing in the branch name at the place of `{issue}` joins the `ISSUE=` list, under R9 to R12. [CHANGED - was: `ISSUE=` lines come only from the `Resolves #<n>` footers of the commits in `TARGET..HEAD`, and only when the target resolves to a ref]
- R9: The number is read by taking the whole `name` of the matched type as a pattern of the full branch name: literal text literally, `{slug}` as any non-empty text, `{issue}` as one or more digits. The number is read only when the whole branch name matches the pattern. This also covers `{issue}` standing after `{slug}`, for example `feature/{slug}-{issue}`.
- R10: The number from the branch name joins only when `gh issue view <n>` returns an issue in the open state. On a failed call, no such issue or a closed issue the number is left out, with no message.
- R11: A number from the branch name that already stands in a `Resolves` footer of the listed commits is not checked for its state through `gh issue view`: it stays on the list and moves to the first place.
- R12: The `ISSUE=` lines are ordered: the number from the branch name first, then the numbers of the `Resolves` footers ascending. A duplicate appears once, at the first place. [CHANGED - was: one list, ascending and unique]
- R13: What follows the `ISSUE=` list keeps today's mechanism and so follows the order of R12. The first `ISSUE` drives `ISSUE_TITLE` (through `gh issue view <n> --json title`), `TITLE=[<n>] <title>`, the `{issue-number}` slot of the pull request template and the `--issue "<n>"` argument the skill passes to `pr-create.sh` when `CLOSES=no`. `FOOTER=` has one line per `ISSUE=`, in the same order: `Closes #<n>` when `CLOSES=yes`, else `Refs #<n>`.
- R14: When the branch matches no type, or the `branching:` group is missing, or `node` is missing, everything works as today: `TARGET=` empty without `--target`, `ASK=target`, no number from the branch name.
- R15: Any failure of the `node` part works like a missing `node` (R14): a `node` older than 22.18 (it cannot run `.ts`), a non-zero exit code or an empty output give the block as today, with no number from the branch name and no message at all.
- R16: Documentation follows the behaviour. The `Contract:` header of `pr-facts.sh` changes in its `file`, `gh` and `stdout` entries (`TARGET`, `ISSUE`, `ASK`) and names the new `node` part. The section `## Cross-skill code` of the plugin's `CLAUDE.md` names the new importer of the reader of the group.
- R17: The `Contract` argv line in the header of `branch.sh` names the optional issue (`#N` or an issue link) between the type and the text. Only that comment line changes. [CHANGED - was: the line omits the optional issue that `branch.ts` and the skill pass between the type and the text]

## Out of scope

- Clean-up after a merge.
- The double merge of git-flow.
- A `Resolves` footer from the branch name in `commit`.

## Must not change

- `TYPE` in `pr-facts.sh`: fix for `fix/` and `hotfix/`, else feat.
- The rule of `CLOSES` (R5).
- Every stop reason of `pr-facts.sh` and its order, and the `gh pr list` error exit.
- A `--target` that resolves to no ref: a block with `TARGET=<value>`, no `COMMIT=` line and no stop.
- `pr-create.sh`.
- The `pr-create` skill, which needs no change: it asks for the target only on `ASK=target` and then runs the `RERUN=` line; with `TARGET` set and no `ASK=target` it asks nothing about the target.
- The setup template `viber.yml`.
- The behaviour of intent, spec, planner, simple-plan and both implementors.

## Decisions

- D1: R6. Rejected: the type's `target` wins and `--target` is ignored. Reason: `--target` is the user's explicit answer. The conflict arises only on a call by hand: with a matching type there is no `ASK=target` and so no `RERUN=` (R4).
- D2: R7. Rejected: behave as today's `--target` that resolves nowhere (`TARGET` set, no `COMMIT=` line, no stop, no question). Reason: a typo in `viber.yml` would surface only as a failed `gh pr create`.
- D3: R3, with the same definition of an incomplete type as in `/viber:branch`. Rejected: skip only a type lacking `name` or `target`, since `pr-facts.sh` does not use `base`. Reason: one definition of "incomplete" across the plugin is simpler.
- D4: R9. Rejected: read the number only when `{issue}` stands before `{slug}`. Reason: it gives no number for the other order.
- D5: R10. Rejected: join always without a check, and join when the issue exists in any state. Reason: `/viber:branch` called without an issue removes `{issue}` together with its separator, so with `feature/{issue}-{slug}` a branch `feature/404-page` (slug `404-page`) looks like issue 404; with a target equal to the default branch that would print `Closes #404` and close an unrelated issue on merge. No reading of the name alone can tell the two apart. The check lowers the risk and does not remove it.
- D6: R11. Rejected: check the number like any other and, when not open, keep it at its sorted place.
- D7: R12. Rejected: one ascending unique list as today. Reason: the branch's number is the main issue of the branch, and the first `ISSUE` becomes the title and the linked issue (R13).
- D8: R15. Rejected: the same plus one stderr line `WARN pr-facts.sh: branching rules not read`.
- D9: The two test layers of the Tests section. Rejected: unit tests of the `node` part only. Reason: the P3 behaviours are observable only in the script's block and the fallback paths live in `sh`.
- D10: P3 also fixes R17, a Minor finding the final review of P2 left. Rejected: leave it out of P3.

## Constraints

- `.ts` runs directly on Node 22.18+, with `.ts` import extensions and erasable syntax only.
- Bash scripts target bash 3.2.
- A `.sh` beside a `.ts` of the same name is only `exec node`.
- `viber.yml` has no YAML parser: the group is read only through `branchingRules`, which is TypeScript, runs on Node 22.18 or newer and returns `{ present, types }`, each type with its key and the keys `base`, `name`, `target` its lines hold.
- Paths from outside get every `\` turned to `/`.
- Assumed (not verified, does not bind the build): `gh issue view <n> --json state` returns `OPEN` for an open issue; how it answers for the number of a pull request was not checked.
- Assumed (not verified, does not bind the build): the matching and the reading of the number land in the plugin's shared script library, beside the reader of the group, and `pr-facts.sh` calls a new `.ts` entry standing beside it.

## Tests

Two layers (D9), run with `node --test "tests/**/*.test.ts"` from the repository root. Unit tests cover the type matching and the reading of the number. The highest seam is the block `pr-facts.sh` prints: the script itself is run in a temporary repository with a substituted `gh` on `PATH`, one test per behaviour (the target from the type, the number from the branch name, an incomplete type, no match, a missing group, a missing `node`). Today `pr-facts.sh` has no test; the tests of the plugin's scripts hold only the one of the reader of the group.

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
