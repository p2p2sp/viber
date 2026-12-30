# Branch before the build

The `intent` and `fixer` skills ask about a new branch before the spec, the short plan or the build starts. Phase P1 of two.

## Goal

A user of the viber plugin builds on the branch they stand on. To build on a branch of its own they must remember to run `/viber:branch` by hand before the build, because no flow proposes it. Forgetting it puts the work of the build on the base branch.

## Requirements

- R1: `branch.sh state` is a new read-only call: it uses no network, and it creates and changes nothing.
- R2: `branch.sh state` gives the facts the questions need:
  - R2.1: the current branch
  - R2.2: the matching types: the complete types whose `base` is the current branch, in file order
  - R2.3: the number of commits of the base that are not on its known remote branch
  - R2.4: the changes that are not committed
- R3: A type of the `branching:` group that lacks a required field is incomplete and is skipped:
  - R3.1: `base`
  - R3.2: `name`
  - R3.3: `target`
- R4: Once the user has picked how to go on, the skill asks whether to create a new branch or stay on the current one [CHANGED - was: no flow proposes a branch, the user must remember to run `/viber:branch` by hand before the build]
  - R4.1: `intent`, after a path other than Prototype is picked
  - R4.2: `fixer`, after the user's choice
- R5: When the user picks Prototype in `intent`, the question of R4 is asked only once the user is back at the path question and picks another path.
- R6: The question of R4 is asked only when the project's viber configuration holds a `branching:` group and the current branch is the `base` of at least one complete type.
- R7: Where R6 does not hold there is no question and everything works as today:
  - R7.1: any other branch, a working branch included, so a later phase goes on on the same one
  - R7.2: a detached HEAD
  - R7.3: no `branching:` group
- R8: The option "New branch" shows the description the branch name is made from, 2-5 English words proposed by the model; the user can type a description of their own instead.
- R9: An issue named in the conversation is handed to the script together with the description, and no issue title is fetched with `gh`.
- R10: After "New branch" the type is asked in a step of its own, which offers the matching types of R2.2 with the one the model picked for the change first.
- R11: The type step shows all the types when there are up to 4; with more it shows 3 and an option "More" that opens the next ones.
- R12: With one matching type there is no type step.
- R13: When the base has commits that are not on the remote, then before the branch is created the skill gives their number and asks: push the base and create the branch, create the branch without them, or stay on the current branch. [CHANGED - was: the branch is cut from the remote base, so commits of the local base that are not on the remote do not land on it, and the script does not say so]
- R14: The option "create the branch without them" of R13 is not offered when the interview started from an `outcome.md` that is not on the remote base: the file would vanish from the tree and the next phase would have nothing to start from.
- R15: When there are uncommitted changes and a branch is to be created, the skill asks whether to commit them: on yes `viber:commit` commits them on the new branch after it is created, bar what R16 and R26 leave out, on no they go along uncommitted. [CHANGED - was: uncommitted changes go along to the new branch uncommitted]
- R16: The failing test the `fixer` wrote is neither counted among the uncommitted changes of R15 nor committed by that commit: a commit of the build takes it.
- R17: The branch is created through the existing `viber:branch` mechanism before the picked path starts:
  - R17.1: the spec
  - R17.2: the short plan
  - R17.3: the build
- R18: When the branch or the push is refused, the skill shows the reason and asks one question: give another description, go on on the current branch, or end:
  - R18.1: a `STOP:` of the script
  - R18.2: a refused push of the base (a protected base, for example)
- R19: The path picked before the question of R18 is remembered and goes on after the answer.
- R20: The build never starts silently on the base.
- R21: When the remote base is ahead of the code the interview read, the skill says in one line by how many commits and goes on with no question.
- R22: "Stay on the current branch" goes on with the picked path as today.
- R23: The questions come step by step, each its own `AskUserQuestion` call, in this order: the path, the branch, the type, then the questions of R13 and R15 when they apply.
- R24: The rules of the branch skill allow what the user chose in these questions [CHANGED - was: "Run the script only on `/viber:branch` or on the user's explicit request in a sentence. Never otherwise." and "Never push the branch."]
  - R24.1: the answer to the question of R4 counts as the user's explicit request
  - R24.2: the push of the base the user chose in R13
