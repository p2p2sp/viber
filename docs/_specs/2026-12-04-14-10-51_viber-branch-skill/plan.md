Invoke the viber:spec-implementor skill to implement this plan.

# The viber:branch skill: a local branch of a viber.yml branch type

Spec: docs/_specs/2026-12-04-14-10-51_viber-branch-skill/spec.md
Plan: /Users/dario/.claude-p2p2/plans/agile-juggling-hartmanis-of-edf345ff-6fa7-4b19-b9b0-ffc8a52e3b0e.md

## Order

- Wave 1: T1, T11
- Wave 2: T2, T3
- Wave 3: T4
- Wave 4: T5
- Wave 5: T6
- Wave 6: T7
- Wave 7: T8, T12
- Wave 8: T9
- Wave 9: T10

## Tasks

### T1 - Create a branch of a type from a text
Delivers: `/viber:branch <type> <text>` creates a local branch named from the type's `name` and the slug of the text, cut from the freshly fetched remote base without an upstream, and reports its name, base and start commit.
Covers: R1, R2, R7, R10, R11, R13, R14, R16, D1, D7, D8, D9
Files: +viber/skills/branch/SKILL.md, +viber/skills/branch/scripts/branch.sh, +viber/skills/branch/scripts/branch.ts, +viber/skills/branch/scripts/lib/branch-run.ts, +viber/skills/branch/scripts/lib/branch-slug.ts, +viber/skills/branch/scripts/lib/ports.ts, +viber/skills/branch/scripts/lib/adapters/git.ts, +viber/skills/branch/scripts/lib/adapters/fs.ts, +tests/skills/branch/scripts/lib/branch-slug.test.ts, +tests/skills/branch/scripts/lib/branch-run.test.ts, +tests/skills/branch/scripts/branch.test.ts
Blocked-by: none
TDD: required
Tests: integration
Seam: the slug and name functions of viber/skills/branch/scripts/lib/branch-slug.ts and the run function of viber/skills/branch/scripts/lib/branch-run.ts and viber/skills/branch/scripts/branch.ts | tests/skills/branch/scripts/lib/branch-slug.test.ts, tests/skills/branch/scripts/lib/branch-run.test.ts, tests/skills/branch/scripts/branch.test.ts
Model: sonnet
DoD:
- The slug function of `lib/branch-slug.ts` lowercases the text, folds diacritics to ASCII with the folds R7 names, turns every run outside `a-z0-9` into one hyphen and leaves no hyphen at either edge (R7).
- The slug function cuts a slug longer than 40 characters at the last word boundary within 40 characters (R7).
- The name function replaces `{slug}` in the type's `name` with the slug and, with no issue, drops `{issue}` together with one `-`, `_` or `.` directly after it: `feature/{issue}-{slug}` with slug `add-login` gives `feature/add-login` (R10, R11).
- The run takes the remote of the base from `branch.<base>.remote` of the local branch `<base>` and falls back to `origin` when that is empty or `.` (R13).
- In a temporary repository whose remote is a local bare repository, running `branch.ts feature Add login` with a `feature` type of `.claude/viber.yml` (read through `branchingRules` of `viber/scripts/lib/branching-rules.ts`) runs `git fetch <remote> <base>` for the base only, checks `git ls-remote --exit-code --heads <remote> <name>` (exit 2 = absent), and leaves the repository on a new branch `feature/add-login` at the tip of `refs/remotes/<remote>/<base>`, with no `branch.feature/add-login.merge` config and no such head on the bare repository (R1, R14, R16, D8, D9).
- On success `branch.ts` prints the branch name, the base and the start commit, and its `Contract:` header states those lines (R2).
- `branch.sh` is only the wrapper of setup's `branching.sh` pattern for `branch.ts`, and `SKILL.md` carries the frontmatter of the spec's Contracts, the literal `Bash(${CLAUDE_SKILL_DIR}/scripts/branch.sh:*)` in `allowed-tools`, no `disable-model-invocation`, runs the script on `/viber:branch` and on the user's explicit request in a sentence, and reports the name, the base and the start commit with no preview and no push (R1, R2, D1).
Verify: node --test tests/skills/branch/scripts/lib/branch-slug.test.ts tests/skills/branch/scripts/lib/branch-run.test.ts tests/skills/branch/scripts/branch.test.ts => all tests pass

