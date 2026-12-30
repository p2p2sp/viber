/*
 * scope-run.ts - the scope core: says whether the path of a review exists and
 * whether the history counts, ranks the files by their recent commits and
 * counts the recent commits of a candidate. The contract lives in the header
 * of ../scope.ts.
 */

import { isAbsolutePath, normalPath, relativeTo } from "../../../../scripts/lib/session-record.ts";
import { stampOf } from "../../../handoff/scripts/lib/stamp.ts";
import type { Clock, Fs, Git } from "./ports.ts";

export interface Result {
  stdout: string;
  stderr: string;
  exit: number;
}

interface Ports {
  fs: Fs;
  git: Git;
  clock: Clock;
}

/** The fewest commits of a repository whose history counts. */
const MIN_COMMITS = 20;
const MONTHS = 6;

const USAGE = 'usage: scope.sh start "<out dir>" ["<path>"] | commits "<file>"...';

const print = (...lines: string[]): Result => ({ stdout: lines.map((line) => `${line}\n`).join(""), stderr: "", exit: 0 });
const refuse = (exit: number, reason: string): Result => ({ stdout: "", stderr: `error: scope.sh: ${reason}\n`, exit });

const slashed = (path: string): string => path.replaceAll("\\", "/");

/** The path as given, made absolute against dir. */
const under = (dir: string, path: string): string => (isAbsolutePath(path) ? path : `${dir}/${path}`);

/** The first of the absolute paths at or below the root, relative to it, "" for the root itself; null when none is. */
function firstInRepo(root: string, candidates: (string | null)[]): string | null {
  for (const candidate of candidates) {
    if (candidate === null) continue;
    const relative = normalPath(candidate) === normalPath(root) ? "" : relativeTo(root, candidate);
    if (relative !== null) return relative;
  }
  return null;
}

/** The absolute path of a review, its links resolved, relative to the root; null outside it. */
function scopeInRepo(root: string, path: string, fs: Fs): string | null {
  // Git names the root with its links resolved, so the path is compared that way first.
  return firstInRepo(root, [fs.realPath(path), path]);
}

/** The file as git names it, relative to the root; null outside it. */
function fileInRepo(root: string, file: string, fs: Fs): string | null {
  if (!isAbsolutePath(file)) return firstInRepo(root, [`${root}/${file}`]);
  const path = normalPath(file);
  const name = path.lastIndexOf("/") + 1;
  const dir = fs.realPath(path.slice(0, name));
  // Git tracks a link as a file with commits of its own, so only the links above the file are resolved first.
  return firstInRepo(root, [dir === null ? null : `${dir.replace(/\/$/, "")}/${path.slice(name)}`, fs.realPath(path), path]);
}

const atOrBelow = (file: string, scope: string): boolean => scope === "" || file === scope || file.startsWith(`${scope}/`);

function periodStart(clock: Clock): Date {
  const since = clock.now();
  const day = since.getDate();
  since.setMonth(since.getMonth() - MONTHS);
  // A day the target month lacks rolls over into the next month.
  if (since.getDate() !== day) since.setDate(0);
  return since;
}

/** The `<commits> <path>` lines of the existing files at or below the scope, most commits first; null when the history does not count. */
function ranking(root: string, scope: string, { fs, git, clock }: Ports): string[] | null {
  if (git.commitCount(root) < MIN_COMMITS) return null;
  const changes = git.changedSince(root, periodStart(clock));
  if (changes === null) return null;
  const counts = new Map<string, number>();
  for (const file of changes.flat()) if (atOrBelow(file, scope)) counts.set(file, (counts.get(file) ?? 0) + 1);
  return [...counts]
    .filter(([file]) => fs.kind(`${root}/${file}`) === "file")
    .sort(([a, m], [b, n]) => n - m || (a < b ? -1 : 1))
    .map(([file, count]) => `${count} ${file}`);
}

function start(outDir: string, path: string, cwd: string, ports: Ports): Result {
  const { fs, git, clock } = ports;
  const target = under(cwd, path);
  if (path !== "" && fs.kind(target) === null) return print("STOP=no-path");
  const root = git.repoRoot(cwd);
  const base = root ?? cwd;
  const scope = path === "" ? "" : scopeInRepo(base, target, fs);
  const ranked = root === null || scope === null ? null : ranking(root, scope, ports);
  const stamp = `STAMP=${stampOf(clock.now()).replaceAll("-", "")}`;
  const named = path === "" ? [] : [`SCOPE=${scope === null ? normalPath(target) : scope || "."}`];
  if (ranked === null) return print("HISTORY=no", stamp, ...named);
  const file = `${outDir.replace(/\/$/, "")}/files.txt`;
  if (!fs.writeText(under(base, file), ranked.map((line) => `${line}\n`).join(""))) return refuse(1, `cannot write ${file}`);
  return print("HISTORY=yes", stamp, ...named, `FILES=${file}`);
}

function commits(files: string[], cwd: string, { fs, git, clock }: Ports): Result {
  const root = git.repoRoot(cwd);
  const changes = root === null ? null : git.changedSince(root, periodStart(clock));
  // A count of 0 drops a candidate, so an unreadable history is no 0.
  if (root === null || changes === null) return refuse(1, "cannot read the git history");
  const scopes = files.map((file) => fileInRepo(root, file, fs)).filter((scope) => scope !== null);
  return print(`COMMITS=${changes.filter((changed) => changed.some((file) => scopes.some((scope) => atOrBelow(file, scope)))).length}`);
}

/** One call of scope.sh. Never throws. */
export function runScope(argv: string[], cwd: string, ports: Ports): Result {
  const [verb, ...rest] = argv.map(slashed);
  const here = slashed(cwd);
  if (verb === "start" && rest[0] && rest.length <= 2) return start(rest[0], rest[1] ?? "", here, ports);
  if (verb === "commits" && rest.length > 0 && rest.every((file) => file !== "")) return commits(rest, here, ports);
  return refuse(2, USAGE);
}
