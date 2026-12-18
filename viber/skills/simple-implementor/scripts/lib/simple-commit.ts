/*
 * simple-commit.ts - what the close of a run with no commit of its own hands
 * the commit skill and what it reports as left in the tree. Shared by
 * simple-run.ts and the implementor skill's lib/direct-run.ts. Every path is
 * repo-relative with forward slashes.
 */

import { isAbsolutePath, relativeTo } from "../../../../scripts/lib/session-record.ts";

const inTemp = (path: string): boolean => path === ".temp" || path.startsWith(".temp/");

/**
 * The paths of a return's FILES value: `\` turned to `/`, a leading `./` cut, an absolute path below the root made
 * repo-relative (a drive in any case, a Git Bash `/<letter>/` path too), each once, none under .temp/.
 */
export function pathsOf(root: string, files: string): string[] {
  const out: string[] = [];
  for (const raw of files.split(",")) {
    let path = raw.trim().replaceAll("\\", "/").replace(/^\.\//, "");
    if (isAbsolutePath(path)) path = relativeTo(root, path) ?? path;
    if (path !== "" && !inTemp(path) && !out.includes(path)) out.push(path);
  }
  return out;
}

/** What git gave as differing from HEAD, as the close reads it: `\` turned to `/`, none under .temp/. */
export const runDirty = (dirty: string[]): string[] => dirty.map((path) => path.replaceAll("\\", "/")).filter((path) => !inTemp(path));

/** True for a path the commit skill reads inside a list: it splits on blanks and commas, and no argument carries an apostrophe. */
export const listable = (path: string): boolean => !/[\s,']/.test(path);

/** True when an entry names the path itself or a directory above it (`dir` or `dir/`). */
export const covers = (entries: string[], path: string): boolean =>
  entries.some((entry) => {
    const dir = entry.replace(/\/+$/, "");
    return dir !== "" && (path === dir || path.startsWith(`${dir}/`));
  });

/**
 * The change to commit: every dirty path that did not differ before the run. With `own` (the Direct flow: the paths
 * the session record holds and the `FILES:` values), only those of them; without it (the Simple flow), whatever the
 * coders reported: a `FILES:` line that names too little loses nothing. An entry naming a directory covers every path
 * below it.
 */
export function changePaths(dirty: string[], before: string[], own?: string[]): string[] {
  return dirty.filter((path) => !before.includes(path) && listable(path) && (own === undefined || covers(own, path)));
}

/**
 * The END lines naming what still differs from HEAD: the run's own files (reported by a coder or handed to a commit),
 * the reported ones that differed before the run too, and the rest, under `label`: `reported by no coder` (the
 * Simple flow) or `written by no agent of this run` (the Direct flow). A file of `before` no coder reported is the
 * user's and is never named. An entry naming a directory covers every path below it.
 */
export function leftLines(dirty: string[], before: string[], reported: string[], own: string[], label = "reported by no coder"): string[] {
  const mixed = dirty.filter((path) => before.includes(path) && covers(reported, path));
  const run = dirty.filter((path) => !before.includes(path));
  const mine = run.filter((path) => covers(reported, path) || covers(own, path));
  const stray = run.filter((path) => !mine.includes(path));
  const out: string[] = [];
  if (mine.length > 0) out.push(`Left uncommitted: ${mine.join(", ")}`);
  if (mixed.length > 0) out.push(`Left uncommitted, changed before the run too: ${mixed.join(", ")}`);
  if (stray.length > 0) out.push(`Left uncommitted, ${label}: ${stray.join(", ")}`);
  return out;
}

/** The END line of a commit the commit skill was asked for: made when HEAD moved off `head`, the HEAD read before it was sent. */
export function commitLine(subject: string, head: string, now: string | null): string {
  return now !== null && now !== head ? `${subject} committed: ${now.slice(0, 7)}.` : `${subject} not committed.`;
}