### T2 - Cut a first slug word over 40 characters hard
Delivers: a text whose first word folds to more than 40 characters still gives a slug: that word cut hard to 40 characters, no hyphen at the end.
Covers: R8, D3
Files: viber/skills/branch/scripts/lib/branch-slug.ts, tests/skills/branch/scripts/lib/branch-slug.test.ts
Blocked-by: T1
TDD: required
Tests: unit
Seam: the slug function of viber/skills/branch/scripts/lib/branch-slug.ts | tests/skills/branch/scripts/lib/branch-slug.test.ts
Model: sonnet
DoD:
- A text whose first slug word is longer than 40 characters gives exactly its first 40 characters as the slug (R8, D3).
- When the hard cut ends on a hyphen position, the slug carries no hyphen at its end (R8).
Verify: node --test tests/skills/branch/scripts/lib/branch-slug.test.ts => all tests pass

### T3 - Stop on a missing group, an incomplete type or a taken name
Delivers: the script stops without a change, with a message saying why, when the `branching:` group is missing, the chosen type lacks a key, or the branch already exists locally or on the remote.
Covers: R18
Files: viber/skills/branch/SKILL.md, viber/skills/branch/scripts/branch.ts, viber/skills/branch/scripts/lib/branch-run.ts, viber/skills/branch/scripts/lib/ports.ts, viber/skills/branch/scripts/lib/adapters/git.ts, tests/skills/branch/scripts/lib/branch-run.test.ts, tests/skills/branch/scripts/branch.test.ts
Blocked-by: T1
TDD: required
Tests: integration
Seam: the run function of viber/skills/branch/scripts/lib/branch-run.ts and viber/skills/branch/scripts/branch.ts | tests/skills/branch/scripts/lib/branch-run.test.ts, tests/skills/branch/scripts/branch.test.ts
Model: sonnet
DoD:
- With no `branching:` group in `.claude/viber.yml` (or no such file) the script stops with a message pointing to `/viber:setup`, and no branch is created (R18).
- With a chosen type missing `base`, `name` or `target` the script stops with a message naming the missing key, and no branch is created (R18).
- When the branch name already exists as a local branch the script stops with a message saying so, and the current branch and the branch list are unchanged (R18).
- In a temporary repository with a local bare repository as remote, when the branch name exists as a head on the remote (`ls-remote` exit 0) the script stops with a message saying so and creates no local branch (R18, R14).
- The `Contract:` header of `branch.ts` states the stop lines, and `SKILL.md` relays each stop message to the user (R18).
Verify: node --test tests/skills/branch/scripts/lib/branch-run.test.ts tests/skills/branch/scripts/branch.test.ts => all tests pass

### T4 - Cut from the last known base when the fetch fails
Delivers: when the fetch of the base fails, the branch is cut from the last known remote-tracking ref of the base and the user is told plainly that the base was not refreshed and the remote was not checked; with no such ref nothing is created.
Covers: R15
Files: viber/skills/branch/SKILL.md, viber/skills/branch/scripts/branch.ts, viber/skills/branch/scripts/lib/branch-run.ts, viber/skills/branch/scripts/lib/ports.ts, viber/skills/branch/scripts/lib/adapters/git.ts, tests/skills/branch/scripts/lib/branch-run.test.ts, tests/skills/branch/scripts/branch.test.ts
Blocked-by: T1
TDD: required
Tests: integration
Seam: the run function of viber/skills/branch/scripts/lib/branch-run.ts and viber/skills/branch/scripts/branch.ts | tests/skills/branch/scripts/lib/branch-run.test.ts, tests/skills/branch/scripts/branch.test.ts
Model: sonnet
DoD:
- In a temporary repository holding `refs/remotes/<remote>/<base>` whose remote can no longer be fetched, the script creates the branch at that ref, runs no `ls-remote`, and prints a line saying the base was not refreshed and the remote was not checked (R15).
- With a failed fetch and no `refs/remotes/<remote>/<base>` the script stops with a message and creates no branch (R15).
- The `Contract:` header of `branch.ts` states the new lines, and `SKILL.md` tells the user plainly that the base was not refreshed and the remote was not checked whenever the script prints that line (R15).
Verify: node --test tests/skills/branch/scripts/lib/branch-run.test.ts tests/skills/branch/scripts/branch.test.ts => all tests pass

