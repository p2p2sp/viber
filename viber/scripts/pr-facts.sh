#!/bin/sh
#
# pr-facts.sh - resolves every fact `pr-create` needs to open a pull request for
# the current branch, as one fixed text block: whether a pull request can be
# opened at all, the target, the template, the type, the issues and the commits
# the pull request carries.
#
# It exists so the skill reads the situation through ONE pre-approved command:
# a hand-composed mix of `gh` and `git log` differs per run and each variant is
# a new, unapproved command. Self-verifying: a block is printed only after
# every check ran - the caller trusts it and never re-checks a stop reason, and
# nothing is pushed, created or changed here.
#
# Contract:
#   argv   : any number of arguments, in any order: `--target <branch>` names
#            the branch the pull request targets; an issue reference, `#<n>` or
#            a link `https://<host>/<owner>/<repo>/issues/<n>`, names an issue
#            the pull request is to carry (a link to the current repository
#            counts as its number, one to another repository is left out, see
#            LEFT_OUT=). Any other word, a bare number and any text that is no
#            reference (an apostrophe included) is guidance for the caller: it
#            adds no issue and no error. Only `--target` with a missing or empty
#            value -> exit 2 with one ERROR line on stderr and nothing on stdout.
#   cwd    : any directory inside the host repository - the script resolves the
#            repository root itself. Outside one, the answer is `no-repo`.
#   env    : none of its own; gh reads its usual auth and host config.
#   file   : the sibling plugin-root.sh (sourced); the sibling pr-branch.ts,
#            run by `node` with the current branch (it reads the `branching:`
#            group of .claude/viber.yml under the repository root: the target
#            of the matching type and the issue number of the branch name);
#            .github/pull_request_template.md.
#   gh     : `gh repo view` (repository URL and default branch), `gh pr list
#            --head <branch> --state open` (url), one `gh api graphql` for the
#            state and title of every issue below, and only when it fails, as
#            with an issue that does not exist, `gh issue view <n> --json
#            state` (the state of the number in the branch name: it joins ISSUE
#            only when OPEN, unless a Resolves footer names it, which asks no
#            call; a failed call, no such issue or a closed one leaves it out,
#            with no message; the state of each issue of an argument, checked
#            the same way, but a closed, missing or unreadable one is named in a
#            LEFT_OUT= line) and `gh issue view <n> --json title` (the title of
#            the one ISSUE, or of each ISSUE when there are two or more).
#            Never a create, never a push.
#   git    : read-only. The target is resolved as the remote-tracking ref of
#            the local target branch's own upstream (`branch.<target>.remote`
#            and `.merge`), else that of the head branch's remote
#            (`branch.<b>.remote`, else origin), else refs/heads/<target>;
#            nothing is fetched.
#   stdout : exit 0, lines in this order:
#              STATUS=ready|stop
#              REASON=no-gh|no-repo|detached|dirty|on-base|pr-exists|no-commits   (stop only)
#              PR_URL=<url>                        (pr-exists only)
#              SAY=<sentence of the reason>        (stop only, the last line)
#              REPO=<repository url>
#              BRANCH=<current branch>
#              DEFAULT=<default branch>
#              TARGET=<branch or empty>            (--target, else the target of the type the branch matches, else empty; empty too when that target resolves to no ref)
#              CLOSES=yes|no|                      (empty while TARGET is empty)
#              TYPE=feat|fix
#              ISSUE=<n>                           (0+, unique: the open issue number of the branch name first, then the issues of the arguments in the order given, then the numbers of the Resolves footers ascending)
#              ISSUE_TITLE=<title of the one ISSUE, empty with no ISSUE or a failed lookup>
#              ISSUE_TITLE=#<n> <title>            (with two or more ISSUE=: one line per ISSUE, same order; `(not read)` as the title when its lookup failed)
#              TEMPLATE=<repo-relative path or empty>
#              COMMIT=<short sha> <subject>        (0+, TARGET..HEAD oldest first)
#              TITLE=<[<ISSUE>] <ISSUE_TITLE> | empty>   (empty with no ISSUE, a failed lookup or two or more ISSUE=)
#              FOOTER=Closes #<n> | Refs #<n>      (one per ISSUE=, same order; Closes when CLOSES=yes)
#              LEFT_OUT=<ref> | <reason>           (0+, one per argument issue left out, in the order given: `#<n> | closed`, `#<n> | does not exist`, `#<n> | could not be read`, `<link> | another repository`; the block stays ready)
#              BODY_FILE=<root>/.temp/viber/pr-create/body-<yyyy-mm-dd-HH-MM-SS>.md   (only named, never created here)
#              ASK=target                          (only with TARGET empty: never for a branch matching a type whose target resolves)
#              RERUN="<plugin root>/scripts/pr-facts.sh" --target "<branch>" ["<ref>"]...   (with ASK=; every issue reference of the call, double-quoted, in the order given, so the rerun gives the same list and the same LEFT_OUT= lines)
#            <plugin root> is the invoked path cut before /scripts/ by the sibling
#            plugin-root.sh, as text (never pwd): C:/... for a C:\ or C:/ path;
#            <branch> stays a literal slot the caller fills with the answer.
#            A stop prints only STATUS=stop, REASON=, on pr-exists PR_URL=, and
#            last SAY=<the sentence of that reason, which the caller states and
#            never rewords>.
#            Stop checks, in order: no-gh, no-repo (not a repository, or gh
#            resolves no repository or default branch), detached, dirty
#            (tracked changes only), on-base (BRANCH is DEFAULT), pr-exists
#            (an open pull request with head BRANCH), no-commits (TARGET
#            resolves and nothing is ahead of it). A TARGET that resolves
#            nowhere gives no COMMIT line and no stop.
#            TARGET: --target; with none, the `target` of the type of the
#            `branching:` group whose `name` the branch starts with, up to the
#            first `{` of the name (the longest such prefix wins; a name with
#            no text before its first `{` matches nothing); else empty. A type's
#            `target` that resolves to no ref (by the rule of `git` above) leaves
#            TARGET empty: the block has ASK=target and RERUN= as with no match,
#            and the number of the branch name still joins ISSUE. A --target that
#            resolves nowhere stays TARGET. For a branch matching a type with a
#            resolving target the block has no ASK=target and no RERUN= line.
#            TYPE: fix when BRANCH starts with fix/ or hotfix/; feat otherwise. ISSUE: first the number the
#            branch name holds at the place of `{issue}` in the `name` of the
#            matched type (the whole name must match the pattern: literal text
#            literally, `{slug}` any text, `{issue}` digits; read also with
#            --target), when `gh` finds that issue open or a footer below
#            already names it, whatever its state; then the `Resolves
#            #<n>[, resolves #<n>]...` footers of the listed commits, ascending;
#            between them the issues of the arguments, in the order given, each
#            kept without a state check when a footer also names it (whatever
#            its state, no LEFT_OUT= line), else only while `gh` finds it open
#            (LEFT_OUT= otherwise); a link to another repository joins nothing
#            (not ISSUE=, TITLE= or FOOTER=) and is named in LEFT_OUT=; a
#            duplicate stands once, at its first place. With one ISSUE its title
#            gives ISSUE_TITLE and TITLE; with two or more every title is an
#            ISSUE_TITLE line and TITLE is empty. FOOTER= follows the order. TEMPLATE:
#            .github/pull_request_template.md when it exists, else empty.
#            CLOSES: yes when TARGET equals DEFAULT.
#   exit   : 0 with the block (a stop included); 1 with `ERROR pr-facts.sh: gh pr
#            list failed` on stderr and nothing on stdout when that lookup fails;
#            2 on bad arguments.
#
set -u

