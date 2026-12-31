#!/usr/bin/env bash
#
# e2e.sh - what the e2e skill needs before it starts: the wrapper that runs
# e2e.ts beside it, where every rule and every other stdout line live.
#
# Contract:
#   argv   : none.
#   cwd    : any directory inside the host project.
#   env    : PATH must resolve `node` (22.18 or newer, which runs a .ts file).
#   file   : e2e.ts beside it and the full-implementor skill's scripts/lib/
#            beside this skill.
#   writes : nothing.
#   stdout : what e2e.ts prints; with no `node`, or after an e2e.ts that
#            failed, a last line `ERROR=<reason>`.
#   exit   : ALWAYS 0: the skill preloads it, and a non-zero exit aborts the
#            skill load.
#
set -u

if ! command -v node >/dev/null 2>&1; then
  echo "ERROR=node is missing on PATH (22.18 or newer)"
  exit 0
fi
node "${0%[/\\]*}/e2e.ts" "$@" || echo "ERROR=e2e.ts failed (it needs node 22.18 or newer)"
exit 0
