# Outcome: Findings log in Full and Simple builds

Phases: docs/specs/2026/2026-12-31-20-34-37_findings-memory-resume/phases.md

## Tasks

- T1 - Builds create no new checks and keep no findings registry: done 1080217
- T2 - Full builds no longer save memory and rules: done 16f52b2
- T3 - Simple builds no longer save memory and rules: done 14e3b75
- T4 - Let /viber:rules create checks whatever build.checks says: done 79fba92
- T5 - Bring viber.yml to schema 8 with build.memory: done
- T6 - Remove the findings registry of users in /viber:setup: todo
- T7 - Keep the log candidates of a Full build in its state: coder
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

### T2

- decision | what the return of an old memory or rules writer does, a stop or a loss included | every word is ignored: no note, no problem, no second dispatch, its files stay in the tree
- decision | an old state awaiting the rules writer has no check-writer sent yet | it is sent once the QA writer is back, in the step `checks`, not beside it
- decision | README, diagram, SKILL.md, CLAUDE.checks.md and other descriptions still name the memory and rules writers | left to T3, whose Files and DoD.8 name them and under which they stay true of the Simple flow until then
- review | sent | a ## Contracts section

### T3

- decision | what the return of an old memory or rules writer does | as in the Full flow: every word alike, a loss or a stop included, no note, no second dispatch, its files stay in the tree and END names them
- decision | an old state whose closing commit was asked for with files of those writers | the commit asked for again, or made by another session, leaves them out, unless an extension reported them or the move of the finished changes corrected them
- decision | `stop rules` while an old state awaits `rules.<n>` | it stops nothing: `KEPT` in stop.ts holds the prefix
- decision | build-growth.ts holds nothing on growth any more | kept under its name with `qaPaths` alone, as Files names it to change and not to delete
- decision | viber/agents/memory-writer.md and its lines in full-implementor/CLAUDE.md describe a writer no build sends now, the subject `MEMORY` too | left to T9, whose Files name that agent and step-subjects.ts; the comments of the viber.yml template (R57.3) to T5
- review | sent | a ## Contracts section

### T4

- review | sent | a ## Contracts section

### T5

- decision | the blank lines around a removed build.rules | they stay, as every byte beside the key and its comment does; the removal of `directories:` still closes its gap as before
- decision | tests/skills/setup/scripts/checks-install.test.ts asserts schema 7 after a migration and no task names it here | its two literals now say 8 (R57.5); not run, as it is outside Verify
- decision | tests outside Files that write `build.rules` (build-close, simple-writers, build-list) | left: they give it as a leftover key that changes nothing, none asserts it as a setting
- review | sent | a ## Contracts section

### Close

- task reviews | not fixed:
  - Minor | viber/skills/full-implementor/scripts/lib/build-close.ts:131 | Leftover | the parameter `written` of `changes` is dead: the diff removed `sendLimited`, its only caller passing one (`changes(ctx, LIST[writer.name], earlier)`); every call left is `changes(ctx)`, `changes(ctx, LIST.qa)` or `changes(ctx, LIST.checks)`, yet line 136 still maps `W\t${path}` and the doc at line 129 says "Each path of `written`, the writes of an agent's earlier try outside `before`, follows as a `W` line" | drop the parameter, the `W` mapping and that sentence of the doc
  - Minor | viber/skills/full-implementor/scripts/lib/build-state.ts:444 | Docs | the doc of `endLeftLines` says "`half`: the half-done files of a run that ends unfinished", but the diff's `end` now passes them for a completed run too: `close.end.push(...endLeftLines(ctx, Object.values(close.half ?? {}).flat()))` (build-close.ts:418) | say that `half` also holds, for a completed run, the files a memory or rules writer of an earlier version left
