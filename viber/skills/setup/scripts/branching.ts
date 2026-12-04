// branching.ts - prints the branching lines of setup for the host project's
// .claude/viber.yml, and with `write` appends the branching group to it. The
// entry holds no logic: lib/branching-detect.ts does all of it, and
// bootstrap.sh runs it through the wrapper branching.sh.
//
// Contract:
// Usage:
//   branching.sh [<plugin root>]
//   branching.sh write <type> <base> <name> <target> [<type> <base> <name> <target> ...]
//   branching.sh compare
//
// argv: none or the plugin root (the detection lines below), or `write`
// followed by the types to write, each as four arguments
// `<type> <base> <name> <target>`, taken as literal text, in the order to write
// them; a trailing incomplete group is dropped. The plugin root is the
// directory the write command of the directive line is spelled under:
// bootstrap.sh passes it as `plugin_root_of` spells it; without it, the
// directory three levels above this entry's own.
// With `compare`: the comparison call of bootstrap.sh, no further argument; it
// compares <root>/.claude/viber.yml with the template beside this entry
// (../templates/viber.yml) and writes nothing.
// cwd: any directory inside the host project; the repository root is resolved
// here, the cwd itself outside a repository. env: none.
// Without `write` it reads <root>/.claude/viber.yml and writes nothing. It hands lib/branching-detect.ts
// the gh command adapter (ghCommand), and a group that is present starts no gh.
// With no group (or no file) it runs `gh pr list --state merged --limit 100
// --json headRefName,baseRefName,mergedAt,author` and, only when no type is
// found, `gh repo view --json defaultBranchRef`.
//
// Output (stdout):
//   branching: present (left untouched)    the file carries a `branching:` group,
//                                          with or without a type
//   branching: detected <type> base=<b> name=<n> target=<t> | <type> base=<b> ...
//                                          no group, gh answering: every detected
//                                          type, most pull requests first, with its
//                                          base, name and target. A prefix of the
//                                          head branch with at least 3 merged pull
//                                          requests not authored by a bot is a type;
//                                          with none, `feature` (name
//                                          feature/{slug}) and `fix` (name fix/{slug})
//                                          on the repository's default branch. A pull
//                                          request whose head or target holds a blank
//                                          or a control character counts for nothing.
//   ASK: branching | write -> "<plugin root>/skills/setup/scripts/branching.sh" write '<type>' '<base>' '<name>' '<target>' ... | keep
//                                          the directive line, always and only right
//                                          after the detected line (R6): its write
//                                          command carries the detected types in the
//                                          order of that line, each value one
//                                          single-quoted argument (an apostrophe in it
//                                          as '\''), so a shell runs the script and
//                                          nothing else and passes every value as
//                                          literal text.
//   branching: not detected (<reason>)     no group and gh cannot answer: <reason> is
//                                          `gh is missing on PATH` (no gh on PATH),
//                                          `no network`, `no GitHub repository` (the
//                                          directory is no GitHub repository) or
//                                          `gh failed` (any other failure or an
//                                          unusable answer). No type is named, nothing
//                                          is asked about branching: no ASK line.
//
// The write call appends at the end of <root>/.claude/viber.yml (created when
// absent) the group
//   branching:
//     types:
//       <type>:
//         base: <base>
//         name: <name>
//         target: <target>
// with the types in the order given, a newline first when the file does not end
// in one, every earlier byte kept. A file that already carries a `branching:`
// group is not changed: a present group is never updated. It prints one line:
//   branching: written <type>, <type>      the group was appended
//   branching: present (left untouched)    the file carries a group: nothing written
//   branching: not written (<reason>)      no type given, or viber.yml cannot be written
//
// The comparison call prints one line (R18, D11), none when either file cannot
// be read:
//   viber.yml: matches                     byte-identical to the template, or
//                                          identical to it once its `branching:`
//                                          group is taken out (a group the write
//                                          call appended to a copy of the template)
//   viber.yml: differs                     any other difference, a file with no
//                                          group included (matching only when
//                                          byte-identical)
//
// Exit code: always 0, the write and the comparison call too.

import { resolve } from "node:path";
import { ghCommand } from "../../spec-implementor/scripts/lib/adapters/gh.ts";
import { nodeFs } from "./lib/adapters/fs.ts";
import { gitCommand } from "./lib/adapters/git.ts";
import { branchingLines, compareViberYml, writeBranching, type WriteType } from "./lib/branching-detect.ts";

/** The types of the write call: the arguments in groups of four, `<type> <base> <name> <target>`; a trailing incomplete group is dropped. */
function typesOf(args: string[]): WriteType[] {
  const types: WriteType[] = [];
  for (let i = 0; i + 3 < args.length; i += 4) types.push({ type: args[i], base: args[i + 1], name: args[i + 2], target: args[i + 3] });
  return types;
}

try {
  const cwd = process.cwd().replaceAll("\\", "/");
  const root = gitCommand.repoRoot(cwd) ?? cwd;
  const lines = process.argv[2] === "write"
    ? writeBranching(nodeFs, root, typesOf(process.argv.slice(3)))
    : process.argv[2] === "compare"
      ? compareViberYml(nodeFs, root, resolve(import.meta.dirname, "../templates/viber.yml").replaceAll("\\", "/"))
      : branchingLines(nodeFs.readText(`${root}/.claude/viber.yml`), ghCommand, root, process.argv[2] ?? resolve(import.meta.dirname, "../../..").replaceAll("\\", "/"));
  for (const line of lines) process.stdout.write(`${line}\n`);
} catch {
  // A failed read prints no line: setup never stops on branching.
}
process.exitCode = 0;
