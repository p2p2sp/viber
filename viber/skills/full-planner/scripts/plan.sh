#!/usr/bin/env bash
#
# plan.sh - names the work files of a plan, checks a plan draft, lands it as
# the plan, orders its tasks and lists the decision records staged for it: the
# wrapper that runs plan.ts beside it.
#
# Every rule and every stdout line live in plan.ts and lib/, never here, so the
# full-planner skill and the plan gate keep this call line.
#
# Contract:
#   argv   : handed to plan.ts as given; its header defines the call forms.
#   cwd    : any directory inside the host project.
#   env    : PATH must resolve `node` (22.18 or newer, which runs a .ts file).
#   file   : plan.ts beside it and lib/ beside it.
#   writes : what plan.ts writes: the run of `start` and `next`
#            (<work>/planner.json, <work>/prompts/); the plan file of `land`; `sizes`
#            copies of the draft and the phases file, `split` the draft and
#            the code map in place; `paths` removes the
#            draft and the staged decision records of the run, `head` those
#            records; `drop` removes the named files of <adr dir>.
#   stdout : what plan.ts prints.
#   stderr : what plan.ts prints when the exit is 2.
#   exit   : that of plan.ts: 0, 1 or 2. 127 with no `node` on PATH.
#
set -u

exec node "${0%[/\\]*}/plan.ts" "$@"
