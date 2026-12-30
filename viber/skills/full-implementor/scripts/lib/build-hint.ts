/*
 * build-hint.ts - the hint a build that closed in full prints as the last lines
 * of its END: the branch is ready for a pull request, and the `/viber:pr-create`
 * command to run, with the issues the build resolves. It shows only on a branch
 * matching a type of the `branching:` group of .claude/viber.yml, by the prefix
 * rule `pr-create` uses (pr-branch.ts). The three flows print it: the full and
 * the short one from their close, "Build now" from direct.sh. It touches no port and asks GitHub
 * nothing: `pr-create` itself tells of an open pull request.
 */

import { branchingRules } from "../../../../scripts/lib/branching-rules.ts";
import { matchType } from "../../../../scripts/lib/pr-branch.ts";

/** One issue as the command takes it: a bare number as `#<n>`, a link or a `#<n>` as it is. */
const refOf = (issue: string): string => (/^\d+$/.test(issue) ? `#${issue}` : issue);

/**
 * The two lines of the hint: the sentence naming the branch, then the command
 * with each of `issues` in the order given. Empty with no branch (a detached
 * HEAD, outside a repository), no `branching:` group or a branch matching no
 * type.
 */
export function hintLines(yaml: string | null, branch: string | null, issues: string[]): string[] {
  if (branch === null || matchType(branchingRules(yaml).types, branch) === null) return [];
  return [`The branch ${branch} is ready for a pull request. Run:`, ["/viber:pr-create", ...issues.map(refOf)].join(" ")];
}
