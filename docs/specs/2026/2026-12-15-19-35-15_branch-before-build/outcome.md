# Outcome: Branch before the build

## Summary

Delivered: `branch.sh state` reads the current branch, the matching complete types, the unpushed commits of the base and the uncommitted changes with no network (R1-R3). `intent` (after a path other than Prototype) and `fixer` now ask for a new branch or to stay, only on the base of a complete type (R4-R7, R22, R23). The question shows an English description the user can replace, passes the issue with it, and adds a type step with the model's pick first, at most 4 options and "More" (R8-R12). The user is asked about unpushed commits, with push, create without them or stay, and "without them" is withheld for an `outcome.md` not on the remote base (R13, R14). The user is asked whether to commit uncommitted changes on the new branch, with the fixer's failing test left out and a path `viber:commit` cannot carry named and left uncommitted (R15, R16, R26). The branch is created through `viber:branch` before the spec, the short plan or the build (R17, R20). A `STOP:` or a refused push asks for another description, to go on on the current branch, or to end, and the picked path is kept (R18, R19). A remote base that is ahead is reported in one line (R21). The branch skill's rules, the README and `CLAUDE.md` describe the new behaviour (R24, R25).
Not delivered: none
Spec drift: none
Next: P2 (Pull request after the build) is not built, start it from this outcome with `/viber:intent`. Two final-review Minor findings stand: `viber/skills/intent/SKILL.md:17` still says "never through `AskUserQuestion` (only the final confirmation uses it)", which the branch questions make stale; `viber/skills/branch/references/before-build.md:51` points `intent` and `fixer` to the branch skill's `SKILL.md` relay rules, which neither skill is told to read.

## Tasks

- T1 - Print the facts of the branch questions with branch.sh state: done 490be82
- T2 - Ask for a new branch in intent before the picked path: done aa91de0
- T3 - Ask about unpushed commits of the base and push it on request: done ce78e07
- T4 - Keep an unpushed outcome.md from being left behind: done 0cd4d59
- T5 - Offer to commit uncommitted changes on the new branch: done 75d994e
- T6 - Ask how to go on when the branch or the push is refused: done 4ab8072
- T7 - Say how far the remote base is ahead of the code read: done 965da48
- T8 - Ask for a new branch in fixer and keep its failing test out: done 4fa740a

## Notes

### T1

- decision | output lines of `state` | `branch: <name>` (`detached` on a detached HEAD), `type: <key>`, `unpushed: <n>`, `changed: <path>`, in that order
- decision | when `unpushed:` is printed | only when at least one complete type is based on the current branch and the remote-tracking branch is known
- decision | rename/copy entries of git status | both the new and the old path are printed as `changed:`
- malformed | Critical | tests/skills/branch/scripts/branch.test.ts:336 | Test | A new integration test against a real git repository asserts only a decision in the logic, the one `state` takes in `lib/branch-run.ts` (`const ahead = git.resolve(root, tracking) === null ? null : ...; if (ahead !== null) lines.push(...)`), which the unit test at tests/skills/branch/scripts/lib/branch-run.test.ts:300 ("state prints no number when the remote-tracking branch of the base is unknown") already proves:
    git(dir, "update-ref", "-d", "refs/remotes/origin/develop");
    assert.ok(runEntry(ENTRY, ["state"], dir).every((line) => !line.startsWith("unpushed:")));
  | Delete this integration test: the unit test at branch-run.test.ts:300 covers the decision, and the unchanged `resolve` adapter has no new wiring for it to prove.
- review | Critical by kind | Test 1

### T2

- decision | the order and windows of the type step (R11) | the model's type first, then file order; with more than 4 a call holds 3 types and `More`, the last call holds the rest, at most 4
- decision | the description of the branch question (R8) | the proposed description is English; a typed text replaces it; a STOP follows the `branch` skill's own rules
- decision | the earlier spec line that D4 reverses | line "They once carried branch handling..." of docs/specs/2026/2026-12-04-10-41-16_branching-rules-setup-detection/spec.md, marked as reversed for intent only

