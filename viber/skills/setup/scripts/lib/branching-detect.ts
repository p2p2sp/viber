/*
 * branching-detect.ts - the branching lines of setup. A `branching:` group
 * that is present, with or without a type, is never changed and costs no gh
 * call. With no group the types are read from the history of merged pull
 * requests (R11-R15) through gh. The comparison of viber.yml with the setup
 * template leaves the group out (R18).
 */
import { branchingRules } from "../../../../scripts/lib/branching-rules.ts";
import type { Gh, GhDone } from "../../../spec-implementor/scripts/lib/ports.ts";
import type { Fs } from "./ports.ts";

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

/** Why detection cannot run: the text of the reason in `branching: not detected (<reason>)`. */
interface Failed {
  reason: string;
}

const NO_NETWORK = /error connecting to|could not resolve host|no such host|dial tcp|network is unreachable|i\/o timeout|timed out|connection refused|ENOTFOUND|EAI_AGAIN|unable to connect/i;
const NO_REPOSITORY = /none of the git remotes|not a git repository|no git remotes|not a known github host|unable to determine base repo|could not resolve to a repository/i;

/** The reason of a gh call that failed: exit 127 is no gh on PATH, else its message tells the network, the repository, or neither. */
function reasonOf(done: GhDone): string {
  if (done.exit === 127) return "gh is missing on PATH";
  const text = `${done.err}\n${done.out}`;
  if (NO_NETWORK.test(text)) return "no network";
  if (NO_REPOSITORY.test(text)) return "no GitHub repository";
  return "gh failed";
}

/** A blank or a control character: no git branch name holds one, and in a printed value it would split the line. */
const BLANK = /[\s\x00-\x1f\x7f]/;

/** The merged pull requests of the repository without the bot-authored ones and those whose head or target holds a blank; the reason when gh fails or answers no list. */
function mergedPullRequests(gh: Gh, root: string): Merged[] | Failed {
  const done = gh.run(root, ["pr", "list", "--state", "merged", "--limit", String(LIMIT), "--json", "headRefName,baseRefName,mergedAt,author"]);
  if (done.exit !== 0) return { reason: reasonOf(done) };
  let rows: unknown;
  try {
    rows = JSON.parse(done.out);
  } catch {
    return { reason: "gh failed" };
  }
  if (!Array.isArray(rows)) return { reason: "gh failed" };
  const list: Merged[] = [];
  for (const row of rows as Array<Record<string, unknown>>) {
    const author = row?.author as { is_bot?: unknown } | null | undefined;
    if (author?.is_bot === true) continue;
    if (typeof row?.headRefName !== "string" || typeof row?.baseRefName !== "string") continue;
    if (BLANK.test(row.headRefName) || BLANK.test(row.baseRefName)) continue;
    list.push({ head: row.headRefName, base: row.baseRefName, at: typeof row.mergedAt === "string" ? row.mergedAt : "" });
  }
  return list;
}

/** The repository's default branch; the reason when gh fails or names none. */
function defaultBranch(gh: Gh, root: string): string | Failed {
  const done = gh.run(root, ["repo", "view", "--json", "defaultBranchRef"]);
  if (done.exit !== 0) return { reason: reasonOf(done) };
  try {
    const name = (JSON.parse(done.out) as { defaultBranchRef?: { name?: unknown } | null }).defaultBranchRef?.name;
    return typeof name === "string" && name !== "" && !BLANK.test(name) ? name : { reason: "gh failed" };
  } catch {
    return { reason: "gh failed" };
  }
}

const notDetected = (failed: Failed): string[] => [`branching: not detected (${failed.reason})`];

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

/** The value as one single-quoted shell argument: nothing inside is expanded, an apostrophe is closed, escaped and reopened (`'\''`). */
const quoted = (value: string): string => `'${value.replaceAll("'", "'\\''")}'`;

/** The directive line of R6: its write command carries every type as four single-quoted arguments, in the order of the detected line. */
const directive = (types: Detected[], pluginRoot: string): string =>
  `ASK: branching | write -> "${pluginRoot}/skills/setup/scripts/branching.sh" write ${types.flatMap((t) => [t.type, t.base, t.name, t.target]).map(quoted).join(" ")} | keep`;

/** The detected line and the directive line of these types. */
const offer = (types: Detected[], pluginRoot: string): string[] => [describe(types), directive(types, pluginRoot)];

