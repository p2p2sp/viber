/*
 * build-growth.ts - which files of the work tree the QA writer of a Full build
 * wrote.
 */

import { recordedSince } from "./build-record.ts";
import { ownDirty, rel, type Ctx } from "./build-state.ts";

/** qa.md of the run directory (R14) when it differs from HEAD, is none of `before` and the hook recorded it since the step `writers` was entered (D8) or `named`, the paths of the writer's `FILES:` line, name it. With no readable record only `named` count. */
export function qaPaths(ctx: Ctx, named: string[]): string[] {
  const mine = new Set([...recordedSince(ctx.fs, ctx.root, ctx.name, "writers"), ...named]);
  return ownDirty(ctx, [`${rel(ctx, ctx.specDir)}/qa.md`]).filter((path) => mine.has(path));
}
