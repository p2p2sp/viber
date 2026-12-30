---
paths:
  - "viber/skills/{full-implementor,simple-implementor,direct-implementor}/scripts/lib/*.ts"
  - "viber/skills/full-planner/scripts/lib/plan-run.ts"
---

- Add a `state.json` field as optional, say in its doc what absence means and read it with a fallback: a run saved by an older plugin version goes on.
- Never rename or drop a state field, value or step: keep the old one typed and readable.
- Carry `seq` over when you start a task or the close anew: a reused dispatch id takes a late return of the earlier agent.
- A call can be killed inside any commit: save the state first and make entering the step again finish that commit, not repeat it.
- Never commit, restore or remove a path of `before`, even one an agent of the run wrote too: it holds the user's own uncommitted change.
- Write paths in `state.json`, `outcome.md` and the landed plan relative to the repository or the work directory: they are committed and read on other machines.
