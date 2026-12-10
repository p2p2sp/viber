# Next phase

Read the `outcome.md` before the first round. Its `## Phases` section is a split already settled.

- The current phase is the first `### P<n> - <title>` heading without ` (built)`. None left: say every phase is built and stop.
- Its lines and the shared facts are settled: never ask them again, except each `- assumed:` line (next bullet). Ask only what they leave open, and what the built phases changed in the code (have `Explore` check each fact a line relies on) that a line no longer fits.
- Also read from the outcome: `## Summary`, `## Unfinished` and the `- decision |` lines of `## Notes`. A line of the current phase or of the shared facts that one of these contradicts becomes a question: keep the line, or follow what was built. A line no reading contradicts raises no question.
- Never take a `- assumed:` line as settled. Have `Explore` check each one of the current phase and of the shared facts in the code. Confirmed: the understanding states that line as a fact, and no other shared fact. Refuted, or the code cannot settle it: put it to the user as a question.
- Never propose a new split. The understanding states the current phase only, its settled lines included, and names the outcome path: the spec or the plan copies `## Phases` from that file, so never list the other phases or the shared facts.
- The copy takes each line the interview changed in its new text, and no line of a later phase: a settled line of the current phase or of the shared facts that an answer replaced takes the settled text; a confirmed `- assumed:` line becomes the plain `- <fact>`; a refuted `- assumed:` line takes the text of the user's answer. Hand each such line to the copy in the conversation, before the spec or the plan is written.
- Its `Issue:` line: the understanding names that issue.
- A `prototype.html` beside the outcome: the understanding ends with the line `Mockup: <its path>`.
- What the readings report as built of the current phase: the understanding states it as done, never as work to build.
