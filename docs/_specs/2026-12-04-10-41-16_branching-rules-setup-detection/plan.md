Invoke the viber:spec-implementor skill to implement this plan.

# Branching rules in viber.yml and their detection in setup (phase P1)

Spec: docs/_specs/2026-12-04-10-41-16_branching-rules-setup-detection/spec.md
Plan: /Users/dario/.claude-p2p2/plans/proud-conjuring-hamster-of-d8de202f-694b-41fa-a0e3-7d8ce86f3aa2.md
ADR: .temp/viber/2026-12-04-10-41-16_branching-rules-setup-detection/adr/20261204105112-branching-rules-in-viber-yml.md

## Order

- Wave 1: T1
- Wave 2: T2
- Wave 3: T3
- Wave 4: T4
- Wave 5: T5
- Wave 6: T6
- Wave 7: T7

## Tasks

### T1 - Read the branching types of viber.yml
Delivers: A caller hands the text of a `viber.yml` to one shared reader and gets the branch types of its `branching:` group, in file order, each with the keys it carries.
Covers: R1, R2, R3, R4, D1, D2, D3
Files: viber/skills/spec-implementor/scripts/lib/build-config.ts, +viber/scripts/lib/branching-rules.ts, +tests/scripts/lib/branching-rules.test.ts
Blocked-by: none
TDD: required
Tests: unit
Seam: the reader exported by viber/scripts/lib/branching-rules.ts | tests/scripts/lib/branching-rules.test.ts
Model: sonnet
DoD:
- The reader, given the text of Contracts, returns one type with the key `feature` carrying `base` `develop`, `name` `feature/{issue}-{slug}` and `target` `develop` (R1, R4).
- Several types come back in file order, whatever other top-level groups (`build:`, `directories:`) stand before or after the group (R3).
- A type that lacks one or more of `base`, `name`, `target` comes back with the keys it carries only, so the caller sees which one is missing (R3).
- A `name` written single-quoted comes back without its quotes, `{issue}` and `{slug}` intact (R2, R4).
- A text with no `branching:` group, and a `null` text, give a result that says the group is absent, told apart from a group that is present and holds no type.
- The reader takes its lines from `linesOf` of `build-config.ts` (D3), and `build-config.ts` differs from before by the word `export` before `linesOf` only (Constraints).
Verify: node --test tests/scripts/lib/branching-rules.test.ts => exit 0, every test passes

### T2 - Report a present branching group in setup
Delivers: Run in a project whose `viber.yml` carries the `branching:` group, setup prints `branching: present (left untouched)` among its result lines and starts no `gh`.
Covers: R5, D4
Files: +viber/skills/setup/scripts/branching.ts, +viber/skills/setup/scripts/branching.sh, +viber/skills/setup/scripts/lib/branching-detect.ts, viber/skills/setup/scripts/bootstrap.sh, +tests/skills/setup/scripts/lib/branching-detect.test.ts, +tests/skills/setup/scripts/branching.test.ts
Blocked-by: T1
TDD: required
Tests: composite
Seam: the function of viber/skills/setup/scripts/lib/branching-detect.ts that returns setup's branching lines, and the entry viber/skills/setup/scripts/branching.ts run as a child process | tests/skills/setup/scripts/lib/branching-detect.test.ts, tests/skills/setup/scripts/branching.test.ts
Model: sonnet
DoD:
- A function of `lib/branching-detect.ts`, handed the text of a `viber.yml` that carries the group and a `Gh` (the port of `viber/skills/spec-implementor/scripts/lib/ports.ts`, in the test the `fakeGh` of `tests/fake-ports.ts`), returns the one line of R5 and the `Gh` records no call.
- A group that is present and holds no type counts as present too: presence is what the reader of `viber/scripts/lib/branching-rules.ts` says.
- The entry `branching.ts`, run as a child process (`runEntry` of `tests/temp-repo.ts`) in a repository whose `.claude/viber.yml` carries the group, prints exactly the line of R5, leaves the file byte-identical and exits 0; it hands the function `ghCommand` of `viber/skills/spec-implementor/scripts/lib/adapters/gh.ts`, and its `Contract:` header states the call, the line and that it always exits 0.
- `branching.sh` only starts `branching.ts`, in the form `merge-settings.sh` starts its entry.
- `bootstrap.sh` prints the line the entry gives as one of its result lines, before the `refs:` line; every line it prints today keeps its text and its order, it exits 0 also when the entry cannot be started, and its `Contract:` header names the new line.
Verify: node --test tests/skills/setup/scripts/lib/branching-detect.test.ts tests/skills/setup/scripts/branching.test.ts => exit 0, every test passes

