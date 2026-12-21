# Next phase

Read the `outcome.md` before the first round. Its `Phases: <path>` line names the change's phases file (`phases.md` of the change), a split already settled: read that file too. No such line: the change was never split, unless the outcome lies in no `P<n>` directory (the old layout) and holds a `## Phases` section: that section is the phases file.

- The current phase is the first `### P<n> - <title>` heading of the phases file without ` (built)`. None left, or no phases file: the change is the gaps the outcome notes (each `- tests | ...` line, each step stopped by the user, under `## Notes` or `### Close`), a new phase of its own; none of them either: say every phase is built and stop.
- Its lines and the shared facts of the phases file are settled: never ask them again. Ask only what they leave open, and what the built phases changed in the code (have `Explore` check each fact a line relies on) that a line no longer fits.
- Never propose a new split. The understanding states the current phase only, its settled lines included, and names the outcome path; never list the other phases or the shared facts. Nothing is copied: the spec or the plan names the phases file by a `Phases:` line.
- The change is the gaps: the understanding says so and names the outcome's title (its first `# ` line). The spec writer (Spec -> Plan -> Build) or the short plan (Short plan -> Build) adds it to the phases file as the phase after the last one, `### P<n> - <title>`, creating the file with `### P1 - <that title> (built)` when the change had none.
- Its `Issue:` line: the understanding names that issue.
- A `prototype.html` beside the outcome: the understanding ends with the line `Mockup: <its path>`.