### T3

- decision | the success line of push-base | `pushed: <remote>/<branch>`, one line, remote found as a create finds it
- decision | the push command | `git push <remote> refs/heads/<b>:refs/heads/<b>`: no force, no `-u`, so the local branch and its config stay as they were; git updates the remote-tracking ref, so the create that follows cuts from the pushed commit
- decision | push-base on a branch that is no base of a complete type, a detached HEAD or no branching group | one `STOP:` line each, no git call
- decision | refused-push options in before-build.md | R18's three: another description (then the unpushed question again), go on on the current branch, end

### T4

- decision | the output line of the outcome.md fact | `outcome: on remote base` or `outcome: not on remote base`, after `unpushed:` and before the `changed:` lines
- decision | what "on the remote base" means | the file has the same object id at that path in HEAD and in `refs/remotes/<remote>/<current>`; no known remote-tracking branch, an absent file or a path outside the repository is "not on remote base"
- decision | when the line is printed | whenever `state` gets an `outcome.md` path, with or without a `type:` line (before-build.md reads it only after a `type:` line)
- decision | the argument form | `state` with one word whose basename is exactly `outcome.md` (a single argv element may hold blanks); anything else after `state` is a type and a text
- review | Critical by kind | Test 2

### T5

- decision | the labels and placement of the uncommitted question (R15) | `Commit them` and `Leave them uncommitted` as section 5, after the unpushed question and before the create, so it is asked last and before the branch exists; the commit is in section 7 after the create printed `branch:`

### T7

- decision | the output line of base-ahead | the number alone, one line (`<n>`), no label; no line when the local base, its remote-tracking branch or the count is unknown
- decision | which refs are compared | commits of `refs/remotes/<remote>/<base>` not on `refs/heads/<base>`, remote found as a create finds it; no branching group needed
- decision | the argument form | `base-ahead` with exactly one word after it (also as one argv element holding the blank); other words are a type and a text as today
- decision | where before-build.md runs it | in step 6 after the create printed `branch:`, with the `branch:` of step 1 as base; a number above 0 is said in one line, 0 or no line says nothing
- review | Critical by kind | Test 1

### T8

- decision | how the fixer's failing test is matched against the `changed:` lines of `state` | the path the fixer hands over is dropped from those lines before steps 5 and 8, so alone it raises no question and beside others the commit takes the list of the rest
- decision | the one-line naming of a path left out for a blank, a comma or an apostrophe | said in the conversation's language, uncommitted, at step 8 after the commit of the others

### Close

- final review | Minor | viber/skills/intent/SKILL.md:17 | Stale parenthetical: "never through `AskUserQuestion` (only the final confirmation uses it)" no longer holds, since the branch questions of `before-build.md` (steps 2-5, 7) now follow the confirmation as further `AskUserQuestion` calls.
- final review | Minor | viber/skills/branch/references/before-build.md:51 | "Relay the output as the `branch` skill says" points `intent` and `fixer` to the branch skill's `SKILL.md`, which neither reading skill is told to read, so the relay rules it names are not in their context.

## Phases

Shared by the phases:

- The switch is the `branching:` group of `.claude/viber.yml`: without it everything works as today, and there is no new key.
- A type lacking `base`, `name` or `target` is skipped. A branch matches a type by the prefix rule `pr-create` uses (`matchType` in `viber/scripts/lib/pr-branch.ts`).
- The change reverses the line of `docs/specs/2026/2026-12-04-10-41-16_branching-rules-setup-detection/spec.md` that the planning and implementor skills must not carry branch handling again; the user agreed.
- Unchanged: the manifest rule on branches (an answer to the question is an explicit request), the spec, planner and `simple-plan` skills, the setup skill's detection of types, and the rule that no user is asked anything during a build.
- Out of scope: worktrees, clean-up after a merge, creating a pull request automatically, `Resolves` footers in the commits of the builds.
- README and `CLAUDE.md` describe the new behaviour.

### P1 - Branch before the build (built)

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
