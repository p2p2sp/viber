Invoke the viber:spec-implementor skill to implement this plan.

# Branch before the build

Spec: docs/_specs/2026-12-15-19-35-15_branch-before-build/spec.md
Plan: /Users/dario/.claude-p2p2/plans/transient-yawning-cookie-of-737ce70f-08e2-4b08-afad-4aa1c3c27740.md

## Order

- Wave 1: T1
- Wave 2: T2
- Wave 3: T3
- Wave 4: T4
- Wave 5: T5
- Wave 6: T6
- Wave 7: T7
- Wave 8: T8

## Tasks

### T1 - Print the facts of the branch questions with branch.sh state
Delivers: `branch.sh state` prints the current branch, the complete types based on it, the number of unpushed commits and the uncommitted paths, and changes nothing.
Covers: R1, R2, R3, R7, D6
Files: viber/skills/branch/scripts/lib/branch-run.ts, viber/skills/branch/scripts/lib/ports.ts, viber/skills/branch/scripts/lib/adapters/git.ts, viber/skills/branch/scripts/branch.ts, viber/skills/branch/scripts/branch.sh, viber/scripts/lib/branching-rules.ts, tests/skills/branch/scripts/branch.test.ts, tests/skills/branch/scripts/lib/branch-run.test.ts, tests/scripts/lib/branching-rules.test.ts
Blocked-by: none
TDD: required
Tests: integration
Seam: `branch.sh state`, `runBranch`, the complete-type test of `branching-rules.ts` | tests/skills/branch/scripts/branch.test.ts, tests/skills/branch/scripts/lib/branch-run.test.ts, tests/scripts/lib/branching-rules.test.ts
Model: sonnet
DoD:
- One exported function of `branching-rules.ts` tells a complete type from one lacking a field of R3.1, R3.2 or R3.3, an empty value counting as lacking.
- `branch.sh state` prints the current branch (R2.1) and the keys of the matching types in file order (R2.2), incomplete types left out.
- It prints the number of R2.3 against the known remote-tracking branch of the base, its remote found as a create finds it, and no number when no such branch is known.
- It prints every uncommitted path of R2.4 whole and unquoted, one per line: a path holding a blank, a comma or an apostrophe, and each file of an untracked directory instead of the directory.
- On a detached HEAD (R7.2), with no `branching:` group (R7.3) and on a branch that is no `base` (R7.1) it prints no type and no `STOP:`.
- In a repository whose remote is unreachable the call prints the same facts and leaves refs, index, branches and work tree as they were (R1).
- `state` is this call only as the whole argument: followed by other words it is read as a type and a text, as today.
- The Contract header of `branch.ts` and the argv line of `branch.sh` state the call, and the header its output lines, asserted by a label test.
Verify: node --test tests/skills/branch/scripts/branch.test.ts tests/skills/branch/scripts/lib/branch-run.test.ts tests/scripts/lib/branching-rules.test.ts => all pass

### T2 - Ask for a new branch in intent before the picked path
Delivers: After a path other than Prototype is picked in `intent`, the user is asked for a new branch or the current one, and a new branch is there before the path starts.
Covers: R4, R5, R6, R7, R8, R9, R10, R11, R12, R17, R22, R23, R24, D1, D2, D3, D4, D5, D7, D10
Files: +viber/skills/branch/references/before-build.md, viber/skills/intent/SKILL.md, viber/skills/branch/SKILL.md, viber/CLAUDE.md, docs/specs/2026-12-04-10-41-16_branching-rules-setup-detection/spec.md, tests/skills/branch/scripts/branch.test.ts
Blocked-by: T1
TDD: none (no-runtime)
Tests: integration
Seam: `branch.sh` | tests/skills/branch/scripts/branch.test.ts
Model: haiku
DoD:
- `before-build.md` holds the question flow for any skill that reads it: it starts with `branch.sh state` and asks nothing where R6 does not hold (R7.1, R7.2, R7.3), the picked path then starting as today.
- The branch question offers "New branch", showing the description of R8, and staying on the current branch, which goes on as R22 says.
- The type step follows R10, R11 and R12, each window its own `AskUserQuestion` call of at most 4 options, in the order of R23.
- The branch is created by one call of the branch script with the type, the issue named in the conversation, if any, and the description (R9); the existing test of an issue with a text stays green, with no title looked up.
- `intent` reads the flow after a path other than Prototype is picked (R4.1) and only then invokes `viber:spec` (R17.1), `viber:simple-plan` (R17.2) or `viber:implementor` (R17.3); Prototype returns to the path question first (R5).
- The frontmatter of `intent` allows `Bash(${CLAUDE_PLUGIN_ROOT}/skills/branch/scripts/branch.sh:*)`, and its body, not the reference, gives the script's literal path, since a file opened with Read has no variable substituted.
- The branch skill's rule on when the script runs counts the answer to the branch question as the user's explicit request (R24.1), asserted by a label test beside the existing ones, which stay green.
- The Scripts rule of `viber/CLAUDE.md` names the `allowed-tools` prefix of a script of another skill.
- The line of the earlier spec that D4 reverses says it is reversed and by which spec.
Verify: node --test tests/skills/branch/scripts/branch.test.ts => all pass, the new label test included

