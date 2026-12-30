# Checks run when a coder finishes, one rule line per check

A hook runs the host project's checks on a coder's files at the end of its work, and every check has a short rule the model sees before it writes.

## Goal

viber moves rules a script can verify into checks of the host project, and `/viber:rules` then cuts the covered text from the rule, so the model no longer knows the rule before it writes code. A violation shows only in the final test run of a build, after all tasks, and uses up one of its 2 repair rounds. Every user of viber on a host project with checks has this problem. The model should know the rule before writing, and a violation should surface as soon as the coder finishes.

## Requirements

- R1: Files an agent writes are recorded separately per agent, for each writing tool.
  - R1.1: `Edit`
  - R1.2: `Write`
  - R1.3: `NotebookEdit`
- R2: When a coder ends with `DONE`, the checks whose `files` match the files that agent wrote run once, on those files only.
  - R2.1: `task-coder`
  - R2.2: `simple-coder`
- R3: Globs match as in the check runner, and a written file the runner would skip is skipped.
  - R3.1: a file git ignores
  - R3.2: a symlink
  - R3.3: a deleted file
- R4: Only a file holding more violations than its number in the check's `known` counts as a violation.
- R5: On a violation the coder's return is held, and the coder gets, per check: the check id, the file, the lines with their `message`, and the `why`, as far as R23 lets them fit.
- R6: The held coder gets one instruction with the violations: fix the code, or, when the order requires the violation, report it as `OUTDATED` and finish.
- R7: The coder is held once per ending; its second ending always passes.
- R8: A return with `BLOCKED` is not held.
- R9: Checks already reported as `OUTDATED` in this build are skipped.
- R10: A faulty check is skipped, the other checks still run, and the final test run reports the faulty one.
  - R10.1: a check that does not load
  - R10.2: a check that breaks its contract
- R11: The agent passes when the hook cannot finish its work.
  - R11.1: 30 s in total have passed
  - R11.2: the hook itself hits an error
- R12: In a host project without the check runner the hook does nothing.
- R13: Every check has its own rule file in the shape given in Contracts: `paths:` equal to the check's `files`, and one line with the order alone, at most 150 bytes (the `paths:` not counted), without a reason.
- R14: `check-writer` adds, corrects and removes a check and its rule file in the same step. [CHANGED - was: the writer is limited to the checks directory and its note, and its `FILES:` line to files of the checks directory]
  - R14.1: in a build
  - R14.2: in `/viber:rules check`
  - R14.3: when rules turn into checks
- R15: A script verifies each pair of check and rule file, and a mismatch sends the writer back the same way a red run does.
  - R15.1: the rule file exists
  - R15.2: its `paths:` equal the check's `files`
  - R15.3: its line keeps the limit of R13
- R16: Undoing the writer's changes undoes both files of the pair.
- R17: The commit of a build holds both files of the pair.
- R18: `/viber:rules` deletes the covered part of a rule from its topic file only once the check with its line stands; the part not covered stays by today's rules. [CHANGED - was: `/viber:rules` cuts the covered text from the rule, so the model no longer knows the rule before it writes code]
- R19: `/viber:rules update` adds the rule file to existing checks that lack it, but not with `build.checks: false`.
- R20: Rule files of checks are left out wherever `/viber:rules` deletes rules. [CHANGED - was: dead rules are deleted and, on `rewrite`, the assigned ones]
  - R20.1: `rewrite`
  - R20.2: the removal of dead rules
- R21: The agents that edit rules never change the rule files of checks.
  - R21.1: `rules-editor`
  - R21.2: `rules-writer`
- R22: Rule files of checks do not count toward the size limits of the viber rules. [CHANGED - was: every `.md` of the viber rules directory counts toward the 20000 byte limit]
  - R22.1: the 20000 byte limit of the viber rules directory
  - R22.2: the 200 bytes of growth a build
- R23: The message to a held coder always fits in the hook output cap given in Constraints: the instruction of R6 always, then as many violations as fit, and, when some are left out, their number and the path of a file under `.temp/viber/` holding the full list.

## Out of scope

- Checking the main session and any agent but the two coders of R2.
- The hook detecting changes made through Bash: the final test run catches them.

