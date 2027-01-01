---
paths:
  - "viber/scripts/lib/{checks,findings-log,log-candidates}.ts"
  - "viber/skills/{full-implementor,simple-implementor,memory}/scripts/lib/*.ts"
---

- Read a `LABEL |` or `label:` line an agent writes with its bullet, blanks and `\r` tolerated, and skip a line off the format without an error: a strict match loses the report in silence.
