---
paths:
  - "viber/scripts/*.ts"
  - "viber/skills/*/scripts/*.ts"
---
End an entry script by setting `process.exitCode`, never by `process.exit()`.
