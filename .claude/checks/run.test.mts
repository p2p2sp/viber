/*
 * run.test.mts - proves and runs every check of this repository:
 *
 *   node --test .claude/checks/run.test.mts
 *
 * A check is a file .claude/checks/defs/<id>.mts whose default export is a `Check`.
 * Node 22.18+ runs it directly: erasable TypeScript only, and imports only of
 * `node:` modules and of the files of .claude/checks/.
 */
import { execFileSync } from "node:child_process";
import { existsSync, lstatSync, readdirSync, readFileSync } from "node:fs";
import { join, posix } from "node:path";
import { test } from "node:test";

export interface CheckedFile {
  /** Relative to the repository root, with `/` separators. */
  readonly path: string;
  readonly text: string;
}

export interface Violation {
  /** Counted from 1. */
  line: number;
  message: string;
}

export interface Check {
  /** The reason: what breaks when the rule is broken. */
  why: string;
  /** Globs of the files it reads, from the repository root with no leading `./`. `*` and `**` skip a name starting with a dot: spell it out. */
  files: string[];
  /** Files it must detect, at least one. */
  bad: CheckedFile[];
  /** Files it must let through, at least one. */
  good: CheckedFile[];
  /** Old violations: a file path and their number in that file; `{}` when there are none. */
  known: Record<string, number>;
  check(file: CheckedFile): Violation[];
}

const ROOT = join(import.meta.dirname, "..", "..");
const DEFS = join(import.meta.dirname, "defs");

const slashed = (path: string): string => path.replaceAll("\\", "/");
const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === "string" && value.trim() !== "";
const isCount = (value: unknown): boolean => Number.isInteger(value) && (value as number) >= 0;
const isListOf = (value: unknown, holds: (item: unknown) => boolean): boolean => Array.isArray(value) && value.length > 0 && value.every(holds);
const isExample = (value: unknown): boolean => isObject(value) && isText(value.path) && typeof value.text === "string";
const isViolation = (value: unknown): boolean => isObject(value) && Number.isInteger(value.line) && (value.line as number) > 0 && isText(value.message);

const CONTRACT: Record<keyof Check, { holds: (value: unknown) => boolean; shape: string }> = {
  why: { holds: isText, shape: "a text that is not empty" },
  files: { holds: (value) => isListOf(value, isText), shape: "a list of at least one glob" },
  bad: { holds: (value) => isListOf(value, isExample), shape: "a list of at least one { path, text }" },
  good: { holds: (value) => isListOf(value, isExample), shape: "a list of at least one { path, text }" },
  known: { holds: (value) => isObject(value) && Object.values(value).every(isCount), shape: "an object of file path to number of old violations" },
  check: { holds: (value) => typeof value === "function", shape: "a function check(file)" },
};

/** The files git does not ignore, untracked ones included. A path in the middle of a merge is listed once per side. */
function listFiles(): string[] {
  const out = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], { cwd: ROOT, encoding: "utf-8", maxBuffer: Infinity });
  return [...new Set(out.split("\0"))].filter((path) => path !== "").sort();
}

const contents = new Map<string, CheckedFile | null>();

/** The file, read on its first call only; null for what holds no text of its own: a deleted file, a symlink, a submodule. */
function readOnce(path: string): CheckedFile | null {
  let file = contents.get(path);
  if (file === undefined) {
    const full = join(ROOT, path);
    file = lstatSync(full, { throwIfNoEntry: false })?.isFile() ? Object.freeze({ path, text: readFileSync(full, "utf-8") }) : null;
    contents.set(path, file);
  }
  return file;
}

function violationsOf(check: Check, file: CheckedFile): Violation[] {
  let found: unknown;
  try {
    found = check.check(file);
  } catch (error) {
    throw new Error(`field \`check\` threw on ${file.path}: ${error instanceof Error ? error.message : String(error)}`, { cause: error });
  }
  if (!Array.isArray(found) || !found.every(isViolation)) {
    throw new Error(`field \`check\` must return a list of { line, message }, line counted from 1; on ${file.path} it did not`);
  }
  return found;
}

const listed = (path: string, violations: Violation[]): string[] => violations.map(({ line, message }) => `  ${path}:${line} ${message}`);

function exampleProblems(check: Check): string[] {
  const problems: string[] = [];
  check.bad.forEach((example, index) => {
    if (violationsOf(check, example).length === 0) problems.push(`bad[${index}] (${example.path}) is not detected`);
  });
  check.good.forEach((example, index) => {
    const found = violationsOf(check, example);
    if (found.length > 0) problems.push(`good[${index}] (${example.path}) is caught:`, ...listed(example.path, found));
  });
  return problems;
}

function newViolations(check: Check, paths: string[]): string[] {
  const known = new Map(Object.entries(check.known).map(([path, count]) => [slashed(path), count]));
  const problems: string[] = [];
  for (const path of paths) {
    if (!check.files.some((glob) => posix.matchesGlob(path, glob))) continue;
    const file = readOnce(path);
    if (file === null) continue;
    const found = violationsOf(check, file);
    const old = known.get(slashed(path)) ?? 0;
    if (found.length > old) problems.push(`${path} holds ${found.length} violation(s), ${old} known:`, ...listed(path, found));
  }
  return problems;
}

function fail(id: string, problems: string[], why?: string): never {
  const error = new Error([`check ${id} fails`, ...(why === undefined ? [] : [`why: ${why}`]), ...problems].join("\n"));
  // The place in this runner says nothing about the check.
  error.stack = error.message;
  throw error;
}

const paths = listFiles();

// The first check creates the directory.
const names = existsSync(DEFS) ? readdirSync(DEFS).filter((entry) => entry.endsWith(".mts")).sort() : [];

for (const name of names) {
  const id = name.slice(0, -".mts".length);
  test(id, async () => {
    let found: unknown;
    try {
      found = (await import(new URL(`defs/${encodeURIComponent(name)}`, import.meta.url).href)).default;
    } catch (error) {
      fail(id, [`cannot be loaded: ${error instanceof Error ? error.message : String(error)}`]);
    }
    if (!isObject(found)) fail(id, ["the default export must be an object that holds the check"]);
    const fields = found;
    const broken = Object.entries(CONTRACT).filter(([field, { holds }]) => !holds(fields[field]));
    if (broken.length > 0) fail(id, broken.map(([field, { shape }]) => `field \`${field}\` must be ${shape}`));

    const check = found as unknown as Check;
    let problems: string[];
    try {
      problems = [...exampleProblems(check), ...newViolations(check, paths)];
    } catch (error) {
      fail(id, [error instanceof Error ? error.message : String(error)], check.why);
    }
    if (problems.length > 0) fail(id, problems, check.why);
  });
}
