---
paths:
  - "viber/skills/setup/scripts/{reset-file,merge-settings}.sh"
  - "viber/skills/setup/scripts/lib/merge-settings.ts"
---

- Reset a user's file only once its copy stands in `.temp/viber/setup/<name>.bak`, and through `<target>.tmp` and a rename: a failed copy or write must leave the file as it was.
