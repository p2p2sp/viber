---
name: planner
description: Run only by the spec skill.
allowed-tools: Agent, SendMessage, AskUserQuestion, EnterPlanMode, ExitPlanMode, Bash(${CLAUDE_SKILL_DIR}/scripts/plan.sh:*), Bash(${CLAUDE_PLUGIN_ROOT}/skills/spec/scripts/spec-check.sh:*), Bash(${CLAUDE_PLUGIN_ROOT}/skills/intent/scripts/understanding.sh:*)
---

# planner

Turn the spec at `$ARGUMENTS` into a checked, reviewed plan. Agents map the code, write the plan and review it; `plan.sh` checks and lands it. Never read the spec, a map, the draft, the plan or a review yourself, and never write plan text.

- `plan.sh` below is `"${CLAUDE_SKILL_DIR}/scripts/plan.sh"`: run each call as that one line, every argument double-quoted, nothing chained.
- Every dispatch is a new `Agent` call on an empty context, never a `SendMessage` to an earlier agent, bar a writer round.
- A writer round is a `viber:plan-writer` dispatch after step 1 of Draft, which is always a new `Agent` call. Send it to the last writer through `SendMessage` (`to`: the agent id its `Agent` call returned; a deferred tool is loaded with `ToolSearch` first), holding only the lines the step adds to the five (`fix:`, `answers:`, `review:`). Its `DRAFT:` line arrives as that agent's next result: wait for it. A new `Agent` call with all the lines instead:
  - after two messages to that writer;
  - after a `viber:plan-mapper` or `viber:spec-writer` dispatch, or `EnterPlanMode`, since its last return;
  - when the message fails or its result holds no `DRAFT:` line.
- `<draft>` is the path of the writer's last `DRAFT:` line, `<code-map>` and `<tests-map>` those of each mapper's last `MAP:` line: in plan mode an agent writes to a file of its own.
- A dispatch that fails or returns without its line (`MAP:`, `ADR:`, `DRAFT:`, `SPEC:`, `VERDICT:`): dispatch it once more with the same lines, asking the user nothing. A second one: name the agent to the user and stop.

## Understanding

