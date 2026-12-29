---
name: planner
description: Run only by the intent skill.
allowed-tools: Agent, SendMessage, AskUserQuestion, EnterPlanMode, ExitPlanMode, Bash(${CLAUDE_SKILL_DIR}/scripts/plan.sh:*), Bash(${CLAUDE_PLUGIN_ROOT}/skills/intent/scripts/understanding.sh:*)
---

# planner

Turn the confirmed interview at `$ARGUMENTS`, the `intent.md` of a phase, into a checked, reviewed plan. Agents write the requirements, map the code, write the tasks and review the plan; `plan.sh` checks and lands it. Never read a map, the draft, the plan or a review yourself, and never write plan text.

- `<intent>` is the path `$ARGUMENTS`. `plan.sh` below is `"${CLAUDE_SKILL_DIR}/scripts/plan.sh"`: run each call as that one line, every argument double-quoted, nothing chained.
- `<draft>` is the path of the writer's last `DRAFT:` line (before the first one, the `draft:` path of `paths`), `<code-map>` and `<tests-map>` those of each mapper's last `MAP:` line: in plan mode an agent writes to a file of its own.
- The writer's head lines: `intent: <intent>`, `phases: <the phases: path>`, `template: ${CLAUDE_SKILL_DIR}/references/plan-template.md`, `draft: <draft>`. Its task lines: the head lines plus `code-map: <code-map>` and `tests-map: <tests-map>`. With the head lines it writes the requirements and the technical sections and cuts any tasks, with the task lines the tasks.
- The code mapper is `viber:plan-mapper` with `draft: <draft>`, `lens: ${CLAUDE_SKILL_DIR}/references/lens-code.md` and `map: <code-map>`; the tests mapper the same agent with `draft: <draft>`, `lens: ${CLAUDE_SKILL_DIR}/references/lens-tests.md` and `map: <tests-map>`. The first maps go to the `code-map:` and `tests-map:` paths of `paths`. Each returns `MAP: <path>`.
- Every dispatch is a new `Agent` call on an empty context, never a `SendMessage` to an earlier agent, bar a writer round.
- A writer round is a `viber:plan-writer` dispatch that repeats the lines of the one before it and adds `fix:`, `answers:` or `review:`. Send it to the last writer through `SendMessage` (`to`: the agent id its `Agent` call returned; a deferred tool is loaded with `ToolSearch` first), holding only the added lines. Its `DRAFT:` line arrives as that agent's next result: wait for it. A new `Agent` call with all the lines instead:
  - for the first dispatch of the Requirements and of the Tasks step, and when head lines follow task lines or the other way round;
  - after two messages to that writer;
  - after a `viber:plan-mapper` dispatch, `plan.sh split` or `EnterPlanMode` since its last return;
  - when the message fails or its result holds no `DRAFT:` line.
- A `REWORDED: <ids>` line below the writer's `DRAFT:` line, once a code map exists: before the step goes on, dispatch the code mapper plus `reworded: <ids>`, then step 1 of Check the maps. The Conflict step hands those ids over itself; in the Split step ignore the line.
- A dispatch that fails or returns without its line (`MAP:`, `ADR:`, `DRAFT:`, `VERDICT:`): dispatch it once more with the same lines, asking the user nothing. A second one: name the agent to the user and stop.

## Decisions of the user

