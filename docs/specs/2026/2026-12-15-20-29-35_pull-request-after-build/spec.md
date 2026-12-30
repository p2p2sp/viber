# Pull request after the build

A finished build points to `/viber:pr-create` and hands it the issue. Phase P2 of the split recorded in the outcome of the spec `2026-12-15-19-35-15_branch-before-build`; P1 is built.

## Goal

A user of the viber plugin whose build ended on a working branch gets no pointer to the next step, the pull request. The issue the build was for is lost on the way to it: `pr-create` takes no argument and the commits of the builds carry no `Resolves` footer, so a branch type whose `name` has no `{issue}` loses the issue.

## Requirements

- R1: When the build is closed in full (R4), no phase is left to build and the current git branch matches a type (R3), `END` ends on the two lines of the hint (see Contracts), after every other line it prints. [CHANGED - was: no pointer to the pull request at the end of a build]
  - R1.1: full flow (`spec-implementor`)
  - R1.2: short flow (`simple-implementor`)
  - R1.3: "Build now" (`implementor` with `direct.sh`), `END` printed by `committed`
  - R1.4: "Build now", `END` printed by `done` itself because there is nothing to commit
- R2: There is no hint and `END` is as today, apart from the sentence of R10, in each of these cases.
  - R2.1: the build is not closed in full
  - R2.2: a phase is left to build
  - R2.3: the viber configuration has no `branching:` group
  - R2.4: detached HEAD
  - R2.5: the current branch matches no type
  - R2.6: outside a git repository
- R3: A branch matches a type of the `branching:` group by the prefix rule `pr-create` uses: a type with `base`, `name` or `target` undefined is skipped, the longest prefix before the first `{` of `name` wins, an empty prefix never matches.
- R4: A build counts as closed in full for the hint on the condition of its flow.
  - R4.1: full flow: the condition that marks the phase ` (built)` today, no held or skipped task and the tests `PASS`, `SKIP` or `STOPPED`
  - R4.2: short flow: the condition that marks the phase ` (built)` today, no failed step recorded by the run
  - R4.3: "Build now": no `BLOCKED` handed over (R5)
- R5: In "Build now" the `implementor` skill hands `BLOCKED` to `direct.sh done` when a dispatch returned `BLOCKED` twice. [CHANGED - was: `direct.sh done` takes only the list of files, so the script cannot tell that end from a finished build]
  - R5.1: the dispatch of a stage
  - R5.2: the dispatch of the final test run
- R6: In the short flow a step the user stopped does not hold the hint back.
  - R6.1: the final tests
  - R6.2: the fix of the review findings
- R7: Uncommitted files do not hold the hint back, in any flow: `pr-create` stops on uncommitted changes to tracked files itself and says why.
- R8: The hint shows also when the branch already has an open pull request: no build asks GitHub about it, `pr-create` says it, with the URL.
- R9: The skill that relays `END` writes the sentence of the hint in the conversation's language with the branch name as it is, and the `/viber:pr-create` line verbatim as the last line the user sees.
  - R9.1: `spec-implementor`
  - R9.2: `simple-implementor`
  - R9.3: `implementor`
- R10: When the user stopped the tests, `END` of the full flow always has a sentence saying so, with or without the `branching:` group, beside today's sentences `The tests fail.` and `The test result could not be read.` [CHANGED - was: a `STOPPED` test run is written only to the outcome's notes and `END` says nothing]
- R11: The hint takes the issue from the plan's `Issue:` line only when the whole value of the line is one issue reference (see Contracts); anything else, such as several issues or free text, counts as no issue (R14).
  - R11.1: full flow
  - R11.2: short flow
- R12: The hint hands over an issue link unchanged, one to another repository too.
- R13: In "Build now" the `implementor` skill hands the issues of the conversation to `direct.sh`, which prints them in the hint: every issue the built change is to resolve, in the order of the conversation. An issue mentioned only as context is not carried.
- R14: Without an issue the last line of the hint is `/viber:pr-create` alone.
- R15: `pr-create` takes one or more issue references (see Contracts) from any place of the typed text. [CHANGED - was: the skill uses no argument, and `pr-facts.sh` accepts only `--target <branch>` and ends with exit 2 on anything else]
- R16: Any other typed text stays guidance for the model as today and causes no error.
  - R16.1: other words
  - R16.2: a bare number (`12`)
  - R16.3: a text holding an apostrophe
