/*
 * simple-commit.ts - what the close of a run with no commit of its own hands
 * the commit skill and what it reports as left in the tree. Shared by
 * simple-run.ts and the direct-implementor skill's lib/direct-run.ts. Every path is
 * repo-relative with forward slashes.
 */

import { isAbsolutePath, relativeTo } from "../../../../scripts/lib/session-record.ts";

/** True for a path of the plugin's own work directory, never a file of the run. */
export const inTemp = (path: string): boolean => path === ".temp" || path.startsWith(".temp/");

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

/** One path as handed over, a comma in it kept: `\` turned to `/`, a leading `./` cut, an absolute one made repo-relative; null for one outside the root or an empty one. */
export function repoPath(root: string, raw: string): string | null {
  const path = raw.trim().replaceAll("\\", "/").replace(/^\.\//, "");
  return isAbsolutePath(path) ? relativeTo(root, path) : path === "" ? null : path;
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

/** True for a document of the project skill: only the user changes and commits it, so no commit of a build takes it. Never restored: the change may be the user's. */
export const isProjectDoc = (path: string): boolean => /^PROJECT\.[^/]*\.md$/.test(path);

/**
 * The change to commit: every dirty path that did not differ before the run and that `own` covers (the paths the
 * session record holds, the `FILES:` values and, in the Simple flow, the plan's own paths). An entry naming a
 * directory covers every path below it. Never a project document.
 */
export function changePaths(dirty: string[], before: string[], own: string[]): string[] {
  return dirty.filter((path) => !before.includes(path) && !isProjectDoc(path) && listable(path) && covers(own, path));
}

/**
 * The END lines naming what still differs from HEAD: the run's own files (`reported`: recorded by the hook or named by
 * a `FILES:` value; `own`: handed to a commit or named by the plan), the reported ones that differed before the run
 * too, the project documents, whoever wrote them, and the rest. A file of `before` none reported is the user's and is never named. An entry
 * naming a directory covers every path below it.
 */
export function leftLines(dirty: string[], before: string[], reported: string[], own: string[]): string[] {
  const mixed = dirty.filter((path) => before.includes(path) && covers(reported, path));
  const docs = dirty.filter((path) => !before.includes(path) && isProjectDoc(path));
  const run = dirty.filter((path) => !before.includes(path) && !isProjectDoc(path));
  const mine = run.filter((path) => covers(reported, path) || covers(own, path));
  const stray = run.filter((path) => !mine.includes(path));
  const out: string[] = [];
  if (mine.length > 0) out.push(`Left uncommitted: ${mine.join(", ")}`);
  if (mixed.length > 0) out.push(`Left uncommitted, changed before the run too: ${mixed.join(", ")}`);
  if (docs.length > 0) out.push(`Left uncommitted, project documents only the user commits: ${docs.join(", ")}`);
  if (stray.length > 0) out.push(`Left uncommitted, written by no agent of this run: ${stray.join(", ")}`);
  return out;
}

/** The END line of a commit the commit skill was asked for: made when HEAD moved off `head`, the HEAD read before it was sent. */
export function commitLine(subject: string, head: string, now: string | null): string {
  return now !== null && now !== head ? `${subject} committed: ${now.slice(0, 7)}.` : `${subject} not committed.`;
}
