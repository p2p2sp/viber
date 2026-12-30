---
paths:
  - "viber/scripts/lib/phase-dir.ts"
  - "viber/skills/full-planner/scripts/lib/*.ts"
  - "viber/skills/full-implementor/scripts/lib/build-{run,state}.ts"
  - "viber/skills/simple-implementor/scripts/lib/simple-run.ts"
---

- Skip each line `blocksOf` (`phase-dir.ts`) puts inside a code block when you match the `## ` sections and `### P<n>` headings of a plan, phases or outcome file; calling it is not enough: a quoted example would open a section or mark the wrong phase built.
