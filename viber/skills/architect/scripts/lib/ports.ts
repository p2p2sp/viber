/*
 * ports.ts - the outside world as the scope core sees it: a file system, git
 * and a clock. The core imports these types only; an adapter implements each
 * against the real dependency.
 */

export type { Clock } from "../../../handoff/scripts/lib/ports.ts";

export interface Fs {
  /** "file" for a regular file, "dir" for a directory, a symlink followed; null for an absent path or any other kind. */
  kind(path: string): "file" | "dir" | null;
  /** The path with every link resolved and spelled as on disk, forward slashes; null when it is absent. */
  realPath(path: string): string | null;
  /** Writes the text, creating every missing parent directory; false when it cannot. */
  writeText(path: string, text: string): boolean;
}

export interface Git {
  /** The top level of the work tree holding cwd, forward slashes; null outside a repository or without git. */
  repoRoot(cwd: string): string | null;
  /** The number of commits HEAD reaches; 0 on a branch with no commit yet. */
  commitCount(root: string): number;
  /** The files of each commit HEAD reaches made since the instant, repo-relative, merges left out; null when git cannot read them. */
  changedSince(root: string, since: Date): string[][] | null;
}
