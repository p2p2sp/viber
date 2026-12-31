/*
 * build-growth.ts - the size limits of the project memory and the plugin's
 * project rules, the rule files of checks not counted: the net growth in bytes
 * of their files against HEAD. A new file counts whole, a deleted one counts negative, a changed one counts by its
 * difference. The close step decides on the sum; this module only measures.
 */

import { dirOf, NODE_BUDGET, nodeOf } from "../../../memory/scripts/lib/memory-budget.ts";
import { isMemoryFile } from "../../../memory/scripts/lib/memory-file.ts";
import { VIBER_DIR } from "../../../../scripts/lib/rule-globs.ts";
import { isStepRule } from "./build-rules.ts";
import { recordedSince } from "./build-record.ts";
import { ownDirty, rel, type Ctx, type OwnTree } from "./build-state.ts";

// The bytes of net growth one build may add to the memory: a constant, not configurable.
export const MEMORY_LIMIT = 300;
// The bytes of net growth one build may add to the plugin's rules under VIBER_DIR but the rule files of checks: a constant, not configurable.
export const RULES_LIMIT = 200;
/** Every memory file of the work tree that differs from HEAD, none of `before`: new and deleted ones included. */
export function memoryPaths(ctx: OwnTree): string[] {
  return ownDirty(ctx, ["."]).filter(isMemoryFile);
}

/** Every path of the work tree under VIBER_DIR that differs from HEAD, none of `before` and no rule file of a check: new and deleted ones included. */
export function rulesPaths(ctx: OwnTree): string[] {
  return ownDirty(ctx, [VIBER_DIR]).filter(isStepRule);
}

/**
 * The paths of a writer's step (R14): of the dirty ones outside `before` (the memory files, the paths of rulesPaths, or
 * qa.md of the run directory) only those the hook recorded since the step `writers` was entered (D8) or that
 * `named`, the paths of that writer's `FILES:` line, name. With no readable record only `named` count. memoryPaths and
 * rulesPaths stay as they are: the Simple flow calls them with a context that holds no record.
 */
export function writerPaths(ctx: Ctx, kind: "memory" | "rules" | "qa", named: string[]): string[] {
  const dir = rel(ctx, ctx.specDir);
  const dirty = kind === "memory" ? memoryPaths(ctx) : kind === "rules" ? rulesPaths(ctx) : ownDirty(ctx, [`${dir}/qa.md`]);
  const mine = new Set([...recordedSince(ctx.fs, ctx.root, ctx.name, "writers"), ...named]);
  return dirty.filter((path) => mine.has(path));
}

/** The `over:` lines of the memory writer's brief: the nodes above the changed paths and the sections those nodes name, none of `before`, past NODE_BUDGET. */
export function overLines(ctx: OwnTree, changed: string[]): string[] {
  const dirs = new Set<string>();
  for (const path of changed) for (let dir = dirOf(path); dir !== "" && !dirs.has(dir); dir = dirOf(dir)) dirs.add(dir);
  const files = [...dirs].flatMap((dir) => {
    const node = nodeOf(dir);
    const named = (ctx.fs.readText(`${ctx.root}/${node}`) ?? "").match(/(?<![\w./-])CLAUDE\.[\w.-]+\.md(?![\w-])/g) ?? [];
    return [node, ...named.map((name) => `${dir}/${name}`)];
  });
  return [...new Set(files)]
    .filter((path) => isMemoryFile(path) && !(ctx.state.before ?? []).includes(path))
    .sort()
    .flatMap((path) => {
      const over = Buffer.byteLength(ctx.fs.readText(`${ctx.root}/${path}`) ?? "", "utf8") - NODE_BUDGET;
      return over > 0 ? [`over: ${over} bytes in ${path}`] : [];
    });
}

/** The net growth in bytes of the paths against HEAD. */
export function growthOf(ctx: OwnTree, paths: string[]): number {
  let net = 0;
  for (const path of paths) {
    const text = ctx.fs.readText(`${ctx.root}/${path}`);
    const now = text === null ? 0 : Buffer.byteLength(text, "utf8");
    const head = ctx.git.sizeAtHead(ctx.root, path) ?? 0;
    net += now - head;
  }
  return net;
}