- R17: The issue list holds the number of the branch name first, then the arguments in the order given, then the numbers of the `Resolves` footers ascending, without duplicates. [CHANGED - was: the branch number, then the footer numbers]
- R18: The issues of the arguments survive the question about the target branch: the rerun of `pr-facts.sh` with `--target` (the `RERUN=` line) gives the same list.
- R19: An issue from an argument that no `Resolves` footer names (else R28) joins the list only while it is open; otherwise it is left out and named to the user in one line with the reason, and the pull request goes on.
  - R19.1: the issue is closed
  - R19.2: the issue does not exist
  - R19.3: the issue could not be read
- R20: An argument that links to an issue of another repository than the current one is left out of the title, the footer and the linking and named to the user in one line; the pull request goes on.
- R21: With two or more issues in the final list, whatever their source, `pr-facts.sh` leaves `TITLE=` empty and prints the titles of all the issues of the list. [CHANGED - was: the title is `[<first>] <title of the first>` and only the first issue's title is read]
- R22: With two or more issues in the final list `pr-create` writes as the title one line describing the whole change, without numbers, in the language of the issue titles.
- R23: When the issue titles are in different languages, the title of R22 takes the language of the first issue of the list whose title was read; when no title was read, the language of the conversation.
- R24: The `intent` skill says that a round is asked in prose and never goes through `AskUserQuestion`, without the parenthetical. [CHANGED - was: "in prose, never through `AskUserQuestion` (only the final confirmation uses it)", stale because the branch questions use it too]
- R25: The reference for the branch question, which `intent` and `fixer` follow, says itself what to tell the user. [CHANGED - was: "Relay the output as the `branch` skill says", although `intent` and `fixer` are not told to read that skill]
  - R25.1: after a created branch: its `branch:`, `base:` and `start:` (the new name, the remote branch it was cut from, the commit it starts at)
  - R25.2: on `note:`: the base was not refreshed and the remote was not checked for the name
  - R25.3: on `issue:`: the type has no `{issue}`
- R26: The documents describe the new behaviour.
  - R26.1: the README, where it speaks of the end of a build and of `/viber:pr-create`
  - R26.2: the root `CLAUDE.md`
- R27: The root `CLAUDE.md` counts `STOPPED` tests too in its definition of a build closed in full, as the code does. [CHANGED - was: "every task done and its tests `PASS` or `SKIP`"]
- R28: An issue from an argument that a `Resolves` footer also names is kept without a state check, at the place of the argument in the list, and no line about it is shown, whatever its state, as with today's branch number that a footer names.
  - R28.1: the issue is closed
  - R28.2: the issue does not exist
  - R28.3: the issue could not be read

## Out of scope

- Worktrees.
- Clean-up after a merge.
- Creating a pull request automatically.
- `Resolves` footers in the commits of the builds.

## Must not change

- Without the `branching:` group `END` of every flow works as today, apart from the sentence of R10.
- The line `/viber:intent <outcome>` of a build with a phase left or not closed in full, with the sentence before it, stays as it is and stays the last line. The sentence of the root `CLAUDE.md` that a run has this line as its last one when something is left stays true.
- The rest of the relay of `END`: `spec-implementor` and `simple-implementor` write its lines in the conversation's language, each path and phase heading as it is, a `/viber:intent` line verbatim, nothing added; `implementor` tells what was built, the checks, the deviations and the reasons, then the lines under `END`.
- The short flow prints `- tests | stopped by the user` in `END`.
- The short flow writes any non-blank text of the plan's `Issue:` line to the outcome's `Issue:` line, a bare number as `#n`.
- `pr-create` runs only on the user's request; the build only prints the command and never runs it.
- No user is asked anything during a build.
- The number of the branch name joins the issue list only while the issue is open and is left out silently otherwise; one a footer names is kept without a check. Footer numbers are not checked.
- The first issue of the list fills the `{issue-number}` slot of the template and `--issue "<n>"` of `pr-create.sh` when `CLOSES=no`, with one line naming the other issues as needing linking by hand.
- With one issue in the final list the title is `[<number>] <issue title>`.
- With no issue, or one issue whose title could not be read, `TITLE=` is empty and the skill states the title in the conversation's language.
- All numbers stay in the footer, one `Closes #<n>` or `Refs #<n>` line per issue in the order of the list.
- The preview shows the title and takes a typed correction.
- Every other stop of `pr-facts.sh`, the body, the rest of the preview, `pr-create.sh` and the choice of `Closes` or `Refs`.
- The rules of the `branch` skill on what to tell the user stay in that skill too (R25).
- The manifest rule on branches, the spec, planner and `simple-plan` skills, and the setup skill's detection of types.

## Decisions

- D1: The hint shows only on a branch matching a type (R1). Rejected: on every branch that is no `base` of a type.
- D2: The hint works in all three flows (R1). Rejected: only the full and the short one.
- D3: The issue travels in the hint (R11, R13). Rejected: only the branch name and the footers.
- D4: The hint also shows after a step the user stopped (R4.1, R6). Rejected: no hint after a stopped step.
- D5: The build does not look for an open pull request (R8). Rejected: the build checks through `gh` and hides the hint.
- D6: `END` of the full flow always says that the user stopped the tests (R10). Rejected: it stays silent; it says so only with the `branching:` group.
- D7: The plan's `Issue:` line counts only as one whole reference (R11). Rejected: cutting every `#N` and link out of the value.
- D8: "Build now" carries every issue the change is to resolve (R13). Rejected: only the one issue that went to the branch question.
- D9: Other typed words stay guidance (R16). Rejected: any other word ends `pr-create` with an error.
- D10: An argument issue that is not open and that no footer names is left out and named (R19). Rejected: joining without a check; ending with an error.
- D11: A link to another repository is left out and named (R20), because its bare number would give `Closes #5` for a wrong issue of the current repository. Rejected: only a footer `Closes owner/repo#5`; ending with an error.
- D12: The title with one issue keeps the prefix `[<number>]`. Rejected: an exact copy of the issue's title.
- D13: The title for several issues follows the language of the issue titles, of the first one read when they differ (R23). Rejected: the conversation's language in both cases.
- D14: The stale parenthetical of the `intent` skill is dropped in this phase (R24). Rejected: leaving it out of this phase.
- D15: The reference for the branch question gets its own relay rules in this phase (R25). Rejected: leaving it out of this phase.
- D16: An argument issue that a footer also names is kept at the argument's place, without a line (R28). Rejected: kept at the footer's place with a line naming the reason; left out with a line.

## Contracts

An issue reference is one `#N` or one link to a GitHub issue:

```
#<n>
https://github.com/<owner>/<repo>/issues/<n>
```

The hint at the end of `END`, with one issue, with several ("Build now" only) and with none:

```
The branch <name> is ready for a pull request. Run:
/viber:pr-create #12
```

```
The branch <name> is ready for a pull request. Run:
/viber:pr-create #12 #15
```

```
The branch <name> is ready for a pull request. Run:
/viber:pr-create
```

## Constraints

- No new key in the viber configuration: the `branching:` group is the switch, and it switches only the hint. The configuration is read only through the existing `linesOf` grammar.
- No new dependency.
- `.ts` runs directly on Node 22.18+, with `.ts` import extensions and erasable syntax only; bash scripts target bash 3.2.
- A skill runs a bundled script only as one literal Bash line matching its `allowed-tools` prefix. Arguments spliced into a preload as `'$ARGUMENTS'` break on an apostrophe, which R16.3 forbids.
- Contracts changed together: the `END` lines in the headers of `build.ts`, `simple.ts` and `direct.ts` with their `lib/` and skills; the header of `pr-facts.sh` with its output lines and the `pr-create` skill.
- Assumed, not proven by the code and not binding: the text typed after `/viber:pr-create` reaches the model although the skill holds no `$ARGUMENTS` (a behaviour of Claude Code).

## Tests

The `node:test` suite (`node --test "tests/**/*.test.ts"`), at the seams it already has: the `END` lines of each of the three flows, the branch match, and the output of `pr-facts.sh` for the issue list, the title and the arguments. The existing test that asserts the title of the first issue with several issues changes with R21. The texts of the skills, the README and `CLAUDE.md` have no test.

## Code

- viber/scripts/lib/pr-branch.ts:20-32 | `matchType`, the prefix rule of `pr-create` | R3
- viber/scripts/lib/branching-rules.ts:36-67 | `branchingRules` parses the `branching:` group | R3
- viber/skills/spec-implementor/scripts/lib/build-config.ts:10 | `configPath` gives the config path | R3
- viber/skills/spec-implementor/scripts/lib/ports.ts:30-49 | the git port of the three flows, with no read of the current branch; no flow reads the branch or the `branching:` group | R1, R2, R3
- viber/skills/spec-implementor/scripts/lib/adapters/git.ts | the adapter of that port, reused by the short and the direct flow | R1, R2, R3
- viber/skills/branch/scripts/lib/adapters/git.ts:39 | reads the current branch with `git symbolic-ref --quiet --short HEAD` | R1, R2
- viber/skills/spec-implementor/scripts/lib/build-close.ts:173-205 | `end()` builds `END` of the full flow, last line `Outcome: <path>` when clean with no phase left | R1, R2, R10
- viber/skills/spec-implementor/scripts/lib/build-close.ts:177-178 | the sentences `The tests fail.` and `The test result could not be read.` | R10
- viber/skills/spec-implementor/scripts/lib/build-close.ts:187 | `clean`, the condition of a full flow closed in full | R4
- viber/skills/spec-implementor/scripts/lib/build-close.ts:331-335 | writes a `STOPPED` test run to the outcome's notes only | R10
- viber/skills/spec-implementor/scripts/lib/build-run.ts:89-90 | reads a number, `#n` or an issue link from the plan's `Issue:` line, anything else is no issue | R11
- viber/skills/simple-implementor/scripts/lib/simple-run.ts:151-158 | `issueOf` takes any non-blank text of the `Issue:` line, a bare number becomes `#n` | R11
- viber/skills/simple-implementor/scripts/lib/simple-run.ts:316-326 | `state.failed === undefined`, the condition of a short flow closed in full | R4, R6
- viber/skills/simple-implementor/scripts/lib/simple-run.ts:329-340 | `finish()` builds `END` of the short flow | R1, R2
- viber/skills/implementor/scripts/lib/direct-run.ts:47-81 | `direct.sh done` takes only the list of files | R5, R13
- viber/skills/implementor/scripts/lib/direct-run.ts:72-81 | `end` of the direct flow, printed by `committed`, or by `done` when there is nothing to commit | R1, R2
- viber/skills/implementor/SKILL.md:15,41 | goes to the same `done` call after a second `BLOCKED` | R5
- viber/skills/implementor/SKILL.md:42 | relays `END` of the direct flow | R9
- viber/skills/spec-implementor/SKILL.md:64 | relays `END` of the full flow | R9
- viber/skills/simple-implementor/SKILL.md:68 | relays `END` of the short flow | R9
- viber/scripts/pr-facts.sh | the `dirty` stop and the `pr-exists` stop, the latter with the URL | R7, R8
- viber/scripts/pr-facts.sh:102-113 | accepts only `--target <branch>`, exit 2 on anything else | R15, R16, R18
- viber/scripts/pr-facts.sh:217-233 | builds the issue list: the branch number, then the footer numbers | R17, R19, R20, R28
- viber/scripts/pr-facts.sh:240-254 | builds the title from the first issue and reads only that title | R21
- viber/skills/pr-create/SKILL.md | uses no argument, its preload runs `pr-facts.sh` with none | R15, R16, R18, R19, R20, R22, R23
- viber/skills/skill-designer/references/architecture.md:41 | says that `'$ARGUMENTS'` in a preload breaks on an apostrophe | R16
- viber/skills/intent/SKILL.md:17 | the line on how a round is asked, with the stale parenthetical | R24
- viber/skills/branch/references/before-build.md | the branch questions, which use `AskUserQuestion` | R24
- viber/skills/branch/references/before-build.md:51 | "Relay the output as the `branch` skill says" | R25
- viber/skills/branch/SKILL.md:32-38 | the rules on what to tell the user after `branch.sh` | R25
- README.md:37,41,80 | speak of the end of a build and of `/viber:pr-create` | R26
- CLAUDE.md:24 | says a run has `/viber:intent <outcome>` as its last line when something is left | R26
- CLAUDE.md:30 | defines a build closed in full | R27
- tests/skills/spec-implementor/scripts/lib/build-close.test.ts:375-436 | tests of `END` of the full flow, phases at the end | R1, R2, R10
- tests/skills/simple-implementor/scripts/lib/simple-run.test.ts:117-128,335-345,456,570 | tests of `END` of the short flow | R1, R2, R6
- tests/skills/simple-implementor/scripts/lib/simple-writers.test.ts:245-255 | test of `END` of the short flow | R1, R2
- tests/skills/implementor/scripts/lib/direct-run.test.ts:40-81 | tests of `END` of the direct flow | R1, R2, R5, R13
- tests/scripts/lib/pr-branch.test.ts | tests of the branch match | R3
- tests/scripts/pr-facts.test.ts:140-209 | tests of the issue list, the title and the arguments of `pr-facts.sh` | R15, R17, R18, R19, R20, R21, R28
- tests/scripts/pr-facts.test.ts:167-177 | asserts today's title with several issues (`TITLE=[20] Twenty`) | R21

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
