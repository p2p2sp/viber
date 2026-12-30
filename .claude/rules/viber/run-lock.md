---
paths:
  - "viber/skills/spec-implementor/scripts/lib/build-run.ts"
  - "viber/skills/planner/scripts/lib/plan-drive.ts"
---

- Read, change and save the run's state only between `fs.lock` and the `fs.unlock` in `finally`: two agents return at once, and an overlapping call loses the return the other took.
- Keep the lock under `.temp/`, never in the run directory: that one is committed, the lock names a process of this machine.