usage() {
  echo "ERROR pr-facts.sh: usage: pr-facts.sh [--target <branch>] [<issue>...]" >&2
  exit 2
}

target=""
refs=""
rerun_refs=""
nl='
'
# A reference is `#<digits>` or `https://<host>/<owner>/<repo>/issues/<digits>`
# of plain URL characters; every other word is ignored.
while [ $# -gt 0 ]; do
  case $1 in
    --target)
      [ $# -ge 2 ] && [ -n "$2" ] || usage
      target=$2
      shift
      ;;
    \#[0-9]*)
      case ${1#\#} in
        *[!0-9]*) ;;
        *) refs="$refs$1$nl" ;;
      esac
      ;;
    https://*/issues/[0-9]*)
      case $1 in
        *[!A-Za-z0-9._:/-]*) ;;
        *)
          link_base=${1%/issues/*}
          link_n=${1##*/}
          case $link_n in
            *[!0-9]*) ;;
            *)
              case ${link_base#https://} in
                */*/*/* | *//* | /* | */ ) ;;
                */*/*) refs="$refs$1$nl" ;;
              esac
              ;;
          esac
          ;;
      esac
      ;;
  esac
  shift
done

. "$(dirname -- "$0")/plugin-root.sh"
plugin_root=$(plugin_root_of "$0" 1)
# The node part, by an absolute path: the script changes to the repository root below.
branch_ts=$(printf '%s/pr-branch.ts' "$(dirname -- "$0")" | tr '\\' '/')
case $branch_ts in
  /* | [A-Za-z]:*) ;;
  *) branch_ts=$(pwd)/$branch_ts ;;
esac

stop() {
  case $1 in
    no-gh) say="GitHub command line tool missing." ;;
    no-repo) say="No GitHub repository reachable." ;;
    detached) say="HEAD is detached; check out a branch." ;;
    dirty) say="Uncommitted changes to tracked files; commit them first." ;;
    on-base) say="The branch is the default branch; a pull request needs its own branch." ;;
    pr-exists) say="The branch already has an open pull request: ${2:-}." ;;
    no-commits) say="Nothing on the branch is ahead of its target." ;;
  esac
  printf 'STATUS=stop\nREASON=%s\n' "$1"
  [ -z "${2:-}" ] || printf 'PR_URL=%s\n' "$2"
  printf 'SAY=%s\n' "$say"
  exit 0
}

command -v gh >/dev/null 2>&1 || stop no-gh
root=$(git rev-parse --show-toplevel 2>/dev/null)
[ -n "$root" ] && cd "$root" 2>/dev/null || stop no-repo

info=$(gh repo view --json url,defaultBranchRef --jq '.url + "\n" + (.defaultBranchRef.name // "")' 2>/dev/null | tr -d '\r')
repo=$(printf '%s\n' "$info" | sed -n 1p)
default=$(printf '%s\n' "$info" | sed -n 2p)
[ -n "$repo" ] && [ -n "$default" ] || stop no-repo

branch=$(git symbolic-ref --short -q HEAD 2>/dev/null)
[ -n "$branch" ] || stop detached
[ -z "$(git status --porcelain --untracked-files=no 2>/dev/null)" ] || stop dirty
[ "$branch" != "$default" ] || stop on-base

# Sets tref to the ref of branch $1, first match wins: the remote-tracking ref of
# the local $1's own upstream (branch.<$1>.remote and .merge), then the one of
# the head branch's remote (origin when it has none or it is "."), then refs/heads/<$1>, else empty. A
# remote-tracking ref comes first because the pull request opens against the
# remote branch and a local one may hold unpushed commits; the target's own
# upstream comes before the head branch's remote, which in a fork workflow is
# the fork, whose copy of the target is often stale.
resolve_tref() {
  tref=""
  [ -n "$1" ] || return 0
  up_remote=$(git config --get "branch.$1.remote" 2>/dev/null)
  up_merge=$(git config --get "branch.$1.merge" 2>/dev/null)
  case "$up_merge" in
    refs/heads/?*)
      if [ -n "$up_remote" ] && [ "$up_remote" != . ] \
        && git rev-parse -q --verify "refs/remotes/$up_remote/${up_merge#refs/heads/}^{commit}" >/dev/null 2>&1; then
        tref=refs/remotes/$up_remote/${up_merge#refs/heads/}
        return 0
      fi
      ;;
  esac
  rt_remote=$(git config --get "branch.$branch.remote" 2>/dev/null)
  case "$rt_remote" in "" | .) rt_remote=origin ;; esac
  if git rev-parse -q --verify "refs/remotes/$rt_remote/$1^{commit}" >/dev/null 2>&1; then
    tref=refs/remotes/$rt_remote/$1
  elif git rev-parse -q --verify "refs/heads/$1^{commit}" >/dev/null 2>&1; then
    tref=refs/heads/$1
  fi
}

if ! pr_raw=$(gh pr list --head "$branch" --state open --json url --jq '.[] | .url' 2>/dev/null); then
  echo "ERROR pr-facts.sh: gh pr list failed" >&2
  exit 1
fi
prs=$(printf '%s\n' "$pr_raw" | tr -d '\r' | sed -n 1p)
[ -z "$prs" ] || stop pr-exists "$prs"

# The node part reads the `branching:` group for the branch: line 1 the target of
# the type it matches, line 2 the issue number its name holds. Both stay empty when
# none matches, the group or the file is missing, or node fails (no message). An explicit
# --target wins over the type's target; the number is read all the same.
# Any failure of node (missing, too old for .ts, non-zero exit) gives no output at all.
branch_out=$(node "$branch_ts" "$branch" 2>/dev/null) || branch_out=""
branch_out=$(printf '%s' "$branch_out" | tr -d '\r')
type_target=""
if [ -z "$target" ]; then
  type_target=$(printf '%s\n' "$branch_out" | sed -n 1p)
  target=$type_target
fi
branch_issue=$(printf '%s\n' "$branch_out" | sed -n 2p)
case $branch_issue in *[!0-9]*) branch_issue="" ;; esac

resolve_tref "$target"
# A type's target that resolves to no ref is no target: it is asked for. An
# explicit --target that resolves nowhere stays as given.
if [ -n "$type_target" ] && [ -z "$tref" ]; then target=""; fi

commits=""
issues=""
if [ -n "$tref" ]; then
  ahead=$(git rev-list --count "$tref..HEAD" 2>/dev/null)
  [ "${ahead:-0}" -gt 0 ] || stop no-commits
  commits=$(git log --reverse --format='%h %s' "$tref..HEAD" 2>/dev/null | tr -d '\r')
  issues=$(git log --format=%B "$tref..HEAD" 2>/dev/null | grep -E '^Resolves[[:space:]]+#[0-9]+' | grep -o -E '#[0-9]+' | tr -d '#' | sort -n -u)
fi

# The issue list: the number of the branch name first, then the issues of the
# arguments in the order given, then the Resolves footers ascending, each number
# once. A number a footer names is kept without a state check; any other joins
# only while its issue is open. The branch number that fails is left out
# silently, an argument issue is named in a LEFT_OUT= line.
footers=$issues
issues=""
left_out=""
in_list() { printf '%s\n' "$2" | grep -q -x "$1"; }
add_issue() { in_list "$1" "$issues" || issues="$issues$1$nl"; }
# The number of reference $1 without leading zeros into n: empty for zero and for
# a link to another repository, which sets foreign.
repo_lc=$(printf '%s' "$repo" | tr 'A-Z' 'a-z')
ref_number() {
  foreign=""
  case $1 in
    \#*) n=${1#\#} ;;
    *)
      n=${1##*/}
      link_base=$(printf '%s' "${1%/issues/*}" | tr 'A-Z' 'a-z')
      [ "$link_base" = "$repo_lc" ] || { foreign=yes; n=""; }
      ;;
  esac
  n=$(printf '%s' "$n" | sed 's/^0*//')
}
# `<n> <state> <title>` of every issue the block may name, read in one request.
# Empty when gh fails, as it does when one of them does not exist: each is then
# asked for alone, which tells that one from a failed call.
known=$(
  numbers=$(
    {
      printf '%s\n' "$branch_issue" "$footers"
      printf '%s' "$refs" | while IFS= read -r ref; do ref_number "$ref"; printf '%s\n' "$n"; done
    } | sed 's/^0*//' | grep . | sort -n -u
  )
  [ -n "$numbers" ] || exit 0
  path=${repo#https://}
  owner=${path#*/}
  fields=$(for n in $numbers; do printf 'i%s:issueOrPullRequest(number:%s){...on Issue{state title} ...on PullRequest{state title}} ' "$n" "$n"; done)
  gh api graphql --hostname "${path%%/*}" -f "query={repository(owner:\"${owner%%/*}\",name:\"${owner#*/}\"){$fields}}" \
    --jq '.data.repository | to_entries[] | "\(.key[1:]) \(.value.state) \(.value.title)"' 2>/dev/null
) || known=""
known=$(printf '%s\n' "$known" | tr -d '\r')
known_line() { printf '%s\n' "$known" | grep "^$1 " | sed -n 1p; }
# The title of issue $1, empty when it cannot be read.
title_of() {
  known_issue=$(known_line "$1")
  if [ -n "$known_issue" ]; then
    printf '%s\n' "$known_issue" | sed 's/^[0-9]* [A-Z]* //'
  else
    gh issue view "$1" --json title --jq '.title' 2>/dev/null | tr -d '\r' | sed -n 1p
  fi
}
# Sets issue_state to OPEN, CLOSED, MISSING (gh finds no such issue) or UNREAD.
read_state() {
  known_issue=$(known_line "$1")
  if [ -n "$known_issue" ]; then
    case $known_issue in
      "$1 OPEN "*) issue_state=OPEN ;;
      "$1 CLOSED "*) issue_state=CLOSED ;;
      *) issue_state=UNREAD ;;
    esac
    return 0
  fi
  state_out=$(gh issue view "$1" --json state --jq '.state' 2>&1)
  if [ $? -eq 0 ]; then
    issue_state=$(printf '%s\n' "$state_out" | tr -d '\r' | grep -x -E 'OPEN|CLOSED' | sed -n 1p)
    [ -n "$issue_state" ] || issue_state=UNREAD
  elif printf '%s\n' "$state_out" | grep -q -i 'could not resolve to an issue'; then
    issue_state=MISSING
  else
    issue_state=UNREAD
  fi
}

