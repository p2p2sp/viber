#!/usr/bin/env bash
#
# migrate.sh - runs migrate.ts beside it, whose header holds the contract.
#
# Contract:
#   argv, cwd, writes, stdout : as migrate.ts.
#   env    : PATH; a `node` on it (22.18 or newer, which runs a .ts file).
#   exit   : that of migrate.ts; 1 without node, nothing printed.
#
set -u

if command -v node >/dev/null 2>&1; then
  exec node "${0%[/\\]*}/migrate.ts" "$@"
fi
exit 1
