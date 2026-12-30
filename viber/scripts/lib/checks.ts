/*
 * checks.ts - the checks of the host project, .claude/checks/, from outside:
 * whether their runner is installed, one run of it, whether each stands with
 * its rule file, a copy of the checks and their rule files and the way back to
 * that copy, the way back to HEAD of what a coder of a
 * build changed there, a coder's reports of outdated checks and the rulings of
 * the check-writer on them, the checks themselves, loaded and run on single
 * files for the SubagentStop hook, and which viber rule is the rule file of a
 * check. The copy never asks git: it holds the user's
 * uncommitted and git-ignored files too.
 */

import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import { dirname, posix } from "node:path";
import { pathToFileURL } from "node:url";
// build-rules.ts imports this file too: neither may use the other while it loads.
import { pathsOf } from "../../skills/full-implementor/scripts/lib/build-rules.ts";
import type { Git, Runner } from "../../skills/full-implementor/scripts/lib/ports.ts";

/** Repo-relative, as every path here. */
export const CHECKS_DIR = ".claude/checks";
export const RUNNER = `${CHECKS_DIR}/run.test.mts`;
/** Holds the files of the checks alone, apart from the runner and the register. */
const DEFS_DIR = `${CHECKS_DIR}/defs`;

const RULES = ".claude/rules/viber";

/** The rule file of a check. */
export const checkRule = (id: string): string => `${RULES}/check-${id}.md`;

/** True for the rule file of a check, `.claude/rules/viber/check-<id>.md`. Its name alone tells: one a removed check left behind counts too. */
export const isCheckRule = (path: string): boolean => /^\.claude\/rules\/viber\/check-[^/]+\.md$/.test(path);

export const hasRunner = (root: string): boolean => fs.statSync(`${root}/${RUNNER}`, { throwIfNoEntry: false })?.isFile() ?? false;

/** One run of the runner on the whole repository. */
export function runChecks(root: string): { green: boolean; output: string } {
  const env = { ...process.env };
  // Set inside any `node --test`: with it a nested run executes nothing and exits 0.
  delete env.NODE_TEST_CONTEXT;
  const done = spawnSync(process.execPath, ["--test", RUNNER], { cwd: root, env, encoding: "utf-8", maxBuffer: 256 * 1024 * 1024 });
  return { green: done.status === 0, output: `${done.stdout ?? ""}${done.stderr ?? ""}${done.error === undefined ? "" : `${done.error.message}\n`}` };
}

/** A check of the host project, its contract that of the runner's `Check`. */
export interface HostCheck {
  /** Its file name without `.mts`. */
  id: string;
  why: string;
  files: string[];
  known: Record<string, number>;
  check(file: { readonly path: string; readonly text: string }): Violation[];
}

export interface Violation {
  /** Counted from 1. */
  line: number;
  message: string;
}

/** A file with more violations of a check than its number in `known`. */
export interface FileViolations {
  path: string;
  known: number;
  /** All of them: which are the old ones, no check tells. */
  violations: Violation[];
}

// The functions below repeat rules of the runner (skills/setup/templates/run.test.mts): it imports no plugin file, and importing it registers its tests.

/** The files the runner looks at, repo-relative: tracked and untracked ones git does not ignore. */
export function checkedFiles(root: string): string[] {
  const out = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], { cwd: root, encoding: "utf-8", maxBuffer: Infinity });
  return [...new Set(out.split("\0"))].filter((path) => path !== "").sort();
}

/** The text of a regular file; null for a missing file, a symlink and anything else. */
export const regularText = (path: string): string | null => (fs.lstatSync(path, { throwIfNoEntry: false })?.isFile() ? fs.readFileSync(path, "utf-8") : null);