### T3 - Ask about unpushed commits of the base and push it on request
Delivers: Before a branch is created from a base with unpushed commits, the user sees their number and picks to push the base, leave them out or stay.
Covers: R13, R18, R23, R24, D8
Files: viber/skills/branch/scripts/lib/branch-run.ts, viber/skills/branch/scripts/lib/ports.ts, viber/skills/branch/scripts/lib/adapters/git.ts, viber/skills/branch/scripts/branch.ts, viber/skills/branch/scripts/branch.sh, viber/skills/branch/SKILL.md, viber/skills/branch/references/before-build.md, tests/skills/branch/scripts/branch.test.ts, tests/skills/branch/scripts/lib/branch-run.test.ts
Blocked-by: T1, T2
TDD: required
Tests: integration
Seam: `branch.sh push-base`, `runBranch` | tests/skills/branch/scripts/branch.test.ts, tests/skills/branch/scripts/lib/branch-run.test.ts
Model: sonnet
DoD:
- `branch.sh push-base`, as the whole argument, pushes the current branch to the branch of the same name on its remote, never by force, and a branch created afterwards holds the pushed commits.
- A refused push (R18.2) prints one `STOP:` with git's reason and leaves the local branch as it was.
- On a branch that is no `base` of a complete type, or a detached HEAD, it prints a `STOP:` and pushes nothing.
- A create still pushes nothing and prints the lines it prints today.
- The Contract header of `branch.ts` and the argv line of `branch.sh` state the call, and the branch skill's rule on pushing allows only the push the user chose in this question (R24.2), both asserted by label tests.
- `before-build.md` asks the question of R13 after the type and before the branch is created, only when `state` gives a number above 0, and runs `push-base` before the create on the first answer. (no test)
Verify: node --test tests/skills/branch/scripts/branch.test.ts tests/skills/branch/scripts/lib/branch-run.test.ts => all pass

