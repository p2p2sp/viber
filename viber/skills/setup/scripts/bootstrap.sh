#!/usr/bin/env bash
#
# bootstrap.sh - seeds the host project for a viber run. Idempotent: it
# never overwrites a file the project already carries, so a second run is a
# no-op that still reports the truth. A file that differs from its template is
# named in an `ASK:` line: the skill asks the user, and only the command of
# the user's choice replaces it.
#
# It is one script rather than a handful of inline commands because a `!` preload
# is permission-checked as ONE command: a compound `test && cp && grep` would ask
# for approval per member and stall the skill load on any mode that does not
# auto-accept.
#
# Contract:
#   argv   : none.
#   cwd    : any directory inside the host project - the repository root is
#            resolved here. Outside a repository, the cwd is the base (`pwd -W`
#            in Git Bash, so the printed path is the C:/ form a Windows reader
#            opens as written).
#   env    : none.
#   writes : <root>/.claude/viber.yml (copied from templates/viber.yml
#                                      only when absent; an existing one is
#                                      never changed, only compared with the
#                                      template by `branching.sh compare`: byte
#                                      for byte, the `branching:` group left out)
#            <root>/.gitignore        (seeded from templates/gitignore.txt when the
#                                      project has none, otherwise ".temp/" is
#                                      appended only when no rule ignores it;
#                                      then compared byte for byte with the
#                                      template)
#   reads  : <root>/.claude/checks/findings.md (existence only, by `migrate.sh
#                                      check`: the file of the findings registry
#                                      an earlier version kept)
#            <root>/.claude/settings.json (never written - compared byte for
#                                      byte with templates/settings.json; the
#                                      skill asks merge, reset or keep only
#                                      when it differs)
#            <root>/.claude/checks/run.test.mts and
#            <root>/.github/actions/viber-checks/action.yml (never written -
#                                      compared byte for byte with its template;
#                                      reset-file.sh installs or replaces them)
#            <root>/.github/workflows/ (never written - does a workflow run the
#                                      checks, see checks-ci.sh)
#            the URL of the remote `origin`, or without one of the first remote
#                                      (is its host GitHub: github.com, a host
#                                      name or ssh alias holding "github", or
#                                      *.ghe.com; no network)
#            <root>/CLAUDE.md         (existence only, never read, never written -
#                                      the skill reads its content through the
#                                      absolute path printed below)
#            gh on PATH               (existence checked here, never installed;
#                                      viber talks to GitHub through it. gh is
#                                      run only by branching.sh, when viber.yml
#                                      carries no `branching:` group: the list
#                                      of merged pull requests, and the default
#                                      branch when no type is found)
#   stdout : one result line per item - the skill carries them into its report
#            verbatim and never re-verifies them. The settings line is
#            exactly "settings.json: absent", "settings.json: matches the template
#            (left untouched)" (byte-identical to the template) or
#            "settings.json: present (left untouched)" (any difference, or the
#            template missing).
#            Then one line for the runner of the checks and one for its action,
#            <name> being "run.test.mts" and "viber-checks":
#            "<name>: not installed", "<name>: matches the template (left
#            untouched)", "<name>: present (left untouched)" (any difference, or
#            the template missing), "<name>: template missing at <path> - not
#            installed", and for an absent action only "viber-checks: not
#            installed (the remote is not on GitHub)".
#            The CLAUDE.md line is exactly
#            "CLAUDE.md: present - <root>/CLAUDE.md" (<root> as
#            `git rev-parse --show-toplevel` prints it, or the cwd base outside a
#            repository) or "CLAUDE.md: missing".
#            After the gh line, the branching line, what branching.sh prints:
#            "branching: present (left untouched)" when viber.yml carries a
#            `branching:` group (no gh is run), or, with no group and gh
#            answering, "branching: detected <type> base=<b> name=<n>
#            target=<t> | <type> base=<b> ..." naming every detected type
#            (merged pull requests, bots left out; `feature` and `fix` on the
#            default branch when no prefix reaches 3 of them), or, when gh
#            cannot answer, "branching: not detected (<reason>)" with <reason>
#            "gh is missing on PATH", "no network", "no GitHub repository" or
#            "gh failed" (no type is named, nothing is asked about branching);
#            its directive line is printed among the directive lines below;
#            no line when branching.sh cannot be started (the script exits 0
#            either way).
#            Then the directive
#            lines, in this order, <plugin root> being the directory three
#            levels above this script's own, spelled as the script was invoked
#            (plugin-root.sh: `C:/...` for `C:\...` or `C:/...`, `/c/...` for
#            `/c/...`). An `ASK:` line reads
#            `ASK: <file> | <option> -> <command> | ... | keep`, the last
#            option (`keep`, or `skip` on the checks line) carrying no command:
#            for an existing viber.yml that differs from its template (its
#            `branching:` group left out of the comparison: a file differing
#            only by that group matches),
#            `ASK: viber.yml | reset -> "<plugin
#            root>/skills/setup/scripts/reset-file.sh" viber.yml | keep`, with
#            `migrate -> "<plugin root>/skills/setup/scripts/migrate.sh"` as its
#            first option when `migrate.sh check` finds something to migrate (a
#            viber.yml of an earlier schema, or the file of the findings
#            registry, which migrate removes, a copy kept in
#            .temp/viber/setup/); with no such difference the same line without
#            the reset option when only that check finds something;
#            for a .gitignore that differs from its template after the append,
#            `ASK: .gitignore | reset -> "<plugin
#            root>/skills/setup/scripts/reset-file.sh" .gitignore | keep`;
#            for "settings.json: present (left untouched)",
#            `ASK: settings.json | merge -> "<plugin
#            root>/skills/setup/scripts/merge-settings.sh" "<plugin
#            root>/skills/setup/templates/settings.json" | reset -> "<plugin
#            root>/skills/setup/scripts/merge-settings.sh" --reset "<plugin
#            root>/skills/setup/templates/settings.json" | keep`; for
#            "settings.json: absent", the merge command alone as `RUN: ...`;
#            after a "branching: detected ..." line, the directive line
#            branching.sh prints, handed <plugin root> as plugin_root_of
#            spells it: `ASK: branching | write -> "<plugin
#            root>/skills/setup/scripts/branching.sh" write '<type>' '<base>'
#            '<name>' '<target>' ... | keep`, the detected types in the order
#            of the branching line, each value one single-quoted argument (an
#            apostrophe as '\''); none after a present or not-detected line;
#            last, those of the checks: one line for what is not installed yet,
#            `ASK: checks | install -> "<plugin
#            root>/skills/setup/scripts/reset-file.sh" run.test.mts
#            viber-checks | skip`, the command naming only the absent files
#            and the action only when the remote is on GitHub and the runner is
#            installed or named with it (a skip is not remembered: the next run
#            prints the line again); then, for each installed one that differs
#            from its template, `ASK: <name> | replace -> "<plugin
#            root>/skills/setup/scripts/reset-file.sh" <name> | keep`.
#            No line for a file matching its template, or one whose template
#            is missing (settings.json excepted, and viber.yml with something
#            to migrate).
#            Then, with the action installed, what checks-ci.sh prints: the
#            `CI:` block, nothing when the user has nothing left to do.
#   exit   : ALWAYS 0. A preload that exits non-zero aborts the whole skill load,
#            and a project that refuses one of these files is not a broken setup.
#
set -u

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
template="$here/../templates/viber.yml"
template_gitignore="$here/../templates/gitignore.txt"
template_settings="$here/../templates/settings.json"
template_runner="$here/../templates/run.test.mts"
template_action="$here/../templates/viber-checks-action.yml"

