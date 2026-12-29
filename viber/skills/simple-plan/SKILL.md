---
name: simple-plan
description: Run only by the intent and fixer skills.
allowed-tools: EnterPlanMode, ExitPlanMode, Write, Agent, Read, Edit, Bash(${CLAUDE_PLUGIN_ROOT}/skills/intent/scripts/understanding.sh:*)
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
   - An `Understanding: <path>` line this interview printed: the same line. `simple.sh` writes the run beside that file and commits it.
   - With parts: after the facts, `## Phases`: the facts shared by the phases, then every phase in build order as a heading `### P<n> - <title>`, followed by its behaviours, then everything else the interview settled for it (each decision, with the rejected option and the reason the interview gave for it, edge cases, what was left out, what must keep working), as `- ` lines. `simple.sh` writes it to the change's `phases.md`. The facts and stages carry the current phase only, the first one.
   - An interview started from an `outcome.md`: no `## Phases`, nothing copied. Read that file: a `Phases: <path>` line in it gives the fact line `Phases: <that path>`; with none, `Phases: <the directory two levels above the outcome>/phases.md`, or `<the outcome's directory>/phases.md` for an outcome lying in no `P<n>` directory (the old layout). When the understanding says the change is the gaps the outcome notes, add the line `Gaps of: <the outcome's title, its first '# ' line without the '# '>` after it: `simple.sh` appends the run of gaps to the phases file as a new phase. The facts and stages carry the current phase only.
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
5. The user rejects the plan and asks for a change: fix the plan file. With an `Understanding:` line in the plan, run `"${CLAUDE_PLUGIN_ROOT}/skills/intent/scripts/understanding.sh" add "<path>" "<decision>" "<issue>" ...`: `<path>` that of the line, `<decision>` one self-contained sentence in the conversation's language, each `"` and backtick in it written as `'`, a `\` put before each `$` and `\`, then each issue the change resolves, none with none. An `ERROR` line: tell the user in one line and go on, never retry. Then step 4 again, with no new review.