Only when this change's interview printed an `Understanding: <path>` line. After each user decision below, run `"${CLAUDE_PLUGIN_ROOT}/skills/intent/scripts/understanding.sh" add "<path>" "<decision>" "<issue>" ...`: `<path>` that of the line, `<decision>` one self-contained sentence in the conversation's language, each `"` and backtick in it written as `'`, a `\` put before each `$` and `\`, then each issue the change resolves, none with none. An `ERROR` line: tell the user in one line and go on, never retry.

- An answer to the Conflict question other than "Keep the spec".
- An answer to an `OPEN:` line.
- A change the user asked for when rejecting the plan.

## 1. Map

1. Run `plan.sh paths "<spec>"`. Its `draft:`, `code-map:`, `tests-map:`, `review:` and `phases:` lines are the paths this run hands to its agents.
2. Dispatch `viber:plan-mapper` twice in one message: `spec: <spec>`, `lens: ${CLAUDE_SKILL_DIR}/references/lens-code.md`, `map: <the code-map: path>`, and `spec: <spec>`, `lens: ${CLAUDE_SKILL_DIR}/references/lens-tests.md`, `map: <the tests-map: path>`. Each returns `MAP: <path>`.
   - `paths` printed an `adr:` line: dispatch `viber:adr` in that same message with `spec: <spec>`, `out: <the adr: path>` and `stamp: <the stamp: value>`.
3. Run `plan.sh maps "<code-map>" "<tests-map>" "<spec>"`. `FIX:` lines: dispatch `viber:plan-mapper` with `spec: <spec>`, `lens: ${CLAUDE_SKILL_DIR}/references/lens-code.md`, `map: <code-map>`, plus `fix:` and those lines, then this step again; `FIX:` lines a third time: show them to the user and stop. `MET:` lines: tell the user the code already does those `R`, ask nothing. On `CONFLICT:` lines the Conflict step, then on `OVER:` lines the Size question with those lines.
4. Only when `paths` printed an `adr:` line and the run goes on: run `plan.sh adr "<the adr: path>"`. Its `ADR:`, `also:` and `CHANGE:` lines are the groups; no group, no question. Ask the ADR question per group, up to 4 groups in one `AskUserQuestion` call, the rest in the next call.
   - "Save": the group stays staged.
   - Any other answer (a dismissed dialog, Other, no answer): the group is dropped. Once every answer is in, run `plan.sh drop "<the adr: path>" "<file>" ...` once, if any group was dropped: one file per dropped group, the `ADR:` line's file for an `ADR:` group (its `also:` rewrites go with it), the group's own file for a `CHANGE:` group. Ask nothing more, ignore its `DROPPED:` and `MISSING:` lines.
   - Then the Draft step.

## Conflict

Ask the Conflict question once per `CONFLICT:` line, up to 4 in one `AskUserQuestion` call, the rest in the next call. A line answered "Keep the spec" is settled: the spec stands, never ask that line again. Every line settled: go on.

1. Dispatch `viber:spec-writer` with `spec: <spec>`, `fix:` and one line per other answer, `<the CONFLICT: line> -> <Follow the code, or the user's own text>`. It returns `SPEC: <path>`.
2. Run `"${CLAUDE_PLUGIN_ROOT}/skills/spec/scripts/spec-check.sh" "<spec>"`. Lines other than `PASS`: the writer with `spec: <spec>`, `fix:` and those lines, then this step again. Third writer fix in a row: show the user the lines and stop.
3. Run `plan.sh paths "<spec>"` again. Dispatch in one message `viber:plan-mapper` with `spec: <spec>`, `lens: ${CLAUDE_SKILL_DIR}/references/lens-code.md`, `map: <code-map>`, plus `respec:` and the ids of the `R` those lines name, and the tests mapper of step 2 of Map; on an `adr:` line `viber:adr` beside them. Then step 3 of Map again and on from there (step 4, then the Draft step), also when this step began in Draft or Land: the ADR answers and a draft written before it are void, the Draft step starts with `draft: <the draft: path>`.

A `CONFLICT:` line on an `R` this step reworded twice: show the user the lines and stop.

## Split

On "Split the spec": part of the spec moves to a later phase of the change's phases file, the rest is planned now, with no new interview, spec or mapping.

1. Run `plan.sh sizes "<code-map>" "<spec>"`.
2. Dispatch `viber:spec-writer` with `spec: <spec>`, `phases: <the phases: path>`, then `split:`, the `OVER:` or `LARGE:` lines and the lines of step 1. It returns `SPEC: <path>`.
3. Run `plan.sh split "<spec>" "<code-map>" "<tests-map>"`.
   - `FIX:` lines: dispatch the writer with `spec: <spec>`, `fix:` and those lines, then this step again.
   - `OVER:` lines: steps 1 to 3 once more. `OVER:` after that: show the user the lines and stop.
   - `PASS`: run `"${CLAUDE_PLUGIN_ROOT}/skills/spec/scripts/spec-check.sh" "<spec>"`. Lines other than `PASS`: the writer as for `FIX:` lines, then this step again.
   - Third writer fix in a row: show the user the lines and stop.
4. Tell the user in one line: the `NOW:` phase is planned now, each `LATER:` phase waits in the phases file. Each `WHOLE:` line too: no split brings that `R` under the limit, it is planned whole.
5. Run `plan.sh paths "<spec>"` again; dispatch the tests mapper of step 2 of Map, on an `adr:` line `viber:adr` beside it. Then go on from step 4 of Map: a draft written before the split is void, the Draft step starts with `draft: <the draft: path>`.

## 2. Draft

