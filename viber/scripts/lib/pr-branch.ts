/*
 * pr-branch.ts - matches a branch to a type of the `branching:` group of
 * .claude/viber.yml, for pr-facts.sh, and reads the issue number its name holds.
 * The pattern of a type's `name` matches a
 * branch by its literal text before the first `{`; the longest one wins and a
 * pattern with no literal text matches nothing. A type lacking `base`, `name`
 * or `target` is skipped before matching. It touches no port: the entry
 * pr-branch.ts reads the file.
 */
import { branchingRules } from "./branching-rules.ts";
import type { BranchType } from "./branching-rules.ts";

/** The literal text of a `name` pattern before its first `{`: the whole name when it holds none. */
const prefixOf = (name: string): string => {
  const at = name.indexOf("{");
  return at < 0 ? name : name.slice(0, at);
};

/** The type whose literal prefix the branch starts with, the longest prefix first, among the types holding `base`, `name` and `target`; null when none. */
export function matchType(types: BranchType[], branch: string): BranchType | null {
  let best: BranchType | null = null;
  let bestLength = 0;
  for (const type of types) {
    if (type.base === undefined || type.name === undefined || type.target === undefined) continue;
    const prefix = prefixOf(type.name);
    if (prefix.length > bestLength && branch.startsWith(prefix)) {
      best = type;
      bestLength = prefix.length;
    }
  }
  return best;
}

/** The `target` of the type the branch matches in the settings text; empty with no text, no group, no match or no `target`. */
export function targetOf(yaml: string | null, branch: string): string {
  return matchType(branchingRules(yaml).types, branch)?.target ?? "";
}

/** The regex of a `name` pattern as the whole branch name: literal text literally, `{slug}` any non-empty text, the first `{issue}` its digits captured, any later one digits. */
const patternOf = (name: string): RegExp => {
  let source = "";
  let captured = false;
  for (const part of name.split(/(\{slug\}|\{issue\})/)) {
    if (part === "{slug}") source += ".+";
    else if (part === "{issue}") {
      source += captured ? "[0-9]+" : "([0-9]+)";
      captured = true;
    } else source += part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }
  return new RegExp(`^${source}$`, "s");
};

/** The issue number a branch name holds at the place of `{issue}` in the `name` of the matched type, without leading zeros; empty when no type matches, the name has no `{issue}` or the whole branch name does not match the pattern. */
export function issueOf(yaml: string | null, branch: string): string {
  const name = matchType(branchingRules(yaml).types, branch)?.name;
  if (name === undefined || !name.includes("{issue}")) return "";
  const found = patternOf(name).exec(branch);
  return found === null ? "" : found[1].replace(/^0+(?=[0-9])/, "");
}
