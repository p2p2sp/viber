Shared facts:
- `intent.md` is the former `understanding.md`: plain text for a person, in the conversation's language.
- The plan is the technical record for the agents, always in English.
- The Simple flow stays.
- README, `docs/viber-flow.svg`, the plugin's `CLAUDE*.md` files, the script headers, the extension template and the tests change together with the code.

### P1 - Plan straight from intent.md (built)
- `understanding.md` is named `intent.md` in all three flows, its content and form unchanged, the same text in the issue comment.
- Decisions of the planning are appended to it as plain sentences.
- In the Full flow the intent skill writes `phases.md` after the confirmation, the phase of gaps too.
- The planner reads `intent.md`; the skill `spec`, the agents `spec-writer` and `spec-reviewer` and the spec approval are removed.
- `plan-writer` writes requirements and technical sections first, the tasks after the mapping.
- The plan holds every technical section of the former spec and a new section `Assumed`.
- `plan-reviewer` compares the plan with `intent.md`.
- Planning answers change the plan and are appended to `intent.md`.
- `plan-writer` and the script split a change too large.
- Task files are cut from the plan alone, a contract only into the tasks it concerns.
- `final-reviewer` checks that a test of a skipped task proves its `DoD` clause.
- The closing agents read the plan, and `plan.md` stays beside `intent.md`.
- Old builds and approved plans with a `Spec:` line can be finished.
- The intent skill offers "Plan -> Build", "Short plan -> Build", "Build now" and "Prototype"; the fixer goes only to Simple.
- Rejected: numbered points in `intent.md`, less readable in the issue.
- Rejected: one planning step with no requirements before the mapping, no script could check the map's coverage.
- Rejected: deleting the plan after the build; refusing builds of an older version.
- Left out: removing or simplifying Simple; shortening the plan review loop.

### P2 - Supplementary phase from unresolved problems (built)
- A build fixes only the `Critical` findings of `final-reviewer` and the `important` ones of `code-review`, in Full and in Simple; Simple has only `code-review`.
- `Minor`, `pre_existing` and `nit` findings are not fixed and create no phase; they stay in `outcome.md` only.
- When problems are left after a build, the script itself appends a supplementary phase at the end of `phases.md` and commits it at the close, creating the file when there is none.
- Into the phase go: `Critical` and `important` findings that could not be fixed; tests still failing after the repairs and not judged an old failure; steps the user stopped; tasks committed `unreviewed` (Full only); conflict files.
- Never into it: coders' decisions, findings disproved with proof, old test failures, spec drift.
- A supplementary phase already there and not built: later builds append to it. The build of the supplementary phase itself follows the same rules.
- The closing message gives the ready `/viber:intent <outcome>`. The entries are settled, so the interview asks only what needs a decision. The user starts the build.
- Held tasks and unfinished stages work as today: their phase stays unbuilt and is repeated.
- "Build now" stays unchanged: it already fixes only `important` and creates no phases.
- Today: Full and Simple fix every `code-review` finding but `nit`, `pre_existing` too; `viber/skills/spec-implementor/scripts/lib/build-close.ts` proposes a next step after a finished build only for an unbuilt phase left in the phases file, `- tests |` lines and stopped steps.
- Rejected: building the supplementary phase at once, it would change code by a plan nobody approved.
- Rejected: fixing or putting off `Minor`, `pre_existing` and `nit`, a review always finds something.
- Rejected: fixing `Critical` alone, `code-review` has no such level and its real bugs would stay in the code.
