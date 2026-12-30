/*
 * spec-years.ts - the year directories of the changes: a change lives in
 * docs/<specifications>/<year>/<stamp>_<slug>/, <year> the first four digits
 * of its stamp, not of its end. One started before that layout lies in
 * docs/<specifications>/ itself until the close of a build moves it
 * (build-close.ts, simple-run.ts): the caller saves the plan of planTidy in its
 * state, then applyTidy moves, so a call killed between is finished by the next.
 *
 * planTidy moves docs/<specifications>/<stamp>_<slug>/ when
 *   - a phase directory of it, or the change itself (the old layout), holds
 *     `outcome.md`,
 *   - neither a phase directory nor the change itself holds `work/`,
 *   - its `phases.md` has no unbuilt phase (the `## Phases` section of an old
 *     outcome is not read: that layout built a later phase in a change of its own),
 *   - git lists files of it and none differs from HEAD,
 *   - it is not the change of the running build, whose END prints its path,
 *   - its place under the year is free.
 * A tracked .md file below docs/ that does not differ from HEAD, none under a `work/`,
 * then names the moved changes by their new path.
 *
 * Every path is repo-relative with `/`.
 */

import type { Fs, Git } from "../../skills/full-implementor/scripts/lib/ports.ts";
import { CHANGE_RE, firstUnbuilt, openRun, phaseDirOf, type PhaseFs } from "./phase-dir.ts";

/** What the close of a build moves: each change with its new place, and the files outside them that name one. */
export interface Tidy {
  moves: Array<{ from: string; to: string }>;
  /** Paths as they were before the moves in a plan, as they are in the answer of applyTidy. */
  files: string[];
}

interface Ports {
  fs: Pick<Fs, "readText" | "writeText" | "exists" | "move">;
  git: Pick<Git, "dirty">;
}

const pad = (n: number): string => String(n).padStart(2, "0");

/** The name of a new change: the local time `at` to the second, so two changes on one topic never share a directory, `_`, the slug. */
export const newChange = (slug: string, at: Date): string =>
  `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}-${pad(at.getHours())}-${pad(at.getMinutes())}-${pad(at.getSeconds())}_${slug}`;

/** The directory of the change `name` (`<stamp>_<slug>`) under docs/<specs>/. */
export const changeDir = (specs: string, name: string): string => `docs/${specs}/${name.slice(0, 4)}/${name}`;

const below = (path: string, dir: string): boolean => path.startsWith(`${dir}/`);

/** `text` with each `docs/<specs>/<change>` of a moved change named by its new path; a longer name that only starts like one stays. */
function renamed(text: string, moves: Tidy["moves"]): string {
  if (moves.length === 0) return text;
  const to = new Map(moves.map((move) => [move.from, move.to]));
  const specs = moves[0].from.slice(0, moves[0].from.lastIndexOf("/")).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return text.replace(new RegExp(`${specs}/\\d{4}(?:-\\d{2}){5}_[\\p{L}\\p{N}_-]+`, "gu"), (path) => to.get(path) ?? path);
}

/** The moves due and the files to correct; writes nothing. `own` is the run directory of the running build, `files` the files of the tree. */
export function planTidy(root: string, specs: string, own: string, files: string[], { fs, git }: Ports): Tidy {
  const top = `docs/${specs}`;
  const names = [...new Set(files.filter((path) => below(path, top)).map((path) => path.slice(top.length + 1).split("/")).filter((parts) => parts.length > 1 && CHANGE_RE.test(parts[0])).map((parts) => parts[0]))];
  if (names.length === 0) return { moves: [], files: [] };
  const dirty = git.dirty(root, ["docs"]);
  const tree: PhaseFs = {
    readText: (path) => fs.readText(path),
    exists: (path) => fs.exists(path),
    list: (dir) => [...new Set(files.filter((path) => below(`${root}/${path}`, dir)).map((path) => `${root}/${path}`.slice(dir.length + 1).split("/")[0]))],
  };
  const due = (name: string): boolean => {
    const change = `${top}/${name}`;
    const at = `${root}/${change}`;
    if (own === change || below(own, change) || fs.exists(`${root}/${changeDir(specs, name)}`) || dirty.some((path) => below(path, change))) return false;
    if (fs.exists(`${at}/work`) || openRun(at, tree) !== null) return false;
    const ended = [at, ...tree.list(at).filter((dir) => phaseDirOf(dir) !== null).map((dir) => `${at}/${dir}`)].some((dir) => fs.exists(`${dir}/outcome.md`));
    return ended && firstUnbuilt(fs.readText(`${at}/phases.md`) ?? "") === null;
  };
  const moves = names.filter(due).sort().map((name) => ({ from: `${top}/${name}`, to: changeDir(specs, name) }));
  if (moves.length === 0) return { moves, files: [] };
  const named = files.filter((path) => {
    if (!below(path, "docs") || !path.endsWith(".md") || dirty.includes(path) || (below(path, top) && path.includes("/work/"))) return false;
    const text = fs.readText(`${root}/${path}`);
    return text !== null && renamed(text, moves) !== text;
  });
  return { moves, files: named };
}

/**
 * Moves the changes of a plan, then corrects its files. Called again after an interruption it finishes the rest: a change
 * already in its new place counts as moved. A change or a file that differs from HEAD by now is left. Returns the moves
 * that stand and, by their present path, the corrected files outside the moved changes.
 */
export function applyTidy(root: string, tidy: Tidy, { fs, git }: Ports): Tidy {
  const moves = tidy.moves.filter(({ from, to }) => {
    const [old, place] = [`${root}/${from}`, `${root}/${to}`];
    if (!fs.exists(old)) return fs.exists(place);
    return !fs.exists(place) && git.dirty(root, [from]).length === 0 && fs.move(old, place);
  });
  const dirty = git.dirty(root, ["docs"]);
  const files = tidy.files.filter((path) => {
    const move = moves.find(({ from }) => below(path, from));
    const at = `${root}/${move === undefined ? path : `${move.to}${path.slice(move.from.length)}`}`;
    const text = fs.readText(at);
    if (text === null) return false;
    const fixed = renamed(text, moves);
    if (move !== undefined) {
      // It differs from HEAD by the move alone, and the directory of its change is committed whole.
      if (fixed !== text) fs.writeText(at, fixed);
      return false;
    }
    // Corrected by the interrupted call: it differs from HEAD and names no old path.
    if (fixed === text) return dirty.includes(path);
    return !dirty.includes(path) && fs.writeText(at, fixed);
  });
  return { moves, files };
}

/** Every path a tidy changed, for the commit that takes it: the old and the new place of each change, then the files. */
export const tidyPaths = (tidy: Tidy): string[] => [...tidy.moves.flatMap(({ from, to }) => [from, to]), ...tidy.files];

/** The line END tells the moves in; none without one. */
export const tidyLines = (tidy: Tidy | null | undefined): string[] => (tidy == null || tidy.moves.length === 0 ? [] : [`Moved to the directory of their year: ${tidy.moves.length} changes.`]);
