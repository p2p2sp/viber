#!/usr/bin/env bash
# spec-paths.sh <slug> [--split] [<mockup>]
# spec-paths.sh --next <outcome> [<mockup>]
# spec-paths.sh --phase <outcome>
#
# Names the files of one phase of a change. Creates nothing but, when <mockup>
# is given, its copy as the one mockup of the change, beside the phase
# directories, so every phase reads the same file and it is committed once, and
# the phases file --next migrates.
#   <slug>   : a new change, `<stamp>_<slug>` (newChange of
#              viber/scripts/lib/spec-years.ts), its first phase `P1`.
#              `--split`: the change has phases, `phases:` is printed too.
#   --next   : the next phase of the change whose previous phase wrote
#              <outcome> (`<change>/<P dir>/outcome.md`): its directory is
#              chosen by viber/scripts/lib/phase-dir.ts (`P<n>` or
#              `P<n>-<k>`), through phase-dir.ts beside this script. An
#              outcome of the old layout (`<stamp>_<slug>/outcome.md`): that
#              directory is the change, its `## Phases` section written to
#              its missing phases.md.
#   --phase  : names no file, writes nothing: prints what the next phase of that
#              change needs of its phases file, which holds every built phase
#              too: the shared facts, the first phase without ` (built)`, the
#              titles of those behind it; `NO PHASE LEFT` with none.
#   reads  : <root>/.claude/viber.yml, `build.specifications`, a direct
#            child of `build:`: the directory under docs/ holding the changes.
#            No file, no key, or a value that is empty, `.`, `..` or holds a
#            slash: `specs`. lib/build-config.ts of the full-implementor skill
#            reads the key by the same rules.
#   stdout : phases: <change dir>/phases.md, relative to <root>. With --split
#              or --next only.
#            intent: <phase dir>/intent.md
#              the confirmed interview.
#            prototype: <change dir>/prototype.html
#              with <mockup> only: another mockup replaces the file, the file
#              itself given as <mockup> stays as it is. mockupFileOf of
#              viber/scripts/lib/phase-dir.ts looks for it there.
#            <phase dir> of a new change:
#            <root>/docs/<specifications>/<year>/<change>/P1, <year> the first
#            four digits of the stamp (changeDir of viber/scripts/lib/spec-years.ts).
#   stderr : with --phase and --next, `spec-paths.sh: the run is still open:
#            <outcome> - resume it with <command>` while a phase directory of
#            the change holds work/ (<outcome> its outcome.md, written yet or
#            not; no command when no work/plan.md tells the flow);
#            `spec-paths.sh: cannot read the outcome: <outcome>`.
#   exit  : 0 ok, 1 the copy failed, --phase or --next refused, 2 bad usage or an
#           unreadable <mockup>
# Dependencies: bash 3.2+, awk, mkdir, cp, node 22.18+; git when
# the working directory is a repository.

set -u

usage() {
  echo "usage: spec-paths.sh <slug> [--split] [<mockup>] | spec-paths.sh --next <outcome> [<mockup>] | spec-paths.sh --phase <outcome>   (slug: lowercase words and digits joined by single hyphens)" >&2
  exit 2
}

slug_re='^[a-z0-9]+(-[a-z0-9]+)*$'
next="" split=""
if [ "${1:-}" = "--phase" ]; then
  [ $# -eq 2 ] && [ -n "$2" ] || usage
  node "${0%[/\\]*}/phase-dir.ts" --phase "$2"
  exit $?
fi
if [ "${1:-}" = "--next" ]; then
  [ $# -ge 2 ] && [ -n "$2" ] || usage
  next="$2"
  shift 2
else
  slug="${1:-}"
  [ $# -ge 1 ] && [[ "$slug" =~ $slug_re ]] || usage
  shift
  if [ "${1:-}" = "--split" ]; then
    split=1
    shift
  fi
fi
[ $# -le 1 ] || usage
mockup="${1:-}"
if [ $# -eq 1 ] && [ ! -r "$mockup" -o ! -f "$mockup" ]; then
  echo "spec-paths.sh: cannot read the mockup $mockup" >&2
  exit 2
fi

root="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"

if [ -n "$next" ]; then
  phase_dir="$(node "${0%[/\\]*}/phase-dir.ts" "$next")" || exit $?
  change_dir="${phase_dir%/*}"
else
  specifications="specs"
  if [ -f "$root/.claude/viber.yml" ]; then
    specifications="$(awk -v dir="$specifications" '
      { sub(/\r$/, ""); sub(/[ \t]+#.*$/, "") }
      /^[ \t]*(#|$)/ { next }
      /^[^ \t]/ { inside = ($0 ~ /^build[ \t]*:/); child = 0; next }
      !inside { next }
      { match($0, /^[ \t]+/); if (!child) child = RLENGTH }
      RLENGTH == child && /^[ \t]+specifications[ \t]*:/ {
        sub(/^[ \t]+specifications[ \t]*:[ \t]*/, ""); sub(/[ \t]+$/, "")
        if ($0 ~ /^".*"$/ || $0 ~ /^\047.*\047$/) $0 = substr($0, 2, length($0) - 2)
        value = $0
      }
      END { print (value != "" && value != "." && value != ".." && value !~ /[\/\\]/) ? value : dir }
    ' "$root/.claude/viber.yml")"
  fi
  name="$(node "${0%[/\\]*}/phase-dir.ts" --new "$slug")" || exit $?
  change_dir="$root/docs/$specifications/${name%%-*}/$name"
  phase_dir="$change_dir/P1"
fi

if [ -n "$split" ] || [ -n "$next" ]; then
  echo "phases: ${change_dir#"$root"/}/phases.md"
fi
echo "intent: $phase_dir/intent.md"
if [ -n "$mockup" ]; then
  prototype="$change_dir/prototype.html"
  if ! [ "$mockup" -ef "$prototype" ] && { ! mkdir -p "$change_dir" || ! cp "$mockup" "$prototype"; }; then
    echo "spec-paths.sh: cannot copy the mockup to $prototype" >&2
    exit 1
  fi
  echo "prototype: $prototype"
fi
