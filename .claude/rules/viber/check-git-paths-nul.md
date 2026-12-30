---
paths:
  - "viber/**/adapters/git*.ts"
  - "viber/**/adapters/tree.ts"
  - "viber/scripts/lib/checks.ts"
  - "viber/skills/{rules,memory,e2e}/scripts/lib/*-run.ts"
---
Read every list of paths from git with `-z` and split it on `\0`.
