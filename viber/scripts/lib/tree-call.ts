/*
 * tree-call.ts - what the calls of memory.sh share: the refusal
 * of a bad call, git asked in the work tree and the work directory of a run.
 */

import { spawnSync } from "node:child_process";
import { isSafeId } from "./session-record.ts";

/** A call that cannot be answered, its message the reason. */
export class Usage extends Error {}

export function git(cwd: string, args: string[]): { exit: number; out: string } {
  // A large repository lists many paths: the default 1 MB buffer would cut the answer.
  const done = spawnSync("git", args, { cwd, encoding: "utf-8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 256 * 1024 * 1024 });
  return { exit: done.status ?? 1, out: done.stdout ?? "" };
}

/** The work directory of the run `id` of a skill, repo-relative; refused for an id that cannot name a directory. */
export function workDir(id: string | undefined, skill: string): string {
  if (id === undefined || !isSafeId(id)) throw new Usage(`bad id: ${id ?? "none"}`);
  return `.temp/viber/${id}/${skill}`;
}