/** The text of a repo-relative file at HEAD; null when HEAD lacks it. */
export function headText(root: string, path: string): string | null {
  const done = spawnSync("git", ["show", `HEAD:${path}`], { cwd: root, encoding: "utf-8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 256 * 1024 * 1024 });
  return done.status === 0 ? done.stdout : null;
}

/** The ids of the checks of the host project, sorted; none before the first check creates their directory. */
export const checkIds = (root: string): string[] =>
  (fs.existsSync(`${root}/${DEFS_DIR}`) ? fs.readdirSync(`${root}/${DEFS_DIR}`) : []).filter((name) => name.endsWith(".mts")).sort().map((name) => name.slice(0, -".mts".length));

/** What the file of a check exports by default; rejects when the file does not load. */
export const importCheck = async (root: string, id: string): Promise<unknown> => (await import(pathToFileURL(`${root}/${checkFile(id)}`).href)).default;

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === "string" && value.trim() !== "";
const isListOf = (value: unknown, holds: (item: unknown) => boolean): boolean => Array.isArray(value) && value.length > 0 && value.every(holds);
const isExample = (value: unknown): boolean => isObject(value) && isText(value.path) && typeof value.text === "string";
const isCount = (value: unknown): boolean => Number.isInteger(value) && (value as number) >= 0;
const isViolation = (value: unknown): boolean => isObject(value) && Number.isInteger(value.line) && (value.line as number) > 0 && isText(value.message);

/** The check a file exports; throws when a field the contract asks for is missing or wrong. */
export function hostCheck(id: string, exported: unknown): HostCheck {
  const sound =
    isObject(exported) &&
    isText(exported.why) &&
    isListOf(exported.files, isText) &&
    isListOf(exported.bad, isExample) &&
    isListOf(exported.good, isExample) &&
    isObject(exported.known) &&
    Object.values(exported.known).every(isCount) &&
    typeof exported.check === "function";
  if (!sound) throw new Error(`check ${id} breaks its contract`);
  const own = exported as unknown as HostCheck;
  // Called on the exported object, as the runner does: a check may use `this`.
  return { id, why: own.why, files: own.files, known: own.known, check: (file) => own.check(file) };
}

export const matches = (check: HostCheck, path: string): boolean => check.files.some((glob) => posix.matchesGlob(path, glob));

/** The violations of the check in the file; null when it holds no more than `known` counts for it. Throws when the check does, or returns anything but a list of violations. */
export function newViolations(check: HostCheck, file: { path: string; text: string }): FileViolations | null {
  const violations: unknown = check.check(Object.freeze({ ...file }));
  if (!Array.isArray(violations) || !violations.every(isViolation)) throw new Error(`check ${check.id} returned no list of violations`);
  const slashed = (path: string): string => path.replaceAll("\\", "/");
  const known = Object.entries(check.known).find(([path]) => slashed(path) === slashed(file.path))?.[1] ?? 0;
  return violations.length > known ? { path: file.path, known, violations } : null;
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

/** The two places of a pair, repo-relative, and where a copy at `to` keeps each. The rule files stand beside `to`, not in it: no name inside is free of the user's own. */
const places = (to: string): { dir: string; copy: string; holds: (path: string) => boolean }[] => [
  { dir: CHECKS_DIR, copy: to, holds: () => true },
  { dir: RULES, copy: `${to}-rules`, holds: (path) => isCheckRule(`${RULES}/${path}`) },
];

/** Copies every file of the checks directory into the absolute directory `to` and the rule file of every check into `<to>-rules`, both emptied first. */
export function saveChecks(root: string, to: string): void {
  for (const { dir, copy: kept, holds } of places(to)) {
    fs.rmSync(kept, { recursive: true, force: true });
    fs.mkdirSync(kept, { recursive: true });
    for (const path of entries(`${root}/${dir}`).filter(holds)) copy(`${root}/${dir}/${path}`, `${kept}/${path}`);
  }
}

interface Change {
  /** Repo-relative. */
  path: string;
  /** Its absolute place in the copy; null for a file the copy lacks. */
  kept: string | null;
}

/** The files of the checks directory and the rule files of checks that differ from the copy of saveChecks, those the copy lacks first. A copy that is gone tells nothing: none. */
function compare(root: string, from: string): Change[] {
  if (!fs.existsSync(from)) return [];
  const all = places(from)
    // A copy made before the rule files were copied lacks their directory.
    .filter(({ copy: kept }) => fs.existsSync(kept))
    .flatMap(({ dir, copy: kept, holds }) => {
      const old = entries(kept);
      const now = entries(`${root}/${dir}`).filter(holds);
      return [
        ...now.filter((path) => !old.includes(path)).map((path): Change => ({ path: `${dir}/${path}`, kept: null })),
        ...old.filter((path) => !now.includes(path) || !same(`${kept}/${path}`, `${root}/${dir}/${path}`)).map((path): Change => ({ path: `${dir}/${path}`, kept: `${kept}/${path}` })),
      ];
    });
  return [...all.filter(({ kept }) => kept === null), ...all.filter(({ kept }) => kept !== null)];
}

/** The files of the checks directory and the rule files of checks that differ from the copy of saveChecks, added and deleted ones included, sorted. */
export const changedChecks = (root: string, from: string): string[] => compare(root, from).map(({ path }) => path).sort();

/** Puts the files of the checks directory and the rule files of checks back to the copy of saveChecks, a file absent from it deleted; the paths it changed, sorted. `only` limits it to one path. */
export function restoreChecks(root: string, from: string, only?: string): string[] {
  const changed = compare(root, from).filter(({ path }) => only === undefined || path === only);
  // The deletions come first: an added file may stand where a kept one needs a directory.
  for (const { path, kept } of changed) {
    if (kept === null) fs.rmSync(`${root}/${path}`, { force: true });
    else copy(kept, `${root}/${path}`);
  }
  return changed.map(({ path }) => path).sort();
}

// A constant, not configurable: the bytes of the one line of a check's rule file.
const ORDER_LIMIT = 150;

/** The id of the check a path belongs to, its own file or its rule file; null for any other path. */
export function checkIdOf(path: string): string | null {
  if (isCheckRule(path)) return path.slice(`${RULES}/check-`.length, -".md".length);
  return /^\.claude\/checks\/defs\/([^/]+)\.mts$/.exec(path)?.[1] ?? null;
}

// Written to a pipe of its own: a check may print to stdout as it loads.
const PRINT_FILES = `
import { writeSync } from "node:fs";
const [lib, root, ...ids] = process.argv.slice(1);
const { importCheck } = await import(lib);
for (const id of ids) {
  const files = await importCheck(root, id).then((check) => check?.files, () => undefined);
  writeSync(3, JSON.stringify([id, files]) + "\\n");
}
process.exit(0);
`;

/** The `files` of each check by id, one that does not load or holds no list of globs left out. Loaded in a process of its own: the callers are synchronous. */
function filesOf(root: string, ids: string[]): Map<string, string[]> {
  if (ids.length === 0) return new Map();
  const done = spawnSync(process.execPath, ["--input-type=module", "-e", PRINT_FILES, import.meta.url, root, ...ids], { cwd: root, encoding: "utf-8", stdio: ["ignore", "ignore", "ignore", "pipe"], maxBuffer: 256 * 1024 * 1024 });
  const read = (done.output?.[3] ?? "").split("\n").filter((line) => line !== "").map((line) => JSON.parse(line) as [string, unknown]);
  return new Map(read.filter((pair): pair is [string, string[]] => isListOf(pair[1], isText)));
}

/** The ids whose check loads and holds a list of globs: only their pair with a rule file can be verified. */
export function loadableChecks(root: string, ids: string[]): string[] {
  const files = filesOf(root, ids);
  return ids.filter((id) => files.has(id));
}

/** The globs, a brace group expanded, each once and sorted: how `paths:` and `files` are compared. */
const globsIn = (rule: string): string => JSON.stringify([...new Set(pathsOf(rule))].sort());

/**
 * What is wrong between each of the checks and its rule file, one line each, `check <id> fails: <what>`, the head
 * failingChecks reads: no rule file, a rule file with no check, `paths:` other than the check's `files`, a body that is
 * not one line of at most 150 bytes. A check that is gone with its rule file is no mismatch.
 */
export function mismatches(root: string, ids: string[]): string[] {
  const asked = [...new Set(ids)].sort();
  const standing = asked.filter((id) => fs.existsSync(`${root}/${checkFile(id)}`));
  const files = filesOf(root, standing);
  return asked.flatMap((id) => {
    const path = checkRule(id);
    const text = regularText(`${root}/${path}`);
    const wrong: string[] = [];
    if (!standing.includes(id)) {
      if (text !== null) wrong.push(`its rule file ${path} stands without the check`);
    } else if (text === null) wrong.push(`it has no rule file ${path}`);
    else {
      const globs = files.get(id);
      if (globs === undefined) wrong.push("its `files` cannot be read");
      else if (globsIn(text) !== globsIn(`---\npaths:\n${globs.map((glob) => `  - "${glob}"\n`).join("")}---\n`)) wrong.push(`the \`paths:\` of ${path} differ from its \`files\`, ${JSON.stringify(globs)}`);
      const body = text.replace(/^---[ \t]*\r?\n(?:.*\r?\n)*?---[ \t]*(?:\r?\n|$)/, "").trim();
      const size = Buffer.byteLength(body);
      if (body === "" || /[\r\n]/.test(body) || size > ORDER_LIMIT) wrong.push(`the text of ${path} must be one line of at most ${ORDER_LIMIT} bytes, it holds ${body === "" ? 0 : body.split(/\r?\n/).length} line(s), ${size} bytes`);
    }
    return wrong.map((what) => `check ${id} fails: ${what}`);
  });
}

/** True for a path of the checks directory a coder may not change: none of `exempt`, the files the plan names literally and those that differed from HEAD before the build. */
export const isGuarded = (path: string, exempt: string[]): boolean => (path === CHECKS_DIR || path.startsWith(`${CHECKS_DIR}/`)) && !exempt.includes(path);

/**
 * Puts every guarded file of `written` that differs from HEAD back to it, one HEAD lacks removed. `written`: the files the
 * session record holds or a `FILES:` line names; any other is a parallel edit of the user, whose only copy may be the tree,
 * so a directory in it names none. `refused` holds each git could not restore.
 */
export function restoreToHead(git: Pick<Git, "dirty" | "restore">, root: string, exempt: string[], written: string[]): { restored: string[]; refused: string[] } {
  const restored: string[] = [];
  const refused: string[] = [];
  // One by one: a file git refuses never keeps the others from HEAD.
  for (const path of git.dirty(root, [CHECKS_DIR]).filter((each) => isGuarded(each, exempt) && written.includes(each))) (git.restore(root, [path]) ? restored : refused).push(path);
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
  /** What the check-writer decided at the end of the build. Absent: it has not ruled, or no longer stands by it (its change was undone). */
  ruling?: Ruling;
}

export interface Ruling {
  kind: "corrected" | "removed" | "kept";
  reason: string;
  /** The old violations a corrected check records in `known`. Absent: another kind, or the writer did not say. */
  known?: number;
  /** True for a kept check the repository violates. */
  violated?: boolean;
}

/** The file of a check. */
export const checkFile = (id: string): string => `${DEFS_DIR}/${id}.mts`;

/** The file of a check in the copy saveChecks made at `copy`. */
export const keptCheckFile = (copy: string, id: string): string => `${copy}/${checkFile(id).slice(CHECKS_DIR.length + 1)}`;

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

const RULED = /^\s*(?:[-*]\s+)?ruled:\s*[`'"]?(\w[\w.-]*?)(?:\.mts)?[`'"]?\s*\|\s*(?:corrected\s*\|\s*(?:known:\s*(\d+)\s*\|\s*)?|(removed|kept)\s*\|\s*)(.*\S)/;

/** The `ruled:` lines of the check-writer's note by check id: `<id> | corrected | known: <n> | <reason>`, `<id> | removed | <reason>`, `<id> | kept | <reason>`. The last line of a check stands. */
export function rulingsIn(note: string): Map<string, Ruling> {
  const out = new Map<string, Ruling>();
  for (const line of note.split(/\r?\n/)) {
    const found = RULED.exec(line);
    if (found === null) continue;
    const [, id, known, kind, reason] = found;
    out.set(id, { kind: (kind as "removed" | "kept" | undefined) ?? "corrected", reason, ...(known === undefined ? {} : { known: Number(known) }) });
  }
  return out;
}

/** The ids of the checks that failed in the output of a run, each once. */
export const failingChecks = (output: string): string[] => [...new Set([...output.matchAll(/\bcheck (\S+) fails\b/g)].map((found) => found[1]))];

/** True when a run proves the check-writer's work: green, or red by checks of `excused` alone. A red run that names no check proves nothing. */
export function isProven(run: { green: boolean; output: string }, excused: string[]): boolean {
  const failing = failingChecks(run.output);
  return run.green || (failing.length > 0 && failing.every((id) => excused.includes(id)));
}

/**
 * The checks red without the check-writer's work: its `files` go back to `copy` for one run, then return as they were. Asked
 * after its work, not before: the memory and QA writers beside it may break a check meanwhile.
 */
export function failingWithout(runner: Runner, root: string, copy: string, files: string[]): string[] {
  const work = `${copy}-work`;
  runner.save(root, work);
  for (const path of files) runner.restore(root, copy, path);
  const { output } = runner.run(root);
  for (const path of files) runner.restore(root, work, path);
  return failingChecks(output);
}

const listed = (paths: string[]): string => (paths.length === 0 ? "none" : paths.join(", "));

/** The outcome note of the check-writer's changes undone after a second red run. */
export const undoneNote = (paths: string[], failing: string[]): string => `- checks | red after the correction too, the changes of the check-writer undone | ${listed(paths)} | failing: ${failing.length === 0 ? "the runner itself" : failing.join(", ")}`;

/** The END sentence of the same. */
export const undoneSentence = (paths: string[]): string => `The checks failed after the correction of the check-writer too, so its changes were undone: ${listed(paths)}.`;

/** The END sentence of each check the writer kept although it is violated. */
export const keptSentences = (reported: Outdated[]): string[] =>
  reported.flatMap(({ check, ruling }) => (ruling?.kind === "kept" && ruling.violated ? [`The check ${check} was kept although the code violates it (${ruling.reason}).`] : []));

/** The END sentence of each report no check-writer ruled on. */
export const outdatedSentences = (reported: Outdated[]): string[] =>
  reported.filter((each) => each.ruling === undefined).map((each) => `The check ${each.check} is outdated and was left as it is (${each.reason}). To settle it, run: ${settleCommand(each)}`);

/** The outcome note of each report: the ruling with its reason, else what outdatedSentences says. */
export const outdatedNotes = (reported: Outdated[]): string[] =>
  reported.map((each) => {
    const { check, reason, ruling } = each;
    if (ruling === undefined) return `- checks | outdated, left as it is | ${check} | ${reason} | ${settleCommand(each)}`;
    if (ruling.kind === "corrected") return `- checks | corrected | ${check} | old violations: ${ruling.known ?? "not stated"} | ${ruling.reason}`;
    return `- checks | ${ruling.kind}${ruling.violated ? " although violated" : ""} | ${check} | ${ruling.reason}`;
  });
