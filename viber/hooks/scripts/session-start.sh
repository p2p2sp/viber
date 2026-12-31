#!/usr/bin/env bash
# viber / SessionStart hook.
#
# Shows the user the loaded plugin version, with a note when the project's
# config file is at another schema than this version's, and injects the manifest
# into the MAIN session's context (SessionStart never fires for sub-agents).
#
# Contract:
#   stdin  : the hook payload; only "transcript_path" is read.
#   env    : CLAUDE_PLUGIN_ROOT, the plugin root; unset -> two levels above
#            this script.
#            CLAUDE_PROJECT_DIR, a directory of the project; unset -> the cwd.
#   stdout : { "systemMessage": "viber <version>[<schema note>]",
#              "hookSpecificOutput": { "hookEventName": "SessionStart",
#                                      "additionalContext": "<manifest>" } }
#            without additionalContext when hooks/content/manifest.md is empty
#            or unreadable.
#   exit 0 : always (fail open).
#
# <version> is the "version" of .claude-plugin/plugin.json, "dev" when it
# cannot be read.
# Schema note: the column-0 `schema:` number of `.claude/viber.yml` at the
# git top level of the project directory (the directory itself outside a
# repository; 0 when the line is absent or not a number) against the one of
# `skills/setup/templates/viber.yml`:
#   lower  -> " - .claude/viber.yml is at schema <n>, this version expects <m>: run /viber:setup to migrate it"
#   higher -> " - .claude/viber.yml is at schema <n>, newer than this version's <m>: update the viber plugin"
# Equal numbers, no project file or no readable template -> no note.
# The manifest is injected as it is, bar `{{SESSION_ID}}`: wrapping markers and
# any preamble live in manifest.md, not here.
# {{SESSION_ID}}: names the directory of the session under .temp/viber/. The
# local time to the millisecond as 17 digits (the last 3 random where `date`
# knows no %N), never Claude Code's session id. After a compaction the one an
# earlier injection left in the transcript, so a running build keeps its state.
# `resume` is excluded by the matcher in hooks.json: the prior injection
# reloads with the transcript.

set -u
# NB: no `set -e` -- fail open requires swallowing non-zero exits.

root="${CLAUDE_PLUGIN_ROOT:-}"
[ -z "$root" ] && root="$(cd "$(dirname "$0")/../.." 2>/dev/null && pwd)"

escape_for_json() {
  local s="$1"
  s="${s//\\/\\\\}"
  s="${s//\"/\\\"}"
  s="${s//$'\n'/\\n}"
  s="${s//$'\r'/\\r}"
  s="${s//$'\t'/\\t}"
  printf '%s' "$s"
}

payload="$(cat 2>/dev/null)"

# Prints the id an earlier injection left in the transcript, else a new one.
session_id() {
  local path_re='"transcript_path"[[:space:]]*:[[:space:]]*"([^"]+)"' file id="" now
  if [[ $payload =~ $path_re ]]; then
    file="${BASH_REMATCH[1]//\\\\//}"
    # The quotes of a text inside a record are escaped, so only an injection matches.
    [ -f "$file" ] && id="$(LC_ALL=C grep '"type":"hook_additional_context"' "$file" 2>/dev/null \
      | LC_ALL=C grep -oE '<session-id>`: `[0-9]{17}`' | tail -n 1 | tr -cd '0-9')"
  fi
  if [ -z "$id" ]; then
    now="$(date +%Y%m%d%H%M%S%N 2>/dev/null)"
    if [[ $now =~ ^[0-9]{23}$ ]]; then
      id="${now:0:17}"
    else
      id="${now:0:14}$(printf '%03d' "$((RANDOM % 1000))")"
    fi
  fi
  printf '%s' "$id"
}

version="$(grep -m1 -oE '"version"[[:space:]]*:[[:space:]]*"[^"]*"' "$root/.claude-plugin/plugin.json" 2>/dev/null \
  | sed -E 's/.*"([^"]*)"$/\1/')"
[ -z "$version" ] && version="dev"
banner="viber ${version}"

# Prints the number of the column-0 `schema:` line of file $1, 0 when the line
# is absent or not a number. Prints nothing when the file cannot be read.
schema_of() {
  local line
  [ -f "$1" ] && [ -r "$1" ] || return 1
  line="$(grep -m1 -E '^schema:' "$1" 2>/dev/null | tr -d '\r')"
  line="${line#schema:}"
  line="${line%%#*}"
  line="${line//[[:space:]]/}"
  case "$line" in
    ''|*[!0-9]*) printf '0' ;;
    *) printf '%s' "$((10#$line))" ;;
  esac
}

project="${CLAUDE_PROJECT_DIR:-$PWD}"
top="$(git -C "$project" rev-parse --show-toplevel 2>/dev/null)"
[ -n "$top" ] && project="$top"
expected="$(schema_of "$root/skills/setup/templates/viber.yml")"
actual="$(schema_of "$project/.claude/viber.yml")"
if [ -n "$expected" ] && [ -n "$actual" ]; then
  if [ "$actual" -lt "$expected" ]; then
    banner="${banner} - .claude/viber.yml is at schema ${actual}, this version expects ${expected}: run /viber:setup to migrate it"
  elif [ "$actual" -gt "$expected" ]; then
    banner="${banner} - .claude/viber.yml is at schema ${actual}, newer than this version's ${expected}: update the viber plugin"
  fi
fi

manifest="$(cat "$root/hooks/content/manifest.md" 2>/dev/null)"
manifest="${manifest//"{{SESSION_ID}}"/$(session_id)}"

# `systemMessage` MUST stay top-level: nested in `hookSpecificOutput` it is
# silently ignored by Claude Code.
if [ -z "$manifest" ]; then
  printf '{"systemMessage":"%s","hookSpecificOutput":{"hookEventName":"SessionStart"}}\n' \
    "$(escape_for_json "$banner")"
  exit 0
fi

printf '{"systemMessage":"%s","hookSpecificOutput":{"hookEventName":"SessionStart","additionalContext":"%s"}}\n' \
  "$(escape_for_json "$banner")" \
  "$(escape_for_json "$manifest")"
exit 0
