/*
 * pr-branch.ts - prints the pull request target of a branch and the issue
 * number its name holds, from the `branching:` group of .claude/viber.yml: the
 * part of pr-facts.sh that runs by `node`. The entry holds no logic:
 * lib/pr-branch.ts matches the branch to a type and reads the number.
 *
 * Contract:
 *   argv   : `<branch>`: the current branch. Nothing else is accepted.
 *   cwd    : the repository root: .claude/viber.yml is read under it.
 *   env    : none.
 *   file   : .claude/viber.yml (read only; a missing one is no group).
 *   stdout : exit 0, two lines: the `target` of the type whose literal `name`
 *            prefix the branch starts with (the longest prefix wins), empty
 *            with no such type; then the digits the branch name holds at the
 *            place of `{issue}` in that type's `name` (the whole name must
 *            match the pattern), empty with none. Each line may be empty.
 *   exit   : 0; 2 with one `error: pr-branch.ts: ...` line on stderr and an
 *            empty stdout for a call that is not exactly one branch.
 */
import fs from "node:fs";
import { issueOf, targetOf } from "./lib/pr-branch.ts";

const args = process.argv.slice(2);
if (args.length !== 1 || args[0] === "") {
  process.stderr.write("error: pr-branch.ts: usage: pr-branch.ts <branch>\n");
  process.exitCode = 2;
} else {
  let yaml: string | null = null;
  try {
    yaml = fs.readFileSync(".claude/viber.yml", "utf-8");
  } catch {
    yaml = null;
  }
  process.stdout.write(`${targetOf(yaml, args[0])}\n${issueOf(yaml, args[0])}\n`);
}
