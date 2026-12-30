#!/usr/bin/env bash
#
# understanding.sh - posts the understanding of a phase to its issues and adds
# later decisions to it: the wrapper that runs understanding.ts beside it.
#
# Contract:
#   argv   : handed to understanding.ts as given; its header defines the call
#            forms.
#   cwd    : any directory inside the host project.
#   env    : PATH must resolve `node` (22.18 or newer, which runs a .ts file)
#            and, with an issue, `gh`.
#   file   : understanding.ts and lib/ beside it, the full-planner,
#            full-implementor and issue-read skills' scripts/lib/ beside this
#            skill, and the plugin's scripts/lib/.
#   stdout, stderr, writes : those of understanding.ts.
#   exit   : that of understanding.ts: 0, 1 or 2. 127 with no `node` on PATH.
#
set -u

exec node "${0%[/\\]*}/understanding.ts" "$@"