## Must not change

- The final run of all checks stays in the Full, Simple and Direct ("Build now") flows; Direct already runs all checks before the commit.
- The planner, the check contract and the check runner.
- `check-writer` still rules on `OUTDATED` reports at the end of a Full and a Simple build; in Direct the user settles them.
- `build.checks: false` still turns off only the writing of checks, never their running.
- The existing record of written files keeps working for the commits of a build: a path is appended to the session's record only while a build holds that record open, and the append stays synchronous.

## Decisions

- D1: Only the two coders are checked (R2). Rejected: the main session too (the Stop hook), and every agent.
- D2: One hold per ending (R7). Rejected: holding at most 2 times.
- D3: `BLOCKED` passes (R8). Rejected: checking every return.
- D4: Reported `OUTDATED` checks are skipped (R9). Rejected: not skipping them.
- D5: A faulty check holds nobody (R10). Rejected: a broken check holding the agent, which may not correct the check.
- D6: There is no switch for the hook in `viber.yml`. Rejected: a new key `build.checks-hook`.
- D7: The checks run at the end of the agent's work, not on every `Edit` or `Write`: mid-change and in the red phase of TDD a file breaks checks for a moment, which gives false alarms.
- D8: One rule file per check, for every check, its line without a reason because the check shows its `why` on a violation (R13). Rejected: checks with the same `files` sharing one file, because a script checks the match less easily; a line only for checks made from rules.
- D9: Rule files of checks stay outside the size limits (R22): there may be very many checks, and the harness injects only the rules matching the files read, so the sum is no cost of one session.
- D10: The final run of all checks stays. Rejected: removing it, because an agent may ignore the hook's message and the hook sees no change made through Bash.
- D11: The planner and the check contract stay as they are. Rejected: a list of checks for the planner and an optional `rule` field in the check, needless once the rule stays in the context. [agent]
- D12: The content of the hold message and its single instruction are as in R5 and R6.
- D13: A hold message too long for the cap is shortened and points to a file with the full list (R23). Rejected: the shortened list without a file.

## Contracts

The rule file of the check `<id>`, `.claude/rules/viber/check-<id>.md` in the host project:

```
---
paths: <equal to the check's `files`>
---
<one line: the order alone>
```

The answer of a `SubagentStop` hook that holds a subagent's return and hands it the reason in the same context (probed):

```json
{"decision":"block","reason":"..."}
```

Its input carries (probed):

- `session_id`, `cwd`, `agent_id`, `agent_type`, `agent_transcript_path`
- `stop_hook_active`: false at the first ending, true at the one after a block
- `last_assistant_message`: the text of the return, e.g. `STATUS: DONE`

The `PostToolUse` input carries `agent_id` and `agent_type` when a subagent writes (probed).

The report line of an outdated check: `OUTDATED | <check id> | <reason>`.

## Constraints

