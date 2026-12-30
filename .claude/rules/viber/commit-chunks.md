---
paths:
  - "viber/skills/commit/scripts/lib/adapters/git*.ts"
---

- Stage, commit and list staged files over a path list in `pathChunks` (`path-chunks.ts`): Windows refuses a command line past 32767 characters, and the commit of a large change fails.
