# Outcome: Run checks when a coder finishes, one rule file per check

## Tasks

- T1 - Record the files each agent writes: done 0c4087c
- T2 - Hold a coder whose files violate a check: done bcec87e
- T3 - Skip checks already reported as outdated: done
- T4 - Pass over faulty checks and stop after 30 s: todo
- T5 - Fit the hold message in the hook output cap: todo
- T6 - Keep check rule files out of the limits of /viber:rules: todo
- T7 - Keep check rule files out of the rules step of a build: todo
- T8 - Pair each check with its rule file in /viber:rules: todo
- T9 - Add missing rule files on /viber:rules update: todo
- T10 - Pair each check with its rule file in a Full build: todo
- T11 - Pair each check with its rule file in a Simple build: todo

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
