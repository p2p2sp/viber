/*
 * fake-ports.ts - in-memory ports for the lib/ modules of the build: a file
 * system held in a map, git answering from a list of dirty paths and a map of
 * HEAD sizes, gh recording its calls. Every call that writes is recorded.
 */

import type { Committed, Fs, Gh, GhDone, Git } from "../viber/skills/spec-implementor/scripts/lib/ports.ts";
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
    tree: { root: () => ROOT, files: () => opts.files ?? [] },
  };
}
