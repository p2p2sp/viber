/*
 * rules-owner.ts - which target of a rules run answers for a rule and how many
 * bytes each may add. Pure: paths and sizes in, no git and no file system.
 */

import { globRegex } from "../../../full-planner/scripts/lib/plan-order.ts";

/** True when the repo-relative path lies in the directory, "" for the root. */
export const inside = (path: string, dir: string): boolean => dir === "" || path.startsWith(`${dir}/`);

/** The index of the innermost target holding the file; -1 when none does. */
function holderOf(file: string, dirs: string[]): number {
  let best = -1;
  dirs.forEach((dir, i) => {
    if (inside(file, dir) && (best < 0 || dir.length > dirs[best].length)) best = i;
  });
  return best;
}

/** The index of the target holding the most files the globs match, a file counted for the innermost target alone, the first on a tie; -1 when none holds one. */
export function ownerOf(globs: string[], files: string[], dirs: string[]): number {
  const patterns = globs.map(globRegex);
  const holders = files.filter((file) => patterns.some((pattern) => pattern.test(file))).map((file) => holderOf(file, dirs));
  let best = -1;
  let most = 0;
  dirs.forEach((_, i) => {
    const count = holders.filter((holder) => holder === i).length;
    if (count > most) [best, most] = [i, count];
  });
  return best;
}

/** The bytes each target may add, negative for bytes to take off: `free`, what the size limit leaves, in equal parts; over the limit the excess is split by the bytes each target owns (`owned`), so a target owning none gets 0. */
export function roomsOf(free: number, owned: number[]): number[] {
  const all = owned.reduce((sum, size) => sum + size, 0);
  return owned.map((size) => (free >= 0 ? Math.floor(free / owned.length) : all === 0 ? 0 : -Math.ceil((-free * size) / all)));
}