/**
 * The lines setup prints for branching, from the text of viber.yml (`null`
 * when the file is absent), the gh port, the repository root and the plugin
 * root the write command is spelled under. A present
 * group gives the one line `branching: present (left untouched)` and runs no
 * gh. No group gives, when gh answers, the one line
 * `branching: detected <type> base=<b> name=<n> target=<t> | <type> ...`: the
 * types of the merged pull requests, or `feature` and `fix` on the default
 * branch when no prefix reaches 3, followed by the directive line of R6
 * `ASK: branching | write -> "<pluginRoot>/skills/setup/scripts/branching.sh"
 * write '<type>' '<base>' '<name>' '<target>' ... | keep`, every value one
 * single-quoted shell argument. When gh cannot answer, the one line
 * `branching: not detected (<reason>)` (R9): `gh is missing on PATH`,
 * `no network`, `no GitHub repository`, or `gh failed` for any other failure;
 * no type is named and no fallback is used.
 */
export function branchingLines(yaml: string | null, gh: Gh, root: string, pluginRoot: string): string[] {
  if (branchingRules(yaml).present) return ["branching: present (left untouched)"];
  const prs = mergedPullRequests(gh, root);
  if (!Array.isArray(prs)) return notDetected(prs);
  const types = detectTypes(prs);
  if (types.length > 0) return offer(types, pluginRoot);
  const main = defaultBranch(gh, root);
  if (typeof main !== "string") return notDetected(main);
  return offer([
    { type: "feature", base: main, name: "feature/{slug}", target: main },
    { type: "fix", base: main, name: "fix/{slug}", target: main },
  ], pluginRoot);
}

/** A branch type the write call carries: its key and the three keys of R1. */
export interface WriteType {
  type: string;
  base: string;
  name: string;
  target: string;
}

/** The text of viber.yml with the `branching:` group of these types appended on lines of their own at its end (R7). */
function withGroup(text: string, types: WriteType[]): string {
  const lines = ["branching:", "  types:"];
  for (const t of types) lines.push(`    ${t.type}:`, `      base: ${t.base}`, `      name: ${t.name}`, `      target: ${t.target}`);
  return `${text === "" || text.endsWith("\n") ? text : `${text}\n`}${lines.join("\n")}\n`;
}

/**
 * The write call of setup: appends the `branching:` group holding these types,
 * in this order, at the end of <root>/.claude/viber.yml, every earlier byte
 * kept. A file that carries the group is not changed (R5). Returns the one
 * line the call prints.
 */
export function writeBranching(fs: Fs, root: string, types: WriteType[]): string[] {
  const path = `${root}/.claude/viber.yml`;
  const text = fs.readText(path);
  if (branchingRules(text).present) return ["branching: present (left untouched)"];
  if (types.length === 0) return ["branching: not written (no type given)"];
  fs.makeDir(`${root}/.claude`);
  if (!fs.writeBytes(path, new TextEncoder().encode(withGroup(text ?? "", types)))) return ["branching: not written (viber.yml cannot be written)"];
  return [`branching: written ${types.map((t) => t.type).join(", ")}`];
}

/** The text without its top-level `branching:` group: the key line and the indented lines under it, a blank line inside the group with them, the blank lines after its last indented line kept. */
function withoutGroup(text: string): string {
  const lines = text.split("\n");
  const start = lines.findIndex((line) => /^branching[ \t]*:/.test(line));
  if (start < 0) return text;
  let end = start;
  for (let i = start + 1; i < lines.length; i++) {
    if (/^[ \t]+\S/.test(lines[i])) end = i;
    else if (!/^\s*$/.test(lines[i])) break;
  }
  return [...lines.slice(0, start), ...lines.slice(end + 1)].join("\n");
}

/**
 * The comparison call of setup (R18, D11): `viber.yml: matches` when
 * <root>/.claude/viber.yml is byte-identical to the template, or carries a
 * `branching:` group and is byte-identical to the template once that group is
 * taken out; `viber.yml: differs` for every other difference. A file with no
 * group matches only when byte-identical. No line when the file or the
 * template cannot be read.
 */
export function compareViberYml(fs: Fs, root: string, template: string): string[] {
  const file = fs.readBytes(`${root}/.claude/viber.yml`);
  const wanted = fs.readBytes(template);
  if (file === null || wanted === null) return [];
  if (Buffer.compare(file, wanted) === 0) return ["viber.yml: matches"];
  const text = fs.readText(`${root}/.claude/viber.yml`);
  const wantedText = fs.readText(template);
  if (text === null || wantedText === null || !branchingRules(text).present) return ["viber.yml: differs"];
  return [withoutGroup(text) === wantedText ? "viber.yml: matches" : "viber.yml: differs"];
}