### T4 - Keep an unpushed outcome.md from being left behind
Delivers: An interview started from an `outcome.md` that is not on the remote base is never offered a branch without the unpushed commits.
Covers: R14
Files: viber/skills/branch/scripts/lib/branch-run.ts, viber/skills/branch/scripts/lib/ports.ts, viber/skills/branch/scripts/lib/adapters/git.ts, viber/skills/branch/scripts/branch.ts, viber/skills/branch/scripts/branch.sh, viber/skills/branch/references/before-build.md, tests/skills/branch/scripts/branch.test.ts, tests/skills/branch/scripts/lib/branch-run.test.ts
Blocked-by: T1, T2, T3
TDD: required
Tests: integration
Seam: `branch.sh state`, `runBranch` | tests/skills/branch/scripts/branch.test.ts, tests/skills/branch/scripts/lib/branch-run.test.ts
Model: sonnet
DoD:
- `branch.sh state` followed by one path ending in `outcome.md`, absolute or relative to the repository, with `/` or `\`, prints beside its facts whether that file is on the known remote-tracking base, still with no network and no change.
- An `outcome.md` committed on the local base only is reported as not on the remote base, and one that was pushed as on it.
- `state` followed by any other words is read as a type and a text, as today.
- The Contract header of `branch.ts` and the argv line of `branch.sh` state the path and the header its output line, asserted by a label test.
- `before-build.md` hands `state` the path of the `outcome.md` the interview started from, if any, and leaves the option "create the branch without them" out as R14 says. (no test)
Verify: node --test tests/skills/branch/scripts/branch.test.ts tests/skills/branch/scripts/lib/branch-run.test.ts => all pass

### T5 - Offer to commit uncommitted changes on the new branch
Delivers: A user with uncommitted changes is asked whether to commit them, and on yes they are committed on the new branch, never on the base.
Covers: R15, R23, D9
Files: viber/skills/branch/references/before-build.md
Blocked-by: T1, T2
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- `before-build.md` asks the question of R15 last, before the branch is created, and only when a branch is to be created and `state` prints an uncommitted path.
- On yes it invokes `viber:commit` with no argument once the script has printed `branch:`, and before the picked path starts.
- On no, and when no branch was created, nothing is committed.
Verify: grep -n "viber:commit" viber/skills/branch/references/before-build.md => the commit step, placed after the create

### T6 - Ask how to go on when the branch or the push is refused
Delivers: A refused branch or push shows its reason and lets the user give another description, go on on the current branch or end, with the picked path kept.
Covers: R18, R19, R20, D12
Files: viber/skills/branch/references/before-build.md
Blocked-by: T2, T3
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- `before-build.md` shows the reason as the script printed it and asks the one question of R18, with its three answers, after a `STOP:` of the create (R18.1) and after one of `push-base` (R18.2).
- Another description runs the create again with the type and the issue already settled, and the question of R13 comes first again while the base still has unpushed commits.
- Going on on the current branch, and a create that succeeds on a later try, start the path picked at the beginning without asking for it again (R19); ending starts no path.
- The flow states that no path starts on the base unless the user chose to stay on it or R6 does not hold (R20).
Verify: grep -n "STOP:" viber/skills/branch/references/before-build.md => the refusal step, named for the create and for the push

### T7 - Say how far the remote base is ahead of the code read
Delivers: After the branch is created the user reads in one line by how many commits the remote base was ahead of the code the interview read.
Covers: R21, D11
Files: viber/skills/branch/scripts/lib/branch-run.ts, viber/skills/branch/scripts/lib/ports.ts, viber/skills/branch/scripts/lib/adapters/git.ts, viber/skills/branch/scripts/branch.ts, viber/skills/branch/scripts/branch.sh, viber/skills/branch/references/before-build.md, tests/skills/branch/scripts/branch.test.ts, tests/skills/branch/scripts/lib/branch-run.test.ts
Blocked-by: T1, T2
TDD: required
Tests: integration
Seam: `branch.sh base-ahead`, `runBranch` | tests/skills/branch/scripts/branch.test.ts, tests/skills/branch/scripts/lib/branch-run.test.ts
Model: sonnet
DoD:
- `branch.sh base-ahead <base>`, with exactly one word after it, prints the number of commits of the known remote-tracking base that are not on the local base, with no network and no change: run after a create that fetched a newer base, it gives the commits that came with the fetch.
- It prints 0 when the local base holds them all, and no number when the local base or its remote-tracking branch is not known.
- A create prints the lines it prints today, with no line added for a newer base.
- The Contract header of `branch.ts` and the argv line of `branch.sh` state the call, and the header its output line, asserted by a label test.
- `before-build.md` runs the call after the branch is created, says a number above 0 in one line and goes on with no question. (no test)
Verify: node --test tests/skills/branch/scripts/branch.test.ts tests/skills/branch/scripts/lib/branch-run.test.ts => all pass

### T8 - Ask for a new branch in fixer and keep its failing test out
Delivers: After the user's choice in `fixer` the same branch questions are asked, and the failing test goes along to the new branch uncommitted.
Covers: R4, R16, R17, R23, R25, R26, D13
Files: viber/skills/fixer/SKILL.md, viber/skills/branch/references/before-build.md, README.md, CLAUDE.md
Blocked-by: T2, T5
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- `fixer` reads `before-build.md` after the user's choice (R4.2) and only then invokes `viber:simple-plan` (R17.2) or `viber:spec` (R17.1), handing the flow the path of its failing test.
- The frontmatter of `fixer` allows `Bash(${CLAUDE_PLUGIN_ROOT}/skills/branch/scripts/branch.sh:*)`, and its body gives the script's literal path.
- With a failing test handed over, the flow leaves its path out of the uncommitted changes: alone it raises no question of R15, and beside others the flow calls `viber:commit` with the list of the others, never with no argument (R16).
- Of that list a path holding a blank, a comma or an apostrophe is left out and named in one line, and when no other path is left `viber:commit` is not called (R26).
- The README sentence on the branch a build runs on says that `intent` and `fixer` ask for a new branch and when (R25.1).
- The Architecture section of `CLAUDE.md` gains the branch question of both skills, with `before-build.md`, the two skills and the Contract header of `branch.ts` to change together, and its lines on `Test:` and `lib/simple-commit.ts` name the commit of R15, which follows the same two rules (R25.2).
Verify: grep -n "skills/branch/scripts/branch.sh" viber/skills/fixer/SKILL.md => the frontmatter line and the line of the body
