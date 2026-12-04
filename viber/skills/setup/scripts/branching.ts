// branching.ts - prints the branching lines of setup for the host project's
// .claude/viber.yml. The entry holds no logic: lib/branching-detect.ts does all
// of it, and bootstrap.sh runs it through the wrapper branching.sh.
//
// Contract:
// Usage:
//   branching.sh
//
// argv: none.
// cwd: any directory inside the host project; the repository root is resolved
// here, the cwd itself outside a repository. env: none.
// Reads <root>/.claude/viber.yml; writes nothing. It hands lib/branching-detect.ts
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
//                                          on the repository's default branch.
//   branching: not detected (<reason>)     no group and gh cannot answer: <reason> is
//                                          `gh is missing on PATH` (no gh on PATH),
//                                          `no network`, `no GitHub repository` (the
//                                          directory is no GitHub repository) or
//                                          `gh failed` (any other failure or an
//                                          unusable answer). No type is named, nothing
//                                          is asked about branching.
//
// Exit code: always 0.

import { ghCommand } from "../../spec-implementor/scripts/lib/adapters/gh.ts";
import { nodeFs } from "./lib/adapters/fs.ts";
import { gitCommand } from "./lib/adapters/git.ts";
import { branchingLines } from "./lib/branching-detect.ts";

try {
  const cwd = process.cwd().replaceAll("\\", "/");
  const root = gitCommand.repoRoot(cwd) ?? cwd;
  const lines = branchingLines(nodeFs.readText(`${root}/.claude/viber.yml`), ghCommand, root);
  for (const line of lines) process.stdout.write(`${line}\n`);
} catch {
  // A failed read prints no line: setup never stops on branching.
}
process.exitCode = 0;