- The harness caps hook output strings at 10000 characters (official docs): a longer one goes to a file and the model sees only a preview.
- Measured with synthetic checks: loading 1000 simple checks and running them on 20 files took 0.22 s.
- `.ts` runs directly on Node 22.18+ without a build: `.ts` import extensions, erasable syntax only. Bash targets 3.2.
- Paths from outside are compared as text with `/`: every `\` turns to `/`, absolute is `/` or `^[A-Za-z]:`.
- The runner and the checks import no plugin file: a host's CI has no plugin.
- Labels, line formats and rule texts change in every place the plugin's own lists of linked places name; the README describes the behaviour for users.
- Assumed, not verified, not binding: the `agent_type` of the coders reads `viber:task-coder` and `viber:simple-coder`; the probe covered a built-in agent only.
- Assumed, not verified, not binding: the harness injects a rule with `paths:` when an agent reads a matching file, in subagents too.

## Tests

Unit tests at the existing script seams: the hook scripts, the checks library, the `/viber:rules` run, the closing of a Full build and the writers of a Simple build. One file runs with `node --test <file>` from the repository root. No test covers the hook declarations or the shell wrappers of hooks today.

## Code

- `viber/hooks/hooks.json` | declares the plugin's hooks, its `description` describes each: PreToolUse on ExitPlanMode, PostToolUse on `Edit|Write|NotebookEdit`, SessionStart; no SubagentStop hook | R1, R2, R5
- `viber/hooks/scripts/lib/write-record.ts` | appends each written path to `.temp/viber/records/<session id>`, only while a build holds that record open | R1
- `viber/scripts/lib/session-record.ts` | the session record a build holds open | R1
- `viber/CLAUDE.md` | Session record: the append must stay synchronous; Host checks: the runner and the checks import no plugin file | R1, R2
- `viber/skills/setup/templates/run.test.mts` | the runner, `.claude/checks/run.test.mts` in the host project: matches with `posix.matchesGlob` (`newViolations`), lists files with `git ls-files --cached --others --exclude-standard`, skips what is no regular file (`readOnce`), reports a file when its violations outnumber `known`; no reusable export but its types, and importing it for values lists the files and registers and runs its tests | R2, R3, R4, R12
- `.claude/checks/<id>.mts` | a check of the host project | R2, R10, R13, R14
- `viber/skills/planner/scripts/lib/plan-order.ts` | `globRegex` gives other results than the runner's matching: names starting with a dot, braces, character classes | R3
- `viber/scripts/lib/checks.ts` | only runs the runner, copies and restores `.claude/checks/`; no plugin script loads a check or reads its fields | R2, R15, R16
- `build-state.ts` | `keepOutdated` keeps the `OUTDATED` lines in the build's state; `task-coder` writes them to its `notes:` file | R9
- `simple-report.ts` | `applyOutdated` keeps the `OUTDATED` lines in the build's state; `simple-coder` writes them to its `report:` file, or into its return without `report:` (Direct), where nothing is on disk before `done` and the ids travel on the `outdated:` line of the coder's prompt | R9
- `viber/agents/check-writer.md` | limits the writer to `.claude/checks/` and its note, and its `FILES:` line to files of `.claude/checks/` | R14
- `viber/skills/spec-implementor/scripts/lib/build-close.ts` | `checksEvent` accepts, undoes and commits the writer's files | R14, R15, R16, R17
- `viber/skills/simple-implementor/scripts/lib/simple-run.ts` | `checksEvent` accepts, undoes and commits the writer's files | R14, R15, R16, R17
- `viber/skills/rules/scripts/lib/rules-run.ts` | `prove` accepts, undoes and commits the writer's files; `cuts` cuts covered text through `CUT:` lines; `prepare` deletes dead rules and, on `rewrite`, the assigned ones, and counts every `.md` of `.claude/rules/viber/` toward `DIR_LIMIT` (20000) | R14, R15, R16, R18, R19, R20, R22
- `viber/agents/rules-editor.md` | the `## Cut` section cuts covered text | R18, R21
- `viber/skills/spec-implementor/scripts/lib/build-growth.ts` | `RULES_LIMIT` (200), the growth limit of a build | R22
- `viber/skills/implementor/SKILL.md` | Finish, step 2: Direct runs all checks before the commit | R10
- `viber/skills/setup/templates/viber.yml` | `build.checks: false` turns off only the writing of checks, never their running | R19
- `.claude/rules/viber/windows-paths.md` | the rule on comparing paths from outside as text | R1, R2
- `viber/CLAUDE.memory.md` | lists the places where labels, line formats and rule texts change together | R13, R14, R18
- `viber/CLAUDE.build.md` | lists the places where labels, line formats and rule texts change together | R6, R14
- `viber/CLAUDE.simple.md` | lists the places where labels, line formats and rule texts change together | R6, R14
- `tests/hooks/scripts/lib/` | tests of the hook scripts | R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, R23
- `tests/scripts/lib/checks.test.ts` | tests of the checks library | R15, R16
- `tests/skills/rules/scripts/lib/rules-run.test.ts` | tests of the `/viber:rules` run | R14, R15, R16, R18, R19, R20, R22
- `tests/skills/spec-implementor/scripts/lib/build-close.test.ts` | tests of the closing of a Full build | R14, R15, R16, R17
- `tests/skills/simple-implementor/scripts/lib/simple-writers.test.ts` | tests of the writers of a Simple build | R14, R15, R16, R17
