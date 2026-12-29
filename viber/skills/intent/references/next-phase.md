# Next phase

Read the `outcome.md` before the first round. Its `Phases: <path>` line names the change's phases file (`phases.md` of the change), a split already settled: read that file too. No such line: the file is `phases.md` in the directory above the outcome's `P<n>` directory; for an outcome in no `P<n>` directory (the old layout) the `phases.md` beside it, else its own `## Phases` section.

- The current phase is the first `### P<n> - <title>` heading of the phases file without ` (built)`. None left, or no phases file: say every phase is built and stop, whatever the outcome notes.
- Its lines and the shared facts of the phases file are settled: never ask them again. Ask only what they leave open, and what the built phases changed in the code (have `Explore` check each fact a line relies on) that a line no longer fits.
- The current phase has no lines (an unfinished build of a change never split): the `intent.md` beside the outcome (`understanding.md` in an older one) holds what is settled. Read it and take it as the phase's lines.
- Never propose a new split. The understanding states the current phase only, its settled lines included, and names the outcome path; never list the other phases or the shared facts. Nothing is copied: the plan names the phases file by a `Phases:` line.
- The phase `Fix what the builds left unresolved`: each line `- <kind> | <detail> | from <P dir>` is a problem a build left, settled as work to do. Read its full text in `<P dir>/outcome.md` of the change (the change's own `outcome.md` when `<P dir>` is no `P<n>` directory), ask only what needs a decision, and state each problem in the understanding with what its fix needs from that text.
- An `Issue:` line of the outcome: the understanding names that issue.
- A `prototype.html` in the directory of the change, beside the phases file, is the one mockup of all its phases; a change of an earlier version may hold it beside the outcome only. There is one and the current phase builds something it shows: the understanding ends with the line `Mockup: <its path>`. The path stays that of the file: never copy it.
