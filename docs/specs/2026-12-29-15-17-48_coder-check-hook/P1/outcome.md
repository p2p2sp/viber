# Outcome: Run checks when a coder finishes, one rule file per check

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
- T11 - Pair each check with its rule file in a Simple build: done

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
