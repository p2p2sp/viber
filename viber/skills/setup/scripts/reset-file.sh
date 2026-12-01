#!/usr/bin/env bash
#
# reset-file.sh - replaces one file setup seeds in the host project with its
# bundled template, the old one saved first. The setup skill runs it only on
# the user's choice of `reset` for a file bootstrap.sh found differing from
# its template. settings.json is not its file: merge-settings.sh --reset owns
# that one.
#
# Contract:
#   argv   : <name> - "viber.yml" (<root>/.claude/viber.yml, from
#            templates/viber.yml) or ".gitignore" (<root>/.gitignore, from
#            templates/gitignore.txt).
#   cwd    : any directory inside the host project - the repository root is
#            resolved here, the cwd itself outside a repository.
#   env    : none.
#   writes : the target, staged in <target>.tmp and renamed over it. An
#            existing one is first copied to
#            <root>/.temp/viber/setup/<name>.bak (overwritten on every reset);
#            a failed backup leaves the target untouched.
#   stdout : exactly one line:
#              <name>: reset from template (previous file saved to .temp/viber/setup/<name>.bak)
#              <name>: created from template
#              <name>: backup failed - left untouched (<message>)
#              <name>: template missing at <path> - skipped
#              <name>: write failed (cannot write <path>)
#   exit   : 0 reset or created; 1 the template is missing or the argument is
#            wrong; 2 the backup or the write failed.
#
set -u

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
name="${1:-}"

root="$(git rev-parse --show-toplevel 2>/dev/null || true)"
if [ -z "$root" ] || [ ! -d "$root" ]; then
  root="$(pwd -W 2>/dev/null || pwd)"
fi

case "$#:$name" in
  1:viber.yml)
    template="$here/../templates/viber.yml"
    target="$root/.claude/viber.yml"
    ;;
  1:.gitignore)
    template="$here/../templates/gitignore.txt"
    target="$root/.gitignore"
    ;;
  *)
    echo "usage: reset-file.sh viber.yml|.gitignore" >&2
    exit 1
    ;;
esac

if [ ! -r "$template" ]; then
  echo "$name: template missing at $template - skipped"
  exit 1
fi

note=""
if [ -f "$target" ]; then
  backup_dir="$root/.temp/viber/setup"
  if ! err="$(mkdir -p "$backup_dir" 2>&1 && cp "$target" "$backup_dir/$name.bak" 2>&1)"; then
    echo "$name: backup failed - left untouched ($(printf '%s' "$err" | tr '\n' ' '))"
    exit 2
  fi
  note=" (previous file saved to .temp/viber/setup/$name.bak)"
fi

mkdir -p "$(dirname "$target")" 2>/dev/null
if cp "$template" "$target.tmp" 2>/dev/null && mv -f "$target.tmp" "$target" 2>/dev/null; then
  if [ -n "$note" ]; then
    echo "$name: reset from template$note"
  else
    echo "$name: created from template"
  fi
  exit 0
fi
rm -f "$target.tmp" 2>/dev/null
echo "$name: write failed (cannot write $target)"
exit 2
