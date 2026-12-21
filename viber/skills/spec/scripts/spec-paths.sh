#!/usr/bin/env bash
# spec-paths.sh <slug> [--split] [<mockup>]
# spec-paths.sh --next <outcome> [<mockup>]
#
# Names the files of one phase of a change. Creates nothing but, when <mockup>
# is given, its copy beside the spec, so the mockup is committed with the phase,
# and the phases file --next migrates.
#   <slug>   : a new change, `<stamp>_<slug>`, its first phase `P1`.
#              `--split`: the change has phases, `phases:` is printed too.
#   --next   : the next phase of the change whose previous phase wrote
#              <outcome> (`<change>/<P dir>/outcome.md`): its directory is
#              chosen by viber/scripts/lib/phase-dir.ts (`P<n>` or
#              `P<n>-<k>`), through phase-dir.ts beside this script. An
#              outcome of the old layout (`<stamp>_<slug>/outcome.md`): that
#              directory is the change, its `## Phases` section written to
#              its missing phases.md.
#   reads  : <root>/.claude/viber.yml, `specifications` of its `directories:`
#            group alone: the directory under docs/ holding the changes. No
#            file, no group, or a value that is empty, `.`, `..` or holds a
#            slash: `specs`. lib/build-config.ts of the spec-implementor skill
#            reads the group by the same rules.
#   stdout : spec: <phase dir>/spec.md
#            intent: <root>/.temp/viber/<change>-<P dir>/intent.md
#            review: <root>/.temp/viber/<change>-<P dir>/spec-review.md
#            phases: <change dir>/phases.md, relative to <root>: the spec
#              names it so in a committed line. With --split or --next only.
#            prototype: <phase dir>/prototype.html
#              with <mockup> only. lib/build-cut.ts of the spec-implementor skill
#              looks for the file under that name.
#            <phase dir> of a new change: <root>/docs/<specifications>/<change>/P1.
#   stderr : `spec-paths.sh: the run is still open: <outcome>` while a phase
#            directory of the change holds work/ (<outcome> its outcome.md);
#            `spec-paths.sh: cannot read the outcome: <outcome>`.
#   exit  : 0 ok, 1 the copy failed or --next refused, 2 bad usage or an
#           unreadable <mockup>
# Dependencies: bash 3.2+, date, awk, mkdir, cp, node 22.18+ (--next); git when
# the working directory is a repository.

set -u

usage() {
  echo "usage: spec-paths.sh <slug> [--split] [<mockup>] | spec-paths.sh --next <outcome> [<mockup>]   (slug: lowercase words and digits joined by single hyphens)" >&2
  exit 2
}

slug_re='^[a-z0-9]+(-[a-z0-9]+)*$'
next="" split="" slug=""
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
  chosen="$(node "${0%[/\\]*}/phase-dir.ts" "$next")" || exit $?
  phase_dir="${chosen%%$'\n'*}"
  key="${chosen#*$'\n'}"
  change_dir="${phase_dir%/*}"
else
  specifications="specs"
  if [ -f "$root/.claude/viber.yml" ]; then
    specifications="$(awk -v dir="$specifications" '
      { sub(/\r$/, ""); sub(/[ \t]+#.*$/, "") }
      /^[ \t]*(#|$)/ { next }
      /^[^ \t]/ { inside = ($0 ~ /^directories[ \t]*:/); next }
      inside && /^[ \t]+specifications[ \t]*:/ {
        sub(/^[ \t]+specifications[ \t]*:[ \t]*/, ""); sub(/[ \t]+$/, "")
        if ($0 ~ /^".*"$/ || $0 ~ /^\047.*\047$/) $0 = substr($0, 2, length($0) - 2)
        if ($0 != "" && $0 != "." && $0 != ".." && $0 !~ /[\/\\]/) dir = $0
      }
      END { print dir }
    ' "$root/.claude/viber.yml")"
  fi
  # Stamp down to the second: two changes on one topic never share a directory.
  name="$(date +%Y-%m-%d-%H-%M-%S)_$slug"
  change_dir="$root/docs/$specifications/$name"
  phase_dir="$change_dir/P1"
  key="$name-P1"
fi

echo "spec: $phase_dir/spec.md"
echo "intent: $root/.temp/viber/$key/intent.md"
echo "review: $root/.temp/viber/$key/spec-review.md"
if [ -n "$split" ] || [ -n "$next" ]; then
  echo "phases: ${change_dir#"$root"/}/phases.md"
fi
if [ -n "$mockup" ]; then
  if ! mkdir -p "$phase_dir" || ! cp "$mockup" "$phase_dir/prototype.html"; then
    echo "spec-paths.sh: cannot copy the mockup to $phase_dir/prototype.html" >&2
    exit 1
  fi
  echo "prototype: $phase_dir/prototype.html"
fi
