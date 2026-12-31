# Outcome: Findings log in Full and Simple builds

Phases: docs/specs/2026/2026-12-31-20-34-37_findings-memory-resume/phases.md

## Tasks

- T1 - Builds create no new checks and keep no findings registry: done
- T2 - Full builds no longer save memory and rules: todo
- T3 - Simple builds no longer save memory and rules: todo
- T4 - Let /viber:rules create checks whatever build.checks says: todo
- T5 - Bring viber.yml to schema 8 with build.memory: todo
- T6 - Remove the findings registry of users in /viber:setup: todo
- T7 - Keep the log candidates of a Full build in its state: todo
- T8 - Keep the log candidates of a Simple build in its state: todo
- T9 - Turn log candidates into a valid log file: todo
- T10 - Write the findings log at the end of a Full build: todo
- T11 - Report instructions and missed findings of a Full build: todo
- T12 - Write the findings log at the end of a Simple build: todo
- T13 - Report open findings and instructions of a Simple build: todo
- T14 - Prove the setup migration on a real project: todo
- T15 - Prove the log of a Full build in a real repository: todo
- T16 - Prove the log of a Simple build in a real repository: todo

## Notes

### T1

- decision | a check-writer of an earlier version broken off by an interruption, with no report left to rule on | the step `checks` judges it as a return with no report: what it wrote goes back to the copy, none is sent
- review | sent | a ## Contracts section
