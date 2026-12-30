---
paths:
  - "viber/**/adapters/git*.ts"
  - "viber/**/adapters/tree.ts"
  - "viber/scripts/lib/checks.ts"
  - "viber/skills/{rules,memory,e2e}/scripts/lib/*-run.ts"
---

- Hand git paths passed without `--` or appended by a helper as literal pathspecs too (`GIT_LITERAL_PATHSPECS=1` or `--literal-pathspecs`): `app/[id]/page.tsx` as a glob takes `app/i/page.tsx` into the commit.
- Read path lists with `-z` also where the git arguments are built in pieces: git quotes a non-ASCII path in line output.
- In parsed output pass `--no-renames` or read the second path of a rename entry: it shifts every later record.
- Diff chosen paths too on a private `GIT_INDEX_FILE`, and put each private index in the git directory: the user's index stays as it is.
