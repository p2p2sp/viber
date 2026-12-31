# Next phase

Before anything else run `<spec-paths.sh> --phase "<outcome path>"`. It fails: show the user its stderr line, a `/viber:` command in it verbatim, and stop: no question, no branch step. Otherwise read the `outcome.md` before the first round. The call prints what this phase needs of the change's phases file, a split already settled: the shared facts, the current phase `### P<n> - <title>` and the titles of the later ones. Never read the phases file (`phases.md`) itself: Grep it for one term when a line relies on an earlier phase.

- `NO PHASE LEFT`: say every phase is built and stop, whatever the outcome notes.
- The lines of the current phase and the shared facts are settled: never ask them again. Ask only what they leave open, and what the built phases changed in the code (have `Explore` check each fact a line relies on) that a line no longer fits.
- The current phase has no lines (an unfinished build of a change never split): the `intent.md` beside the outcome (`understanding.md` in an older one) holds what is settled. Read it and take it as the phase's lines.
- Never propose a new split. The understanding states the current phase only, its settled lines included, and names the outcome path; never list the other phases or the shared facts. Nothing is copied: the plan names the phases file by a `Phases:` line.
- The phase `Fix what the builds left unresolved`: each line `- <kind> | <detail> | from <P dir>` is a problem a build left, settled as work to do. Read its full text in `<P dir>/outcome.md` of the change (the change's own `outcome.md` when `<P dir>` is no `P<n>` directory), ask only what needs a decision, and state each problem in the understanding with what its fix needs from that text.
- An `Issue:` line of the outcome: the understanding names that issue.
- A `prototype.html` in the directory of the change, beside the phases file, is the one mockup of all its phases; a change of an earlier version may hold it beside the outcome only. There is one and the current phase builds something it shows: the understanding ends with the line `Mockup: <its path>`. The path stays that of the file: never copy it.