if [ -n "$branch_issue" ]; then
  if in_list "$branch_issue" "$footers"; then
    issue_state=OPEN
  else
    read_state "$branch_issue"
  fi
  [ "$issue_state" != OPEN ] || add_issue "$branch_issue"
fi

seen=""
left_out_refs=""
while IFS= read -r ref; do
  [ -n "$ref" ] || continue
  rerun_refs="$rerun_refs \"$ref\""
  ref_number "$ref"
  if [ -n "$foreign" ]; then
    in_list "$ref" "$left_out_refs" || { left_out_refs="$left_out_refs$ref$nl"; left_out="${left_out}LEFT_OUT=$ref | another repository$nl"; }
    continue
  fi
  [ -n "$n" ] || continue
  in_list "$n" "$seen" && continue
  seen="$seen$n$nl"
  in_list "$n" "$issues" && continue
  if in_list "$n" "$footers"; then
    add_issue "$n"
    continue
  fi
  read_state "$n"
  case $issue_state in
    OPEN) add_issue "$n" ;;
    CLOSED) left_out="${left_out}LEFT_OUT=#$n | closed$nl" ;;
    MISSING) left_out="${left_out}LEFT_OUT=#$n | does not exist$nl" ;;
    *) left_out="${left_out}LEFT_OUT=#$n | could not be read$nl" ;;
  esac
