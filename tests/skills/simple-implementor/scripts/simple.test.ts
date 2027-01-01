/*
 * simple.sh on real git: a run interrupted in its second stage goes on, and is
 * abandoned, in a clone that holds nothing but the commits of its branch, and
 * the closing commit of a run takes its findings log unless git ignores it.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import { dirname } from "node:path";
import { afterEach, beforeEach, it } from "node:test";
import { commitAll, git, removeDir, runShell, setUser, tempDir, writeFiles } from "../../../temp-repo.ts";

const ONE_STAGE = "Facts.\n\n## 1. First\nFiles: src/a.txt\n";
const PLAN = `${ONE_STAGE}\n## 2. Second\nFiles: src/b.txt\n`;
const ENTRY = "LOG | 1 | hidden-line-order | trap | src/a.txt | open | The order of the lines matters and nothing says so.\n";
const LOGGED = /^- hidden-line-order \| trap \| src\/a\.txt \| open \| The order of the lines matters and nothing says so\. \| \S+_first-P1 \| \d{4}-\d\d-\d\d\n$/;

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

function commitAsked(out: string, message: string): { id: string; paths: string[] } {
  const [, id, list] = /^SKILL: viber:commit \| id: (\S+)\n(.+)$/m.exec(out) ?? assert.fail(out);
  const paths = list.split(" ");
  git(origin, "add", "-A", "--", ...paths);
  git(origin, "commit", "-q", "-m", message);
  return { id, paths };
}

function closedRun(): { paths: string[]; log: string; end: string } {
  const answers: Record<string, string[]> = { stage1: ["DONE", "src/a.txt"], tests: ["DONE"], review: ["FOUND", "0 0"], memory: ["WRITTEN"], finalize: ["DONE"] };
  const plan = `${parent}/plan.md`;
  const pathIn = (out: string, label: string): string => new RegExp(`^${label}: (.+)$`, "m").exec(out)?.[1] ?? assert.fail(out);
  let paths: string[] = [];
  let out = simple(origin, plan, "s1", "start", "r1");
  for (let [id] = sent(out); id !== undefined; [id] = sent(out)) {
    const name = id.split(".")[0];
    if (name === "commit") {
      ({ paths } = commitAsked(out, "commit"));
      out = simple(origin, plan, "s1", id, "DONE");
      continue;
    }
    assert.ok(name in answers, `no answer for ${id}`);
    if (name === "stage1") {
      writeFiles(origin, { "src/a.txt": "one\n" });
      const report = pathIn(out, "report");
      fs.mkdirSync(dirname(report), { recursive: true });
      fs.writeFileSync(report, "TRAP | src/a.txt | the order of the lines matters\n");
    }
    if (name === "memory") fs.writeFileSync(pathIn(out, "out"), ENTRY);
    out = simple(origin, plan, "s1", id, ...answers[name]);
  }
  const [, change] = /(?:^| )docs\/specs\/\d{4}\/([^/ ]+)\/P1\/outcome\.md(?: |$)/.exec(paths.join(" ")) ?? assert.fail(paths.join(" "));
  return { paths, log: `.claude/memory/log/${change}-P1.md`, end: out };
}

it("an interrupted run goes on at its second stage in a clone under another session, and is abandoned there in one commit", () => {
  const plan = `${parent}/plan.md`;
  const [first] = sent(simple(origin, plan, "s1", "start", "r1"));
  writeFiles(origin, { "src/a.txt": "one\n" });
  const asked = simple(origin, plan, "s1", first, "DONE", "src/a.txt");
  const { id: commit } = commitAsked(asked, "first");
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

it("a run names its findings log for the closing commit and ends with no file left uncommitted", () => {
  writeFiles(parent, { "plan.md": ONE_STAGE });

  const { paths, log, end } = closedRun();

  assert.ok(paths.includes(log), paths.join(" "));
  assert.match(end, /^END\n/);
  assert.match(end, /^The writers' files are committed: [0-9a-f]{7}\.$/m);
  assert.doesNotMatch(end, /Left uncommitted|findings log/);
  assert.match(git(origin, "show", `HEAD:${log}`), LOGGED);
});

it("a run whose findings log git ignores closes without it, leaves it on the disk and says so", () => {
  writeFiles(parent, { "plan.md": ONE_STAGE });
  writeFiles(origin, { ".gitignore": ".claude/memory/log/\n" });
  commitAll(origin);

  const { paths, log, end } = closedRun();

  assert.deepEqual(paths.filter((path) => path.startsWith(".claude")), []);
  assert.match(end, /^END\n/);
  assert.ok(end.split("\n").includes(`The findings log did not get into the commit, git ignores it: ${log}`), end);
  assert.match(end, /^The writers' files are committed: [0-9a-f]{7}\.$/m);
  assert.match(fs.readFileSync(`${origin}/${log}`, "utf-8"), LOGGED);
});
