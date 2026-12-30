/*
 * build-rules.ts - which project rules a build touched: a file under
 * .claude/rules/ whose `paths:` globs match a path the build changed, the rule
 * files of checks left out. The rules step asks only that; the rules writer
 * judges whether the rule is false.
 */

import { isCheckRule, pathsOf, RULES_DIR, VIBER_DIR } from "../../../../scripts/lib/rule-globs.ts";
import { globRegex } from "../../../full-planner/scripts/lib/plan-order.ts";
import type { Fs } from "./ports.ts";

/** True for a path the rules step answers for: one under VIBER_DIR but the rule file of a check, which stands and falls with its check. */
export const isStepRule = (path: string): boolean => path.startsWith(VIBER_DIR) && !isCheckRule(path);

/** What matchingRules reads: the root, the files of the tree and the text of one. */
export interface RulesTree {
  root: string;
  files(): string[];
  fs: Pick<Fs, "readText">;
}

/** The rule files under .claude/rules/, none of a check, whose `paths:` globs match a path of `changes`, the list `changes.md` holds: one `<status>\t<path>` line a file, both paths of a rename. */
export function matchingRules(ctx: RulesTree, changes: string): string[] {
  const changed = changes.split("\n").flatMap((line) => line.split("\t").slice(1)).filter((path) => path !== "");
  if (changed.length === 0) return [];
  return ctx.files()
    .filter((path) => path.startsWith(RULES_DIR) && !isCheckRule(path))
    .filter((path) => {
      const text = ctx.fs.readText(`${ctx.root}/${path}`);
      if (text === null) return false;
      return pathsOf(text).some((glob) => {
        const pattern = globRegex(glob);
        return changed.some((file) => pattern.test(file));
      });
    });
}
