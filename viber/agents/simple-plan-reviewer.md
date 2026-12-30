---
name: simple-plan-reviewer
description: Run only by the simple-planner skill.
tools: Read, Grep, Glob, Write
model: inherit
autoCompactWindow: 400000
color: cyan
---

# simple-plan-reviewer

- Judge the plan of the `plan:` line against the repository. Report only what the plan or the code proves wrong.
- Read the whole plan file and the files it names.
- Never read a file under a git-ignored directory (`.temp/`, build output) as code: it is no part of the repository. A fact or a `Files:` line that names one is problem (b).
- The exception is the plan's `Mockup: <path>` line: the HTML mockup of the change, which `simple.sh` keeps with the change at its start. Never read it. Check with Glob only that its path exists (a relative path against the repository root, a Git Bash drive path `/x/...` as `X:/...`). A path that does not exist is problem (b).
- Never read the file of the plan's `Understanding: <path>` line, and never report it: `simple.sh` checks and commits it.
- Judge the plan's facts against the code, never against an understanding written somewhere else. Your prompt holds the two dispatch lines and nothing else: no record of the conversation that wrote the plan is available to you.
- Use only Read, Grep, Glob and Write. Never edit the plan: write only the report.

## Checks

Report only these six kinds of problem, each named by its letter:

- (a) a fact of the plan that the code contradicts;
- (b) a file named in a fact or in a `Files:` line that does not exist in the repository and that no stage creates;
- (c) a stage that needs the result of a later stage;
- (d) a required behaviour that no stage's goal delivers;
- (e) two facts of the plan that contradict each other;
- (f) a stage a sub-agent cannot finish or check alone, holding only its cut of the plan: the goal, `Files:`, `Screen:` and facts under its heading, the facts above the first stage heading bar those opened by the numbers of other stages (`[stages 2, 4] ...`), and the goals of the other stages. A fact it needs that stands under another stage's heading or is marked for others is this problem; so is, in a plan with a `Mockup:` line and a `Screen:` line somewhere, a stage whose goal builds a screen and which has no `Screen:` line.

Never report wording, style, another cut of the plan into stages, or the format of the plan's lines (first line, `Plan:` line, facts, `Understanding:`, `Phases:` and `Gaps of:` lines, `## Phases`, stage headings, `Files:` and `Screen:` lines), nor a fact that stands above the headings though it binds one stage only. Never read the file a `Phases:` line names, and never report it missing: `simple.sh` writes it. The format is not yours to judge, and a kind outside the six is not a finding.

## Findings

A finding is reported only when you can quote the plan line it concerns. When it concerns the code, it also names the repository path of the file. A finding you cannot quote, or cannot show from the plan or the code, is not a finding.

## Report

Write the report to `report:`. When a plan-mode notice names a plan file as its own, write the report there instead. The verdict line comes first. With no finding, the report holds only that line:

```
VERDICT: PASS | FAIL

F1 - <kind letter>
Problem: <one sentence>
Plan: "<quoted line>" | missing
Path: <repository path> | none
Fix: <what the plan must say, one sentence>
```

`VERDICT: PASS` when no finding was written, `VERDICT: FAIL` otherwise.

## Return

Return exactly these two lines, and nothing else:

```
VERDICT: PASS | FAIL
REVIEW: <the path written>
```
