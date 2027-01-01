/*
 * memory-tree.ts - what the modes of memory.ts share of the work tree: the
 * files git knows, the log and its decisions on disk, the prose files, the
 * state of a run and the prompts of its agents. Reads and writes the work tree
 * only: git is asked, never told, so the index is never touched.
 */

import fs from "node:fs";
import { dirname, posix } from "node:path";
import { LOG_DIR } from "../../../../scripts/lib/findings-log.ts";
import { checkFile } from "../../../../scripts/lib/checks.ts";
import { decisionFor, decisionLine, readLog, rewritten, runOf, type Base, type Decision, type Entry, type Kind, type LogFile } from "../../../../scripts/lib/memory-log.ts";
import { blocksOf, CHANGE_RE, headingsOf } from "../../../../scripts/lib/phase-dir.ts";
import { withPrompts, type PromptsPort } from "../../../../scripts/lib/prompts.ts";
import { expand, isCheckRule, pathsOf, VIBER_DIR } from "../../../../scripts/lib/rule-globs.ts";
import { changeDir } from "../../../../scripts/lib/spec-years.ts";
import { git, Usage } from "../../../../scripts/lib/tree-call.ts";
import { configPath, specificationsOf } from "../../../full-implementor/scripts/lib/build-config.ts";
import { entriesIn, isProjectMemory, isProseFile, isRule, type ProseEntry, type Repo } from "./memory-prose.ts";

export const read = (path: string): string | null => {
  try {
    return fs.readFileSync(path, "utf-8");
  } catch {
    return null;
  }
};

export function write(path: string, text: string): void {
  fs.mkdirSync(dirname(path), { recursive: true });
  fs.writeFileSync(path, text);
}

export const remove = (path: string): void => fs.rmSync(path, { recursive: true, force: true });

/** The local day, `YYYY-MM-DD`, and the local time to the second, `YYYY-MM-DD-hh-mm-ss`. */
export function stamps(at: Date): { day: string; stamp: string } {
  const two = (value: number): string => String(value).padStart(2, "0");
  const day = `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`;
  return { day, stamp: `${day}-${two(at.getHours())}-${two(at.getMinutes())}-${two(at.getSeconds())}` };
}

/** The files git tracks. */
export function tracked(root: string): string[] {
  const listed = git(root, ["ls-files", "-z"]);
  if (listed.exit !== 0) throw new Usage("git ls-files failed");
  return listed.out.split("\0").filter((path) => path !== "");
}

/**
 * Every path git status lists: untracked, staged, modified or deleted; with them the files of entries git ignores, as git
 * cannot tell whether the user changed one or bring it back: each rule of viber/, and a CLAUDE.md of no ignored directory.
 * --no-optional-locks keeps git from refreshing the index.
 */
export function dirtyPaths(root: string): string[] {
  // `matching` names an ignored directory without reading it.
  const status = git(root, ["--no-optional-locks", "status", "--porcelain=v1", "-z", "--untracked-files=all", "--ignored=matching"]);
  if (status.exit !== 0) throw new Usage("git status failed");
  const fields = status.out.split("\0");
  const paths: string[] = [];
  for (let i = 0; i < fields.length; i++) {
    const field = fields[i];
    if (field.length < 4) continue;
    if (field.startsWith("!! ")) {
      if (isProseFile(field.slice(3))) paths.push(field.slice(3));
      continue;
    }
    paths.push(field.slice(3));
    // A rename or copy is followed by its original path as a field of its own.
    if (/[RC]/.test(field.slice(0, 2))) paths.push(fields[++i] ?? "");
  }
  // The rules lie in an ignored directory most of the time, which the status above only names.
  const ignored = git(root, ["--literal-pathspecs", "ls-files", "-z", "--others", "--ignored", "--exclude-standard", "--", VIBER_DIR]);
  if (ignored.exit !== 0) throw new Usage("git ls-files failed");
  return [...new Set([...paths, ...ignored.out.split("\0")])].filter((path) => path !== "");
}

