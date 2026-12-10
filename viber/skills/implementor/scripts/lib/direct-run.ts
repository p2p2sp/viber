/*
 * direct-run.ts - one call of direct.ts: keeps what differed from HEAD before
 * the build, hands the commit skill the change the build left and names
 * what the build left uncommitted. The contract lives in the header of
 * ../direct.ts.
 */

import type { Tree } from "../../../planner/scripts/lib/ports.ts";
import { changePaths, commitLine, leftLines, pathsOf, runDirty } from "../../../simple-implementor/scripts/lib/simple-commit.ts";
import { buildTimeLine } from "../../../spec-implementor/scripts/lib/build-state.ts";
import type { Fs, Git } from "../../../spec-implementor/scripts/lib/ports.ts";

const USAGE = ["usage: direct.sh <session-id> start [<test path>]", "       direct.sh <session-id> done [<FILES>]", "       direct.sh <session-id> committed"].join("\n");

export interface Result {
  stdout: string;
  stderr: string;
  exit: number;
}

interface Ports {
  fs: Fs;
  git: Git;
  tree: Tree;
  now?: () => Date;
}

interface State {
  /** The repo-relative paths that differed from HEAD at `start`: the user's own files. Null outside a git repository with a commit. */
  before: string[] | null;
  /** The paths of the FILES value of `done`. */
  reported: string[];
  /** The paths handed to the commit skill. */
  paths: string[];
  /** HEAD when they were handed over. */
  head: string;
  /** The time of `start`, ISO 8601. */
  started?: string;
}

const refuse = (text: string): Result => ({ stdout: "", stderr: `${text}\n`, exit: 2 });
const print = (...out: string[]): Result => ({ stdout: `${out.join("\n")}\n`, stderr: "", exit: 0 });

/** One call of direct.ts. Never throws. */
export function runDirect(argv: string[], rawCwd: string, ports: Ports): Result {
  const { fs, git, tree, now = () => new Date() } = ports;
  const word = argv[1] ?? "";
  if (!["start", "done", "committed"].includes(word) || argv.length > (word === "committed" ? 2 : 3)) return refuse(USAGE);
  const session = argv[0].trim();
  if (!/^[A-Za-z0-9._-]+$/.test(session) || /^\.+$/.test(session)) return refuse(`direct.sh: ${argv[0]} is no session id`);
  const root = tree.root(rawCwd.replaceAll("\\", "/").replace(/\/$/, ""));
  const stateFile = `${root}/.temp/viber/${session}/direct/state.json`;
  const dirty = (): string[] => runDirty(git.dirty(root, ["."]));
  const save = (state: State): boolean => fs.writeText(stateFile, `${JSON.stringify(state, null, 2)}\n`);
  const unsaved = (): Result => refuse(`direct.sh: cannot write ${stateFile}`);

  if (word === "start") {
    // No resume: a start replaces what an earlier build of this session kept.
    // The fixer's failing test is left out of `before`, so the build's commit takes it.
    const test = pathsOf(root, argv[2] ?? "")[0];
    const before = git.head(root) === null ? null : dirty().filter((path) => path !== test);
    const state: State = { before, reported: [], paths: [], head: "", started: now().toISOString() };
    return save(state) ? print("STARTED") : unsaved();
  }

  let state: State | null = null;
  try {
    state = JSON.parse(fs.readText(stateFile) ?? "null");
  } catch {
    return refuse(`direct.sh: cannot read ${stateFile}`);
  }
  if (state === null) return refuse(`direct.sh: no build of this session: call 'direct.sh <session-id> start' first`);
  const { before } = state;
  const time = buildTimeLine(state.started, now());
  if (before === null) return print("END", ...time, "No git repository with a commit: nothing is committed.");
  const end = (made: string): Result => print("END", ...time, made, ...leftLines(dirty(), before, state.reported, state.paths));

  if (word === "committed") return end(state.paths.length === 0 ? "Nothing to commit." : commitLine("The change is", state.head, git.head(root)));
  state.reported = pathsOf(root, argv[2] ?? "");
  state.paths = changePaths(dirty(), before);
  state.head = git.head(root) ?? "";
  if (!save(state)) return unsaved();
  return state.paths.length === 0 ? end("Nothing to commit.") : print("SKILL: viber:commit", state.paths.join(" "));
}
