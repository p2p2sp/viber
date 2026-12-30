---
paths:
  - "viber/scripts/lib/{checks,findings-register}.ts"
  - "viber/skills/{spec-implementor,simple-implementor,rules}/scripts/lib/*.ts"
---

- Read a `LABEL |` or `label:` line an agent writes with its bullet, blanks and `\r` tolerated, and skip a line off the format without an error: a strict match loses the report in silence.
