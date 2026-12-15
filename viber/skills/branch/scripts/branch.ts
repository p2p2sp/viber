// branch.ts - creates a local git branch of a branch type of the host
// project's .claude/viber.yml. The entry holds no logic: lib/branch-run.ts does
// all of it, and the skill runs it through the wrapper branch.sh.
//
// Contract:
// Usage:
//   branch.sh <type> [#<N> | <issue link>] [<text> ...]
//   branch.sh state [<path of an outcome.md>]
//   branch.sh push-base
//   branch.sh base-ahead <base>
//
// `state` is a read-only call, the whole argument `state`, or `state` and one
// `outcome.md` path (followed by any other words it is read as a type and a
// text, as above). It uses no network and
// creates and changes nothing: no ref, index, branch or work tree. It prints,
// in this order and each line only when it applies:
//   branch: <name>             the current branch; `detached` on a detached HEAD
//   type: <key>                one line per complete type of the group whose
//                              `base` is the current branch, in file order; a
//                              type lacking `base`, `name` or `target`, or
//                              holding one empty, is incomplete and left out
//   unpushed: <n>              the commits of the current branch (the base of
//                              those types) that are not on its known
//                              remote-tracking branch, the remote found as a
//                              create finds it; no line when no `type:` line is
//                              printed or no such remote branch is known
//   outcome: on remote base | outcome: not on remote base
//                              only for `state <path>`, one path ending in
//                              `outcome.md`, absolute or relative to the
//                              repository, written with `/` or `\`: whether
//                              that file is the same at that path in HEAD and
//                              on the known remote-tracking branch of the
//                              current branch; with no such branch known, or
//                              the file only on the local branch, it is not on
//                              the remote base. Printed after `unpushed:`
//   changed: <path>            one line per uncommitted path, whole and
//                              unquoted (a blank, comma or apostrophe stays in
//                              it), each file of an untracked directory
// On a detached HEAD, with no `branching:` group or on a branch that is no
// `base` there is no `type:` line, and `state` never prints `STOP:` for them.
//
// `push-base` is the push of the base the user chose when asked about
// unpushed commits, the whole argument `push-base` (followed by other words it
// is read as a type and a text). It pushes the current branch, when it is the
// `base` of a complete type, to the branch of the same name on its remote (found
// as a create finds it) with `git push`, never by force, setting no upstream and
// changing nothing else: the local branch stays as it was. It prints one line:
//   pushed: <remote>/<branch> the push succeeded
// A refused or failed push (a protected base, a remote ahead) prints one
// `STOP:` line with git's own reason (which may run over more than one line).
// On a detached HEAD, or on a branch that is no `base` of a complete type, it
// prints a `STOP:` and pushes nothing. A create never pushes.
//
// `base-ahead <base>` is a read-only call, the word `base-ahead` and
// exactly one word after it, the name of a local branch (followed by more
// words, or alone, it is read as a type and a text, as above). It uses no
// network and creates and changes nothing. It prints one line, the number alone:
//   <n>                        the commits of the known remote-tracking branch
//                              of <base>, the remote found as a create finds it,
//                              that are not on the local base: 0 when
//                              the local base holds them all, what a create that
//                              fetched a newer base leaves behind
// With no local branch <base>, or no known remote-tracking branch of it, there
// is no line. A create prints no line for a newer base.
//
// argv: the key of a type under `branching:` > `types:`, then optionally the
// issue as its first word, `#<N>` or an issue link
// `https://<host>/<owner>/<repo>/issues/<N>` (a bare number is text, never an
// issue), then the words of the text the slug is made from, joined by a blank. cwd: any directory inside the
// host project; the repository root is resolved here. env: none.
// The branch is named from the type's `name` with `{slug}` replaced by the slug
// of the text and `{issue}` by the issue number, digits only (the text
// is lowercase, diacritics folded to ASCII, a run outside a-z0-9 one
// hyphen, none at the edges, at most 40 characters cut at a word boundary); with
// no issue, `{issue}` removed together with one `-`, `_` or `.` after it.
// With an issue and no text, the slug comes from the issue's title, read with
// `gh issue view <N> --json title --jq .title` in the repository root; with an
// issue and a text no title is looked up. A failed lookup (gh missing, not
// signed in, no such issue, an empty title) stops the script before any change.
// With an issue and a `name` without `{issue}` the number stays out of the name
// and, after the other lines, `issue: ...` says so (the slug still follows the
// rules above).
// The remote is `branch.<base>.remote` of the local branch <base>, `origin`
// when that is empty or `.`. It runs `git fetch <remote> <base>` for the base
// only, stops when the name exists locally, checks `git ls-remote --exit-code --heads <remote> <name>` (exit 2:
// absent), and creates the branch at `refs/remotes/<remote>/<base>` with
// `--no-track`: no upstream, no push. Uncommitted changes go along to the new
// branch, uncommitted. When git refuses because they conflict with the base,
// the error line is `STOP: <git's own error>` (git's text as it is, which may
// run over more than one line), the repository stays on its branch with the
// changes intact and no branch exists.
// When the fetch fails, the branch is cut from the last known
// `refs/remotes/<remote>/<base>` with no `ls-remote` check; with no such ref
// nothing is created.
//
// A text, or an issue title taken as the text, with no a-z0-9 character after
// folding gives an empty slug: nothing is created, no git call that changes
// anything runs, and the script prints one line:
//   STOP: no slug came out of the text: ...
// The skill asks the user in prose for another text and runs the script again
// with it.
//
// The type is the first word of the whole argument (the argv joined by a blank),
// taken only on an exact match of a key (`Feature` is text when the key is
// `feature`). When the first word equals no key, or there is no argument,
// nothing is created, no git call runs, and the script asks for the type:
//   ask: type                  the type is missing
//   type: <key>                one line per type of the group, in file order
//   text: <argument>           the whole argument, kept as text
// The skill asks the user for the type and runs the script again with the
// chosen type before the whole text.
//
// A type with neither text nor issue (the argument is the type alone) creates
// nothing, runs no git call, and prints one line saying the text is missing:
//   ask: text                  the text is missing
// The skill asks the user in prose what the branch is for and runs the script
// again with the type and the answer as text.
//
// Output (stdout), on success three lines:
//   branch: <name>             the new branch, now checked out
//   base: <remote>/<base>      the remote-tracking branch it was cut from
//   start: <commit>            the commit it starts at
// After a failed fetch a fourth line follows the three:
//   note: <...>                the base was not refreshed
//                              and the remote was not checked for the name
// When the type's `name` has no `{issue}` and an issue was given, a last line
// follows (after the `note:` line, if any):
//   issue: <...>               the type has no {issue} in its name, so the
//                              issue number is not in the branch name
// A refusal prints one `STOP:` line (git's own error may add lines after it)
// and creates nothing:
//   STOP: <reason>             no `branching:` group (it points to /viber:setup),
//                              a type with no `base`, `name` or
//                              `target` (the message names the key), an empty
//                              slug, a failed title lookup of the issue, a
//                              branch that exists locally or exists on
//                              the remote, a failed fetch with no known
//                              remote-tracking base, a failed remote check, or
//                              git's own error
//
// Exit code: always 0, a stop included.

import { nodeFs } from "./lib/adapters/fs.ts";
import { gitCommand } from "./lib/adapters/git.ts";
import { ghCommand } from "../../spec-implementor/scripts/lib/adapters/gh.ts";
import { runBranch } from "./lib/branch-run.ts";

try {
  const cwd = process.cwd().replaceAll("\\", "/");
  const root = gitCommand.repoRoot(cwd);
  const lines = root === null ? ["STOP: not inside a git repository"] : runBranch(nodeFs, gitCommand, ghCommand, root, process.argv.slice(2));
  for (const line of lines) process.stdout.write(`${line}\n`);
} catch (error) {
  process.stdout.write(`STOP: ${error instanceof Error ? error.message : "the script failed"}\n`);
}
process.exitCode = 0;
