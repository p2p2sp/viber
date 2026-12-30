---
paths:
  - "viber/**/adapters/git*.ts"
  - "viber/**/adapters/tree.ts"
  - "viber/scripts/lib/checks.ts"
  - "viber/skills/{rules,memory,e2e}/scripts/lib/*-run.ts"
---
Hand git the paths behind `--` as literal pathspecs: `--literal-pathspecs`, or `GIT_LITERAL_PATHSPECS=1` in the env.
