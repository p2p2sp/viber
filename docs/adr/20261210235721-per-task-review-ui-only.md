# The per-task review of the Full flow checks UI only

Status: accepted (2026-12-10)

The per-task review was a large share of a build's cost, and the rules in the task file, the tests the plan names and the script checks after the coder now cover the logic. The per-task reviewer is narrowed to the mockup and UI checks and runs only on a task with a `UI:` line or a mockup; the logic of every task is reviewed once per build by the final review. It is kept for UI because about half of the real defects found were in UI tasks and no script can prove fidelity to a mockup.

Rejected: removing the per-task reviewer and letting the final review check the mockup and UI once per build - UI defects were the largest group, and one review over a whole build reads each UI task too thinly to catch them.

Consequences: a task without UI is committed with no review of its own, so a logic defect is caught only after all tasks are committed and is fixed in one final fix that is not reviewed again; a run with a held or skipped task skips the final review, so its committed tasks without UI are read by no reviewer.
