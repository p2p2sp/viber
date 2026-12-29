# Outcome: Run checks when a coder finishes, one rule file per check

## Summary

Delivered: all 11 tasks are done and the tests pass.
- R1-R9: when `task-coder` or `simple-coder` ends with `DONE`, the matching checks run on the files it wrote with `Edit`, `Write` or `NotebookEdit`. A new violation holds it once, with one instruction. `BLOCKED` returns and checks already reported as `OUTDATED` in the build pass.
- R10-R12, R23: faulty checks are skipped, the hook lets the coder pass on its own error or after 30 s, it does nothing without the check runner, and a long message is shortened and points to the full list.
- R13-R19: each check that viber writes or changes comes with its rule file. The pair is verified, undone and committed together, `/viber:rules` cuts covered text only once the pair stands, and `/viber:rules update` adds missing rule files.
- R20-R22: `/viber:rules` and the rules step of a build do not delete, commit or count the rule files of checks.

Not delivered: none

Spec drift:
- "Files an agent writes are recorded separately per agent, for each writing tool." (R1): the per-agent record is written only for the two coders, and only in a project with the check runner.
- "On a violation the coder's return is held" (R5): a coder is not held for violations over `known` unless their number grew compared with the file's text at HEAD.
- "A faulty check is skipped, the other checks still run" (R10): a check that blocks the thread uses up the 30 s and the coder passes.
- "A script verifies each pair of check and rule file, and a mismatch sends the writer back the same way a red run does." (R15): only the pairs the writer settled or the run is about are verified; an older mismatch in another pair sends nobody back.
- "The commit of a build holds both files of the pair." (R17): when one file of a pair is the user's from before the build, neither file is committed.
- "`/viber:rules update` adds the rule file to existing checks that lack it" (R19): a check that does not load gets no rule file and is named under `Checks left with no rule file`.

Next:
- No task is held, skipped or `unreviewed`, no test fails and there is no conflict.
- Review the final-review fixes (the four `important` findings under Close, `fixed, not reviewed again`).
- Minor, left standing: `viber/CLAUDE.build.md:22` (and `viber/CLAUDE.simple.md:12`) do not name `reportedChecks` as a reader of the `OUTDATED` line.
- Minor, left standing: the SubagentStop `description` in `viber/hooks/hooks.json` omits the skipped `OUTDATED` checks and the full-list file.
- Nit, not fixed: a coder can change or delete the rule file of a check and the build commits it (`viber/scripts/lib/checks.ts:262`).
- Nit, not fixed: a user's topic rule named `check-*.md`, or a rule file left behind by a deleted check, is silently frozen (`viber/scripts/lib/checks.ts:31`).
- Nit, not fixed: agent records and `.temp/viber/check-violations/` are never removed (`viber/scripts/lib/session-record.ts:67`).
- Nit, not fixed: the note at `viber/CLAUDE.md:34` names `check-gate.sh` instead of `scripts/lib/checks.ts`.

## Tasks

- T1 - Record the files each agent writes: done 0c4087c
- T2 - Hold a coder whose files violate a check: done bcec87e
- T3 - Skip checks already reported as outdated: done 4898b26
- T4 - Pass over faulty checks and stop after 30 s: done 4d1a42f
- T5 - Fit the hold message in the hook output cap: done 799ee82
- T6 - Keep check rule files out of the limits of /viber:rules: done e9a36c2
- T7 - Keep check rule files out of the rules step of a build: done 0a8173f
- T8 - Pair each check with its rule file in /viber:rules: done 0a15fe1
- T9 - Add missing rule files on /viber:rules update: done 7ac00e6
- T10 - Pair each check with its rule file in a Full build: done 79ffc7b
- T11 - Pair each check with its rule file in a Simple build: done 16530fc

## Notes

### T1

- decision | where the per-agent record lives | <root>/.temp/viber/agent-records/<session id>/<agent id>, one absolute path a line; outside records/ so no session id can collide with it
- review | sent | a ## Contracts section

### T2

- decision | how a return counts as DONE | the last `STATUS:` line of `last_assistant_message` decides; a return with no such line passes
- decision | where the OUTDATED line of a held coder goes | the instruction names the line's format and points to the coder's own rule, since the two coders report in different places
- review | sent | a ## Contracts section

### T3

