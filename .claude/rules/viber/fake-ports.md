---
paths:
  - "tests/fake-ports.ts"
  - "viber/skills/full-implementor/scripts/lib/ports.ts"
  - "viber/skills/full-implementor/scripts/lib/adapters/*.ts"
  - "viber/scripts/lib/checks.ts"
---

- Change a port, its adapter or `mismatches`, `saveChecks`, `changedChecks`, `restoreChecks` of `checks.ts` together with `tests/fake-ports.ts`: it re-implements them (return values, `check <id> fails: <what>`, the 150-byte limit, the `<copy>-rules` directory), and nothing typechecks it, so the build tests stay green on a stale contract.
