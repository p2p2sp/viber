/*
 * memory-budget.ts - which nodes and sections of the project memory break the
 * budgets of R19, and which target answers for each. Pure: paths and sizes
 * in, no git and no file system.
 */

/** The byte budgets of R19: a node or a section, and a chain of the root, the ancestor nodes and the node. */
export const NODE_BUDGET = 3000;
const CHAIN_BUDGET = 8000;
/** A check violation: a file over its budget (size, excess in bytes) or a section its node does not name (unlinked). */
export type Violation = { path: string; kind: "size" | "unlinked"; excess: number };
/** True when inner lies strictly below outer; "" is the root, which holds every other directory. */
export const inside = (inner: string, outer: string): boolean => (outer === "" ? inner !== "" : inner.startsWith(`${outer}/`));
export const dirOf = (path: string): string => (path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "");
export const nodeOf = (dir: string): string => (dir === "" ? "CLAUDE.md" : `${dir}/CLAUDE.md`);
/** True when dir is target or lies below it. */
const within = (dir: string, target: string): boolean => dir === target || inside(dir, target);
/** The directories above dir, the root "" first, then each prefix of dir; dir is below the root. */
function above(dir: string): string[] {
  const parts = dir.split("/");
  return [""].concat(parts.slice(0, -1).map((_, i) => parts.slice(0, i + 1).join("/")));
}

/** The deepest target holding dir, or undefined when no target holds it. */
export function deepest(dir: string, dirs: string[]): string | undefined {
  return dirs.filter((target) => within(dir, target)).sort((a, b) => b.length - a.length)[0];
}

/**
 * The violations by target, and the files outside the target of a chain they alone put over its budget, path -> size.
 * `nodes` holds every node, the root's among them; `linked` tells whether the node of a section names it.
 */
export function violationsOf(dirs: string[], nodes: Set<string>, sections: string[], size: (path: string) => number, linked: (path: string) => boolean): { found: Map<string, Violation[]>; outsideOver: Map<string, number> } {
  const found = new Map<string, Violation[]>();
  const flag = (target: string, violation: Violation): void => {
    found.set(target, [...(found.get(target) ?? []), violation]);
  };
  const outsideOver = new Map<string, number>();
  for (const path of sections) {
    const target = deepest(dirOf(path), dirs);
    if (target === undefined) continue;
    if (size(path) > NODE_BUDGET) flag(target, { path, kind: "size", excess: size(path) - NODE_BUDGET });
    if (!linked(path)) flag(target, { path, kind: "unlinked", excess: 0 });
  }
  for (const path of nodes) {
    const dir = dirOf(path);
    const target = dir === "" ? undefined : deepest(dir, dirs);
    if (target === undefined) continue;
    const ancestors = above(dir).map(nodeOf).filter((file) => nodes.has(file));
    const chain = [...ancestors, path].reduce((sum, file) => sum + size(file), 0);
    const beyond = ancestors.filter((file) => !within(dirOf(file), target));
    const outside = beyond.reduce((sum, file) => sum + size(file), 0);
    if (outside > CHAIN_BUDGET) for (const file of beyond) outsideOver.set(file, size(file));
    const chainExcess = outside <= CHAIN_BUDGET ? chain - CHAIN_BUDGET : 0;
    const excess = Math.max(size(path) - NODE_BUDGET, chainExcess);
    if (excess > 0) flag(target, { path, kind: "size", excess });
  }
  return { found, outsideOver };
}
