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
#   argv   : none | --target <branch>. --target names the branch the pull
#            request targets. Anything else (an unknown flag, a missing or
#            empty value) -> exit 2 with one ERROR line on stderr and nothing
#            on stdout.
#   cwd    : any directory inside the host repository - the script resolves the
#            repository root itself. Outside one, the answer is `no-repo`.
#   env    : none of its own; gh reads its usual auth and host config.
#   file   : the sibling plugin-root.sh (sourced); the sibling pr-branch.ts,
#            run by `node` with the current branch (it reads the `branching:`
#            group of .claude/viber.yml under the repository root: the target
#            of the matching type and the issue number of the branch name);
#            .github/pull_request_template.md.
#   gh     : `gh repo view` (repository URL and default branch), `gh pr list
#            --head <branch> --state open` (url), `gh issue view <n> --json
#            state` (the state of the number in the branch name: it joins ISSUE
#            only when OPEN, unless a Resolves footer names it, which asks no
#            call; a failed call, no such issue or a closed one leaves it out,
#            with no message) and `gh issue view <n> --json title` (the title of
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
#              ISSUE=<n>                           (0+, unique: the open issue number of the branch name first, then the numbers of the Resolves footers ascending)
#              ISSUE_TITLE=<title of the one ISSUE, empty with no ISSUE or a failed lookup>
#              ISSUE_TITLE=#<n> <title>            (with two or more ISSUE=: one line per ISSUE, same order; `(not read)` as the title when its lookup failed)
#              TEMPLATE=<repo-relative path or empty>
#              COMMIT=<short sha> <subject>        (0+, TARGET..HEAD oldest first)
#              TITLE=<[<ISSUE>] <ISSUE_TITLE> | empty>   (empty with no ISSUE, a failed lookup or two or more ISSUE=)
#              FOOTER=Closes #<n> | Refs #<n>      (one per ISSUE=, same order; Closes when CLOSES=yes)
#              BODY_FILE=<root>/.temp/viber/pr-create/body-<yyyy-mm-dd-HH-MM-SS>.md   (only named, never created here)
#              ASK=target                          (only with TARGET empty: never for a branch matching a type whose target resolves)
#              RERUN="<plugin root>/scripts/pr-facts.sh" --target "<branch>"   (with ASK=)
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
#            a duplicate stands once, at its first place. With one ISSUE its title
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
  echo "ERROR pr-facts.sh: usage: pr-facts.sh [--target <branch>]" >&2
  exit 2
}

target=""
case $# in
  0) ;;
  2)
    [ -n "$2" ] || usage
    case $1 in
      --target) target=$2 ;;
      *) usage ;;
    esac
    ;;
  *) usage ;;
esac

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

# The number of the branch name leads the list. One a Resolves footer already
# names is kept without a state check; any other joins only while its issue is
# open: a failed call, a missing or a closed issue leaves it out, silently.
if [ -n "$branch_issue" ]; then
  if printf '%s\n' "$issues" | grep -q -x "$branch_issue"; then
    issue_state=OPEN
  else
    issue_state=$(gh issue view "$branch_issue" --json state --jq '.state' 2>/dev/null | tr -d '\r' | sed -n '1p')
  fi
  if [ "$issue_state" = OPEN ]; then
    rest=$(printf '%s\n' "$issues" | grep -v -x "$branch_issue")
    issues=$(printf '%s\n%s\n' "$branch_issue" "$rest" | grep -v '^$')
  fi
fi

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
    t=$(gh issue view "$n" --json title --jq '.title' 2>/dev/null | tr -d '\r' | sed -n '1p')
    [ -n "$t" ] || t="(not read)"
    issue_titles="$issue_titles#$n $t
"
  done
elif [ "$issue_count" -eq 1 ]; then
  first_issue=$(printf '%s\n' "$issues" | sed -n '1p')
  issue_title=$(gh issue view "$first_issue" --json title --jq '.title' 2>/dev/null | tr -d '\r' | sed -n '1p')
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
    echo "ISSUE_TITLE=$t"
  done
else
  echo "ISSUE_TITLE=$issue_title"
fi
echo "TEMPLATE=$template"
printf '%s\n' "$commits" | while IFS= read -r c; do
  [ -n "$c" ] || continue
  echo "COMMIT=$c"
done
echo "TITLE=$title"
if [ "$closes" = yes ]; then footer_word=Closes; else footer_word=Refs; fi
printf '%s\n' "$issues" | while IFS= read -r n; do
  [ -n "$n" ] || continue
  echo "FOOTER=$footer_word #$n"
done
echo "BODY_FILE=$root/.temp/viber/pr-create/body-$(date +%Y-%m-%d-%H-%M-%S).md"
if [ -z "$target" ]; then
  echo "ASK=target"
  echo "RERUN=\"$plugin_root/scripts/pr-facts.sh\" --target \"<branch>\""
fi
exit 0
