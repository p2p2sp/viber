---
paths:
  - "viber/skills/spec-implementor/scripts/lib/build-{state,tasks}.ts"
  - "viber/skills/simple-implementor/scripts/lib/simple-{commit,run}.ts"
---

- Drop `.temp/` paths from what git lists as changed and from an agent's `FILES:`: a host project may not ignore `.temp/`, and the run's own work files would be committed or reported as left over.
