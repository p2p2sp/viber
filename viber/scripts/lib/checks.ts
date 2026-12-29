/*
 * checks.ts - the checks of the host project, .claude/checks/, from outside:
 * whether their runner is installed, one run of it, a copy of the directory
 * and the way back to that copy, the way back to HEAD of what a coder of a
 * build changed there, and a coder's reports of outdated checks. The copy never
 * asks git: it holds the user's uncommitted and git-ignored files too.
 */

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { dirname } from "node:path";
import type { Git } from "../../skills/spec-implementor/scripts/lib/ports.ts";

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

/** True for a path of the checks directory a coder may not change: none of `exempt`, the files the plan names literally and those that differed from HEAD before the build. */
export const isGuarded = (path: string, exempt: string[]): boolean => (path === CHECKS_DIR || path.startsWith(`${CHECKS_DIR}/`)) && !exempt.includes(path);

/** Puts every guarded file that differs from HEAD back to it, one HEAD lacks removed. `refused` holds each git could not restore. */
export function restoreToHead(git: Pick<Git, "dirty" | "restore">, root: string, exempt: string[]): { restored: string[]; refused: string[] } {
  const restored: string[] = [];
  const refused: string[] = [];
  // One by one: a file git refuses never keeps the others from HEAD.
  for (const path of git.dirty(root, [CHECKS_DIR]).filter((each) => isGuarded(each, exempt))) (git.restore(root, [path]) ? restored : refused).push(path);
  return { restored, refused };
}

const RESTORED = "- checks | restored to HEAD | ";
const REFUSED = "- checks | git could not restore it to HEAD, the change is left in the tree | ";

/** The outcome notes of a restore, one a file. */
export const restoreNotes = (done: { restored: string[]; refused: string[] }): string[] => [...done.restored.map((path) => `${RESTORED}${path}`), ...done.refused.map((path) => `${REFUSED}${path}`)];

/** The END sentences of the restore notes among `notes`, each file once. `dirty`, the files that differ from HEAD now, tells a refused restore a later one made good. */
export function restoreSentences(notes: string[], dirty: string[]): string[] {
  const named = (head: string): string[] => [...new Set(notes.filter((note) => note.startsWith(head)).map((note) => note.slice(head.length)))];
  const refused = named(REFUSED).filter((path) => dirty.includes(path));
  const restored = named(RESTORED).filter((path) => !refused.includes(path));
  return [
    ...(restored.length === 0 ? [] : [`Changes of a coder to checks restored to HEAD: ${restored.join(", ")}.`]),
    ...(refused.length === 0 ? [] : [`Changes of a coder to checks git could not restore: ${refused.join(", ")}.`]),
  ];
}

/** A check a coder reported as outdated: the ordered change breaks it on purpose. */
export interface Outdated {
  /** The check's id, its file name without `.mts`. */
  check: string;
  reason: string;
}

// The id as a coder may write it: bare, quoted, as the path of its file or as the test name `check <id> in <path>`.
const OUTDATED = /^\s*(?:-\s*)?OUTDATED\s*\|\s*[`'"]?(?:check\s+)?(?:[^\s|]*[\\/])?(\w[\w.-]*?)(?:\.mts)?[`'"]?(?:\s+in\s[^|]*)?\s*\|\s*(.*\S)/;

/** `known` with the `OUTDATED | <check id> | <reason>` lines of a coder's text added, each check once: its first report stands. */
export function withOutdated(known: Outdated[], text: string): Outdated[] {
  const all = [...known];
  for (const line of text.split(/\r?\n/)) {
    const found = OUTDATED.exec(line);
    if (found !== null && !all.some((each) => each.check === found[1])) all.push({ check: found[1], reason: found[2] });
  }
  return all;
}

/** True when the test name of a failure, `check <id> in <path>`, is of a reported check, whatever the path. */
export const isOutdated = (test: string, reported: Outdated[]): boolean => reported.some((each) => test.startsWith(`check ${each.check} in `));

/** The command that settles a report no check-writer rules on, its description filled in: one pair of quotes, so none inside. */
const settleCommand = ({ check, reason }: Outdated): string => `/viber:rules check "The check ${check} is outdated, correct or remove it: ${reason.replaceAll('"', "'")}"`;

/** The END sentence of each report no check-writer rules on. */
export const outdatedSentences = (reported: Outdated[]): string[] =>
  reported.map((each) => `The check ${each.check} is outdated and was left as it is (${each.reason}). To settle it, run: ${settleCommand(each)}`);

/** The outcome notes of the same reports. */
export const outdatedNotes = (reported: Outdated[]): string[] => reported.map((each) => `- checks | outdated, left as it is | ${each.check} | ${each.reason} | ${settleCommand(each)}`);
