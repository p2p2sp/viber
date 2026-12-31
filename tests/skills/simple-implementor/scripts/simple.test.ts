/*
 * simple.sh on real git: a run interrupted in its second stage goes on, and is
 * abandoned, in a clone that holds nothing but the commits of its branch.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import { afterEach, beforeEach, it } from "node:test";
import { commitAll, git, removeDir, runShell, setUser, tempDir, writeFiles } from "../../../temp-repo.ts";

const PLAN = "Facts.\n\n## 1. First\nFiles: src/a.txt\n\n## 2. Second\nFiles: src/b.txt\n";

let origin = "";
let parent = "";
beforeEach(() => {
  origin = tempDir(true);
  parent = tempDir();
  setUser(origin);
  writeFiles(origin, { "README.md": "x\n" });
  commitAll(origin);
  writeFiles(parent, { "plan.md": PLAN });
});
afterEach(() => {
  removeDir(origin);
  removeDir(parent);
});

function simple(dir: string, ...args: string[]): string {
  const done = runShell("viber/skills/simple-implementor/scripts/simple.sh", args, dir);
  assert.deepEqual([done.status, done.stderr], [0, ""]);
  return done.stdout;
}
/** The id of each agent and skill the output sends. */
const sent = (stdout: string): string[] => [...stdout.matchAll(/^(?:DISPATCH|SKILL): .*?\| id: (\S+)/gm)].map((match) => match[1]);

it("an interrupted run goes on at its second stage in a clone under another session, and is abandoned there in one commit", () => {
  const plan = `${parent}/plan.md`;
  const [first] = sent(simple(origin, plan, "s1", "start", "r1"));
  writeFiles(origin, { "src/a.txt": "one\n" });
  const asked = simple(origin, plan, "s1", first, "DONE", "src/a.txt");
  const [, commit, paths] = /^SKILL: viber:commit \| id: (\S+)\n(.+)$/m.exec(asked) ?? assert.fail(asked);
  git(origin, "add", "-A", "--", ...paths.split(" "));
  git(origin, "commit", "-q", "-m", "first");
  const [second] = sent(simple(origin, plan, "s1", commit, "DONE"));
  writeFiles(origin, { "src/b.txt": "half\n" });
  assert.equal(simple(origin, plan, "s1", "stop", ""), `STOP\n${second}\n`);
  const ended = simple(origin, plan, "s1", second, "STOPPED");
  const [, kept] = /^\/viber:simple-implementor "(.+\/work\/plan\.md)"$/m.exec(ended) ?? assert.fail(ended);

  const clone = `${parent}/clone`;
  git(parent, "clone", "-q", origin, clone);
  setUser(clone);
  const resumed = simple(clone, kept, "s2", "start", "r2");
  assert.deepEqual(sent(resumed).map((id) => id.split(".")[0]), ["stage2"]);

  const before = git(clone, "rev-parse", "HEAD");
  assert.match(simple(clone, kept, "s2", "abandon"), /^END\n/);
  assert.equal(git(clone, "rev-parse", "HEAD~1"), before);
  const work = kept.slice(0, -"/plan.md".length);
  const outcome = work.replace(/work$/, "outcome.md");
  const changes = git(clone, "show", "--format=", "--name-status", "--no-renames", "HEAD").trim().split("\n");
  for (const change of [`A\t${outcome}`, `D\t${work}/plan.md`, `D\t${work}/state.json`]) assert.ok(changes.includes(change), change);
  assert.equal(git(clone, "ls-tree", "-r", "--name-only", "HEAD", work), "");
  assert.equal(fs.existsSync(`${clone}/${work}`), false);
  assert.equal(git(clone, "show", "HEAD:src/a.txt"), "one\n");
});