### T5 - Carry uncommitted changes to the new branch or create nothing
Delivers: uncommitted changes move to the new branch; when git refuses because they conflict with the base, the script reports git's error and no branch exists.
Covers: R17
Files: viber/skills/branch/SKILL.md, viber/skills/branch/scripts/branch.ts, viber/skills/branch/scripts/lib/branch-run.ts, tests/skills/branch/scripts/lib/branch-run.test.ts, tests/skills/branch/scripts/branch.test.ts
Blocked-by: T1
TDD: required
Tests: integration
Seam: the run function of viber/skills/branch/scripts/lib/branch-run.ts and viber/skills/branch/scripts/branch.ts | tests/skills/branch/scripts/lib/branch-run.test.ts, tests/skills/branch/scripts/branch.test.ts
Model: sonnet
DoD:
- In a temporary repository with a local bare repository as remote, an uncommitted change to a file the base does not change is present, still uncommitted, on the new branch after the script ran (R17).
- When an uncommitted change conflicts with the base, the script prints git's error, the repository stays on the branch it was on with the change intact, and the new branch does not exist (R17).
- The `Contract:` header of `branch.ts` states the error line, and `SKILL.md` relays git's error to the user (R17).
Verify: node --test tests/skills/branch/scripts/lib/branch-run.test.ts tests/skills/branch/scripts/branch.test.ts => all tests pass

### T6 - Put an issue given as #N or a link into the branch name
Delivers: `/viber:branch <type> #N <text>` or the same with an issue link creates a branch whose `{issue}` holds the issue number; a bare number stays part of the text.
Covers: R4, R10, D2
Files: viber/skills/branch/scripts/branch.ts, viber/skills/branch/scripts/lib/branch-run.ts, viber/skills/branch/scripts/lib/branch-slug.ts, tests/skills/branch/scripts/lib/branch-slug.test.ts, tests/skills/branch/scripts/lib/branch-run.test.ts, tests/skills/branch/scripts/branch.test.ts
Blocked-by: T1
TDD: required
Tests: integration
Seam: the name function of viber/skills/branch/scripts/lib/branch-slug.ts and the run function of viber/skills/branch/scripts/lib/branch-run.ts and viber/skills/branch/scripts/branch.ts | tests/skills/branch/scripts/lib/branch-slug.test.ts, tests/skills/branch/scripts/lib/branch-run.test.ts, tests/skills/branch/scripts/branch.test.ts
Model: sonnet
DoD:
- The name function replaces `{issue}` with the issue number, digits only: `feature/{issue}-{slug}` with issue 42 and slug `add-login` gives `feature/42-add-login` (R10).
- The argument parsing takes `#42` and `https://<host>/<owner>/<repo>/issues/42` after the type as issue 42 and the rest as text (R4).
- A bare number after the type, `feature 42 add login`, is text: no issue, slug `42-add-login` (R4, D2).
- In a temporary repository with a local bare repository as remote, `branch.ts feature #42 Add login` with `name: feature/{issue}-{slug}` creates `feature/42-add-login`, and the `Contract:` header of `branch.ts` states the issue forms (R4, R10).
Verify: node --test tests/skills/branch/scripts/lib/branch-slug.test.ts tests/skills/branch/scripts/lib/branch-run.test.ts tests/skills/branch/scripts/branch.test.ts => all tests pass