After each decision below and before the next dispatch, run `"${CLAUDE_PLUGIN_ROOT}/skills/intent/scripts/understanding.sh" add "<intent>" "<decision>" "<issue>" ...`: `<decision>` one self-contained sentence in the conversation's language, each `"` and backtick in it written as `'`, a `\` put before each `$` and `\`, then each issue the change resolves, none with none. An `ERROR` line: tell the user in one line and go on, never retry.

- An answer to the Conflict question other than "Keep the requirement".
- An answer of the user to an `OPEN:` line.
- A split: what was put off to which phase.
- A change the user asked for when rejecting the plan.

Such a decision after step 2 of Check the maps that changes the decision of a staged record: drop that record's group as that step does, before the next `check` or `land`.

`OPEN:` lines, wherever a call prints them: put each to the user, then a writer round with `answers:` and one line per answer, each `<the OPEN: text> -> <the answer>`.

- A gap asking how the code works today is never the user's: have `Explore` read it from the code (a file under a git-ignored directory is no part of the code), its finding is the answer. The code already does what the line asks for: say so in the answer and tell the user.
- An answer removing or changing what another answer or the interview relies on: ask the user what replaces it, that answer goes along.

## 1. Requirements

1. Run `plan.sh paths "<intent>"`, once in a run. Its `draft:`, `code-map:`, `tests-map:`, `review:` and `phases:` lines are the paths this run hands to its agents. A refusal: show it to the user and stop.
2. Dispatch `viber:plan-writer` with the head lines. It returns `DRAFT: <path>`.
3. Head check: run `plan.sh head "<draft>" "<intent>"` after every writer return on the head lines, until it prints `PASS`.
   - `OPEN:` lines: as above, with every `FIX:` line beside them as `fix:`.
   - `FIX:` lines: a writer round with `fix:` and those lines.
   - Fifth failed check in a row: show the user the lines and the draft path, and stop.

## 2. Map

Dispatch the code mapper and the tests mapper in one message. The head check printed an `adr:` line: `viber:adr` in that same message with `draft: <draft>`, `intent: <intent>`, `out: <the adr: path>` and `stamp: <the stamp: value>`. Then Check the maps.

### Check the maps

1. Run `plan.sh maps "<code-map>" "<tests-map>" "<draft>" "<intent>"`. `FIX:` lines: dispatch the code mapper plus `fix:` and those lines, then this step again; `FIX:` lines a third time: show them to the user and stop. `MET:` lines: tell the user the code already does those `R`, ask nothing. On `CONFLICT:` lines the Conflict step, then on `OVER:` lines the Size question with those lines.
2. Only when the last head check printed an `adr:` line and its records are not settled yet: run `plan.sh adr "<the adr: path>"`. Its `ADR:`, `also:` and `CHANGE:` lines are the groups; no group, no question. Ask the ADR question per group, up to 4 groups in one `AskUserQuestion` call, the rest in the next call.
   - "Save": the group stays staged.
   - Any other answer (a dismissed dialog, Other, no answer): the group is dropped. Once every answer is in, run `plan.sh drop "<the adr: path>" "<file>" ...` once, if any group was dropped: one file per dropped group, the `ADR:` line's file for an `ADR:` group (its `also:` rewrites go with it), the group's own file for a `CHANGE:` group. Ask nothing more, ignore its `DROPPED:` and `MISSING:` lines.
   - Then the Tasks step.

## Conflict

Ask the Conflict question once per `CONFLICT:` line, up to 4 in one `AskUserQuestion` call, the rest in the next call. A line answered "Keep the requirement" is settled: the requirement stands, never ask that line again. Every line settled: go on.

1. Dispatch `viber:plan-writer` with the head lines plus `fix:` and one line per other answer, `<the CONFLICT: line> -> <Follow the code, or the user's own text>`.
2. The head check, as in step 3 of Requirements.
3. Dispatch in one message the code mapper plus `reworded:` and the ids of the `R` those `CONFLICT:` lines and the `REWORDED:` lines of steps 1 and 2 name, the tests mapper, and on an `adr:` line `viber:adr`, as in Map. Then Check the maps and the Tasks step from its start, also when this step began in Tasks or Land: the ADR answers and the tasks written before it are void.

A `CONFLICT:` line on an `R` this step reworded twice: show the user the lines and stop.

## Split

On "Split the plan": part of the requirements moves to a later phase of the change's phases file, the rest is planned now, with no new interview or mapping of the code.

1. Run `plan.sh sizes "<code-map>" "<draft>" "<intent>"`.
2. Dispatch `viber:plan-writer` with the head lines, then `split:`, the `OVER:` or `LARGE:` lines and the lines of step 1.
3. Run `plan.sh split "<draft>" "<intent>" "<code-map>" "<tests-map>"`.
   - `FIX:` lines: the writer with the head lines plus `fix:` and those lines, then this step again.
   - `OVER:` lines: steps 1 to 3 once more. `OVER:` after that: show the user the lines and stop.
   - `PASS`: the head check, as in step 3 of Requirements.
   - Third writer fix in a row: show the user the lines and stop.
4. Tell the user in one line: the `NOW:` phase is planned now, each `LATER:` phase waits in the phases file. Each `WHOLE:` line too: no split brings that `R` under the limit, it is planned whole. Append the decision to `<intent>`, as Decisions of the user says: the first `LATER:` phase, by its title, holds what was put off.
5. Dispatch the tests mapper, on an `adr:` line of the head check `viber:adr` beside it, as in Map. Then step 2 of Check the maps and the Tasks step from its start.

## 3. Tasks

