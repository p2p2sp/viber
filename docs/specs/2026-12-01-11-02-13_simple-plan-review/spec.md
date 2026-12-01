# Review of the short plan

One review of the plan `simple-plan` writes, judged against the code, before the plan reaches the user's approval.

## Goal

In the Simple flow (`intent` or `fixer` -> `simple-plan` -> `simple-implementor`) the plan written by the `simple-plan` skill goes to the user's approval and to the build with no review. A critical defect of the plan therefore surfaces only during the build. The person who has the problem is the user of the viber plugin who chooses the short plan.

## Requirements

- R1: After the plan is written and before `ExitPlanMode`, `simple-plan` dispatches the agent `viber:simple-reviewer` exactly once per plan. [CHANGED - was: three steps only: call `EnterPlanMode`, write the plan to the plan file, call `ExitPlanMode`]
- R2: The review applies to every `simple-plan` run, whether invoked by `intent` or by `fixer`.
- R3: The dispatch prompt holds the `plan:` and `report:` lines of Contracts; `<session-id>` is the manifest's `<session-id>`.
- R4: The viber plugin gains a new agent `simple-reviewer`, defined among the plugin's agents, with the tools `Read`, `Grep`, `Glob`, `Write` and `model: inherit`.
- R5: `simple-reviewer` reads the plan and the repository, judges the plan against the code, and never edits the plan.
- R6: `simple-reviewer` reports only these six kinds of problem: (a) a fact of the plan that the code contradicts; (b) a file named in a fact or in a `Files:` line that does not exist in the repository and that no stage creates; (c) a stage that needs the result of a later stage; (d) a required behaviour that no stage's goal delivers; (e) two facts of the plan that contradict each other; (f) a stage a sub-agent cannot finish or check alone, holding only the plan.
- R7: Every finding quotes the line of the plan it concerns and, when it concerns the code, names the path of the file.
- R8: `simple-reviewer` never reports wording, style, another cut into stages, or the format of the plan's lines.
- R9: `simple-reviewer` writes its report to the `report:` path; when a plan-mode notice names a plan file as its own, it writes there instead, as `plan-reviewer` does.
- R10: `simple-reviewer` returns exactly the two return lines of Contracts.
- R11: On `VERDICT: PASS`, `simple-plan` calls `ExitPlanMode` at once and does not read the review file.
- R12: On `VERDICT: FAIL`, `simple-plan` reads the file the `REVIEW:` line names, fixes the plan file, then calls `ExitPlanMode`. No second review is dispatched.
- R13: A fix takes from the review only a fact proven in the code with a path (a corrected path, a corrected fact about the code) and a change of layout (reordering stages, adding a stage for a behaviour the conversation already settled).
- R14: A finding whose fix needs a choice between behaviours is left unfixed: the plan stays as written at that place, and one line of text in the message that calls `ExitPlanMode` names the unfixed problems.
- R15: A return of the agent with no `VERDICT:` line, or a failed dispatch, is not retried: the plan stays unchanged, and one line of text in the message that calls `ExitPlanMode` says the plan review returned no verdict.
- R16: `simple-plan` never asks the user a question and never ends its turn before `ExitPlanMode` because of the review, whatever the review returns.
- R17: The `allowed-tools` of `simple-plan` gain `Agent`, `Read` and `Edit`. [CHANGED - was: `EnterPlanMode, ExitPlanMode, Write`]
- R18: Apart from the review file on `FAIL` (R12), `simple-plan` reads no file; apart from `simple-reviewer`, it dispatches no agent; it asks nothing. [CHANGED - was: "read no file, dispatch no agent, ask nothing", with no exception]
- R19: The root `CLAUDE.md` description of the Simple flow names the review, lists what must change together in the skill and the agent (the lines `plan:`, `report:`, `VERDICT: PASS | FAIL`, `REVIEW:` and the directory `.temp/viber/<session-id>/simple-plan/`), and records the exception that `simple-plan` reads the review file of its own agent. Today that file states the rule "A skill never reads its sub-agents' output: files travel by path, agents return fixed lines"; the exception to it is deliberate, because the Simple flow has no writer agent and the session itself writes the plan.

## Out of scope

- Any change to `plan-reviewer`.
- Any change to the planner flow.
- Any change to a script.
- Any change to `simple-implementor`.
- Any change to the tests.
- Any change to the plugin version.

## Must not change

- `plan-gate` is unchanged: a `simple-plan` call still disarms it, and its reviewer pattern matches only `plan-reviewer`, so a `simple-reviewer` dispatch never arms or satisfies it.
- The plan `simple-plan` writes keeps its format (first line, `Plan:` line, facts, optional `## Phases`, `## <n>. <goal>` stages with optional `Files:` lines), also after a fix (R12), so `simple-implementor` and the reader of the stages read it as before.

## Decisions

- D1: The reviewer judges the plan against the code (R5). Strongest rejected option: the plan alone with no code reading. Reason: the same context wrote the plan, so a reviewer without the code finds only contradictions inside the plan.
- D2: The plan is not compared with a written record of the conversation's understanding, an option also rejected for D1. Reason: one context writes both texts, so a fact lost in one is lost in the other.
- D3: The `simple-plan` session fixes the plan, not the reviewer (R5, R12). Strongest rejected option: the reviewer edits the plan itself. Reason: in plan mode an agent writes only to a file of its own, and only the session holds what the conversation settled. Confirmed by the user. [agent]
- D4: Exactly one review iteration, limited to critical problems, with no stop and no question to the user (R1, R12, R16). Strongest rejected option: the planner's loop of a second review and a question on a second `FAIL`. Reason: the Simple flow must stay short.
- D5: An unfixable critical problem is named in one line beside `ExitPlanMode` (R14). Strongest rejected option: dropping it silently. Reason: a review that found such a problem would leave no trace, and the user approves the plan knowing what is left.
- D6: The format of the plan is not reviewed (R8). Strongest rejected option: a seventh kind for a format `simple.sh` cannot read. Reason: the plan grammar would live in a third place to change together with `simple-plan` and the reader of the stages.
- D7: A fix may use a fact the review proved in the code (R13). Strongest rejected option: fixing only from what the conversation settled. Reason: every finding based on the code would then stay unfixed.
- D8: No retry when the review returns no verdict (R15). Strongest rejected option: one more dispatch. Reason: no stop and one iteration only (D4).
- D9: The findings travel in a report file, the return holds only the two fixed lines (R9, R10). Strongest rejected option: findings inline in the return with no file. Reason: it matches `plan-reviewer` and the rule that agents return fixed lines.
- D10: `model: inherit` for the agent (R4). Strongest rejected option: `model: sonnet`. Reason: a weaker judgement of the plan's facts against the code.
- D11: The agent's name is `simple-reviewer`.

## Contracts

The lines of the dispatch prompt (R3):

```
plan: <the path of the plan file>
report: .temp/viber/<session-id>/simple-plan/review.md
```

The return of `simple-reviewer` (R10):

```
VERDICT: PASS | FAIL
REVIEW: <the path written>
```

## Constraints

- The change is markdown files only: the definition of the new agent (R4), the `simple-plan` skill and the root `CLAUDE.md`.
- No file may contain an em dash or an en dash.
- Skill descriptions load into every session and must stay minimal; the description of `simple-plan` does not change.

## Tests

No test or README enumerates the agents or a skill's `allowed-tools`. The existing suite (`node --test "tests/**/*.test.ts"` from the repository root) must stay green and `claude plugin validate .` must pass.