### T7 - Take the slug from the issue title when no text is given
Delivers: with an issue and no text, the branch's slug comes from the issue's title; a failed title lookup stops with no change; an issue given for a type whose `name` has no `{issue}` stays out of the name and is reported.
Covers: R6, R12, D6
Files: viber/skills/branch/SKILL.md, viber/skills/branch/scripts/branch.ts, viber/skills/branch/scripts/lib/branch-run.ts, viber/skills/branch/scripts/lib/ports.ts, tests/skills/branch/scripts/lib/branch-run.test.ts, tests/skills/branch/scripts/branch.test.ts
Blocked-by: T6
TDD: required
Tests: composite
Seam: the run function of viber/skills/branch/scripts/lib/branch-run.ts and viber/skills/branch/scripts/branch.ts | tests/skills/branch/scripts/lib/branch-run.test.ts, tests/skills/branch/scripts/branch.test.ts
Model: sonnet
DoD:
- With issue 42 and no text, the run asks the `Gh` port of spec-implementor (`viber/skills/spec-implementor/scripts/lib/ports.ts`) for the title of issue 42 and builds the slug from it; `branch.ts` wires `ghCommand` of `viber/skills/spec-implementor/scripts/lib/adapters/gh.ts`; the test uses `fakeGh` of `tests/fake-ports.ts` (R6).
- With an issue and text, the slug comes from the text and no title is looked up (R6).
- When the title lookup fails, the script stops with a message and creates no branch (R6).
- With an issue and a type whose `name` has no `{issue}`, the number is not in the branch name, the title still gives the slug when there is no text, and the script prints a line saying the type has no `{issue}` (R12, D6).
- The `Contract:` header of `branch.ts` states the new lines, and `SKILL.md` adds to its report that the type has no `{issue}` whenever the script prints that line (R12).
Verify: node --test tests/skills/branch/scripts/lib/branch-run.test.ts tests/skills/branch/scripts/branch.test.ts => all tests pass

### T8 - Ask for the type when the first word names none
Delivers: when the first word of the argument is not a type's key, the whole argument is the text and the skill asks for the type, offering the first 4 types in file order and any other by free text.
Covers: R3
Files: viber/skills/branch/SKILL.md, viber/skills/branch/scripts/branch.ts, viber/skills/branch/scripts/lib/branch-run.ts, tests/skills/branch/scripts/lib/branch-run.test.ts, tests/skills/branch/scripts/branch.test.ts
Blocked-by: T1
TDD: required
Tests: composite
Seam: the run function of viber/skills/branch/scripts/lib/branch-run.ts and viber/skills/branch/scripts/branch.ts | tests/skills/branch/scripts/lib/branch-run.test.ts, tests/skills/branch/scripts/branch.test.ts
Model: sonnet
DoD:
- With an argument whose first word equals no type's key, the script creates nothing and prints the type keys of the `branching:` group in file order, the whole argument kept as text (R3).
- A first word equal to a key is taken as the type only on an exact match: `Feature` is text when the key is `feature` (R3).
- The `Contract:` header of `branch.ts` states the new lines, and `SKILL.md` asks for the type through `AskUserQuestion` with the first 4 types in file order as options and any other type by free text, then runs the script again with the chosen type before the whole text (R3).
Verify: node --test tests/skills/branch/scripts/lib/branch-run.test.ts tests/skills/branch/scripts/branch.test.ts => all tests pass

### T9 - Ask what the branch is for when no text or issue is given
Delivers: `/viber:branch <type>` with no text and no issue makes the skill ask in prose what the branch is for, then create it from the answer.
Covers: R5
Files: viber/skills/branch/SKILL.md, viber/skills/branch/scripts/branch.ts, viber/skills/branch/scripts/lib/branch-run.ts, tests/skills/branch/scripts/lib/branch-run.test.ts, tests/skills/branch/scripts/branch.test.ts
Blocked-by: T1
TDD: required
Tests: composite
Seam: the run function of viber/skills/branch/scripts/lib/branch-run.ts and viber/skills/branch/scripts/branch.ts | tests/skills/branch/scripts/lib/branch-run.test.ts, tests/skills/branch/scripts/branch.test.ts
Model: sonnet
DoD:
- With a type and neither text nor issue, the script creates nothing and prints a line saying the text is missing (R5).
- The `Contract:` header of `branch.ts` states that line, and `SKILL.md` asks the user in prose what the branch is for and runs the script again with the answer as text (R5).
Verify: node --test tests/skills/branch/scripts/lib/branch-run.test.ts tests/skills/branch/scripts/branch.test.ts => all tests pass

