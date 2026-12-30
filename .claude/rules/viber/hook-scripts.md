---
paths:
  - "viber/hooks/scripts/**"
---

- Print nothing on missing `node`, unreadable input or any error, and leave no error of a `.ts` hook uncaught: a failing hook blocks the user's tool call or session.
- Drain stdin also in a `.ts` hook, and before an `exit` inside a function of a `.sh` one, that has not read the payload: the harness hits EPIPE.
- Resolve the root with `real` before comparing it with recorded paths: the record holds real paths, the cwd may lead through a link.
