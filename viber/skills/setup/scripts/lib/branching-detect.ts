/*
 * branching-detect.ts - the branching lines of setup: what the `branching:`
 * group of .claude/viber.yml says about itself. A group that is present, with
 * or without a type, is never changed and costs no gh call.
 */
import { branchingRules } from "../../../../scripts/lib/branching-rules.ts";
import type { Gh } from "../../../spec-implementor/scripts/lib/ports.ts";

/**
 * The lines setup prints for branching, from the text of viber.yml (`null`
 * when the file is absent), the gh port and the repository root. A present
 * group gives the one line `branching: present (left untouched)` and runs no
 * gh; no group gives no line.
 */
export function branchingLines(yaml: string | null, _gh: Gh, _root: string): string[] {
  return branchingRules(yaml).present ? ["branching: present (left untouched)"] : [];
}
