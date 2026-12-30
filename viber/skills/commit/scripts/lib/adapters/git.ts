/*
 * git.ts - the git command adapter of the Git port: runs `git` and maps its
 * output to the port's values; a failed command is the port's empty answer.
 */

import { execFileSync, spawnSync } from "node:child_process";
import { isAbsolutePath } from "../../../../../scripts/lib/session-record.ts";
import { pathChunks } from "./path-chunks.ts";
import type { Git, StagedFile } from "../ports.ts";

function run(cwd: string, args: string[]): string | null {
  try {
    // The default buffer of 1 MiB would turn a long file list into a failure.
    return execFileSync("git", args, { cwd, encoding: "utf-8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 1 << 28 });
  } catch {
    return null;
  }
}

/** The files a git command lists at and below the paths, one call per chunk; the paths of a chunk git refuses for one of them (outside the repository) are asked one by one. */
function listed(root: string, args: string[], paths: string[]): string[] {
  const ask = (some: string[]): string | null => run(root, ["--literal-pathspecs", ...args, "--", ...some]);
  return pathChunks(paths).flatMap((chunk) => {
    const out = ask(chunk);
    const outs = out !== null ? [out] : chunk.length === 1 ? [] : chunk.map((path) => ask([path]) ?? "");
    return outs.flatMap((each) => each.split("\0")).filter((path) => path !== "");
  });
}

/** True for a path spelled as git lists it: repo-relative, no `.`, `..` or empty segment, its accents composed. */
const isPlain = (path: string): boolean => !isAbsolutePath(path) && path === path.normalize("NFC") && path.split("/").every((part) => part !== "" && part !== "." && part !== "..");

/** The first line of the output, without its line end; null when the command failed or printed nothing. */
function line(cwd: string, args: string[]): string | null {
  const first = run(cwd, args)?.split("\n")[0].replace(/\r$/, "");
  return first ? first : null;
}

/** HEAD, or the empty tree, whose name depends on the hash of the repository, on a branch with no commit yet. */
function headOrEmpty(root: string): string {
  return line(root, ["rev-parse", "--verify", "--quiet", "HEAD"]) === null ? (line(root, ["hash-object", "-t", "tree", "--stdin"]) ?? "HEAD") : "HEAD";
}

export const gitCommand: Git = {
  shortCommit(root, ref) {
    return line(root, ["rev-parse", "--verify", "--quiet", "--short", `${ref}^{commit}`]);
  },
  indexHolds(root, path) {
    return !!run(root, ["--literal-pathspecs", "ls-files", "-z", "--", path]);
  },
  headHolds(root, path) {
    return !!run(root, ["--literal-pathspecs", "ls-tree", "-r", "-z", "--name-only", "HEAD", "--", path]);
  },
  held(root, where, paths) {
    if (where === "HEAD" && line(root, ["rev-parse", "--verify", "--quiet", "HEAD"]) === null) return [];
    const holds = new Set<string>();
    const args = where === "index" ? ["ls-files", "-z"] : ["ls-tree", "-r", "-z", "--name-only", "HEAD"];
    for (const file of listed(root, args, paths.filter(isPlain))) {
      for (let path = file; path !== "" && !holds.has(path); path = path.slice(0, Math.max(0, path.lastIndexOf("/")))) holds.add(path);
    }
    // Any other spelling only git can match.
    const alone = where === "index" ? gitCommand.indexHolds : gitCommand.headHolds;
    return paths.filter((path) => (isPlain(path) ? holds.has(path) : alone(root, path)));
  },
  stagedFiles(root, paths) {
    const files: StagedFile[] = [];
    for (const chunk of paths === null ? [[]] : pathChunks(paths)) {
      const out = run(root, ["--literal-pathspecs", "diff", "--cached", "--raw", "-z", "--no-renames", "--", ...chunk]);
      if (out === null) return null;
      // A record is ":<old mode> <new mode> <old sha> <new sha> <status>", each mode six digits, then the path.
      const fields = out.split("\0");
      for (let i = 0; i + 1 < fields.length; i += 2) files.push({ path: fields[i + 1], from: fields[i].slice(1, 7), mode: fields[i].slice(8, 14) });
    }
    return files;
  },
  report(root, kind, paths) {
    const scope = paths === null ? [] : ["--", ...paths];
    const args =
      kind === "log"
        ? ["log", "--oneline", "-n", "10"]
        : kind === "status"
          ? ["status", "--short", "--untracked-files=all", ...scope]
          : ["diff", headOrEmpty(root), ...(kind === "stat" ? ["--stat"] : []), "--", ...(paths ?? [])];
    const done = spawnSync("git", ["--literal-pathspecs", ...args], { cwd: root, encoding: "utf-8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 28 });
    return `${done.stderr ?? ""}${done.stdout ?? ""}`;
  },
  repoRoot(cwd) {
    const out = run(cwd, ["rev-parse", "--show-toplevel"]);
    const root = out?.trim();
    return root ? root.replaceAll("\\", "/") : null;
  },
  branch(cwd) {
    const name = run(cwd, ["symbolic-ref", "--quiet", "--short", "HEAD"])?.trim();
    return name ? name : null;
  },
  commit(root, ref) {
    return line(root, ["rev-parse", "--verify", "--quiet", `${ref}^{commit}`]);
  },
  merging(root) {
    return line(root, ["rev-parse", "--verify", "--quiet", "MERGE_HEAD"]) !== null;
  },
  untrackedFiles(root, paths) {
    const args = ["ls-files", "--others", "--exclude-standard", "-z"];
    if (paths !== undefined) return [...new Set(listed(root, args, paths))];
    return (run(root, args) ?? "").split("\0").filter((path) => path !== "");
  },
};