1. Dispatch `viber:plan-writer` with `spec: <spec>`, `code-map: <path>`, `tests-map: <path>`, `template: ${CLAUDE_SKILL_DIR}/references/plan-template.md` and `draft: <the draft: path, then the last DRAFT: path>`. It returns `DRAFT: <path>`.
2. Run `plan.sh check "<draft>" "<spec>" "<code-map>"` after every writer return, until it prints `PASS`.
   - `OPEN:` lines: put each to the user, then dispatch the writer with the same five lines plus `answers:` and one line per answer, each `<the OPEN: text> -> <the answer>`.
   - `FIX: map line <n>: '<path>' is not one repo-relative path` and `FIX: R<n>.<k> has no map line` lines: dispatch `viber:plan-mapper` as for `UNMAPPED:` lines, with `fix:` and those lines.
   - Other `FIX:` lines: dispatch the writer with the same five lines plus `fix:` and the script's output.
   - `UNMAPPED:` lines: first dispatch `viber:plan-mapper` with `spec: <spec>`, `lens: ${CLAUDE_SKILL_DIR}/references/lens-code.md`, `map: <code-map>`, plus `missing:` and those lines; then step 3 of Map, then the writer as for `FIX:` lines.
   - Fifth failed check in a row: show the user the lines and the draft path, and stop.
   - A `LARGE:` line under `PASS`: ask the Size question with that line, once per run.

## 3. Land and review

Plan mode starts here at the latest; its own workflow does not apply: explore nothing, write no plan text.

1. Call `EnterPlanMode` unless plan mode is already on. Its notice names the plan file, `<plan>`.
2. Run `plan.sh land "<draft>" "<spec>" "<code-map>" "<plan>"`. It prints `LANDED: <plan>` and `changed: <value>`.
   - The conversation names a GitHub issue (`#123`, a number or an issue link, never a pull request): add it as a fifth argument, on every landing.
   - `FIX:`, `OPEN:` or `UNMAPPED:` lines: handle them as in step 2 of Draft, then land again.
   - The harness refuses the call: ask the Refused question, never write the plan yourself.
3. Dispatch `viber:plan-reviewer` with `plan: <plan>`, `spec: <spec>`, `code-map: <code-map>` and `report: <review>`; from the second review on add `changed: <value>`. Once the user answered an `OPEN:` line in this run, add `answers:` and one line per answer so far, each `<the OPEN: text> -> <the answer>`. It returns `VERDICT: PASS` or `VERDICT: FAIL`, and `REVIEW: <path>`.
   - `PASS`: call `ExitPlanMode`.
   - `FAIL`, the first five of a run: dispatch the writer with its five lines plus `review: <REVIEW path>`, land its draft, then review again.
   - A landing after a `FAIL` that prints `changed: none`: when the user answered an `OPEN:` line since that review, review again with `changed: none`, the `answers:` lines and `last: <the REVIEW path of that review>`; a `FAIL` of this review asks the Failed question. With no answer since that review: ask the Failed question.
   - Sixth `FAIL`: ask the Failed question. Never call `ExitPlanMode` on a `FAIL`.
4. A hook guards `ExitPlanMode`: on a refusal do the step its reason names. The user rejects the plan and asks for a change: dispatch the writer with its five lines plus `fix:` and the user's words, land its draft, review with `changed:`, then call `ExitPlanMode` again.

## Questions

Each through one `AskUserQuestion` call, every field in the conversation's language.

```
Conflict (one per line)
header: "Spec"
question: "The code contradicts the spec: <the CONFLICT: line>. Which one holds?"
options:
  - label: "Follow the code"
    description: "Reword this requirement to what the code does"
  - label: "Keep the spec"
    description: "Plan it as written, the spec stands over the code"

Size
header: "Plan size"
question: "<the OVER: or LARGE: lines>. Split the spec, or plan it whole?"
options:
  - label: "Split the spec"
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
- Split the spec: the Split step.
- Plan it whole: never ask the Size question again in this run, go on past every `OVER:` and `LARGE:` line.
- Fix again: do the `FAIL` step once more; a `FAIL` after it asks the Failed question again.