- decision | how the hook finds the build of the ending coder | the first user message of `agent_transcript_path` is its prompt; the state file is `state.json` one directory above that of the `notes:` or `report:` file
- decision | an `OUTDATED` line only in the return of a Full or Simple coder | no report, the coder is held: the build scripts read the file alone, so the line would be lost
- review | sent | a ## Contracts section

### T4

- decision | what `agrees` means for the hook's `timeout` | both are 30 s: `LIMIT_MS` in check-gate.ts, counted from the start of the process, and `timeout` 30 in hooks.json, already there; whichever fires first, the agent passes
- decision | a check whose `bad` or `good` examples prove it wrong | not skipped: its fields are sound, and the hook does not run the examples, only the runner does
- review | Critical by kind | DoD 1, Test 1
- review | sent | an earlier review found a Critical

### T5

- decision | what the cap of 10000 characters is measured on | the whole JSON line the hook prints, escapes and line break included, so the reason inside it is always below the cap too
- decision | which violations are shown when not all fit | in the order of the list, one that does not fit is left out and later ones that do are shown
- decision | the full list cannot be written | the coder is held all the same and the message says the list could not be saved, without a path
- review | sent | a ## Contracts section

### T6

- decision | what makes a viber rule the rule file of a check | its name alone, `.claude/rules/viber/check-<id>.md` (`isCheckRule` in checks.ts), so one left behind by a removed check counts too
- decision | a user rule named `check-*.md` picked for adoption | refused like a taken file name (exit 2, nothing changed): once moved it would pass for the rule file of a check
- review | sent | a ## Contracts section

### T7

- decision | what becomes of a rule file of a check the rules-writer changed against its rules | it stays in the tree, uncommitted: never measured, listed as `W`, restored or removed by the rules step, and noted when `FILES:` of an `UPDATED` within the limit names it
- review | sent | a ## Contracts section

### T8

- decision | what "equal" means for `paths:` and `files` | the same globs in any order, a brace group compared by what it expands to
- decision | how the script knows which checks the run is about | those whose check or rule file differs from the copy, plus the ids of the `added:`, `corrected:`, `removed:` lines (a check may be corrected in a data file alone) and of the `covers:` lines of candidates
- decision | a mismatch beside a red runner | the log of the red run names it too, since the writer is sent back only once for both
- review | sent | a ## Contracts section

### T9

- decision | the brief line naming a check with no rule file | `no rule file: <id>`, one a check
- decision | what the writer notes for an added rule file, since its note may hold no other line | `rule file: <id>`, shown in the section Checks of the report
- review | sent | a ## Contracts section

### T10