### T10 - Ask for another text when no slug comes out
Delivers: a text or issue title holding no `a-z0-9` character after folding stops the script with no change, saying no slug came out of the text, and the skill asks for another text.
Covers: R9, D4
Files: viber/skills/branch/SKILL.md, viber/skills/branch/scripts/branch.ts, viber/skills/branch/scripts/lib/branch-run.ts, viber/skills/branch/scripts/lib/branch-slug.ts, tests/skills/branch/scripts/lib/branch-slug.test.ts, tests/skills/branch/scripts/lib/branch-run.test.ts, tests/skills/branch/scripts/branch.test.ts
Blocked-by: T7
TDD: required
Tests: composite
Seam: the slug function of viber/skills/branch/scripts/lib/branch-slug.ts and the run function of viber/skills/branch/scripts/lib/branch-run.ts and viber/skills/branch/scripts/branch.ts | tests/skills/branch/scripts/lib/branch-slug.test.ts, tests/skills/branch/scripts/lib/branch-run.test.ts, tests/skills/branch/scripts/branch.test.ts
Model: sonnet
DoD:
- The slug function gives an empty slug for a text with no `a-z0-9` character after folding, such as `!!! ---` (R9).
- With such a text the script stops with a line saying no slug came out of the text and creates no branch (R9, D4).
- With an issue, no text and an issue title giving an empty slug (through `fakeGh`), the script stops the same way (R9).
- The `Contract:` header of `branch.ts` states that line, and `SKILL.md` asks the user in prose for another text and runs the script again with it (R9).
Verify: node --test tests/skills/branch/scripts/lib/branch-slug.test.ts tests/skills/branch/scripts/lib/branch-run.test.ts tests/skills/branch/scripts/branch.test.ts => all tests pass

### T11 - Document /viber:branch in the README
Delivers: the README lists `/viber:branch` in its skill table and says the plugin creates a branch only through it.
Covers: R19, R20, D11
Files: README.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- The table under `## More than the main loop` holds a row `| <when you want to> | `/viber:branch` |` describing the creation of a local branch of a `viber.yml` branch type (R19).
- The `## Good to know` sentence "It builds on the branch you are on and never creates one." reads as R20 gives it (R20, D11).
Verify: grep -n "viber:branch" README.md => two lines: the table row and the Good to know sentence

### T12 - Name the shared branching code in the plugin's CLAUDE.md
Delivers: the plugin's `CLAUDE.md` names the shared `branching-rules.ts` reader and the cross-skill imports of `linesOf`, the `Gh` port and `ghCommand` with their importers.
Covers: R21, D10
Files: viber/CLAUDE.md
Blocked-by: T1, T7
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- The `## Scripts` line on what `scripts/` holds names `branching-rules.ts` beside `arg-kind` and `pr-*` (R21).
- The `## Cross-skill code` list names `linesOf` of spec-implementor's `build-config.ts` and the `Gh` port and `ghCommand` of spec-implementor, each with those of `viber/scripts/lib/branching-rules.ts`, setup's `branching.ts` and `branching-detect.ts` and the files of `viber/skills/branch/scripts/` that import it, and names what the new skill imports from other skills and from `viber/scripts/lib/` (R21, D10).
- Every importer the list names matches an import in the code as it stands (R21).
Verify: grep -n "branching-rules.ts\|ghCommand\|linesOf" viber/CLAUDE.md => the Scripts line and the Cross-skill code entries of R21
