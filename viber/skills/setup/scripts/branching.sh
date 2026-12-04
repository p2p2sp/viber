#!/usr/bin/env bash
#
# branching.sh - prints the branching lines of setup: the wrapper that runs
# branching.ts beside it. The rules live in branching.ts and lib/branching-detect.ts.
#
# Contract:
#   argv   : none.
#   cwd    : any directory inside the host project.
#   env    : PATH; a `node` on it (22.18 or newer, which runs a .ts file).
#   file   : branching.ts beside it, found from the invoked path with either
#            separator (a C:\ spelling included), and lib/ beside it.
#   writes : nothing.
#   stdout : what branching.ts prints; nothing without node.
#   exit   : that of branching.ts, which is always 0; 1 without node.
#
set -u

if command -v node >/dev/null 2>&1; then
  exec node "${0%[/\\]*}/branching.ts" "$@"
fi
exit 1
