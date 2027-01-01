/*
 * fake-ports.ts - in-memory ports for the lib/ modules of the build: a file
 * system held in a map, git answering from a list of dirty paths, a map of
 * HEAD sizes and the commits of `trail`, gh recording its calls, a runner of checks over the file system. Every call that writes is recorded.
 */

import type { Committed, Fs, Gh, GhDone, Git, Runner } from "../viber/skills/full-implementor/scripts/lib/ports.ts";
import { freshClose, type Ctx, type State } from "../viber/skills/full-implementor/scripts/lib/build-state.ts";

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
    list: (dir) => [...new Set([...files.keys()].filter((file) => file.startsWith(`${dir}/`)).map((file) => file.slice(dir.length + 1).split("/")[0]))],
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

/** A commit of the branch: its subject and the text of every file in it by repo-relative path. */
interface FakeCommit {
  sha: string;
  subject: string;
  files: Map<string, string>;
}

export interface FakeGit extends Git {
  /** The commits up to HEAD, the newest first: what `log`, `history` and `textAt` read. */
  trail: FakeCommit[];
  /** The shas a reset or a rebase took off the branch. */
  gone: string[];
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
    trail: [],
    gone: [],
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
    log: () => git.trail.map(({ sha, subject }) => `${sha.slice(0, 7)} ${subject}`).join("\n"),
    onBranch: (_root, sha) => !git.gone.includes(sha),
    history: (_root, path) => git.trail.filter(({ files }, at) => files.get(path) !== git.trail[at + 1]?.files.get(path)).map(({ sha }) => sha),
    textAt: (_root, commit, path) => git.trail.find(({ sha }) => sha === commit)?.files.get(path) ?? null,
    commit: (_root, message, paths): Committed => {
      git.commits.push({ message, paths });
      return { kind: "done", sha: "abc1234" };
    },
  };
  return git;
}

/** Puts a commit on top of the branch of `git`: the files of the one before it with `changed` on them, null for a removed one. Returns its sha. */
export function pushCommit(git: FakeGit, subject: string, changed: Record<string, string | null>): string {
  const files = new Map(git.trail[0]?.files);
  for (const [path, text] of Object.entries(changed)) {
    if (text === null) files.delete(path);
    else files.set(path, text);
  }
  const sha = `${String(git.trail.length + 1).padStart(7, "0")}${"f".repeat(33)}`;
  git.trail.unshift({ sha, subject, files });
  return sha;
}

/** Makes each commit of `git` one of its branch: it holds the files of `fs` at and below its paths, which then differ from HEAD no more. */
export function keepTrail(git: FakeGit, fs: FakeFs): void {
  const { commit } = git;
  git.commit = (root, message, paths) => {
    commit(root, message, paths);
    const taken = (path: string): boolean => paths.some((each) => path === each || path.startsWith(`${each}/`));
    git.dirtyPaths = git.dirtyPaths.filter((path) => !taken(path));
    const inTree = [...fs.files].filter(([path]) => path.startsWith(`${root}/`)).map(([path, text]): [string, string] => [path.slice(root.length + 1), text]);
    const removed = [...(git.trail[0]?.files.keys() ?? [])].map((path): [string, null] => [path, null]);
    return { kind: "done", sha: pushCommit(git, message, Object.fromEntries([...removed, ...inTree].filter(([path]) => taken(path)))) };
  };
  git.sizeAtHead = (_root, path) => git.trail[0]?.files.get(path)?.length ?? null;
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
  const defs = (root: string): string => `${dir(root)}defs/`;
  const below = (at: string): Map<string, string> => new Map([...fs.files].filter(([path]) => path.startsWith(at)).map(([path, text]) => [path.slice(at.length), text]));
  const changed = (root: string, copy: string): string[] => {
    const [now, old] = [below(dir(root)), below(`${copy}/`)];
    return [...new Set([...now.keys(), ...old.keys()])].filter((path) => now.get(path) !== old.get(path)).sort().map((path) => `.claude/checks/${path}`);
  };
  return {
    run: (root) => {
      if (fs.files.get(`${dir(root)}run.test.mts`) === "broken") return { green: false, output: "SyntaxError\n" };
      // `needs <id>`: a check that imports the file of another one.
      const red = (text: string): boolean => text.includes("violated") || [...text.matchAll(/needs (\S+)/g)].some(([, id]) => !fs.files.has(`${defs(root)}${id}.mts`));
      const failing = [...below(defs(root))].filter(([, text]) => red(text)).map(([path]) => `check ${path.replace(/\.mts$/, "")} fails\n`);
      return { green: failing.length === 0, output: failing.join("") };
    },
    save: (root, copy) => {
      for (const path of [...fs.files.keys()]) if (path.startsWith(`${copy}/`)) fs.files.delete(path);
      for (const [path, text] of below(dir(root))) fs.files.set(`${copy}/${path}`, text);
    },
    changed,
    restore: (root, copy, path) => {
      if (!changed(root, copy).includes(path)) return [];
      const old = below(`${copy}/`).get(path.slice(".claude/checks/".length));
      if (old === undefined) fs.files.delete(`${root}/${path}`);
      else fs.files.set(`${root}/${path}`, old);
      return [path];
    },
  };
}

export const ROOT = "/r";
/** The change the run belongs to, under docs/specs/. */
const CHANGE = "run1";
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
    // The run of a plan with a `Spec:` line; a test of a newer plan sets `${WORK}/plan.md`.
    spec: `${SPEC_DIR}/spec.md`,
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
    now: () => new Date(0),
    fs,
    git: opts.git ?? fakeGit(),
    gh: fakeGh(),
    runner: fakeRunner(fs),
    tree: { root: () => ROOT, files: () => opts.files ?? [] },
  };
}

/** The END lines on the time of a Simple run: the table of `rows`, each `<n>. <goal> | <time>`, closed by the build time of a clock that stands still. */
export const stageTimes = (...rows: string[]): string[] => ["| Stage | Time |", "| --- | --- |", ...rows.map((row) => `| ${row} |`), "| Total time | 0 s |"];
