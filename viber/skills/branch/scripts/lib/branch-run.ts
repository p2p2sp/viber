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

/**
 * The lines of one call: `args` is the type, then the words of the text. On
 * success `branch: <name>`, `base: <remote>/<base>`, `start: <commit>`; any
 * refusal (a missing group, type or key, a taken name, local or remote) is one `STOP: <reason>` line with nothing created.
 */
export function runBranch(fs: Fs, git: Git, root: string, args: string[]): string[] {
  const rules = branchingRules(fs.readText(`${root}/.claude/viber.yml`));
  if (!rules.present) return stop("no branching group in .claude/viber.yml, run /viber:setup");
  const type = rules.types.find((each) => each.type === args[0]);
  if (type === undefined) return stop(`no branch type ${args[0] ?? ""} in .claude/viber.yml`);
  for (const key of ["base", "name", "target"] as const) if (!type[key]) return stop(`the type ${type.type} has no ${key} in .claude/viber.yml`);
  const base = type.base as string;
  const slug = slugOf(args.slice(1).join(" "));
  if (slug === "") return stop("the text holds no letter or digit, so the slug is empty");
  const name = nameOf(type.name as string, slug);
  if (git.localBranch(root, name)) return stop(`the branch ${name} already exists locally`);

  // The remote of the local base branch; empty or `.` (a local upstream) means origin.
  const configured = git.config(root, `branch.${base}.remote`);
  const remote = configured === "" || configured === "." ? "origin" : configured;
  if (!git.fetch(root, remote, base)) return stop(`git fetch ${remote} ${base} failed`);
  const exists = git.lsRemote(root, remote, name);
  if (exists === 0) return stop(`the branch ${name} already exists on ${remote}`);
  if (exists !== 2) return stop(`git ls-remote ${remote} ${name} failed`);

  const start = `refs/remotes/${remote}/${base}`;
  if (git.resolve(root, start) === null) return stop(`no ${remote}/${base} after the fetch`);
  const made = git.createBranch(root, name, start);
  if (!made.ok) return stop(made.err || `git could not create ${name}`);
  return [`branch: ${name}`, `base: ${remote}/${base}`, `start: ${git.resolve(root, "HEAD") ?? ""}`];
}
