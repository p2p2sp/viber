# Outcome: Pull request after the build

## Summary

Delivered: all nine tasks are done (T1-T9). A build closed in full with no phase left, on a branch matching a type of the `branching:` group, now ends on the pull request hint in the full flow, the short flow and "Build now" (R1-R4, R11-R14); `direct.sh done` takes `BLOCKED` and the issues (R5, R13). The full flow's `END` says when the user stopped the tests (R10). `pr-create` takes issue references as arguments, keeps them through the target rerun and checks their state, leaves out other-repository and non-open issues with a line, and with two or more issues leaves `TITLE=` empty so the title describes the whole change (R15-R23, R28). The `intent` skill drops the stale parenthetical (R24) and the branch question reference states its own relay rules (R25).
Not delivered: none
Spec drift: none
Next: the final test run is FAIL after 2 repair rounds, on two grep checks that look like a verification fault, not a code fault. T8's and T9's `Verify` commands (`grep -c "only the final confirmation uses it" viber/skills/intent/SKILL.md` and `grep -c "Relay the output as the" viber/skills/branch/references/before-build.md`) expect the count 0, but `verify-commands.md` dropped the `=> 0`, so the tester read exit=1 as a failure. Both phrases are gone, as R24 and R25 require; the coder disputed both findings twice. Three Minor findings of the final review stand: the `file:` lines of `viber/skills/spec-implementor/scripts/build.sh:14`, `viber/skills/simple-implementor/scripts/simple.sh:14` and `viber/skills/implementor/scripts/direct.sh:14` do not name `viber/scripts/lib/`, which `lib/build-hint.ts` now imports (`branching-rules.ts`, `pr-branch.ts`).

## Tasks

- T1 - Read the current branch through the git port of the flows: done b6d954a
- T2 - Say in END of the full flow that the user stopped the tests: done 45a1fec
- T3 - End the full flow on the pull request hint: done e113589
- T4 - End the short flow on the pull request hint: done 92c0d53
- T5 - End "Build now" on the pull request hint: done 66eca69
- T6 - Title a pull request of several issues by the whole change: done 9436835
- T7 - Take issue references as arguments of pr-create: done 07b0a1d
- T8 - Drop the stale parenthetical of the intent skill: done f3e4e8d
- T9 - State the relay rules in the branch question reference: done c565a88

## Notes

### T1

- decision | an integration test on every task (the coder brief) against Tests: composite and Files naming no test file | no integration test written; the task names composite tests only and Limits forbid an unnamed test; the adapter's branch read was smoke-checked by hand on a scratch repository (on a branch, detached, outside a repository)

### T3

- decision | a clean run whose outcome has no phase section (markBuilt null) | counts as no phase left, so the hint shows; the hint helper takes the issue refs as a list and is generic for the other flows

### T4

- decision | the hint of the short flow reads the clean-run condition from state.failed and state.next | state.failed undefined and state.next not true; hintIssueOf narrows issueOf to one #n or GitHub issue link, so the outcome Issue line is unchanged

### T5

- decision | grammar of `done` beyond the files | `done [<FILES> [BLOCKED] [<issue>...]]`: after FILES (an empty "" when none), the literal `BLOCKED` anywhere in the rest sets the flag, every argument that is `#<n>` or a GitHub issue link is an issue in the order given, any other argument is ignored (never refused, so a bad argument cannot stop the commit)
- decision | `committed` with no `done` before it, or `done` before `start` | hint follows the state: no `BLOCKED` recorded means the hint with no issues

### T6

- decision | format of the several titles | one `ISSUE_TITLE=#<n> <title>` line per issue in list order, `(not read)` for a failed lookup; one issue keeps `ISSUE_TITLE=<title>`.

### T7

- decision | format of a left-out issue | one `LEFT_OUT=<ref> | <reason>` line after the FOOTER lines (`#<n> | closed`, `does not exist`, `could not be read`; `<link> | another repository`); a missing issue is told from an unreadable one by gh's message `Could not resolve to an issue`.
- decision | a link with a fragment, query, trailing slash or a character outside `A-Za-z0-9._:/-` | counts as another word and is ignored; a link to the current repository is compared to `REPO=` case-insensitively, any host.
- decision | an argument naming the branch number that was closed | the branch number is left out silently, the argument then gets its own state check and a LEFT_OUT line.
- decision | how the skill reads typed references | the preload stays as it was; when the typed text holds a reference the skill runs pr-facts.sh once with them and reads that block instead.

### Close

- final review | Minor | viber/skills/spec-implementor/scripts/build.sh:14 | The `file:` line names only "the planner, commit and memory skills' scripts/lib/ beside this skill", but build-close.ts now imports lib/build-hint.ts, which imports `../../../../scripts/lib/branching-rules.ts` and `../../../../scripts/lib/pr-branch.ts` (the plugin's viber/scripts/lib/).
- final review | Minor | viber/skills/simple-implementor/scripts/simple.sh:14 | The `file:` line names "the planner and spec-implementor skills' scripts/lib/", but simple-run.ts now reaches viber/scripts/lib/ through build-hint.ts.
- final review | Minor | viber/skills/implementor/scripts/direct.sh:14 | The `file:` line names "the planner, spec-implementor and simple-implementor skills' scripts/lib/", but direct-run.ts now imports build-hint.ts, which needs viber/scripts/lib/branching-rules.ts and pr-branch.ts.
- tests | failing after 2 repair rounds:
  - Critical | viber/skills/intent/SKILL.md | Test | grep -c "only the final confirmation uses it": phrase not found (count 0, exit=1) | grep -c "only the final confirmation uses it" viber/skills/intent/SKILL.md
  - Critical | viber/skills/branch/references/before-build.md | Test | grep -c "Relay the output as the": phrase not found (count 0, exit=1) | grep -c "Relay the output as the" viber/skills/branch/references/before-build.md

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

### P2 - Pull request after the build (built)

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
