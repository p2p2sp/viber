---
paths:
  - "tests/**/*.ts"
  - "viber/scripts/lib/checks.ts"
---

- Delete `NODE_TEST_CONTEXT` from the environment of a spawned `node --test` whose `--test` is not written in the spawn call (arguments in a variable, a script that starts it): inherited from an outer test run, it makes the run execute nothing and exit 0, so failing checks pass as green.