- R25: The documentation describes the new behaviour [CHANGED - was: "It builds on the branch you are on and creates one only through `/viber:branch`, on your request."]
  - R25.1: the README sentence on the branch a build runs on
  - R25.2: the project's `CLAUDE.md`
- R26: When the commit of R15 has to leave out the fixer's failing test (R16) and another uncommitted path holds a blank, a comma or an apostrophe, the other changes are committed, that path goes along to the new branch uncommitted, and the skill names it in one line.

## Out of scope

- Worktrees.
- Clean-up after a merge.
- Creating a pull request automatically.
- `Resolves` footers in the commits of the builds.
- Everything of phase P2.

## Must not change

- The manifest rule "Never create a git branch unless the user explicitly asks." stays as it is: the answer to the question of R4 is that explicit request.
- `/viber:branch <type> [#issue] [text]` called by the user works as today, its output lines and its `ask:` and `STOP:` lines included.
- The spec, planner, `simple-plan` and implementor skills, the setup skill's detection of types and `pr-create` do not change in this phase.
- No user is asked anything during a build.
- The builds treat every file that differed from HEAD at their start as the user's and never commit it, the fixer's failing test excepted (R16).

## Decisions

- D1: The branch is asked for at the confirmation of `intent` and `fixer`. Rejected: creating it when the build starts, because the plan was made on the old code while the branch starts from the freshly fetched base, and the implementors ask nothing by design.
- D2: The user is asked. Rejected: creating the branch automatically with no question, because it breaks the manifest rule on branches.
- D3: The skills carry the question themselves. Rejected: only a hint to run `/viber:branch`, because the user would still do everything by hand.
- D4: The change reverses the line of the earlier spec on the setup skill's detection of branching rules that the planning skills "once carried branch handling and must not carry it again". The user agreed to reverse it.
- D5: The switch is the `branching:` group itself, with no new key in `viber.yml`.
- D6: The type step shows only the types whose `base` is the current branch. Rejected: all complete types whatever their `base`.
- D7: The questions are split into steps so that a window can show more types. Rejected: one window with 4 options.
- D8: With unpushed commits the skill asks whether to push. Rejected: only naming the number and leaving the push to the user.
- D9: Uncommitted changes are committed after the branch is created, not before, because a commit made on the base would stay on the base. Rejected: no question, as today.
- D10: The description is in English. Rejected: the conversation's language without diacritics, and a name made from the issue's title through `gh`.
- D11: A newer remote base is only reported. Rejected: checking the interview's facts again and returning to the questions.
- D12: On a `STOP:` the skill asks. Rejected: showing the reason and ending, with the user creating the branch and running `intent` again.
- D13: A path `viber:commit` cannot carry does not hold back the commit of the other changes (R26), as in the builds today. Rejected: committing nothing when one path holds such a character.

## Constraints

- `.ts` runs directly on Node 22.18+: `.ts` import extensions, erasable syntax only. Bash scripts target bash 3.2.
- The branch script follows ports and adapters: logic in `lib/`, the entry's header is its contract.
- A skill runs a bundled script only as one literal Bash line matching an `allowed-tools` prefix; a skill calling a script it does not call today needs that frontmatter line. `intent` and `fixer` have none for `branch.sh` today.
- Every question goes through `AskUserQuestion` with every field in the conversation's language; a question holds at most 4 options, and free text is always possible.
- Skill descriptions load into every session and stay minimal.
- `viber:commit` takes space-separated paths and cannot carry a path holding a blank, a comma or an apostrophe; with no argument it commits every change.
- Assumed, not verified and not binding on the build: with no known remote branch of the base, `branch.sh state` gives no number of commits, and the missing remote base is reported only by the `STOP:` when the branch is created.

## Tests

The seam is the branch script, run by `node --test "tests/**/*.test.ts"` at two layers: the script itself in a temporary repository with a local bare remote, and its logic with fake ports. The script's tests also assert labels of its Contract header and of the branch skill's text. No test reads the `intent` or `fixer` skill file.

## Code

