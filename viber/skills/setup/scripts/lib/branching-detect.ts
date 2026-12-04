/*
 * branching-detect.ts - the branching lines of setup. A `branching:` group
 * that is present, with or without a type, is never changed and costs no gh
 * call. With no group the types are read from the history of merged pull
 * requests (R11-R15) through gh.
 */
import { branchingRules } from "../../../../scripts/lib/branching-rules.ts";
import type { Gh } from "../../../spec-implementor/scripts/lib/ports.ts";

/** The pull requests the detection reads: the most recently merged ones. */
const LIMIT = 100;
/** The pull requests a prefix needs to be a type. */
const MIN_PRS = 3;

interface Merged {
  head: string;
  base: string;
  at: string;
}

interface Detected {
  type: string;
  base: string;
  name: string;
  target: string;
}

/** The merged pull requests of the repository without the bot-authored ones; null when gh fails or answers no list. */
function mergedPullRequests(gh: Gh, root: string): Merged[] | null {
  const done = gh.run(root, ["pr", "list", "--state", "merged", "--limit", String(LIMIT), "--json", "headRefName,baseRefName,mergedAt,author"]);
  if (done.exit !== 0) return null;
  let rows: unknown;
  try {
    rows = JSON.parse(done.out);
  } catch {
    return null;
  }
  if (!Array.isArray(rows)) return null;
  const list: Merged[] = [];
  for (const row of rows as Array<Record<string, unknown>>) {
    const author = row?.author as { is_bot?: unknown } | null | undefined;
    if (author?.is_bot === true) continue;
    if (typeof row?.headRefName !== "string" || typeof row?.baseRefName !== "string") continue;
    list.push({ head: row.headRefName, base: row.baseRefName, at: typeof row.mergedAt === "string" ? row.mergedAt : "" });
  }
  return list;
}

/** The repository's default branch; null when gh fails or names none. */
function defaultBranch(gh: Gh, root: string): string | null {
  const done = gh.run(root, ["repo", "view", "--json", "defaultBranchRef"]);
  if (done.exit !== 0) return null;
  try {
    const name = (JSON.parse(done.out) as { defaultBranchRef?: { name?: unknown } | null }).defaultBranchRef?.name;
    return typeof name === "string" && name !== "" ? name : null;
  } catch {
    return null;
  }
}

/** The most frequent target of the pull requests; on a tie the target of the most recently merged one among the tied. */
function targetOf(prs: Merged[]): string {
  const count = new Map<string, number>();
  for (const pr of prs) count.set(pr.base, (count.get(pr.base) ?? 0) + 1);
  const top = Math.max(...count.values());
  const tied = prs.filter((pr) => count.get(pr.base) === top);
  return tied.reduce((best, pr) => (pr.at > best.at ? pr : best)).base;
}

/** The types of the pull requests, by prefix; a prefix holding a brace would put a foreign token into a name and is no type. */
function detectTypes(prs: Merged[]): Detected[] {
  const byPrefix = new Map<string, Merged[]>();
  for (const pr of prs) {
    const slash = pr.head.indexOf("/");
    if (slash <= 0) continue;
    const prefix = pr.head.slice(0, slash);
    if (/[{}]/.test(prefix)) continue;
    byPrefix.set(prefix, [...(byPrefix.get(prefix) ?? []), pr]);
  }
  const found: Detected[] = [];
  for (const [prefix, list] of byPrefix) {
    if (list.length < MIN_PRS) continue;
    const issued = list.filter((pr) => /^\d+-/.test(pr.head.slice(prefix.length + 1))).length;
    const target = targetOf(list);
    found.push({ type: prefix, base: target, name: issued * 2 > list.length ? `${prefix}/{issue}-{slug}` : `${prefix}/{slug}`, target });
  }
  const size = (type: string) => byPrefix.get(type)?.length ?? 0;
  return found.sort((a, b) => size(b.type) - size(a.type) || (a.type < b.type ? -1 : 1));
}

const describe = (types: Detected[]): string => `branching: detected ${types.map((t) => `${t.type} base=${t.base} name=${t.name} target=${t.target}`).join(" | ")}`;

/**
 * The lines setup prints for branching, from the text of viber.yml (`null`
 * when the file is absent), the gh port and the repository root. A present
 * group gives the one line `branching: present (left untouched)` and runs no
 * gh. No group gives, when gh answers, the one line
 * `branching: detected <type> base=<b> name=<n> target=<t> | <type> ...`: the
 * types of the merged pull requests, or `feature` and `fix` on the default
 * branch when no prefix reaches 3. When gh fails there is no line.
 */
export function branchingLines(yaml: string | null, gh: Gh, root: string): string[] {
  if (branchingRules(yaml).present) return ["branching: present (left untouched)"];
  const prs = mergedPullRequests(gh, root);
  if (prs === null) return [];
  const types = detectTypes(prs);
  if (types.length > 0) return [describe(types)];
  const main = defaultBranch(gh, root);
  if (main === null) return [];
  return [describe([
    { type: "feature", base: main, name: "feature/{slug}", target: main },
    { type: "fix", base: main, name: "fix/{slug}", target: main },
  ])];
}
