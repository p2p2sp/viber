#!/usr/bin/env bash
#
# branch.sh - the wrapper that runs branch.ts beside it, which creates a local
# branch of a branch type of .claude/viber.yml. The rules live in branch.ts and
# lib/branch-run.ts.
#
# Contract:
#   argv   : `state` alone, or `state` and one path ending in `outcome.md` (the read-only call that prints the facts of the branch questions, and whether that file is on the remote base), `push-base` alone (pushes the base, never by force), `base-ahead` and one branch name (the read-only call that prints how many commits the remote-tracking base is ahead of the local one), or the type, then an optional issue (#N or an issue link), then the words of the text, passed on to branch.ts.
#   cwd    : any directory inside the host project.
#   env    : PATH; a `node` on it (22.18 or newer, which runs a .ts file).
#   file   : branch.ts beside it, found from the invoked path with either
#            separator (a C:\ spelling included), and lib/ beside it.
#   writes : nothing itself; branch.ts creates the branch (`state` writes nothing).
#   stdout : what branch.ts prints; a `STOP:` line without node.
#   exit   : that of branch.ts, which is always 0; 1 without node.
#
set -u

if command -v node >/dev/null 2>&1; then
  exec node "${0%[/\\]*}/branch.ts" "$@"
fi
echo "STOP: node 22.18 or newer is missing on PATH"
exit 1
