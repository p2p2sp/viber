/*
 * branch-run.ts - the branch skill's run: the type and the text of the call in,
 * the lines of the entry out. It fetches the base, checks the remote for the
 * name, and cuts a local branch from the remote-tracking base with no upstream.
 * Every outside call goes through the Fs and Git ports.
 */

import { branchingRules } from "../../../../scripts/lib/branching-rules.ts";
import { nameOf, slugOf } from "./branch-slug.ts";
import type { Fs, Git } from "./ports.ts";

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

/**
 * The lines of one call: `args` is the type, then an optional issue (`#N` or an
 * issue link), then the words of the text. On
 * success `branch: <name>`, `base: <remote>/<base>`, `start: <commit>`, and
 * after a failed fetch (the branch cut from the last known base, no remote
 * check) a fourth line `note: ...`; any
 * refusal (a missing group, type or key, a taken name, local or remote) is one `STOP: <reason>` line with nothing created.
 */
export function runBranch(fs: Fs, git: Git, root: string, args: string[]): string[] {
  const rules = branchingRules(fs.readText(`${root}/.claude/viber.yml`));
  if (!rules.present) return stop("no branching group in .claude/viber.yml, run /viber:setup");
  const type = rules.types.find((each) => each.type === args[0]);
  if (type === undefined) return stop(`no branch type ${args[0] ?? ""} in .claude/viber.yml`);
  for (const key of ["base", "name", "target"] as const) if (!type[key]) return stop(`the type ${type.type} has no ${key} in .claude/viber.yml`);
  const base = type.base as string;
  const { issue, text } = parseRest(args.slice(1));
  const slug = slugOf(text);
  if (slug === "") return stop("the text holds no letter or digit, so the slug is empty");
  const name = nameOf(type.name as string, slug, issue);
  if (git.localBranch(root, name)) return stop(`the branch ${name} already exists locally`);

  // The remote of the local base branch; empty or `.` (a local upstream) means origin.
  const configured = git.config(root, `branch.${base}.remote`);
  const remote = configured === "" || configured === "." ? "origin" : configured;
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
  return lines;
}