### T3 - Detect branch types from merged pull requests
Delivers: Run in a project whose `viber.yml` lacks the group, with `gh` answering, setup prints one `branching:` result line that names every detected type with its `base`, `name` and `target`.
Covers: R2, R6, R11, R12, R13, R14, R15, R17, D5, D8, D10
Files: viber/skills/setup/scripts/lib/branching-detect.ts, viber/skills/setup/scripts/branching.ts, viber/skills/setup/scripts/bootstrap.sh, tests/skills/setup/scripts/lib/branching-detect.test.ts, tests/fake-ports.ts
Blocked-by: T2
TDD: required
Tests: unit
Seam: the function of viber/skills/setup/scripts/lib/branching-detect.ts that returns setup's branching lines | tests/skills/setup/scripts/lib/branching-detect.test.ts
Model: sonnet
DoD:
- Handed a text with no group and a `Gh` that answers with merged pull requests (the `fakeGh` of `tests/fake-ports.ts`, extended so a test sets the output and the exit code a call returns, its present callers untouched), the function returns one `branching:` line naming each detected type with its `base`, `name` and `target`; the call it makes asks for the source of R11.
- A prefix heading 3 pull requests is a type, one heading 2 is none, a head branch with no `/` gives no type (R12).
- A pull request authored by a bot counts for nothing: a prefix that reaches 3 only with bot-authored ones is no type (R11).
- `target` is the most frequent target branch of the prefix and `base` equals it (R13, D8).
- On a tie the target of the most recently merged pull request among the tied ones wins, also when the default branch is the other one (R13, D10).
- `name` follows R14: more than half gives `<prefix>/{issue}-{slug}`, exactly half gives `<prefix>/{slug}`; no detected `name` holds a token beyond those of R2.
- When no prefix reaches 3, the line names the two types of R15 with the repository's default branch as `base` and `target`.
- The `Contract:` headers of `branching.ts` and `bootstrap.sh` state the detected line, and the `gh` entry of the `bootstrap.sh` header no longer reads "existence only - never run": it says when `gh` is run (R6, R17).
Verify: node --test tests/skills/setup/scripts/lib/branching-detect.test.ts => exit 0, every test passes

### T4 - Report a branching detection that cannot run
Delivers: Run in a project whose `viber.yml` lacks the group, where `gh` is missing, the network is down or the directory is no GitHub repository, setup prints `branching: not detected (<reason>)` with the reason of that case.
Covers: R9
Files: viber/skills/setup/scripts/lib/branching-detect.ts, viber/skills/setup/scripts/branching.ts, viber/skills/setup/scripts/bootstrap.sh, tests/skills/setup/scripts/lib/branching-detect.test.ts
Blocked-by: T3
TDD: required
Tests: unit
Seam: the function of viber/skills/setup/scripts/lib/branching-detect.ts that returns setup's branching lines | tests/skills/setup/scripts/lib/branching-detect.test.ts
Model: sonnet
DoD:
- Handed a text with no group and a `Gh` that reports `gh` missing on PATH, in the form `ghCommand` reports it, the function returns the one line of R9 with a reason that names the missing `gh`, and no other line.
- A `Gh` whose call fails for want of a network gives the line of R9 with a reason that says so.
- A `Gh` whose call fails because the directory is no GitHub repository gives the line of R9 with a reason that says so.
- In none of the three cases a type is named, and the fallback of R15 is not used.
- The `Contract:` headers of `branching.ts` and `bootstrap.sh` state the line of R9.
Verify: node --test tests/skills/setup/scripts/lib/branching-detect.test.ts => exit 0, every test passes

