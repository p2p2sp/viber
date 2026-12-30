/*
 * commit.ts - the commit core: stages what the selector names, commits it with
 * the message it is handed and reads off HEAD whether the commit landed. The
 * contract lives in the header of ../commit.ts.
 */

import { diskPath, readSelector } from "./commit-args.ts";
import { answer, type MapAnswer } from "./answer.ts";
import type { Fs, Git, GitWrite } from "./ports.ts";

interface Ports {
  fs: Fs;
  git: Git;
  write: GitWrite;
}

/** Nothing on stdout; git has said why on stderr. */
const stopped = (exit: number): MapAnswer => ({ stdout: "", stderr: "", exit });

/**
 * Gives the work tree the exec bit the index holds for every path whose staged
 * mode differs from HEAD's. Under core.fileMode=true git reads a tracked path's
 * mode back from the tree as it stages it, so an exec bit staged with
 * "git update-index --chmod=+x" over a 0644 file was dropped before the commit;
 * under core.fileMode=false git keeps the index mode by itself. A mode only the
 * tree changed is not touched: that change is the caller's, as is an exec bit
 * given to a new file after it was staged (HEAD lacks it: `from` is 000000).
 */
function syncTreeModes(root: string, paths: string[] | null, { fs, git }: Ports): void {
  for (const staged of git.stagedFiles(root, paths) ?? []) {
    const file = diskPath(staged.path, root);
    if (staged.from === staged.mode || fs.kind(file) !== "file" || fs.isLink(file)) continue;
    const runs = fs.executable(file);
    if (staged.mode === "100755" && !runs) fs.setExecutable(file, true);
    else if (staged.mode === "100644" && staged.from !== "000000" && runs) fs.setExecutable(file, false);
  }
}

/** The exit of the first staging step that failed, or the paths git knows afterwards. */
function stagePaths(root: string, paths: string[], ports: Ports): number | string[] {
  const { fs, git, write } = ports;
  syncTreeModes(root, paths, ports);
  // Tracked files first, whatever the ignore rules say; a new file only when none covers it. A path gone from disk and index needs nothing: its deletion is staged.
  const tracked = git.held(root, "index", paths);
  const changed = tracked.length > 0 ? write.stageTracked(root, tracked) : 0;
  if (changed !== 0) return changed;
  const added = git.untrackedFiles(root, paths.filter((path) => fs.exists(diskPath(path, root))));
  const exit = added.length > 0 ? write.stage(root, added) : 0;
  if (exit !== 0) return exit;
  const known = new Set([...git.held(root, "index", paths), ...git.held(root, "HEAD", paths)]);
  return paths.filter((path) => known.has(path));
}

/** The stdout, stderr and exit code of one commit call. */
export function runCommit(argv: string[], cwd: string, ports: Ports): MapAnswer {
  const { git, write } = ports;
  const message = argv[0] ?? "";
  if (message === "") {
    return { stdout: "", stderr: "error: missing required parameter 'message'\nusage: commit.sh <message> [selector...]\n", exit: 1 };
  }
  const { root, mode, paths, missing } = readSelector(argv.slice(1).join(" "), cwd, ports, "root");
  const before = git.commit(root, "HEAD");
  if (mode === "missing") {
    return { stdout: "", stderr: `error: none of the named paths exists: ${missing} - nothing committed\n`, exit: 3 };
  }

  let scope: string[] | null = null;
  if (mode === "paths") {
    // As git refuses its own partial commit there: the merge commit would hold our side of every file not named. Before the staging, which marks a conflict resolved.
    if (git.merging(root)) return { stdout: "", stderr: "error: a merge is in progress: commit it whole, not by named paths - nothing committed\n", exit: 1 };
    const known = stagePaths(root, paths, ports);
    if (typeof known === "number") return stopped(known);
    if (known.length === 0) return answer(["Nothing to commit"]);
    scope = known;
  } else {
    syncTreeModes(root, null, ports);
    const exit = write.stageAll(root, null);
    if (exit !== 0) return stopped(exit);
  }
  if (git.stagedFiles(root, scope)?.length === 0) return answer(["Nothing to commit"]);
  const exit = write.commit(root, message, scope, false);
  if (exit !== 0) return stopped(exit);

  // Git exited 0: HEAD alone says whether the commit landed.
  const after = git.commit(root, "HEAD");
  const verdict = after !== null && after !== before ? "VERIFIED" : "FAILED";
  return answer([`${git.shortCommit(root, "HEAD") ?? "(none)"} | ${message.split("\n")[0]} (${verdict})`]);
}
