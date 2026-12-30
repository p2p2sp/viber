---
paths:
  - "viber/scripts/lib/{session-record,tree-call}.ts"
  - "viber/skills/{memory,rules,simple-implementor,direct-implementor}/scripts/lib/*-run.ts"
  - "viber/skills/issue-read/scripts/issue-read.ts"
---

- Refuse a session or run id with `isSafeId` (`session-record.ts`) unless it matches `[A-Za-z0-9._-]+` and is not only dots, before it enters a `.temp/viber/<id>` path: the start of a run deletes that directory whole, and `..` leads out of it.
