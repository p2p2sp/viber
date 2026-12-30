# Outcome: 2026-12-01-17-06-24_an-r-with-a

## Summary

Delivered: all four stages are done. The spec marker is now `[REMOVES - reason: ...]`, and the mapper, writer and reviewer read a `[REMOVES]` or `[CHANGED]` R as work a task must deliver (stage 1). No task changes git state, and an R that only says the build or the full suite is green needs no DoD clause (stage 2). A review finding carries one fix, or `Fix: OPEN: <question>` (stage 3). A code-map entry the spec puts out of scope leaves the plan without a task, and a new test pins that `checkMap` skips a `#` line (stage 4).
Not delivered: none
Spec drift: "Left out, unchanged: `viber/skills/planner/SKILL.md`" and "every file under `viber/skills/planner/scripts/`" - the build changed `SKILL.md`, `plan.ts`, `lib/plan-check.ts` and `lib/plan-parse.ts`. "the writer puts `#` in front of that line of the code map" and "the writer leaves the `OPEN:` line" in plan mode - the build instead drops the entry with a draft line `Dropped: <path> | <item>` that `checkMap` skips and `land` leaves out, with no question. "with no earlier report handed to the reviewer" - the planner now hands every answer so far to each later review as `answers:` lines, which bind like spec lines (the reviewer's OPEN answer keeps the finding's T<n> or R<n>). Also changed beyond the spec: `viber/agents/task-coder.md` and `viber/agents/task-reviewer.md` now state the read-only git clause and the build-or-suite R case.
Next: nothing

## Stages

- T1 - An R with a change or removal marker is read as work by the mapper, the writer and the reviewer: done
- T2 - No task changes git state, and a build-and-suite-green requirement needs no DoD clause: done
- T3 - A review finding carries one fix that passes the reviewer's and the script's rules, or an OPEN question: done
- T4 - A code-map entry the spec puts out of scope leaves the plan through an OPEN line and a commented map line: done
