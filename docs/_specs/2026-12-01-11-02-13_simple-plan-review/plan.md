Invoke the viber:spec-implementor skill to implement this plan.

# Review of the short plan before approval

Spec: docs/_specs/2026-12-01-11-02-13_simple-plan-review/spec.md
Plan: C:/Users/dariu/.claude-p2p2/plans/floofy-bouncing-snail-of-f787820f-b9cc-4a5c-ae9e-f14ca050d730.md
ADR: .temp/viber/2026-12-01-11-02-13_simple-plan-review/adr/20261201110644-session-fixes-reviewed-plan.md

## Order

- Wave 1: T1, T2
- Wave 2: T3
- Wave 3: T4

## Tasks

### T1 - Add the simple-reviewer agent that judges a short plan
Delivers: The plugin offers an agent `simple-reviewer` that judges a short plan against the code, writes its findings to a report file and returns a verdict.
Covers: R4, R5, R6, R7, R8, R9, R10, D1, D2, D3, D6, D9, D10, D11
Files: +viber/agents/simple-reviewer.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- `viber/agents/simple-reviewer.md` defines an agent named as D11 says, its frontmatter holding the tools and the model of R4.
- Its body has the agent read the plan the `plan:` line of Contracts names and the repository, judge the plan as R5 and D1 say, compare it with no record of the conversation (D2), and never edit the plan (D3).
- Its body lists the six kinds of problem of R6 as the only ones reported and names what R8 excludes as never reported (D6).
- Its body gives every finding the quote and the path R7 asks for.
- Its body has the report written where R9 says, the plan-mode case included.
- Its body ends on the return of R10, the two lines of Contracts and nothing else (D9).
Verify: claude plugin validate . => the validation passes with no error

### T2 - Review the short plan once before ExitPlanMode
Delivers: Every `simple-plan` run sends its written plan to `simple-reviewer` once and, on a passing verdict, goes straight to the user's approval.
Covers: R1, R2, R3, R11, R16, R17, R18, R19, D4
Files: viber/skills/simple-plan/SKILL.md, CLAUDE.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- The `allowed-tools` of `viber/skills/simple-plan/SKILL.md` hold `Agent` beside the three tools it has today (the `Agent` part of R17); its `description` is unchanged.
- A step between the plan write and `ExitPlanMode` dispatches the agent of R1 exactly once per plan, with no condition on the caller (R2), its prompt holding the two lines R3 names.
- The skill states the `VERDICT: PASS` path as R11 does.
- The opening sentence of the skill names the dispatch of that one agent as its only dispatch (the dispatch part of R18) and still asks nothing.
- The skill states R16: no question and no end of turn before `ExitPlanMode` because of the review.
- The Simple flow description of the root `CLAUDE.md` names the review and lists what R19 says must change together in the skill and the agent.
Verify: claude plugin validate . => the validation passes with no error

### T3 - Fix the short plan from a failed review
Delivers: On a failing verdict `simple-plan` corrects its plan from the review file before the user's approval and names in one line what it left unfixed.
Covers: R12, R13, R14, R16, R17, R18, R19, D3, D4, D5, D7
Files: viber/skills/simple-plan/SKILL.md, CLAUDE.md
Blocked-by: T2
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- The `allowed-tools` of `viber/skills/simple-plan/SKILL.md` hold `Read` and `Edit` (the rest of R17).
- The skill states the `VERDICT: FAIL` path as R12 does: the file read, the plan file fixed, `ExitPlanMode` called, no second dispatch (D4), the format of the plan kept as Must not change says.
- The skill limits what a fix takes from the review to what R13 names (D7).
- The skill leaves a finding of R14 unfixed and names it in the one line R14 asks for (D5), with no question to the user (R16).
- The opening sentence of the skill names the review file on `FAIL` as the only file the skill reads (the read part of R18).
- The Simple flow description of the root `CLAUDE.md` records the exception of R19 and its reason.
Verify: claude plugin validate . => the validation passes with no error

### T4 - Exit with one line when the plan review gives no verdict
Delivers: When the review returns no verdict or its dispatch fails, `simple-plan` still reaches the user's approval with the plan unchanged and one line saying so.
Covers: R15, R16, D8
Files: viber/skills/simple-plan/SKILL.md
Blocked-by: T2
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- `viber/skills/simple-plan/SKILL.md` states the two cases of R15 with their outcome: no retry (D8), the plan unchanged, `ExitPlanMode` called with the one line R15 asks for.
- On that path the skill asks nothing and does not end its turn before `ExitPlanMode` (R16).
Verify: claude plugin validate . => the validation passes with no error
