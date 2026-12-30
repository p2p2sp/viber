---
paths:
  - "viber/hooks/scripts/*.sh"
---
Before an `exit` on a path that has not read the hook's payload, drain it: `cat >/dev/null 2>&1`.
