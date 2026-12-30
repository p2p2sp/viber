#!/usr/bin/env bash
# viber / PostToolUse hook for Edit, Write and NotebookEdit, and SubagentStart
# hook for the coders: the wrapper that runs write-record.ts beside it. The hook's rules live in the header of
# write-record.ts.
#
# Contract:
#   stdin  : the payload of the hook, handed to write-record.ts, unless it is
#            sure to record nothing: it names no coder and its session has no
#            open record. A payload it cannot read with certainty (a cwd with a
#            backslash) is handed over.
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

payload=$(cat)

# True when no coder is named and no record of the session is open in the repository of the cwd.
records_nothing() {
  case $payload in *task-coder* | *simple-coder*) return 1 ;; esac
  # The quotes of a text inside the payload are escaped, so only a key matches.
  local id_re='"session_id"[[:space:]]*:[[:space:]]*"([A-Za-z0-9._-]+)"' cwd_re='"cwd"[[:space:]]*:[[:space:]]*"(/[^"\\]*)"' id dir
  [[ $payload =~ $id_re ]] || return 1
  id=${BASH_REMATCH[1]}
  [[ $payload =~ $cwd_re ]] || return 1
  dir=${BASH_REMATCH[1]%/}
  case $dir/ in *//* | */./* | */../*) return 1 ;; esac
  while [ ! -e "$dir/.git" ]; do
    [ -n "$dir" ] || return 0
    dir=${dir%/*}
  done
  [ ! -e "$dir/.temp/viber/records/$id" ]
}
records_nothing && exit 0
printf '%s' "$payload" | node "${0%[/\\]*}/write-record.ts" 2>/dev/null || true
exit 0
