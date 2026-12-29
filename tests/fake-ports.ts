/*
 * fake-ports.ts - in-memory ports for the lib/ modules of the build: a file
 * system held in a map, git answering from a list of dirty paths and a map of
 * HEAD sizes, gh recording its calls, a runner of checks over the file system. Every call that writes is recorded.
 */

import type { Committed, Fs, Gh, GhDone, Git, Runner } from "../viber/skills/spec-implementor/scripts/lib/ports.ts";
import { freshClose, type Ctx, type State } from "../viber/skills/spec-implementor/scripts/lib/build-state.ts";

export interface FakeFs extends Fs {
  files: Map<string, string>;
  removed: string[];
}

export function fakeFs(initial: Record<string, string> = {}): FakeFs {
  const files = new Map(Object.entries(initial));
  const removed: string[] = [];
  const below = (path: string, dir: string): boolean => path === dir || path.startsWith(`${dir}/`);
  return {
    files,
    removed,
    readText: (path) => files.get(path) ?? null,
    writeText: (path, text) => {
      files.set(path, text);
      return true;
    },
    exists: (path) => [...files.keys()].some((file) => below(file, path)),
    remove: (path) => {
      removed.push(path);
      for (const file of [...files.keys()]) if (below(file, path)) files.delete(file);
    },
    removeEmptyDir: () => {},
    move: (from, to) => {
      for (const [file, text] of [...files]) {
        if (!below(file, from)) continue;
        files.delete(file);
        files.set(`${to}${file.slice(from.length)}`, text);
      }
      return true;
    },
    lock: () => true,
    unlock: () => {},
  };
}

export interface FakeGit extends Git {
  dirtyPaths: string[];
  heads: Map<string, number>;
  commits: Array<{ message: string; paths: string[] }>;
  restores: string[][];
  restoreOk: boolean;
  changesText: string;
  branchName: string | null;
}

export function fakeGit(dirtyPaths: string[] = [], heads: Record<string, number> = {}): FakeGit {
  const git: FakeGit = {
    dirtyPaths,
    heads: new Map(Object.entries(heads)),
    commits: [],
    restores: [],
    restoreOk: true,
    changesText: "",
    branchName: null,
    head: () => "base000",
    branch: () => git.branchName,
    holds: () => true,
    diff: () => "",
    dirty: (_root, paths) =>
      git.dirtyPaths.filter((path) =>
        paths.some((raw) => {
          const at = raw.replace(/\/$/, "");
          return at === "." || path === at || path.startsWith(`${at}/`);
        }),
      ),
    sizeAtHead: (_root, path) => git.heads.get(path) ?? null,
    restore: (_root, paths) => {
      git.restores.push(paths);
      return git.restoreOk;
    },
    changes: () => git.changesText,
    log: () => "",
    commit: (_root, message, paths): Committed => {
      git.commits.push({ message, paths });
      return { kind: "done", sha: "abc1234" };
    },
  };
  return git;
}

export interface FakeGh extends Gh {
  calls: string[][];
}

/** A gh recording its calls; `answer` sets the exit code and output a call returns (exit 0 and no output by default). */
export function fakeGh(answer: (args: string[]) => Partial<GhDone> = () => ({})): FakeGh {
  const calls: string[][] = [];
  return { calls, run: (_root, args): GhDone => (calls.push(args), { exit: 0, out: "", err: "", ...answer(args) }) };
}

/** A runner over the files of `fs`: a check whose text holds `violated` fails, and with a text `broken` of the runner the run names no check. */
export function fakeRunner(fs: FakeFs): Runner {
  const dir = (root: string): string => `${root}/.claude/checks/`;
  const below = (at: string): Map<string, string> => new Map([...fs.files].filter(([path]) => path.startsWith(at)).map(([path, text]) => [path.slice(at.length), text]));
  const changed = (root: string, copy: string): string[] => {
    const [now, old] = [below(dir(root)), below(`${copy}/`)];
    return [...new Set([...now.keys(), ...old.keys()])].filter((path) => now.get(path) !== old.get(path)).map((path) => `.claude/checks/${path}`).sort();
  };
  return {
    run: (root) => {
      if (fs.files.get(`${dir(root)}run.test.mts`) === "broken") return { green: false, output: "SyntaxError\n" };
      const failing = [...below(dir(root))].filter(([, text]) => text.includes("violated")).map(([path]) => `check ${path.replace(/\.mts$/, "")} fails\n`);
      return { green: failing.length === 0, output: failing.join("") };
    },
    save: (root, copy) => {
      for (const path of below(`${copy}/`).keys()) fs.files.delete(`${copy}/${path}`);
      for (const [path, text] of below(dir(root))) fs.files.set(`${copy}/${path}`, text);
    },
    changed,
    restore: (root, copy, path) => {
      if (!changed(root, copy).includes(path)) return [];
      const old = fs.files.get(`${copy}/${path.slice(".claude/checks/".length)}`);
      if (old === undefined) fs.files.delete(`${root}/${path}`);
      else fs.files.set(`${root}/${path}`, old);
      return [path];
    },
  };
}

export const ROOT = "/r";
/** The change the run belongs to, under docs/specs/. */
export const CHANGE = "run1";
/** The run's key: its change and its phase directory. */
export const NAME = `${CHANGE}-P1`;
export const SPEC_DIR = `${ROOT}/docs/specs/${CHANGE}/P1`;
export const WORK = `${SPEC_DIR}/work`;
/** The phases file of the change, beside its phase directories. */
export const PHASES = `${ROOT}/docs/specs/${CHANGE}/phases.md`;
/** The first line of a session record the run NAME opened: its owner. */
export const OWNED = `# run: ${NAME}\n`;

/** A context of a run in the repository at /r, its close at `step`, no task; with `phases`, a split change whose phases file PHASES holds that text. */
export function fakeCtx(
  opts: { fs?: FakeFs; git?: FakeGit; before?: string[]; step?: State["close"]["step"]; files?: string[]; record?: string; entries?: string[]; phases?: string } = {},
): Ctx & { fs: FakeFs; git: FakeGit; gh: FakeGh } {
  const fs = opts.fs ?? fakeFs();
  if (opts.phases !== undefined) fs.writeText(PHASES, opts.phases);
  // An empty record, unless a test hands a record id: its file then holds the entries (absolute paths or repo-relative ones).
  const entries = opts.entries ?? [];
  if (opts.record !== undefined) fs.writeText(`${ROOT}/.temp/viber/records/${opts.record}`, OWNED + entries.map((entry) => (entry.startsWith("/") ? entry : `${ROOT}/${entry}`)).join("\n"));
  const close = freshClose(0);
  close.step = opts.step ?? "tasks";
  const state: State = { base: "base000", tasks: {}, close };
  if (opts.before !== undefined) state.before = opts.before;
  return {
    root: ROOT,
    name: NAME,
    work: WORK,
    specDir: SPEC_DIR,
    phases: opts.phases === undefined ? null : PHASES,
    title: "Run",
    issue: null,
    tasks: [],
    state,
    record: opts.record ?? null,
    recorded: opts.record === undefined ? [] : entries.map((entry) => (entry.startsWith("/") ? entry.slice(ROOT.length + 1) : entry)),
    adr: [],
    out: [],
    files: () => opts.files ?? [],
    fs,
    git: opts.git ?? fakeGit(),
    gh: fakeGh(),
    runner: fakeRunner(fs),
    tree: { root: () => ROOT, files: () => opts.files ?? [] },
  };
}
