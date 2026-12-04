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
//
// Output (stdout):
//   branching: present (left untouched)    the file carries a `branching:` group,
//                                          with or without a type
//   nothing                                no file, or no group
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
