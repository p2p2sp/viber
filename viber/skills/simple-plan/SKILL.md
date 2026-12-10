---
name: simple-plan
description: Run only by the intent and fixer skills.
allowed-tools: EnterPlanMode, ExitPlanMode, Write, Agent, Read, Edit
---

# simple-plan

Hand the confirmed understanding to a fresh context as a plan. Plan mode's own workflow does not apply: its only dispatch is the one agent `viber:simple-reviewer`, its only file reads are the `outcome.md` an interview started from and the review file that agent writes on `VERDICT: FAIL`, and it asks nothing.

1. Call `EnterPlanMode` unless plan mode is already on.
2. Write the plan to the plan file. It is all `simple-implementor` will know:
   - First line: `Invoke the viber:simple-implementor skill to implement this plan.`
   - Second line: `Plan: <the path of the plan file>`, the path the `EnterPlanMode` notice names.
   - Then everything the conversation settled, one fact per line: the problem, every required behaviour and edge case, every decision, what was left out, what must keep working, outward-facing shapes, constraints, the files the conversation named. Never a file under a git-ignored directory (`.temp/`, build output), bar the `Mockup:` line below: it is no part of the code. Add nothing the conversation did not settle.
   - A fact the understanding lists under `Assumed`: one line `Assumed: <the fact>`. Never write one as a plain fact: a plain fact binds the build, an assumed one yields to a stage's goal.
   - The root cause of a bug: one line `Root cause: <the cause>`.
   - The failing test that proves a bug: one line `Test: <its repo-relative path>`, and that path in the `Files:` line of the stage that turns it green.
   - An issue the conversation named: one line `Issue: <#n or issue link>`.
   - A `Mockup: <path>` line in the conversation: the last one's path, as one line `Mockup: <path>`. It is the one file under a git-ignored directory a plan names.
   - With parts: after the facts, `## Phases`, copied verbatim from the section the user confirmed in the understanding, with the corrections the user gave at the confirmation applied; compose none of it. An interview started from an `outcome.md`: read that file and copy its `## Phases` section instead, each line the interview changed in its new text (a settled line of the current phase or of the shared facts that an answer replaced: the settled text; a confirmed `- assumed:` line: `- <fact>`; a refuted one: the text of the user's answer), every line of a later phase as it was. The facts and stages carry the current phase only, the first one not marked built.
   - After the facts, one heading `## <n>. <goal>` per stage, numbered from 1 in order, and under it a line `Files: <paths, comma-separated>` only when the conversation named the files of that stage. Nothing else goes under a heading.
   - Each stage a part a sub-agent can finish and check alone, ordered so a stage needs only the stages before it. A plan that fits one stage gets one.
   - No stage is only tests and no goal names a test, bar a test the conversation settled: an integration test is its own stage, and only then. The coder writes the unit tests its stage earns.
3. Dispatch `viber:simple-reviewer` exactly once for this plan, whichever skill invoked you. Dispatch no second review. Its prompt holds these two lines, where `<session-id>` is the manifest's `<session-id>`:
   ```
   plan: <the path of the plan file>
   report: .temp/viber/<session-id>/simple-plan/review.md
   ```
   Its return holds `VERDICT: PASS | FAIL` and `REVIEW: <the path written>`.
   - On `VERDICT: PASS`: continue with step 4 at once. Do not read the review file.
   - On `VERDICT: FAIL`: read the file the `REVIEW:` line names and fix the plan file once, then continue with step 4. Fix the critical problems only, and keep the format of step 2. Take from the review only:
     - a fact proven in the code with its path: a corrected path or a corrected fact about the code;
     - a change of layout: reordering stages, or adding a stage for a behaviour the conversation already settled.
     A finding whose fix needs a choice between behaviours stays unfixed: the plan stays as written at that place.
   - No `VERDICT:` line, or a failed dispatch: the plan stays unchanged, and the line of step 4 says the plan review returned no verdict instead.
4. Call `ExitPlanMode`. Whatever the review returned, the skill asks the user nothing and ends no turn before this call. In the message that calls it, add one line of text: the unfixed problems, or, for the case of step 3's last bullet, that the plan review returned no verdict. A passing review adds no line.