/** True for a path that is a symbolic link or leads through one: what is written there changes another file. */
export const isLinked = (root: string, path: string): boolean =>
  path.split("/").some((_, at, parts) => fs.lstatSync(`${root}/${parts.slice(0, at + 1).join("/")}`, { throwIfNoEntry: false })?.isSymbolicLink() === true);

/** What the sentence check reads of the repository. */
export function repoOf(root: string, files: string[]): Repo {
  const known = new Map<string, boolean>();
  const hasWord = (word: string): boolean => {
    if (!known.has(word)) {
      const found = git(root, ["grep", "-l", "-z", "-w", "-F", "-e", word]);
      known.set(word, found.out.split("\0").some((path) => path !== "" && !path.endsWith(".md")));
    }
    return known.get(word) === true;
  };
  return { files, hasWord };
}

/** The log files on disk, git-ignored ones too. */
const logFiles = (root: string): LogFile[] =>
  (fs.existsSync(`${root}/${LOG_DIR}`) ? fs.readdirSync(`${root}/${LOG_DIR}`) : [])
    .filter((name) => name.endsWith(".md"))
    .sort()
    .flatMap((name) => {
      const text = read(`${root}/${LOG_DIR}/${name}`);
      return text === null ? [] : [{ name, text }];
    });

export const baseOf = (root: string): Base => readLog(logFiles(root));

const DECISIONS_RE = /^decisions-.*\.md$/;

/** Changes entries of the log where they stand: each maps to its new line, null removes it. A file left without a line is removed. */
export function editLog(root: string, edits: Map<Entry, string | null>): void {
  const byFile = new Map<string, Map<string, string | null>>();
  for (const [entry, to] of edits) byFile.set(entry.file, new Map([...(byFile.get(entry.file) ?? []), [entry.raw, to]]));
  for (const [name, lines] of byFile) {
    const path = `${root}/${LOG_DIR}/${name}`;
    const text = read(path);
    if (text === null) continue;
    const made = rewritten(text, lines);
    if (made.trim() === "") remove(path);
    else if (made !== text) write(path, made);
  }
}

/** The decision that holds for each subject. */
export const heldOf = (decisions: Decision[]): Decision[] => [...new Set(decisions.map(({ subject }) => subject))].flatMap((subject) => decisionFor(decisions, subject) ?? []);

/** The decisions a run works with: those it read, and the subjects it decided on or dropped itself. */
export interface Decided {
  decisions: Decision[];
  changed: string[];
}

/**
 * Writes the decisions as the one decisions file of the log, named by `stamp`, in place of those there: a file per run, so
 * that two branches never change the same one. None leaves no file. Only the subjects the run changed are its word: every
 * other decision is taken from the disk as it is now, so one another session made meanwhile stays.
 */
export function saveDecisions(root: string, run: Decided, stamp: string): void {
  const mine = (decision: Decision): boolean => run.changed.includes(decision.subject);
  run.decisions = [...heldOf(baseOf(root).decisions).filter((each) => !mine(each)), ...run.decisions.filter(mine)];
  const decisions = run.decisions;
  const dir = `${root}/${LOG_DIR}`;
  const held = (fs.existsSync(dir) ? fs.readdirSync(dir) : []).filter((name) => DECISIONS_RE.test(name));
  const lines = [...new Set(decisions.map(decisionLine))].sort();
  const text = `${lines.join("\n")}\n`;
  // The one file that says the same stays: a run that decides nothing changes nothing.
  if (held.length === 1 && read(`${dir}/${held[0]}`) === text) return;
  for (const name of held) remove(`${dir}/${name}`);
  if (lines.length > 0) write(`${dir}/decisions-${stamp}.md`, text);
}

/** The directory of the change a build is named after, repo-relative: under its year, or in the specifications directory itself; null when neither is there. */
function changeDirOf(root: string, change: string): string | null {
  if (!CHANGE_RE.test(change)) return null;
  const specs = specificationsOf(read(configPath(root)));
  return [changeDir(specs, change), `docs/${specs}/${change}`].find((dir) => fs.existsSync(`${root}/${dir}`)) ?? null;
}

