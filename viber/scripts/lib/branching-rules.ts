/*
 * branching-rules.ts - the one reader of the `branching:` group of
 * .claude/viber.yml: `types:` under it, one entry per branch type, each with
 * the keys `base`, `name` and `target`. It reads by the line grammar of
 * `linesOf` in the full-implementor's lib/build-config.ts and touches no port.
 */
import { linesOf } from "../../skills/full-implementor/scripts/lib/build-config.ts";

/** The keys a branch type may carry. */
const KEYS = ["base", "name", "target"] as const;

export interface BranchType {
  /** The key of the type under `types:`. */
  type: string;
  /** The branch a new branch of this type is cut from: only when the file carries it. */
  base?: string;
  /** The pattern of its name, `{issue}` and `{slug}` intact: only when the file carries it. */
  name?: string;
  /** The branch its pull request targets: only when the file carries it. */
  target?: string;
}

export interface BranchingRules {
  /** Whether the text holds a top-level `branching:` group, empty or not. */
  present: boolean;
  /** The types in file order: none with no group or a group holding no type. */
  types: BranchType[];
}

/**
 * The types of the `branching:` group, read from inside `branching:` and its
 * `types:` only. A type carries the keys its lines hold, so a caller sees
 * which of `base`, `name`, `target` it lacks. No file (`null`) and no group:
 * `present` is false.
 */
export function branchingRules(yaml: string | null): BranchingRules {
  const rules: BranchingRules = { present: false, types: [] };
  let inside = false;
  // The indent of the children of `branching:`, of the types under `types:`, set by the first line read.
  let childIndent = -1;
  let typeIndent = -1;
  let inTypes = false;
  for (const { indent, key, value } of linesOf(yaml)) {
    if (indent === 0) {
      inside = key === "branching";
      if (inside) rules.present = true;
      childIndent = -1;
      typeIndent = -1;
      inTypes = false;
    } else if (!inside) continue;
    else {
      if (childIndent < 0) childIndent = indent;
      if (indent === childIndent) {
        inTypes = key === "types";
        typeIndent = -1;
      } else if (inTypes) {
        if (typeIndent < 0) typeIndent = indent;
        if (indent === typeIndent && key !== "") rules.types.push({ type: key });
        else if (indent > typeIndent && rules.types.length > 0) {
          const last = rules.types[rules.types.length - 1];
          for (const name of KEYS) if (key === name) last[name] = value;
        }
      }
    }
  }
  return rules;
}

/** Whether the type carries a non-empty `base`, `name` and `target`: a type lacking one, or holding it empty, is skipped. */
export function isComplete(type: BranchType): type is Required<BranchType> {
  return KEYS.every((key) => Boolean(type[key]));
}
