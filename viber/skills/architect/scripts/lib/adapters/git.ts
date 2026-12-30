/*
 * git.ts - the git command adapter of the Git port: runs `git` and maps its
 * output to the port's values; a failed command is the port's empty answer.
 */

import { execFileSync } from "node:child_process";
import type { Git } from "../ports.ts";

function run(cwd: string, args: string[]): string | null {
  try {
    return execFileSync("git", args, { cwd, encoding: "utf-8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 256 * 1024 * 1024 });
  } catch {
    return null;
  }
}

export const gitCommand: Git = {
  repoRoot(cwd) {
    const root = run(cwd, ["rev-parse", "--show-toplevel"])?.trim();
    return root ? root.replaceAll("\\", "/") : null;
  },
  commitCount(root) {
    return Number(run(root, ["rev-list", "--count", "HEAD"]) ?? 0);
  },
  changedSince(root, since) {
    const out = run(root, ["log", "-z", "--name-only", "--no-renames", "--no-merges", "--no-show-signature", "--format=%x1e%H", `--since=${since.toISOString()}`]);
    // A record is "\x1e<sha>\0", then, for a commit that changed files, "\n" and each path with its "\0".
    return out === null ? null : out.split("\x1e").slice(1).map((record) => record.split("\0").slice(1).map((path) => path.replace(/^\n/, "")).filter((path) => path !== ""));
  },
};