root="$(git rev-parse --show-toplevel 2>/dev/null || true)"
if [ -z "$root" ] || [ ! -d "$root" ]; then
  root="$(pwd -W 2>/dev/null || pwd)"
fi

cfg="$root/.claude/viber.yml"
ask_cfg=0
if [ -f "$cfg" ]; then
  echo "viber.yml: already present (left untouched)"
  # Compared by branching.sh, which leaves the `branching:` group out: a file
  # that differs from the template only by that group matches. When the
  # comparison cannot be started or prints no verdict, the byte compare of old.
  if [ -f "$template" ]; then
    verdict="$(bash "$here/branching.sh" compare 2>/dev/null || true)"
    case $verdict in
      "viber.yml: matches") ;;
      "viber.yml: differs") ask_cfg=1 ;;
      *) cmp -s "$template" "$cfg" || ask_cfg=1 ;;
    esac
  fi
elif [ ! -f "$template" ]; then
  echo "viber.yml: template missing at $template - nothing written"
else
  mkdir -p "$root/.claude" 2>/dev/null
  if cp "$template" "$cfg" 2>/dev/null; then
    echo "viber.yml: seeded from template"
  else
    echo "viber.yml: could not write $cfg"
  fi
fi

# A project with no .gitignore gets the bundled one, which already carries
# .temp/. One that has its own keeps it: the only edit is the .temp/ rule the
# run needs, appended on its own line even when the file ends without one.
ignore="$root/.gitignore"
if [ ! -f "$ignore" ]; then
  if [ ! -f "$template_gitignore" ]; then
    if printf '.temp/\n' > "$ignore" 2>/dev/null; then
      echo ".gitignore: created with .temp/ - template missing at $template_gitignore"
    else
      echo ".gitignore: could not write $ignore"
    fi
  elif cp "$template_gitignore" "$ignore" 2>/dev/null; then
    echo ".gitignore: created from template (ignores .temp/)"
  else
    echo ".gitignore: could not write $ignore"
  fi