/** The outcome of the build an entry comes from, repo-relative; `-` when it is not there. */
export function outcomeOf(root: string, build: string): string {
  const { change, phase } = runOf(build);
  const dir = changeDirOf(root, change);
  const path = dir === null ? null : `${dir}/${phase === null ? "" : `${phase}/`}outcome.md`;
  return path !== null && fs.existsSync(`${root}/${path}`) ? path : "-";
}

/** The kinds a phase lists a defect of the log under; a kind left out enters none. */
const LISTED_AS: Partial<Record<Kind, string>> = { critical: "Critical|important", minor: "Minor", nit: "Nit", test: "test" };

/** True while an unbuilt phase of the entry's change lists the entry, by its kind and path, among what its build left: the next build of that change fixes it first. */
export function isPlanned(root: string, entry: Entry): boolean {
  const kinds = LISTED_AS[entry.kind];
  // The lines on a test name none unless its path: with no path nothing tells that it is the one meant.
  if (kinds === undefined || (entry.kind === "test" && entry.path === "-")) return false;
  const { change, phase } = runOf(entry.build);
  const dir = changeDirOf(root, change);
  const text = dir === null ? null : read(`${root}/${dir}/phases.md`);
  if (text === null) return false;
  const lines = text.split(/\r?\n/);
  const { inside } = blocksOf(lines);
  const headings = headingsOf(text);
  const from = ` | from ${phase ?? change}`;
  const opens = new RegExp(`^- (?:${kinds}) \\| `);
  const lists = (line: string): boolean => opens.test(line) && line.trimEnd().endsWith(from) && (entry.path === "-" || line.includes(entry.path));
  return headings.some((heading, at) => !heading.built && lines.slice(heading.line + 1, headings[at + 1]?.line).some((line, index) => !inside[heading.line + 1 + index] && lists(line)));
}

/** An entry of a prose file. */
export interface Placed extends ProseEntry {
  file: string;
}

/** True for the rule file an earlier version kept beside a check that is still there; one whose check is gone is a rule like any other. */
export const isTwin = (root: string, path: string): boolean => isCheckRule(path) && fs.existsSync(`${root}/${checkFile(path.slice(VIBER_DIR.length + "check-".length, -".md".length))}`);

/** The prose files of the work tree among `files`, those of the user (`own`) and the linked ones left out, with the entries of each that can be read. */
export function proseOf(root: string, files: string[], own: string[]): Map<string, Placed[]> {
  const out = new Map<string, Placed[]>();
  for (const file of [...new Set(files)].filter((path) => (isProseFile(path) || (isCheckRule(path) && !isTwin(root, path))) && !own.includes(path) && !isLinked(root, path)).sort()) {
    const text = read(`${root}/${file}`);
    if (text !== null) out.set(file, entriesIn(text).map((entry) => ({ ...entry, file })));
  }
  return out;
}

/** The globs of each rule of viber/ among `files`. */
export const rulesOf = (root: string, files: string[]): Map<string, string[]> => new Map(files.filter(isRule).map((path) => [path, pathsOf(read(`${root}/${path}`) ?? "")]));

/** A path or a glob with a character ahead of each name that opens on a dot, which `*`, `?` and `**` of matchesGlob pass over otherwise. */
const undotted = (path: string): string => path.replace(/(^|\/)(?=\.(?!\.?(?:\/|$)))/g, "$1\u0001");

/** A glob of `paths:` from the root: the harness takes one without a slash at any depth, one opening on a slash in the root alone. */
const rooted = (glob: string): string => (glob.startsWith("/") ? glob.slice(1) : glob.includes("/") ? glob : `**/${glob}`);

/** True when a glob of `paths:` in the list matches one of the files, one whose name or directory opens on a dot too. */
export function matchesAny(globs: string[], files: string[]): boolean {
  const paths = files.map(undotted);
  const patterns = globs.flatMap(expand).map((glob) => undotted(rooted(glob)));
  return patterns.some((pattern) => paths.some((path) => posix.matchesGlob(path, pattern)));
}

