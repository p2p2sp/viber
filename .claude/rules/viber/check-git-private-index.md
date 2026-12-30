---
paths:
  - "viber/**/adapters/git*.ts"
  - "viber/**/adapters/tree.ts"
  - "viber/scripts/lib/checks.ts"
  - "viber/skills/{rules,memory,e2e}/scripts/lib/*-run.ts"
---
Commit chosen paths on a private `GIT_INDEX_FILE` removed in `finally`, never by `git commit -- <paths>`.