done <<EOF_REFS
$refs
EOF_REFS
for n in $footers; do add_issue "$n"; done
issues=$(printf '%s' "$issues" | grep -v '^$')

type=feat
case $branch in fix/*|hotfix/*) type=fix ;; esac

# One issue: its title becomes the pull request title (a failed lookup leaves it
# empty, so the caller states the title itself). Two or more: every title is read,
# in the order of the list, and the title is left to the caller.
issue_title=""
issue_titles=""
issue_count=$(printf '%s\n' "$issues" | grep -c .)
if [ "$issue_count" -ge 2 ]; then
  for n in $issues; do
    t=$(title_of "$n")
    [ -n "$t" ] || t="(not read)"
    issue_titles="$issue_titles#$n $t
"
  done
elif [ "$issue_count" -eq 1 ]; then
  first_issue=$(printf '%s\n' "$issues" | sed -n '1p')
  issue_title=$(title_of "$first_issue")
fi

template=""
if [ -f .github/pull_request_template.md ]; then
  template=.github/pull_request_template.md
fi

title=""
if [ "$issue_count" -eq 1 ] && [ -n "$issue_title" ]; then
  title="[$first_issue] $issue_title"
fi

closes=""
if [ -n "$target" ]; then
  if [ "$target" = "$default" ]; then closes=yes; else closes=no; fi
fi

# Free text goes through printf: the echo of sh rewrites a backslash in it.
echo "STATUS=ready"
echo "REPO=$repo"
echo "BRANCH=$branch"
echo "DEFAULT=$default"
echo "TARGET=$target"
echo "CLOSES=$closes"
echo "TYPE=$type"
printf '%s\n' "$issues" | while IFS= read -r n; do
  [ -n "$n" ] || continue
  echo "ISSUE=$n"
done
if [ "$issue_count" -ge 2 ]; then
  printf '%s' "$issue_titles" | while IFS= read -r t; do
    printf '%s\n' "ISSUE_TITLE=$t"
  done
else
  printf '%s\n' "ISSUE_TITLE=$issue_title"
fi
echo "TEMPLATE=$template"
printf '%s\n' "$commits" | while IFS= read -r c; do
  [ -n "$c" ] || continue
  printf '%s\n' "COMMIT=$c"
done
printf '%s\n' "TITLE=$title"
if [ "$closes" = yes ]; then footer_word=Closes; else footer_word=Refs; fi
printf '%s\n' "$issues" | while IFS= read -r n; do
  [ -n "$n" ] || continue
  echo "FOOTER=$footer_word #$n"
done
printf '%s' "$left_out"
echo "BODY_FILE=$root/.temp/viber/pr-create/body-$(date +%Y-%m-%d-%H-%M-%S).md"
if [ -z "$target" ]; then
  echo "ASK=target"
  echo "RERUN=\"$plugin_root/scripts/pr-facts.sh\" --target \"<branch>\"$rerun_refs"
fi
exit 0
