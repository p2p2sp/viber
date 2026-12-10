# Closed decision: the task review is narrowed to UI

The open question was whether the per-task review earns its place on every task. It is closed: the per-task reviewer is narrowed to UI and is not removed. It runs as `ui-reviewer`, on a task with `UI:` or with a `## Mockup`. A task without either gets no per-task review; the final review checks the build as a whole.

The decision was taken in the spec of the build `ui-reviewer-wider-final-review`.

## Decided, with its numbers

- The per-task reviewer is narrowed to UI, not removed. Removing it and letting `final-reviewer` check Mockup and UI once per build was rejected: 8 of the 15 real defects of the last two weeks were in UI tasks, and a script cannot prove fidelity to a mockup.
- The strongest model is used for every `TDD: required` task. The data does not show that it fails less: 7 `FAIL` on 53 first attempts, 13.8%, on harder tasks.
- The final fix stays one fix with no second review. A second dispatch of `final-reviewer` after the fix was rejected: after a `FAIL`, the second review passed in 230 of 258 cases.

## Compare after 10 builds

After 10 builds with the narrowed review, compare each measure against its baseline:

- R25.1, final review `FAIL`: baseline 25 of 128 builds.
- R25.2, final tests `FAIL`: baseline 23 of 85 runs.
- R25.3, the number of `Test` findings of the final review per build: no baseline, because `final-reviewer` writes no `Test` kind today. The first 10 builds set it.
- R25.4, the share of UI coders that opened the named references: baseline about 50%. The figure was reached from session transcripts; the exact method is not recorded, so repeat it the same way.

## If the share of R25.4 does not rise

If the share of R25.4 does not rise after 10 builds, the whole content of the UI references goes into the task file.
