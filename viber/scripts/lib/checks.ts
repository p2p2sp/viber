/*
 * checks.ts - the checks of the host project, .claude/checks/, from outside:
 * whether their runner is installed, one run of it, a copy of the directory
 * and the way back to that copy. git is never asked: the copy holds the user's
 * uncommitted and git-ignored files too.
 */

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { dirname } from "node:path";

/** Repo-relative, as every path here. */
export const CHECKS_DIR = ".claude/checks";
export const RUNNER = `${CHECKS_DIR}/run.test.mts`;

export const hasRunner = (root: string): boolean => fs.statSync(`${root}/${RUNNER}`, { throwIfNoEntry: false })?.isFile() ?? false;

/** One run of the runner on the whole repository. */
export function runChecks(root: string): { green: boolean; output: string } {
  const env = { ...process.env };
  // Set inside any `node --test`: with it a nested run executes nothing and exits 0.
  delete env.NODE_TEST_CONTEXT;
  const done = spawnSync(process.execPath, ["--test", RUNNER], { cwd: root, env, encoding: "utf-8", maxBuffer: 256 * 1024 * 1024 });
  return { green: done.status === 0, output: `${done.stdout ?? ""}${done.stderr ?? ""}${done.error === undefined ? "" : `${done.error.message}\n`}` };
}

/** Everything but directories below dir, relative to it; a symlink is listed, never followed. */
function entries(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  // By hand: readdirSync with `recursive` lists the files behind a link to a directory too, and a copy over one would change the user's own file.
  const walk = (below: string): string[] =>
    fs
      .readdirSync(`${dir}/${below}`, { withFileTypes: true })
      .flatMap((entry) => (entry.isDirectory() ? walk(`${below}${entry.name}/`) : [`${below}${entry.name}`]));
  return walk("").sort();
}

/** Copies one file, its mode kept, or one symlink as it is, over whatever is at `to`. */
function copy(from: string, to: string): void {
  fs.rmSync(to, { recursive: true, force: true });
  fs.mkdirSync(dirname(to), { recursive: true });
  // cpSync follows a source link: it throws on a dangling one, as a relative one is inside the copy, and on one to a directory.
  if (fs.lstatSync(from).isSymbolicLink()) fs.symlinkSync(fs.readlinkSync(from), to);
  else fs.cpSync(from, to);
}

function same(one: string, other: string): boolean {
  const [a, b] = [one, other].map((path) => fs.lstatSync(path));
  if (a.mode !== b.mode) return false;
  if (a.isSymbolicLink()) return fs.readlinkSync(one) === fs.readlinkSync(other);
  return a.isFile() && fs.readFileSync(one).equals(fs.readFileSync(other));
}

/** Copies every file of the checks directory into the absolute directory `to`, emptied first. */
export function saveChecks(root: string, to: string): void {
  fs.rmSync(to, { recursive: true, force: true });
  fs.mkdirSync(to, { recursive: true });
  for (const path of entries(`${root}/${CHECKS_DIR}`)) copy(`${root}/${CHECKS_DIR}/${path}`, `${to}/${path}`);
}

/** Puts the files of the checks directory back to the copy of saveChecks, a file absent from it deleted; the paths it changed, sorted. `only` limits it to one path. */
export function restoreChecks(root: string, from: string, only?: string): string[] {
  const kept = entries(from);
  const now = entries(`${root}/${CHECKS_DIR}`);
  const added = now.filter((path) => !kept.includes(path));
  const lost = kept.filter((path) => !now.includes(path) || !same(`${from}/${path}`, `${root}/${CHECKS_DIR}/${path}`));
  const changed = [...added, ...lost].filter((path) => only === undefined || `${CHECKS_DIR}/${path}` === only);
  // The deletions come first: an added file may stand where a kept one needs a directory.
  for (const path of changed) {
    if (added.includes(path)) fs.rmSync(`${root}/${CHECKS_DIR}/${path}`, { force: true });
    else copy(`${from}/${path}`, `${root}/${CHECKS_DIR}/${path}`);
  }
  return changed.map((path) => `${CHECKS_DIR}/${path}`).sort();
}
