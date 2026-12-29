/*
 * git.ts - the git command adapter of the Git port: runs `git` and maps its
 * output to the port's values; a failed command is the port's empty answer.
 */

import { spawnSync } from "node:child_process";
import type { Git } from "../ports.ts";

/** Runs git in cwd, its standard input closed; status 127 when git cannot start. */
function git(cwd: string, args: string[], extra: Record<string, string> = {}): { status: number; out: string; err: string } {
  // A large work tree lists many paths: the default 1 MB buffer would cut the answer.
  const done = spawnSync("git", args, { cwd, encoding: "utf-8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 256 * 1024 * 1024, env:{ ...process.env, GIT_TERMINAL_PROMPT: "0", ...extra } });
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
    // The whole ref: a bare name also matches the tail of another branch (`team/<name>`).
    return git(root, ["ls-remote", "--exit-code", "--heads", remote, `refs/heads/${name}`]).status;
  },
  resolve(root, ref) {
    const done = git(root, ["rev-parse", "--verify", "--quiet", `${ref}^{commit}`]);
    return done.status === 0 ? done.out.trim() : null;
  },
  current(root) {
    const done = git(root, ["symbolic-ref", "--quiet", "--short", "HEAD"]);
    const name = done.out.trim();
    return done.status === 0 && name ? name : null;
  },
  blob(root, ref, path) {
    const done = git(root, ["rev-parse", "--verify", "--quiet", `${ref}:${path}`]);
    return done.status === 0 && done.out.trim() ? done.out.trim() : null;
  },
  countAhead(root, from, to) {
    const done = git(root, ["rev-list", "--count", `${from}..${to}`]);
    const count = Number.parseInt(done.out.trim(), 10);
    return done.status === 0 && Number.isInteger(count) ? count : null;
  },
  uncommitted(root) {
    // -z: paths verbatim and NUL-separated; a rename or copy entry is followed by its source path. No optional lock: the index is not rewritten.
    const done = git(root, ["status", "--porcelain=v1", "-z", "--untracked-files=all"], { GIT_OPTIONAL_LOCKS: "0" });
    if (done.status !== 0) return [];
    const parts = done.out.split("\0");
    const paths: string[] = [];
    for (let i = 0; i < parts.length; i++) {
      const entry = parts[i];
      if (entry.length < 4) continue;
      paths.push(entry.slice(3));
      if (entry[0] === "R" || entry[0] === "C" || entry[1] === "R" || entry[1] === "C") {
        i++;
        if (parts[i]) paths.push(parts[i]);
      }
    }
    return paths;
  },
  push(root, remote, branch) {
    const done = git(root, ["push", remote, `refs/heads/${branch}:refs/heads/${branch}`]);
    return { ok: done.status === 0, err: done.err.trim() };
  },
  createBranch(root, name, start) {
    const done = git(root, ["checkout", "--no-track", "-b", name, start]);
    return { ok: done.status === 0, err: done.err.trim() };
  },
};
