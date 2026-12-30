---
paths:
  - "tests/**/*.ts"
---

- Spawn a script that runs git through `temp-repo.ts` or with `GIT_DIR`, `GIT_WORK_TREE` and `GIT_INDEX_FILE` unset in `env`: inherited from a git hook, they turn the test's commits and config on the developer's repository.
- Run a script that may call `gh` with a fake `gh` first on PATH, and setup's `bootstrap.sh` or `branching.ts` with a `branching:` group in `viber.yml`, without which they call it: the real one reads and writes GitHub.