1. Dispatch `viber:plan-writer` with the task lines. It returns `DRAFT: <path>`.
2. Run `plan.sh check "<draft>" "<intent>" "<code-map>"` after every writer return, until it prints `PASS`.
   - `OPEN:` lines: as Decisions of the user says.
   - `FIX: map line <n>: '<path>' is not one repo-relative path` lines: dispatch the code mapper plus `fix:` and those lines, then step 1 of Check the maps, then this step again.
   - Other `FIX:` lines: a writer round with `fix:` and the script's output.
   - `UNMAPPED:` lines: first dispatch the code mapper plus `missing:` and those lines; then step 1 of Check the maps, then the writer as for `FIX:` lines.
   - Fifth failed check in a row: show the user the lines and the draft path, and stop.
   - A `LARGE:` line under `PASS`: ask the Size question with that line, once per run.

## 4. Land and review

Plan mode starts here at the latest; its own workflow does not apply: explore nothing, write no plan text.

1. Call `EnterPlanMode` unless plan mode is already on. Its notice names the plan file, `<plan>`.
2. Run `plan.sh land "<draft>" "<intent>" "<code-map>" "<plan>"`. It prints `LANDED: <plan>` and `changed: <value>`.
   - The conversation names a GitHub issue (`#123`, a number or an issue link, never a pull request): add it as a fifth argument, on every landing.
   - `FIX:`, `OPEN:` or `UNMAPPED:` lines: handle them as in step 2 of Tasks, then land again.
   - The harness refuses the call: ask the Refused question, never write the plan yourself.
3. Dispatch `viber:plan-reviewer` with `plan: <plan>`, `intent: <intent>`, `code-map: <code-map>` and `report: <the review: path>`; from the second review on add `changed: <value>`. Once an `OPEN:` line was answered in this run, add `answers:` and one line per answer so far, each `<the OPEN: text> -> <the answer>`. It returns `VERDICT: PASS` or `VERDICT: FAIL`, and `REVIEW: <path>`.
   - `PASS`: call `ExitPlanMode`.
   - `FAIL`, the first five of a run: a writer round with `review: <REVIEW path>`, land its draft, then review again.
   - A landing after a `FAIL` that prints `changed: none`: when an `OPEN:` line was answered since that review, review again with `changed: none`, the `answers:` lines and `last: <the REVIEW path of that review>`; a `FAIL` of this review asks the Failed question. With no answer since that review: ask the Failed question.
   - Sixth `FAIL`: ask the Failed question. Never call `ExitPlanMode` on a `FAIL`.
4. A hook guards `ExitPlanMode`: on a refusal do the step its reason names. The user rejects the plan and asks for a change: append it to `<intent>`, as Decisions of the user says, then a writer round with `fix:` and the user's words, land its draft, review with `changed:`, then call `ExitPlanMode` again.

## Questions

Each through one `AskUserQuestion` call, every field in the conversation's language.

```
Conflict (one per line)
header: "Conflict"
question: "The code contradicts what was settled: <the CONFLICT: line>. Which one holds?"
options:
  - label: "Follow the code"
    description: "Reword this requirement to what the code does"
  - label: "Keep the requirement"
    description: "Plan it as settled, the code changes to it"

Size
header: "Plan size"
question: "<the OVER: or LARGE: lines>. Split the plan, or plan it whole?"
options:
  - label: "Split the plan"
    description: "Move part of it to a later phase of this change, plan the rest now"
  - label: "Plan it whole"
    description: "Go on with one plan of this size"

ADR (one per group; a `?` field shows verbatim, no added text)
header: "ADR"
question: "<title>: <decision sentence>. Rejected option: <rejected>. Save this record?"
  - an ADR: group with `also:` lines adds one suffix: " Also changes docs/adr/<old1>: <kind1>; docs/adr/<old2>: <kind2>." (one line: " Also changes docs/adr/<old>: <kind>.")
  - a CHANGE: group: question: "Change to docs/adr/<old>: <kind> - <sentence>. Apply?"
options:
  - label: "Save"
    description: "The record lands in docs/adr/ when the build starts"
  - label: "Drop"
    description: "The record is removed, the plan is written without it"

Refused
header: "Plan"
question: "The harness refused to write the plan file: <the refusal>. Retry?"
options:
  - label: "Retry"
    description: "Run the same call again once it is allowed"
  - label: "Stop"
    description: "End here with no plan, the draft stays at <draft>"

Failed
header: "Review"
question: "The plan review still fails: <REVIEW path>. What next?"
options:
  - label: "Fix again"
    description: "One more fix by the writer, then one more review"
  - label: "Stop"
    description: "End here, the plan stays unapproved at <plan>"
```

- Stop: invoke nothing, end the turn.
- Split the plan: the Split step.
- Plan it whole: never ask the Size question again in this run, go on past every `OVER:` and `LARGE:` line.
- Fix again: do the `FAIL` step once more; a `FAIL` after it asks the Failed question again.