### T5 - Append the branching group to viber.yml on write
Delivers: A write call of the setup branching script appends the `branching:` group, holding the types the call carries, at the end of the project's `viber.yml`.
Covers: R1, R7, R17
Files: viber/skills/setup/scripts/branching.ts, viber/skills/setup/scripts/lib/branching-detect.ts, viber/CLAUDE.md, tests/skills/setup/scripts/branching.test.ts, tests/skills/setup/scripts/lib/branching-detect.test.ts
Blocked-by: T1, T2
TDD: required
Tests: composite
Seam: the write call of the entry viber/skills/setup/scripts/branching.ts run as a child process | tests/skills/setup/scripts/branching.test.ts, tests/skills/setup/scripts/lib/branching-detect.test.ts
Model: sonnet
DoD:
- A write call carrying the type `feature` (`base` `develop`, `name` `feature/{issue}-{slug}`, `target` `develop`), run as a child process in a repository whose `.claude/viber.yml` has no group, leaves every line of the file byte-identical and appends the group in the shape of Contracts at its end (R7); the reader of `viber/scripts/lib/branching-rules.ts` then returns that type.
- Several types are written in the order the call carries them, and the reader returns them in that order.
- On a file that does not end in a newline the group starts on a line of its own and the last line of the file stays intact.
- The call prints one line starting with `branching:` that says the group was written, and exits 0.
- On a file that already carries the group the call writes nothing, says so in its line and exits 0 (Out of scope: a present group is never updated).
- The `Contract:` header of `branching.ts` states the write call, what it carries, its line and its exit.
- `viber/CLAUDE.md`: the sentence naming the writers of `.claude/viber.yml` names the write call of `branching.ts` as a fourth, and the sentence that `branching:` of the setup template has no reader in the plugin is gone (R17).
Verify: node --test tests/skills/setup/scripts/branching.test.ts tests/skills/setup/scripts/lib/branching-detect.test.ts => exit 0, every test passes

