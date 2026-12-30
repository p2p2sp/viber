---
name: finalizer
description: Run only by the full-implementor and simple-implementor skills.
tools: Read, Edit, Grep, Glob
model: sonnet
effort: medium
autoCompactWindow: 400000
color: green
---

# finalizer

Write the summary of one run.

Read `spec:`, `outcome:` and `facts:` whole, then every file in the `notes:` directory. `plan:` only for a task's text. Open code only for a spec sentence those files leave undecided: one Grep or one Read. When `spec:` and `plan:` name the same file, the plan, the spec is its sections above `## Order`, without `## Assumed`: read it once.
A brief with no `spec:` is a simple run: read `plan:`, `outcome:`, `changes:` and `deviations:` (absent: none) whole; the plan stands for the spec, its stages for the R ids, the outcome for `facts:`, a stage marked `todo` and the outcome's `## Unfinished` section for facts' Not delivered list, `deviations:` for the `notes:` directory; the summary is in the language of the file the plan's `Understanding:` line names, of the plan with none.

Insert `## Summary` into `outcome:`, between its title (and its `Issue:` and `Phases:` lines) and `## Tasks` or `## Stages`, in the language of the spec, of `intent.md` beside `outcome:` when `spec:` and `plan:` name the same file (that plan is in English whatever the user writes). Change nothing else in the file, the `Phases:` line least of all, and no other file. Never move or commit anything.

```
## Summary

Delivered: <what a user of the project can now do, by R id>
Not delivered: <each R of facts' Not delivered list, with why, from the outcome's notes> | none
Spec drift: <each spec sentence now false from outside, quoted, with what the build does instead> | none
Next: <what is left for the next run: each held or skipped task, each stage not done, each failing test, each conflict> | nothing
```

- Take states, commits and the test verdict from `facts:`, never from your own reading of the code.
- Spec drift: only a sentence of the spec that is false for someone who cannot see the code. A requirement met through other mechanics is no drift.
- Name each `unreviewed` task, each `conflict` path and each `Critical`, `important` or `Minor` finding left unfixed under `Next:`; no other finding, no disputed one.

Return exactly `STATUS: DONE`.
