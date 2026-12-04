/*
 * git.ts - the git command adapter of the Git port: runs `git` and maps its
 * output to the port's values; a failed command is the port's empty answer.
 */

import { spawnSync } from "node:child_process";
import type { Git } from "../ports.ts";

/** Runs git in cwd, its standard input closed; status 127 when git cannot start. */
function git(cwd: string, args: string[]): { status: number; out: string; err: string } {
  const done = spawnSync("git", args, { cwd, encoding: "utf-8", stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, GIT_TERMINAL_PROMPT: "0" } });
  return { status: done.error === undefined ? (done.status ?? 1) : 127, out: done.stdout ?? "", err: done.stderr ?? "" };
}

export const gitCommand: Git = {
  repoRoot(cwd) {
    const done = git(cwd, ["rev-parse", "--show-toplevel"]);
    const root = done.out.trim();
    return done.status === 0 && root ? root.replaceAll("\\", "/") : null;
  },
  config(root, key) {
    const done = git(root, ["config", "--get", key]);
    return done.status === 0 ? done.out.trim() : "";
  },
  localBranch(root, name) {
    return git(root, ["show-ref", "--verify", "--quiet", `refs/heads/${name}`]).status === 0;
  },
  fetch(root, remote, branch) {
    return git(root, ["fetch", remote, branch]).status === 0;
  },
  lsRemote(root, remote, name) {
    return git(root, ["ls-remote", "--exit-code", "--heads", remote, name]).status;
  },
  resolve(root, ref) {
    const done = git(root, ["rev-parse", "--verify", "--quiet", `${ref}^{commit}`]);
    return done.status === 0 ? done.out.trim() : null;
  },
  createBranch(root, name, start) {
    const done = git(root, ["checkout", "--no-track", "-b", name, start]);
    return { ok: done.status === 0, err: done.err.trim() };
  },
};
