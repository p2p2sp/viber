/*
 * ports.ts - the outside world as the branch core sees it: a file system and
 * git, plus the Gh port of the build. The core imports these types only; an
 * adapter implements each against the real dependency.
 */

export type { Gh } from "../../../spec-implementor/scripts/lib/ports.ts";

export interface Fs {
  /** The file's text as UTF-8; null when the path is absent, a directory or unreadable. */
  readText(path: string): string | null;
}

export interface Git {
  /** The top level of the work tree holding cwd, forward slashes; null outside a repository. */
  repoRoot(cwd: string): string | null;
  /** The value of a local git config key, trimmed; empty when the key is unset. */
  config(root: string, key: string): string;
  /** Whether the local branch `refs/heads/<name>` exists. */
  localBranch(root: string, name: string): boolean;
  /** `git fetch <remote> <branch>`; true when it succeeded. */
  fetch(root: string, remote: string, branch: string): boolean;
  /** The exit code of `git ls-remote --exit-code --heads <remote> <name>`: 0 present, 2 absent, another code a failure; 127 when git cannot start. */
  lsRemote(root: string, remote: string, name: string): number;
  /** The commit a ref names; null when it names none. */
  resolve(root: string, ref: string): string | null;
  /** The short name of the checked-out branch; null on a detached HEAD. */
  current(root: string): string | null;
  /** The object id of the file `path` (relative to the root, forward slashes) in the tree of `ref`; null when the ref or the file is absent. Reads only. */
  blob(root: string, ref: string, path: string): string | null;
  /** The number of commits reachable from `to` and not from `from`; null when git cannot count them. Reads only. */
  countAhead(root: string, from: string, to: string): number | null;
  /** Every uncommitted path whole and unquoted (tracked changes, a rename's two paths, each file of an untracked directory), in git's order. Reads only: it never refreshes the index. */
  uncommitted(root: string): string[];
  /** `git push <remote> refs/heads/<branch>:refs/heads/<branch>`, never forced and setting no upstream; ok false with git's error text when it fails or is refused. */
  push(root: string, remote: string, branch: string): { ok: boolean; err: string };
  /** Creates the branch at the start ref, switches to it and sets no upstream; ok false with git's error text when git refuses, nothing then created. */
  createBranch(root: string, name: string, start: string): { ok: boolean; err: string };
}
