---
paths:
  - "viber/scripts/**"
  - "viber/hooks/scripts/**"
  - "viber/skills/*/scripts/**"
---

- Turn every path from argv, the cwd, git, a hook payload or an agent's note to `/` before you compare, join or print it.
- Make an absolute path repo-relative with `relativeTo` (`scripts/lib/session-record.ts`), never by a cut prefix: drive-letter case and Git Bash `/c/...` differ from the root's spelling.
- Print a plugin command with the root cut as text from the invoked path (`plugin_root_of`, `rootAbove`), never `pwd` or a resolved path: another spelling misses the `allowed-tools` prefix.
- Git Bash converts an argument that is one `/c/...` path, never one inside a list: convert those in the script.
- Drop `\r` from the output of `gh` and `node` and from files read (`tr -d '\r'`, `split(/\r?\n/)`); keep it on the lines of a user's file you rewrite.
