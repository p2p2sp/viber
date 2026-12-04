/*
 * pr-branch.ts - prints the pull request target of a branch from the
 * `branching:` group of .claude/viber.yml: the part of pr-facts.sh that runs by
 * `node`. The entry holds no logic: lib/pr-branch.ts matches the branch to a
 * type.
 *
 * Contract:
 *   argv   : `<branch>`: the current branch. Nothing else is accepted.
 *   cwd    : the repository root: .claude/viber.yml is read under it.
 *   env    : none.
 *   file   : .claude/viber.yml (read only; a missing one is no group).
 *   stdout : exit 0, the `target` of the type whose literal `name` prefix the
 *            branch starts with (the longest prefix wins), else nothing.
 *   exit   : 0; 2 with one `error: pr-branch.ts: ...` line on stderr and an
 *            empty stdout for a call that is not exactly one branch.
 */
import fs from "node:fs";
import { targetOf } from "./lib/pr-branch.ts";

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
  const target = targetOf(yaml, args[0]);
  if (target !== "") process.stdout.write(`${target}\n`);
}