- `viber/skills/branch/scripts/branch.sh` | runs `branch.ts`; usage `branch.sh <type> [#<N>] [<text> ...]`, an issue link also taken in place of `#<N>`, exit code always 0 | R1, R2, R9, R17
- `viber/skills/branch/scripts/lib/branch-run.ts:42-84` | the logic of `branch.ts`: takes the type from the `branching:` group of `.claude/viber.yml`, fetches `<remote>/<base>` and cuts a local branch from the remote-tracking base with `git checkout --no-track -b`; never pushes | R1, R2, R13, R17, R21
- `viber/skills/branch/scripts/lib/branch-run.ts:44-83` | the output: on success `branch:`, `base:`, `start:`, then `note:` after a failed fetch (the base was not refreshed) and `issue:` when the type's `name` has no `{issue}`; a refusal is one `STOP: <reason>` line with nothing created (no group, an incomplete type, an empty slug, a name taken locally or on the remote, no known remote base, git's own error); a first word that is no type key gives `ask: type`, a type alone gives `ask: text` | R17, R18
- `viber/skills/branch/scripts/lib/branch-run.ts:66-69` | the remote is `branch.<base>.remote` of the local base branch, `origin` when that is empty or `.` | R2, R13
- `viber/skills/branch/scripts/lib/branch-run.ts:69-80` | the branch is cut from the remote base, with no word on the local commits left out | R13, R14
- `viber/skills/branch/SKILL.md:13-14` | the rules on when the script runs and on pushing, and "Show no preview of the name before the run." | R24
- `viber/skills/branch/SKILL.md:38` | uncommitted changes that conflict with the base: git's error follows `STOP:`, no branch exists and the changes are intact | R15, R18
- `viber/scripts/lib/branching-rules.ts` | `branchingRules` reads the `branching:` group: `{present, types}`, each type `{type, base?, name?, target?}` in file order, not validated | R2, R3, R6
- `viber/skills/intent/SKILL.md:66` | section Confirmation, from this line: one `AskUserQuestion` with the paths Spec -> Plan -> Build (`viber:spec`), Short plan -> Build (`viber:simple-plan`), Build now (`viber:implementor`) and Prototype (`viber:ui-prototype`, which returns to this question) | R4, R5, R23
- `viber/skills/fixer/SKILL.md:21-30` | once the failing test is red, one `AskUserQuestion`: Short plan -> Build or Spec -> Plan -> Build; the failing test is then in the work tree, uncommitted | R4, R16, R23
- `viber/skills/planner/SKILL.md:4` | the planner already calls another skill's script, as `${CLAUDE_PLUGIN_ROOT}/skills/spec/scripts/spec-check.sh` | R4, R17
- `viber/CLAUDE.md` | section Scripts: the rule on the literal Bash line and the `allowed-tools` prefix | R4, R17
- `viber/skills/commit/SKILL.md:3` | the arguments of `viber:commit` | R15, R16, R26
- `viber/scripts/pr-create.sh:138` | the only push of the plugin, the one of `pr-create` for the working branch; no skill pushes a base branch today | R13
- `README.md:115` | the sentence on the branch a build runs on | R25
- `CLAUDE.md` | the Simple flow's `Test:` line (the fixer's failing test, taken by a commit of the build, as in the plan template's `Files` rule for `none (repro)`) and the line on `lib/simple-commit.ts` (the paths `viber:commit` cannot carry) | R15, R16, R25, R26
- `docs/specs/2026/2026-12-04-10-41-16_branching-rules-setup-detection/spec.md` | section Must not change: the line D4 reverses | R4
- `tests/skills/branch/scripts/branch.test.ts` | the script in a temporary repository with a local bare remote; also asserts in the Contract header and the branch skill's `SKILL.md` the labels `AskUserQuestion`, `ask: type`, `first 4`, `free text`, `file order`, `ask: text`, `in prose`, `what the branch is for`, `again`, `no slug came out of the text`, `another text` | R1, R2, R24
- `tests/skills/branch/scripts/lib/branch-run.test.ts` | the logic with fake ports | R1, R2, R3

## Phases

Shared by the phases:

- The switch is the `branching:` group of `.claude/viber.yml`: without it everything works as today, and there is no new key.
- A type lacking `base`, `name` or `target` is skipped. A branch matches a type by the prefix rule `pr-create` uses (`matchType` in `viber/scripts/lib/pr-branch.ts`).
- The change reverses the line of `docs/specs/2026/2026-12-04-10-41-16_branching-rules-setup-detection/spec.md` that the planning and implementor skills must not carry branch handling again; the user agreed.
- Unchanged: the manifest rule on branches (an answer to the question is an explicit request), the spec, planner and `simple-plan` skills, the setup skill's detection of types, and the rule that no user is asked anything during a build.
- Out of scope: worktrees, clean-up after a merge, creating a pull request automatically, `Resolves` footers in the commits of the builds.
- README and `CLAUDE.md` describe the new behaviour.

