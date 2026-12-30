# Outcome: Review of the short plan before approval

## Summary

Delivered: a user of the short plan now gets one review of the plan before approval. `simple-plan` dispatches the new agent `viber:simple-reviewer` once, for runs from `intent` and from `fixer` alike (R1-R3). The agent judges the plan against the code, reports only the six kinds of problem, and returns `VERDICT` and `REVIEW:` lines (R4-R10). On `PASS` the skill calls `ExitPlanMode` at once (R11). On `FAIL` it reads the review, fixes the plan from proven facts and layout changes, then calls `ExitPlanMode` with no second review (R12, R13). Unfixed problems and a missing verdict each get one line beside `ExitPlanMode`, and the skill never asks or stops (R14-R16). The skill's `allowed-tools` and its read-and-dispatch exceptions are updated (R17, R18). The root `CLAUDE.md` Simple flow names the review and its exception (R19). Tests PASS, 4 of 4 tasks done.
Not delivered: none
Spec drift: none
Next: nothing. One minor finding from the final review stands: `docs/adr/20261201110644-session-fixes-reviewed-plan.md:5` calls `simple-reviewer` "read-only", but `viber/agents/simple-reviewer.md` gives it `Write` to write the report (it never edits the plan).

## Tasks

- T1 - Add the simple-reviewer agent that judges a short plan: done 2caf311
- T2 - Review the short plan once before ExitPlanMode: done e8a2097
- T3 - Fix the short plan from a failed review: done 5f53307
- T4 - Exit with one line when the plan review gives no verdict: done 4f08ee6

## Notes

### Close

- final review | Minor | docs/adr/20261201110644-session-fixes-reviewed-plan.md:5 | Calls the agent "a read-only `simple-reviewer` agent", but viber/agents/simple-reviewer.md:4 gives it `tools: Read, Grep, Glob, Write` and line 32 has it write the report. It never edits the plan, but it is not read-only.
