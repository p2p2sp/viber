/*
 * tree-call.ts - what the calls of memory.sh and rules.sh share: the refusal
 * of a bad call, git asked in the work tree, a path argument made
 * repo-relative and the work directory of a run.
 */

import { spawnSync } from "node:child_process";
import { relative, resolve } from "node:path";
import { isAbsolutePath, isSafeId } from "./session-record.ts";

/** A call that cannot be answered, its message the reason. */
export class Usage extends Error {}

export function git(cwd: string, args: string[]): { exit: number; out: string } {
  // A large repository lists many paths: the default 1 MB buffer would cut the answer.
  const done = spawnSync("git", args, { cwd, encoding: "utf-8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 256 * 1024 * 1024 });
  return { exit: done.status ?? 1, out: done.stdout ?? "" };
}

/** The argument, resolved against base, as a repo-relative path, "" for the root; refused outside the repository. */
export function norm(root: string, base: string, arg: string): string {
  const rel = relative(root, resolve(base, arg)).replaceAll("\\", "/");
  if (rel === ".." || rel.startsWith("../") || isAbsolutePath(rel)) throw new Usage(`outside the repository: ${arg}`);
  return rel;
}

/** The work directory of the run `id` of a skill, repo-relative; refused for an id that cannot name a directory. */
export function workDir(id: string | undefined, skill: string): string {
  if (id === undefined || !isSafeId(id)) throw new Usage(`bad id: ${id ?? "none"}`);
  return `.temp/viber/${id}/${skill}`;
}
