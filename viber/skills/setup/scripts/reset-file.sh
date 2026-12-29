#!/usr/bin/env bash
#
# reset-file.sh - writes files setup owns in the host project from their bundled
# templates, an existing one saved first. The setup skill runs it only on the
# user's choice: `reset` or `replace` for a file bootstrap.sh found differing
# from its template, `install` for the runner of the checks and its workflow,
# not there yet. settings.json is not its file: merge-settings.sh --reset owns
# that one.
#
# Contract:
#   argv   : <name>... - one or more of "viber.yml" (<root>/.claude/viber.yml, from
#            templates/viber.yml), ".gitignore" (<root>/.gitignore, from
#            templates/gitignore.txt), "run.test.mts"
#            (<root>/.claude/checks/run.test.mts, from templates/run.test.mts)
#            and "viber-checks.yml" (<root>/.github/workflows/viber-checks.yml,
#            from templates/viber-checks.yml). Written in the order given; the
#            first that fails ends the run, those after it untouched.
#   cwd    : any directory inside the host project - the repository root is
#            resolved here, the cwd itself outside a repository.
#   env    : none.
#   writes : each target, staged in <target>.tmp and renamed over it. An
#            existing one is first copied to
#            <root>/.temp/viber/setup/<name>.bak (overwritten on every reset);
#            a failed backup leaves the target untouched.
#   stdout : exactly one line per file reached:
#              <name>: reset from template (previous file saved to .temp/viber/setup/<name>.bak)
#              <name>: created from template
#              <name>: backup failed - left untouched (<message>)
#              <name>: template missing at <path> - skipped
#              <name>: write failed (cannot write <path>)
#   exit   : 0 every file reset or created; 1 a template is missing or an
#            argument is wrong (nothing is written on a wrong one); 2 a backup or a write
#            failed.
#
set -u

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

root="$(git rev-parse --show-toplevel 2>/dev/null || true)"
if [ -z "$root" ] || [ ! -d "$root" ]; then
  root="$(pwd -W 2>/dev/null || pwd)"
fi

# Sets `template` and `target` of one name; fails on an unknown one.
locate() {
  case "$1" in
    viber.yml)
      template="$here/../templates/viber.yml"
      target="$root/.claude/viber.yml"
      ;;
    .gitignore)
      template="$here/../templates/gitignore.txt"
      target="$root/.gitignore"
      ;;
    run.test.mts)
      template="$here/../templates/run.test.mts"
      target="$root/.claude/checks/run.test.mts"
      ;;
    viber-checks.yml)
      template="$here/../templates/viber-checks.yml"
      target="$root/.github/workflows/viber-checks.yml"
      ;;
    *) return 1 ;;
  esac
}

usage() {
  echo "usage: reset-file.sh viber.yml|.gitignore|run.test.mts|viber-checks.yml ..." >&2
  exit 1
}

[ "$#" -gt 0 ] || usage
for name in "$@"; do
  locate "$name" || usage
done

for name in "$@"; do
  locate "$name"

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
  else
    rm -f "$target.tmp" 2>/dev/null
    echo "$name: write failed (cannot write $target)"
    exit 2
  fi
done
exit 0
