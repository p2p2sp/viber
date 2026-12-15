/*
 * branch-run.ts - the branch skill's run: the type and the text of the call in,
 * the lines of the entry out. It fetches the base, checks the remote for the
 * name, and cuts a local branch from the remote-tracking base with no upstream.
 * With an issue and no text the slug comes from the issue's title, asked of gh.
 * Every outside call goes through the Fs, Git and Gh ports.
 */

import { branchingRules, isComplete } from "../../../../scripts/lib/branching-rules.ts";
import { nameOf, slugOf } from "./branch-slug.ts";
import type { Fs, Gh, Git } from "./ports.ts";

const stop = (reason: string): string[] => [`STOP: ${reason}`];

/** `#N` or an issue link `https://<host>/<owner>/<repo>/issues/<N>` (a trailing slash, query or fragment allowed). */
const ISSUE = /^(?:#(\d+)|https?:\/\/[^/\s]+\/[^/\s]+\/[^/\s]+\/issues\/(\d+)\/?(?:[?#]\S*)?)$/;

/**
 * The words after the type: an issue only as the first word, in the form of
 * `ISSUE` (a bare number is text), the rest the text.
 */
function parseRest(words: string[]): { issue?: string; text: string } {
  const all = words.join(" ").trim();
  const first = all.split(/\s+/)[0] ?? "";
  const found = ISSUE.exec(first);
  if (found === null) return { text: all };
  return { issue: found[1] ?? found[2], text: all.slice(first.length).trim() };
}

/** The remote of the local branch `base`: `branch.<base>.remote`, `origin` when that is empty or a dot. */
const remoteOf = (git: Git, root: string, base: string): string => {
  const configured = git.config(root, `branch.${base}.remote`);
  return configured === "" || configured === "." ? "origin" : configured;
};

/** The path of a file relative to the root, forward slashes; null when it is absolute and outside the root. */
function relativeTo(root: string, given: string): string | null {
  let path = given.trim().replaceAll("\\", "/");
  const prefix = `${root.replace(/\/+$/, "")}/`;
  const windows = /^[A-Za-z]:/.test(prefix);
  const inside = windows ? path.toLowerCase().startsWith(prefix.toLowerCase()) : path.startsWith(prefix);
  if (inside) path = path.slice(prefix.length);
  else if (path.startsWith("/") || /^[A-Za-z]:/.test(path)) return null;
  while (path.startsWith("./")) path = path.slice(2);
  return path === "" ? null : path;
}

/** Whether the file is on the known remote-tracking base: the same object at the same path in HEAD and in `<remote>/<current>`; false with no such branch known. */
function onRemoteBase(git: Git, root: string, current: string | null, outcome: string): boolean {
  const path = relativeTo(root, outcome);
  if (current === null || path === null) return false;
  const tracking = `refs/remotes/${remoteOf(git, root, current)}/${current}`;
  if (git.resolve(root, tracking) === null) return false;
  const there = git.blob(root, tracking, path);
  return there !== null && there === git.blob(root, "HEAD", path);
}

/** The path of `state <path>`: the call `state` with one word that is an `outcome.md` path (a single argument may hold blanks); undefined for any other call. */
function outcomePath(args: string[]): string | undefined {
  const whole = args.join(" ").trim();
  const candidate = args.length === 2 && args[0] === "state" ? args[1].trim() : (/^state\s+(\S+)$/.exec(whole)?.[1] ?? "");
  return /(^|[/\\])outcome\.md$/.test(candidate) ? candidate : undefined;
}

/**
 * The facts of `branch.sh state`, read only and with no network: `branch: <name>` (`detached` on a
 * detached HEAD), a `type: <key>` per complete type whose `base` is the current branch in file order,
 * `unpushed: <n>` when there is such a type and the base has a known remote-tracking branch, then, when
 * `outcome` is given, `outcome: on remote base` or `outcome: not on remote base`, then a
 * `changed: <path>` per uncommitted path.
 */
function state(fs: Fs, git: Git, root: string, outcome?: string): string[] {
  const rules = branchingRules(fs.readText(`${root}/.claude/viber.yml`));
  const current = git.current(root);
  const lines = [current === null ? "detached" : `branch: ${current}`];
  const matching = current === null ? [] : rules.types.filter((each) => isComplete(each) && each.base === current);
  for (const each of matching) lines.push(`type: ${each.type}`);
  if (current !== null && matching.length > 0) {
    const tracking = `refs/remotes/${remoteOf(git, root, current)}/${current}`;
    const ahead = git.resolve(root, tracking) === null ? null : git.countAhead(root, tracking, `refs/heads/${current}`);
    if (ahead !== null) lines.push(`unpushed: ${ahead}`);
  }
  if (outcome !== undefined) lines.push(onRemoteBase(git, root, current, outcome) ? "outcome: on remote base" : "outcome: not on remote base");
  for (const path of git.uncommitted(root)) lines.push(`changed: ${path}`);
  return lines;
}

/** The base of `base-ahead <base>`: the call `base-ahead` with exactly one word after it (a single argument may hold the blank); undefined for any other call. */
function baseAheadOf(args: string[]): string | undefined {
  const words = args.join(" ").trim().split(/\s+/);
  return words.length === 2 && words[0] === "base-ahead" ? words[1] : undefined;
}

/**
 * `branch.sh base-ahead <base>`, read only and with no network: the number of commits of the known
 * remote-tracking branch of the local branch `base` that are not on `base` (0 when it holds them all);
 * no line when the local base, its remote-tracking branch or the count is not known.
 */
function baseAhead(git: Git, root: string, base: string): string[] {
  const tracking = `refs/remotes/${remoteOf(git, root, base)}/${base}`;
  if (!git.localBranch(root, base) || git.resolve(root, tracking) === null) return [];
  const ahead = git.countAhead(root, `refs/heads/${base}`, tracking);
  return ahead === null ? [] : [String(ahead)];
}

/**
 * `branch.sh push-base`: pushes the current branch, when it is the base of a complete type, to the
 * branch of the same name on its remote, never by force. `pushed: <remote>/<branch>` on success, one
 * `STOP:` with git's reason when the push is refused, or when the branch is no base, or HEAD is detached.
 */
function pushBase(fs: Fs, git: Git, root: string): string[] {
  const rules = branchingRules(fs.readText(`${root}/.claude/viber.yml`));
  const current = git.current(root);
  if (current === null) return stop("HEAD is detached, so there is no base to push");
  if (!rules.types.some((each) => isComplete(each) && each.base === current)) return stop(`${current} is the base of no complete branch type in .claude/viber.yml, so nothing was pushed`);
  const remote = remoteOf(git, root, current);
  const pushed = git.push(root, remote, current);
  if (!pushed.ok) return stop(pushed.err || `git push ${remote} ${current} failed`);
  return [`pushed: ${remote}/${current}`];
}

/**
 * The lines of one call: `args` is the type, then an optional issue (`#N` or an
 * issue link), then the words of the text. On
 * success `branch: <name>`, `base: <remote>/<base>`, `start: <commit>`, and
 * after a failed fetch (the branch cut from the last known base, no remote
 * check) a fourth line `note: ...`, and, for an issue given to a type whose
 * `name` has no `{issue}`, a last line `issue: ...`; a first word equal to no
 * key creates nothing and gives `ask: type`, a line `type: <key>` per type in
 * file order and `text: <whole argument>`; a type with neither text nor issue
 * creates nothing and gives `ask: text`; any
 * refusal (a missing group or key, a taken name, local or remote) is one `STOP: <reason>` line with nothing created.
 * The whole argument `state`, or `state` and one `outcome.md` path, is the read-only call of `state` above, the whole argument `push-base` the
 * push of the base above, `base-ahead` and one word the number of commits the remote base is ahead of the local one; with other words each is a type and a text.
 */
export function runBranch(fs: Fs, git: Git, gh: Gh, root: string, args: string[]): string[] {
  if (args.join(" ").trim() === "state") return state(fs, git, root);
  const outcome = outcomePath(args);
  if (outcome !== undefined) return state(fs, git, root, outcome);
  if (args.join(" ").trim() === "push-base") return pushBase(fs, git, root);
  const ahead = baseAheadOf(args);
  if (ahead !== undefined) return baseAhead(git, root, ahead);
  const rules = branchingRules(fs.readText(`${root}/.claude/viber.yml`));
  if (!rules.present) return stop("no branching group in .claude/viber.yml, run /viber:setup");
  // The type is the first word of the whole argument, on an exact match of a key; no match asks for the type.
  const whole = args.join(" ").trim();
  const first = whole.split(/\s+/)[0] ?? "";
  const type = rules.types.find((each) => each.type === first);
  if (type === undefined) return ["ask: type", ...rules.types.map((each) => `type: ${each.type}`), `text: ${whole}`];
  for (const key of ["base", "name", "target"] as const) if (!type[key]) return stop(`the type ${type.type} has no ${key} in .claude/viber.yml`);
  const base = type.base as string;
  const { issue, text } = parseRest([whole.slice(first.length)]);
  // A type with neither text nor issue: nothing is created, the skill asks what the branch is for.
  if (issue === undefined && text === "") return ["ask: text"];
  let source = text;
  if (issue !== undefined && text === "") {
    const asked = gh.run(root, ["issue", "view", issue, "--json", "title", "--jq", ".title"]);
    source = asked.exit === 0 ? asked.out.trim() : "";
    if (source === "") return stop(`could not read the title of issue ${issue}${asked.exit === 0 ? "" : `: ${asked.err.trim().replace(/\s+/g, " ") || `gh exited ${asked.exit}`}`}`);
  }
  const slug = slugOf(source);
  if (slug === "") return stop(`no slug came out of the text${source === text ? "" : ` (the title of issue ${issue})`}: it holds no a-z0-9 character after folding`);
  const name = nameOf(type.name as string, slug, issue);
  if (git.localBranch(root, name)) return stop(`the branch ${name} already exists locally`);

  // The remote of the local base branch; empty or `.` (a local upstream) means origin.
  const remote = remoteOf(git, root, base);
  const start = `refs/remotes/${remote}/${base}`;
  const fetched = git.fetch(root, remote, base);
  if (fetched) {
    const exists = git.lsRemote(root, remote, name);
    if (exists === 0) return stop(`the branch ${name} already exists on ${remote}`);
    if (exists !== 2) return stop(`git ls-remote ${remote} ${name} failed`);
  }
  // A failed fetch falls back to the last known remote-tracking base, with no remote check.
  if (git.resolve(root, start) === null) return stop(fetched ? `no ${remote}/${base} after the fetch` : `git fetch ${remote} ${base} failed and no ${remote}/${base} is known`);
  const made = git.createBranch(root, name, start);
  if (!made.ok) return stop(made.err || `git could not create ${name}`);
  const lines = [`branch: ${name}`, `base: ${remote}/${base}`, `start: ${git.resolve(root, "HEAD") ?? ""}`];
  if (!fetched) lines.push(`note: git fetch ${remote} ${base} failed, so the base ${remote}/${base} was not refreshed and the remote was not checked for ${name}`);
  if (issue !== undefined && !(type.name as string).includes("{issue}")) lines.push(`issue: the type ${type.type} has no {issue} in its name, so the number of issue ${issue} is not in ${name}`);
  return lines;
}