- decision | which pairs are verified in a build | only those of the checks the writer settled (ruled corrected or removed, or written for a recurring class): every other change of it goes back before the run, so no baseline of old mismatches is kept
- decision | a pair of which one file is the user's from before the build | neither file is committed, the other one noted `not committed, the other file of its pair is the user's before the run`
- review | sent | a ## Contracts section

### T11

- decision | which pairs are verified, and a pair with one file of the user's from before the run | as in the Full build (T10): only the pairs the writer settled are verified; a pair with one file of `before` is not committed, its other file noted
- review | sent | a ## Contracts section

### Close

- final review | Minor | viber/CLAUDE.build.md:22 | The linked places of the `OUTDATED` line (also viber/CLAUDE.simple.md:12) do not name their new reader, `reportedChecks` of viber/hooks/scripts/lib/check-gate.ts: it reads the prompt labels `notes:`, `report:` and `outdated:`, the `OUTDATED` lines of those files and `outdated` of the state.json one directory above (`file.replace(/\/[^/]+\/[^/]+$/, "/state.json")`). A rename of a label or a move of these files made by the lists would silently stop the hook from skipping reported checks (R9).
- final review | Minor | viber/hooks/hooks.json:2 | The `description` of the SubagentStop hook says it holds a coder "while a file of their own record violates a check of .claude/checks/ beyond its known violations" and lists what passes, but not that a check this build already reported as OUTDATED is skipped, nor that a list too long for the message goes to .temp/viber/check-violations/, both done by viber/hooks/scripts/lib/check-gate.ts (`reportedChecks`, `listFile`).
- code review | not fixed, nit:
  - nit | viber/scripts/lib/checks.ts:262 | A coder can change or delete the rule file of a check and the build commits it. `isGuarded` and `restoreToHead` put only `.claude/checks/` back to HEAD, the rules step now ignores `check-<id>.md`, and a mismatch on a check the writer did not settle is not looked at, so nothing notices it. Fix: let `isGuarded` cover `isCheckRule` paths too and add `.claude/rules/viber` to the `git.dirty` call, with the same exemption for files the plan names.
  - nit | viber/scripts/lib/checks.ts:31 | A topic rule that already has a name like `.claude/rules/viber/check-output.md` is silently frozen after the upgrade: `isCheckRule` goes by the name alone, so `/viber:rules` and the rules step of a build no longer verify, shorten, count or delete it, and no report names it. The same holds for the rule file left behind when a user deletes a check by hand. Fix: list in the report each `check-<id>.md` that has no `.claude/checks/<id>.mts`.
  - nit | viber/scripts/lib/session-record.ts:67 | The agent records are never removed. `closeRecord` deletes only the session's record, so `.temp/viber/agent-records/` gains one file per writing subagent for good, and `.temp/viber/check-violations/` grows the same way. Fix: remove old session directories, e.g. when a build opens its record or on SessionStart.
  - nit | viber/CLAUDE.md:34 | The new note names the wrong file: it says `check-gate.sh` repeats the rules of the runner, but that script only starts node. The repeated rules (globs, skipped files, `known`) stand in `scripts/lib/checks.ts`. Fix: write "`scripts/lib/checks.ts` repeats rules of the runner for `check-gate.ts`".
- code review | fixed, not reviewed again:
  - important | viber/hooks/scripts/lib/write-record.ts:53 | Every subagent that writes a file now creates `.temp/viber/agent-records/<session>/<agent>` in any git repository, also one where viber was never set up. Before, the hook wrote nothing outside an open build. Only `/viber:setup` adds `.temp/` to `.gitignore`, so elsewhere untracked files with absolute local paths show up in `git status` and enter a `git add -A`. Fix: write the agent record only when it can be used, e.g. when `.claude/checks/run.test.mts` exists under the root (the gate reads it only then) and the `agent_type` is a coder.
  - important | viber/skills/rules/scripts/lib/rules-run.ts:426 | `/viber:rules update` can never add the missing rule files while any check of the repository is already red. `prove` accepts the work only on a fully green runner, and `turn` now sends the check-writer for `no rule file:` checks alone, whose checks it must not change and whose old failure it must not touch.
    Trigger: one unrelated check red before the run, or one check with no rule file that does not load. The writer is sent twice, then `restoreChecks` deletes every rule file it added, and the checks made from candidates of the same run with them.
    Fix: record the checks red before the writer in `brief` and excuse them in `prove`, as `step.failing` with `isProven` does in both `checksEvent` functions; for a run with unpaired checks only, judge the mismatches alone.
  - important | viber/hooks/scripts/lib/check-gate.ts:42 | A coder is held for violations that stood in a file before it touched it, and is told only to fix the code or report the check as `OUTDATED`. This happens when a file it edits already held more violations than `known` (a check red on the base branch). Neither answer is right: the coder rules say an old failure is not repaired and a check is outdated only when the order breaks it, so the coder changes code outside its task or files a false report the check-writer then acts on.
    Fix: compare with the violations of the file's text at HEAD and hold only when the number grew, or add a third way out to `HOLD_INSTRUCTION`: leave a violation that stood before the change and finish.
  - important | viber/agents/task-coder.md:65 | A check that a plan orders is committed without its rule file, or with one that no longer matches. The coder may write a check that `Files` names (in `simple-coder.md:36` one the plan names), but neither prompt mentions `.claude/rules/viber/check-<id>.md`, and `checksEvent` verifies only the pairs the check-writer settled. This breaks the promise of the README and the ADR that every check has its rule file and that a build keeps the pair together.
    Fix: tell both coders to add, correct or remove the rule file with a check they are ordered to change, in the shape of `## Rule file` of `check-writer.md`, and run `mismatches` on the checks the build changed.
- decision | how a coder is spared violations that stood before its change | the gate compares with the file's text at HEAD and holds only when the number grew; a third way out in the message would break R6 and D12. A violation uncommitted before the run still counts as new
- decision | a check with no rule file that does not load, on /viber:rules update | it is not briefed, no pair of it can be verified, and the report names it under `Checks left with no rule file`
- decision | which red checks `prove` excuses | those red before the writer, bar one it changed, named in its note or named as covering a candidate: a rule text is never cut for a red check
- decision | who runs `mismatches` on a check a coder was ordered to change | the coder itself, by the new viber/scripts/check-pairs.sh, so all three flows are covered and it repairs the pair before it returns
