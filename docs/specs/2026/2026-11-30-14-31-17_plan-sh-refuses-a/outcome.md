# Outcome: 2026-11-30-14-31-17_plan-sh-refuses-a

## Summary

Delivered: T1 (Bug A): `plan.sh` now refuses a `Files` entry holding `<` or `>` with one `FIX:` line telling the writer to drop it (the coder reports such a file in `FILES:`); `checkMap` skips a code-map entry with such a path; `plan-mapper`, `plan-writer`, the `plan.ts` header and `plan-template.md` state the rule. T2 (Bug B): `build.sh` reads the plan path from a `Plan: <path>` line in its first argument (one line or several, `\` turned to `/`), and a plain path works as before; the `build.ts` `Contract:` header states it.
Not delivered: the report's third point (a held task ends and archives the whole build), left out on purpose: it reverses "No user decides during a build" and needs its own change through `/viber:intent`.
Spec drift: none
Next: nothing

## Stages

- T1 - plan.sh refuses a Files entry holding '<' or '>', checkMap skips such a map entry, and the planner agents, plan.ts header and template say so: done
- T2 - build.sh reads the plan path from a 'Plan:' line of its first argument: done
