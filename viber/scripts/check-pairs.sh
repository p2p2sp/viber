#!/usr/bin/env bash
#
# check-pairs.sh - verifies checks against their rule files: the wrapper that
# runs check-pairs.ts beside it, whose header is the contract.
#
# Contract:
#   argv, cwd, stdout : those of check-pairs.ts.
#   env    : PATH must resolve `node` (22.18 or newer, which runs a .ts file).
#   exit   : that of check-pairs.ts: 0, 1 or 2. 127 with no `node` on PATH.
#
set -u

exec node "${0%[/\\]*}/check-pairs.ts" "$@"