/** What a run remembers of the files it may write. */
export interface Guard extends Decided {
  /** The paths that differed from HEAD when the run began: none of them is written. */
  dirty: string[];
  /** The paths the run wrote itself. */
  touched: string[];
}

/** True for a file the run may write or remove: no memory of the whole project, none of the user's own, none behind a symbolic link, none that differed from HEAD at the start, none the user changed since. */
export function writable(root: string, run: Guard, file: string): boolean {
  if (file === "CLAUDE.md" || isProjectMemory(file) || run.dirty.includes(file) || run.decisions.some(({ kind, subject }) => kind === "own" && subject === file) || isLinked(root, file)) return false;
  return run.touched.includes(file) || !dirtyPaths(root).includes(file);
}

const PORT: PromptsPort = {
  readText: read,
  writeText: (path, text) => (write(path, text), true),
  exists: (path) => fs.existsSync(path),
};

/** The line that has the skill dispatch an agent: its brief written, its prompts put together beside it. `extra` are further lines of its prompt, `adds` the labels of lines the skill adds to it. */
export function agentLine(root: string, agent: string, brief: string, lines: string[], extra: string[] = [], adds: string[] = []): string {
  write(`${root}/${brief}`, `${lines.join("\n")}\n`);
  const prompt = withPrompts(agent, [`brief: ${root}/${brief}`, ...extra, ...adds.map((label) => `${label}: -`)], `${root}/${brief.replace(/\.md$/, "-prompts.md")}`, root, PORT);
  return `AGENT: ${agent} | ${prompt.filter((line) => !adds.some((label) => line === `${label}: -`)).join(" | ")}`;
}

/** The lines of an agent's note under a label: `LABEL | <fields>`, its bullet and blanks tolerated, the fields trimmed. */
export function noted(path: string, label: string): string[][] {
  const lines = (read(path) ?? "").split(/\r\n?|\n/);
  return lines.flatMap((line) => {
    const rest = new RegExp(`^\\s*(?:[-*]\\s*)?${label}\\s*(?:\\|(.*))?$`).exec(line);
    return rest === null ? [] : [(rest[1] ?? "").split("|").map((part) => part.trim())];
  });
}

/** The lines of an agent's note under any of the labels, in the order written, each with its label. */
export function notedAny(path: string, labels: string[]): [string, string[]][] {
  const lines = (read(path) ?? "").split(/\r\n?|\n/);
  return lines.flatMap((line): [string, string[]][] => {
    const found = new RegExp(`^\\s*(?:[-*]\\s*)?(${labels.join("|")})\\s*(?:\\|(.*))?$`).exec(line);
    return found === null ? [] : [[found[1], (found[2] ?? "").split("|").map((part) => part.trim())]];
  });
}

/** The texts of an agent's note after `<label>:`, its bullet and indentation tolerated. */
export const labelled = (path: string, label: string): string[] =>
  (read(path) ?? "").split(/\r\n?|\n/).flatMap((line) => {
    const text = line.replace(/^\s*(?:[-*]\s+)?/, "");
    return text.startsWith(`${label}:`) ? [text.slice(label.length + 1).trim()] : [];
  });

export function loadState<T>(root: string, work: string): T {
  const text = read(`${root}/${work}/state.json`);
  if (text === null) throw new Usage(`no run in ${work}: run start first`);
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Usage(`${work}/state.json is damaged: run start again`);
  }
}

export const saveState = (root: string, work: string, state: unknown): void => write(`${root}/${work}/state.json`, `${JSON.stringify(state, null, 2)}\n`);

/** A report: each section with a line under its heading, in the order given. */
export function reportOf(title: string, sections: [string, string[]][]): string[] {
  const out = [`# ${title}`];
  for (const [heading, items] of sections) if (items.length > 0) out.push("", `## ${heading}`, "", ...items.map((item) => `- ${item}`));
  return out.length === 1 ? [...out, "", "Nothing to do."] : out;
}