elif grep -qE '^[[:space:]]*(\*\*/|/)?\.temp(/(\*\*?)?)?[[:space:]]*$' "$ignore"; then
  echo ".gitignore: already ignores .temp/"
else
  if [ -s "$ignore" ] && [ -n "$(tail -c1 "$ignore")" ]; then
    printf '\n' >> "$ignore" 2>/dev/null
  fi
  if printf '.temp/\n' >> "$ignore" 2>/dev/null; then
    echo ".gitignore: .temp/ appended"
  else
    echo ".gitignore: could not write $ignore"
  fi
fi
# Compared after the append: one just created from the template matches it.
ask_ignore=0
if [ -f "$ignore" ] && [ -f "$template_gitignore" ] && ! cmp -s "$template_gitignore" "$ignore"; then
  ask_ignore=1
fi

# Reported, never written: merge-settings.sh owns this file, and an existing one
# that differs from the template makes the skill ask whether to merge into it,
# reset it or keep it. A byte-identical one has nothing to merge or reset, so the
# question is skipped. A byte compare needs no node; a file that differs only in
# formatting is reported present and asked about, never silently passed.
settings="absent"
if [ -f "$root/.claude/settings.json" ]; then
  if [ -f "$template_settings" ] && cmp -s "$template_settings" "$root/.claude/settings.json"; then
    settings="matches"
    echo "settings.json: matches the template (left untouched)"
  else
    settings="present"
    echo "settings.json: present (left untouched)"
  fi
else
  echo "settings.json: absent"
fi

