#!/usr/bin/env bash
#
# verification.sh - the state the verification skill starts from, the draft of
# its workflow and the install: the wrapper that runs verification.ts beside it.
#
# Every rule and every other stdout line live in verification.ts, never here,
# so the skill keeps this call line.
#
# Contract:
#   argv   : handed to verification.ts as given; its header defines the call forms.
#   cwd    : any directory inside the host project.
#   env    : PATH must resolve `node` (22.18 or newer, which runs a .ts file).
#   file   : verification.ts beside it, ../templates/ and the full-implementor
#            skill's scripts/lib/ beside this skill.
#   writes : what verification.ts writes.
#   stdout : what verification.ts prints; with no `node`, or after a
#            verification.ts that failed, a last line `ERROR=<reason>`.
#   exit   : ALWAYS 0: the skill preloads it, and a non-zero exit aborts the
#            skill load.
#
set -u

if ! command -v node >/dev/null 2>&1; then
  echo "ERROR=node is missing on PATH (22.18 or newer)"
  exit 0
fi
node "${0%[/\\]*}/verification.ts" "$@" || echo "ERROR=verification.ts failed (it needs node 22.18 or newer)"
exit 0
