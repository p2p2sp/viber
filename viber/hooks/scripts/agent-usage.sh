#!/usr/bin/env bash
# viber / SubagentStop hook: the wrapper that runs agent-usage.ts beside it.
# Its rules live in the header of agent-usage.ts.
#
# Contract:
#   stdin  : the SubagentStop payload, handed to agent-usage.ts.
#   env    : PATH must resolve `node` (22.18 or newer, which runs a .ts file).
#   stdout : nothing.
#   exit 0 : always.

set -u
# NB: no `set -e` -- a failed record must never block the agent.

if ! command -v node >/dev/null 2>&1; then
  # Drain the payload so the writer never hits EPIPE.
  cat >/dev/null 2>&1
  exit 0
fi
node "${0%[/\\]*}/agent-usage.ts" >/dev/null 2>&1 || true
exit 0