# True when the remote is on GitHub, told by the host of its URL alone: a path
# holding "github" on another host is not GitHub.
on_github() {
  remote_url="$(git -C "$root" remote get-url origin 2>/dev/null)" ||
    remote_url="$(git -C "$root" remote get-url "$(git -C "$root" remote 2>/dev/null | head -n 1)" 2>/dev/null)" ||
    return 1
  case $remote_url in
    *://*) host=${remote_url#*://}; host=${host%%/*}; host=${host##*@}; host=${host%%:*} ;;
    *:*) host=${remote_url%%:*}; host=${host##*@} ;;
    *) return 1 ;;
  esac
  case $(printf '%s' "$host" | tr '[:upper:]' '[:lower:]') in
    */*) return 1 ;;
    *github* | *.ghe.com) return 0 ;;
  esac
  return 1
}

# Reported, never written: reset-file.sh installs and replaces the runner of the
# checks and its action, on the user's choice. Prints the result line of one and
# sets `state` to absent, matches, differs or none (nothing to ask).
checks_state() { # <name> <template> <target>
  if [ -f "$3" ]; then
    state=none
    if [ -f "$2" ]; then
      state=differs
      cmp -s "$2" "$3" && state=matches
    fi
    if [ "$state" = matches ]; then
      echo "$1: matches the template (left untouched)"
    else
      echo "$1: present (left untouched)"
    fi
  elif [ -f "$2" ]; then
    state=absent
    echo "$1: not installed"
  else
    state=none
    echo "$1: template missing at $2 - not installed"
  fi
}
runner_file="$root/.claude/checks/run.test.mts"
action_file="$root/.github/actions/viber-checks/action.yml"
checks_state run.test.mts "$template_runner" "$runner_file"
runner=$state
if [ -f "$action_file" ] || on_github; then
  checks_state viber-checks "$template_action" "$action_file"
  action=$state
else
  action=none
  echo "viber-checks: not installed (the remote is not on GitHub)"
fi
# What the install command names. The action alone, with no runner to run,
# would fail every job that uses it.
install=
if [ "$runner" = absent ]; then
  install=" run.test.mts"
fi
if [ "$action" = absent ] && { [ -n "$install" ] || [ -f "$runner_file" ]; }; then
  install="$install viber-checks"
fi

# Reported, never created: a skeleton written by a script would name no build
# or test command, the very thing every agent reads here. The skill, not the
# script, judges what the file says, hence the absolute path in the line.
if [ -f "$root/CLAUDE.md" ]; then
  echo "CLAUDE.md: present - $root/CLAUDE.md"
else
  echo "CLAUDE.md: missing"
fi

# Reported, never installed: a missing gh is a note, not a failed setup.
if command -v gh >/dev/null 2>&1; then
  echo "gh: present"
else
  echo "gh: missing - install the GitHub CLI (https://cli.github.com), then run gh auth login"
fi

# The directive lines the skill acts on as printed. Every command path is the
# plugin root, three directories above this script's own, in the spelling the
# script was invoked by (plugin-root.sh).
. "$here/../../../scripts/plugin-root.sh"
plugin_root="$(plugin_root_of "$0" 3)"
merge_cmd="\"$plugin_root/skills/setup/scripts/merge-settings.sh\""
reset_cmd="\"$plugin_root/skills/setup/scripts/reset-file.sh\""
settings_tpl="\"$plugin_root/skills/setup/templates/settings.json\""
# Reported by branching.sh, which reads viber.yml and never writes it; a failed
# start prints nothing and never stops the script. Its result lines go before
# the directive lines, its directive line (`ASK: branching ...`) after those of
# the files above it.
branching="$(bash "$here/branching.sh" "$plugin_root" 2>/dev/null || true)"
branching_ask=
while IFS= read -r line; do
  case $line in
    "ASK: branching |"*) branching_ask=$line ;;
    ?*) printf '%s\n' "$line" ;;
  esac
done <<EOF_BRANCHING
$branching
EOF_BRANCHING
migrate=
if [ -n "$(bash "$here/migrate.sh" check 2>/dev/null)" ]; then
  migrate=" migrate -> \"$plugin_root/skills/setup/scripts/migrate.sh\" |"
fi
if [ "$ask_cfg" = 1 ]; then
  echo "ASK: viber.yml |$migrate reset -> $reset_cmd viber.yml | keep"
elif [ -n "$migrate" ]; then
  echo "ASK: viber.yml |$migrate keep"
fi
if [ "$ask_ignore" = 1 ]; then
  echo "ASK: .gitignore | reset -> $reset_cmd .gitignore | keep"
fi
case $settings in
  present) echo "ASK: settings.json | merge -> $merge_cmd $settings_tpl | reset -> $merge_cmd --reset $settings_tpl | keep" ;;
  absent) echo "RUN: $merge_cmd $settings_tpl" ;;
esac
if [ -n "$branching_ask" ]; then
  printf '%s\n' "$branching_ask"
fi
if [ -n "$install" ]; then
  echo "ASK: checks | install -> $reset_cmd$install | skip"
fi
if [ "$runner" = differs ]; then
  echo "ASK: run.test.mts | replace -> $reset_cmd run.test.mts | keep"
fi
if [ "$action" = differs ]; then
  echo "ASK: viber-checks | replace -> $reset_cmd viber-checks | keep"
fi
if [ -f "$action_file" ]; then
  . "$here/checks-ci.sh"
  checks_ci "$root"
fi

exit 0