### P1 - Branch before the build

- `branch.sh state` only reads, without network: the current branch, the matching types, the number of unpushed commits of the base, the uncommitted changes.
- After a path other than Prototype is picked in `intent`, and in `fixer`, the skill asks: new branch or stay on the current one. Only when the current branch is the `base` of a complete type; never on a working branch or a detached HEAD.
- "New branch" shows a description of 2-5 English words from the model; the user can type their own. An issue of the conversation goes to the script with the description, no title fetched.
- The type is a step of its own among the types whose `base` is the current branch, the model's pick first; up to 4 all shown, above that 3 and "More"; no step with one type.
- Unpushed commits of the base: the number, then push the base and create, create without them, or stay. "Without them" is not offered when the interview started from an `outcome.md` that is not on the remote base.
- Uncommitted changes: asked whether to commit them; yes runs `viber:commit` after the branch is created, on it; no takes them along uncommitted. The fixer's failing test is neither counted nor committed. A path `viber:commit` cannot take in a list (a blank, a comma, an apostrophe) is then left uncommitted and named in one line, the rest is committed.
- The branch is created through the existing `viber:branch` mechanism before the spec, the short plan or the build.
- A `STOP:` or a refused push: the reason, then another description, go on on the current branch, or end; the picked path is remembered.
- A remote base ahead: one line with the number of commits, no question.
- Decision: asked at the confirmation. Rejected: at the start of the build, because the plan was made on the old code and the implementors ask nothing.
- Decision: the user is asked. Rejected: automatic creation, because it breaks the manifest's rule.
- Decision: the skills ask themselves. Rejected: only a hint to run `/viber:branch`, because everything stays manual.
- Decision: only the types whose `base` is the current branch. Rejected: all complete types.
- Decision: ask whether to push. Rejected: only naming the number.
- Decision: commit after the branch is created, because a commit on the base would stay there. Rejected: no question.
- Decision: the description is in English. Rejected: the conversation's language; a name from the issue's title.
- Decision: a newer base is only reported. Rejected: checking the interview's facts again.
- Decision: a `STOP:` is asked about. Rejected: ending the run.

### P2 - Pull request after the build

- `END` of the full flow, the short flow and "Build now" ends on the sentence `The branch <name> is ready for a pull request. Run:` and the line `/viber:pr-create`, when the build closed in full, no phase is left and the current branch matches a type of the `branching:` group. Uncommitted files do not hold the hint back: `pr-create` stops on them itself and says why.
- `implementor` hands `BLOCKED` to `direct.sh done`; there is no hint then. Today `direct.sh` gets only the list of files and cannot know it.
- The line carries the issue, for example `/viber:pr-create #12`: from the plan's `Issue:` line in the full and the short flow, from the conversation through `direct.sh` in "Build now". Without an issue the line is `/viber:pr-create` alone.
- `pr-create` takes one or more `#N` or issue links. They join the issue list after the number of the branch name and before the numbers of the `Resolves` footers, without duplicates. Today it takes no argument and the commits of the builds carry no footer, so a type whose `name` has no `{issue}` loses the issue.
- The pull request title: with one issue `[<number>] <issue title>`, as today; with two or more `pr-facts.sh` leaves `TITLE=` empty and `pr-create` writes one line describing the whole change, without numbers, in the language of the issue titles. All numbers stay in the footer (`Closes` / `Refs`). The preview still shows the title and takes a correction.
- Decision: the hint shows only on a branch matching a type. Rejected: on every branch that is no `base` of a type.
- Decision: the hint works in all three flows. Rejected: only the full and the short one.
- Decision: the title with one issue keeps the prefix `[<number>]`. Rejected: an exact copy of the issue's title.
- Decision: the issue travels in the hint. Rejected: only the branch name and the footers.
- The line `/viber:intent <outcome>` of a build with a phase left or not closed in full stays as it is.
