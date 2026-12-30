#!/usr/bin/env bash
# viber / PostToolUse hook for Edit, Write and NotebookEdit, and SubagentStart
# hook for the coders: the wrapper that runs write-record.ts beside it. The hook's rules live in the header of
# write-record.ts.
#
# Contract:
#   stdin  : the payload of the hook, handed to write-record.ts.
#   env    : PATH must resolve `node` (22.18 or newer, which runs a .ts file).
#   stdout : what write-record.ts prints: nothing, or the note to a coder.
#   exit 0 : always (fail open): the hook never blocks a tool call.

set -u
# NB: no `set -e` -- fail open requires swallowing non-zero exits.

if ! command -v node >/dev/null 2>&1; then
  # Drain the payload so the writer never hits EPIPE.
  cat >/dev/null 2>&1
  exit 0
fi
node "${0%[/\\]*}/write-record.ts" 2>/dev/null || true
exit 0