### T6 - Offer write or keep for the detected branch types
Delivers: Run in a project whose `viber.yml` lacks the group, setup asks one question that shows the detected types and offers write and keep: write appends them to `viber.yml`, keep leaves the file as it is.
Covers: R5, R6, R8, R9, R10, R16, R17, D4
Files: viber/skills/setup/scripts/lib/branching-detect.ts, viber/skills/setup/scripts/branching.ts, viber/skills/setup/scripts/bootstrap.sh, viber/skills/setup/SKILL.md, README.md, docs/viber-migration.md, tests/skills/setup/scripts/lib/branching-detect.test.ts, tests/skills/setup/scripts/branching.test.ts
Blocked-by: T3, T4, T5
TDD: required
Tests: composite
Seam: the function of viber/skills/setup/scripts/lib/branching-detect.ts that returns setup's branching lines, and the write call of the entry viber/skills/setup/scripts/branching.ts run as a child process | tests/skills/setup/scripts/lib/branching-detect.test.ts, tests/skills/setup/scripts/branching.test.ts
Hard: security: the `<command>` of the directive line of R6 is built from the head and target branch names of remote pull requests and is run by the model as one literal Bash line under an auto-approving `allowed-tools` prefix.
Model: opus
DoD:
- Handed a text with no group and a `Gh` that answers with pull requests giving types, the function returns, besides the `branching:` line, the directive line of R6, its `<command>` a call of `skills/setup/scripts/branching.sh` under the plugin root it was handed.
- A type key or a branch name holding a shell metacharacter (`$`, a backtick, `;`, `&`, `|`, `'`) stands in the `<command>` of the directive line as one single-quoted argument, an apostrophe inside it included: read by the rules of a shell, the `<command>` is the script path and its arguments and nothing else, no substitution, no second command, and the write call receives each such value as literal text.
- That command's write call, run as a child process in a repository whose `viber.yml` has no group, writes exactly the types the `branching:` line names, in their order.
- The types of the fallback (R15) are offered by the same directive line.
- With the group present (R5) and in each case of R9 the result holds no `ASK: branching` line.
- Detection writes and remembers nothing: after a run that returned the directive line the file is byte-identical, and a second run on it returns the same directive line (R8); the same holds for a file from which a written group was deleted again (R10).
- `bootstrap.sh` prints the directive line after the `refs:` line among its directive lines, the plugin root spelled by `plugin_root_of`; the directive lines it prints today keep their text and their order, and its `Contract:` header and that of `branching.ts` state the line and its form.
- `SKILL.md`, frontmatter: `allowed-tools` gains `Bash(${CLAUDE_PLUGIN_ROOT}/skills/setup/scripts/branching.sh:*)`, and the description names the detection of the branching rules among what setup does (R17); `model`, `context` and `background` stay.
- `SKILL.md`, `## Existing files`: an `ASK: branching` line is asked in the same one `AskUserQuestion` call as the others, its question showing the detected types of the `branching:` line; `write` has its fixed meaning (append the detected types to `viber.yml`), and the meanings of `merge`, `reset` and `keep` stay word for word (R16).
- `SKILL.md`, `## Close`: it covers the `branching:` lines, carried as printed for R5, for R9 and after keep, and replaced by the output line of the write command after write (R16).
- `README.md`: the list of `.claude/viber.yml` switches gains `branching` (R17).
- `docs/viber-migration.md`: branching is no longer listed as undecided and the `branching` key is no longer called dead (R17).
Verify: node --test tests/skills/setup/scripts/lib/branching-detect.test.ts tests/skills/setup/scripts/branching.test.ts => exit 0, every test passes

### T7 - Leave the branching group out of the viber.yml comparison
Delivers: A `viber.yml` that differs from the setup template only by its `branching:` group counts as matching: setup prints no `ASK: viber.yml` line for it.
Covers: R18, D11
Files: viber/skills/setup/scripts/branching.ts, viber/skills/setup/scripts/lib/branching-detect.ts, viber/skills/setup/scripts/bootstrap.sh, viber/skills/setup/scripts/reset-file.sh, tests/skills/setup/scripts/branching.test.ts, tests/skills/setup/scripts/lib/branching-detect.test.ts
Blocked-by: T2, T5
TDD: required
Tests: composite
Seam: the comparison call of the entry viber/skills/setup/scripts/branching.ts run as a child process | tests/skills/setup/scripts/branching.test.ts, tests/skills/setup/scripts/lib/branching-detect.test.ts
Model: sonnet
DoD:
- The entry's comparison of a `.claude/viber.yml` with `viber/skills/setup/templates/viber.yml`, run as a child process in a repository whose file is a copy of the template given the group by the write call, reports a match (R18, D11).
- A file that differs from the template elsewhere, with the group or without it, is reported as differing.
- A file with no group is reported as today: a match only when byte-identical to the template.
- `bootstrap.sh` decides its `ASK: viber.yml` line by that comparison: no line for a match, the line of today, same text and same place, for every other difference; no line when the template is missing, as today.
- `bootstrap.sh` still prints `viber.yml: already present (left untouched)`, keeps its seed copy and its reset command as they are and exits 0 also when the comparison cannot be started; the reset script `reset-file.sh` is in `Files` only to be kept byte-identical, so a reset still lays the whole template over a file carrying the group and the group goes with the rest (R18, Must not change); the `Contract:` header of `bootstrap.sh` no longer says that `viber.yml` is compared byte for byte, and the header of `branching.ts` states the comparison call.
Verify: node --test tests/skills/setup/scripts/branching.test.ts tests/skills/setup/scripts/lib/branching-detect.test.ts => exit 0, every test passes
