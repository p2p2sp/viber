---
paths:
  - "viber/scripts/**/*.ts"
  - "viber/skills/*/scripts/**/*.ts"
---

- Make `maxBuffer` 256 MB, also on a spawned command other than git or `gh` whose captured output grows with the repository or a discussion: past the default 1 MB the call fails, and callers read that as no files or no answer.
- Never call `process.exit()` in a `lib/` module an entry script calls: it can cut piped output still being written, which the calling skill takes as whole.
