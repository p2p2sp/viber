/*
 * build.sh on real git: a run interrupted in its second task goes on, and is
 * abandoned, in a clone that holds nothing but the commits of its branch, and
 * the closing commit of a run takes its findings log unless git ignores it.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import { afterEach, beforeEach, it } from "node:test";
import { commitAll, git, removeDir, runShell, setUser, tempDir, writeFiles } from "../../../temp-repo.ts";

const RUN = "docs/specs/2026/change/P1";
const KEPT_PLAN = `${RUN}/work/plan.md`;
const task = (num: number, title: string, file: string, after: string): string =>
  `### T${num} - ${title}\nDelivers: x\nCovers: R1\nFiles: +${file}\nBlocked-by: ${after}\nTDD: none (no-runtime)\nTests: none\nDoD:\n- it works (R1)\nVerify: true\n`;
const ONE_TASK = `Intent: ${RUN}/intent.md\n\n# Change\n\n## Requirements\n\n- R1: it works\n\n## Tasks\n\n${task(1, "one", "src/a.txt", "none")}`;
const PLAN = `${ONE_TASK}\n${task(2, "two", "src/b.txt", "T1")}`;
const LOG = ".claude/memory/log/change-P1.md";
const ENTRY = "LOG | 1 | hidden-line-order | trap | src/a.txt | open | The order of the lines matters and nothing says so.\n";
const LOGGED = /^- hidden-line-order \| trap \| src\/a\.txt \| open \| The order of the lines matters and nothing says so\. \| change-P1 \| \d{4}-\d\d-\d\d\n$/;

let origin = "";
let parent = "";
beforeEach(() => {
  origin = tempDir(true);
  parent = tempDir();
  setUser(origin);
  writeFiles(origin, { "plan.md": PLAN, [`${RUN}/intent.md`]: "# Change\n" });
  commitAll(origin);
});
afterEach(() => {
  removeDir(origin);
  removeDir(parent);
});

function build(dir: string, ...args: string[]): string {
  const done = runShell("viber/skills/full-implementor/scripts/build.sh", args, dir);
  assert.deepEqual([done.status, done.stderr], [0, ""]);
  return done.stdout;
}

function closedBuild(): { brief: string; end: string } {
  const answers: Record<string, string[]> = { T1: ["DONE"], "final-review": ["PASS"], "code-review": ["FOUND", "0 0"], tests: ["PASS"], memory: ["WRITTEN"], finalize: ["DONE"] };
  let brief = "";
  let out = build(origin, "one.md", "start", "s1");
  for (const open = sent(out); open.length > 0; open.push(...sent(out))) {
    const id = open.shift() ?? "";
    const name = id.split(".")[0];
    assert.ok(name in answers, `no answer for ${id}`);
    if (name === "T1") writeFiles(origin, { "src/a.txt": "one\n", [`${RUN}/work/notes/T1.md`]: "TRAP | src/a.txt | the order of the lines matters\n" });
    if (name === "memory") {
      brief = out;
      fs.writeFileSync(/^out: (.+)$/m.exec(brief)?.[1] ?? "", ENTRY);
    }
    out = build(origin, "one.md", id, ...answers[name]);
  }
  return { brief, end: out };
}

/** The id of each agent the output sends. */
const sent = (stdout: string): string[] => [...stdout.matchAll(/^(?:DISPATCH|SKILL): .*?\| id: (\S+)/gm)].map((match) => match[1]);

it("an interrupted run goes on at its second task in a clone without the state file, and is abandoned there in one commit", () => {
  const [first] = sent(build(origin, "plan.md", "start", "s1"));
  writeFiles(origin, { "src/a.txt": "one\n" });
  const [second] = sent(build(origin, "plan.md", first, "DONE"));
  writeFiles(origin, { "src/b.txt": "half\n" });
  assert.equal(build(origin, "plan.md", "stop", ""), `STOP\n${second}\n`);
  assert.match(build(origin, "plan.md", second, "STOPPED"), /^END\n/);

  const clone = `${parent}/clone`;
  git(parent, "clone", "-q", origin, clone);
  setUser(clone);
  fs.rmSync(`${clone}/${RUN}/work/state.json`);
  const resumed = build(clone, KEPT_PLAN, "start", "s2");
  assert.match(resumed, /^SAY: The state file of the run could not be used\. Recovered from its commits: T1 - one\./);
  assert.deepEqual(sent(resumed).map((id) => id.split(".")[0]), ["T2"]);

  const before = git(clone, "rev-parse", "HEAD");
  assert.match(build(clone, KEPT_PLAN, "abandon"), /^END\n/);
  assert.equal(git(clone, "rev-parse", "HEAD~1"), before);
  const changes = git(clone, "show", "--format=", "--name-status", "--no-renames", "HEAD").trim().split("\n");
  assert.ok(changes.includes(`M\t${RUN}/outcome.md`));
  assert.ok(changes.includes(`D\t${RUN}/work/state.json`));
  assert.equal(git(clone, "ls-tree", "-r", "--name-only", "HEAD", `${RUN}/work`), "");
  assert.equal(fs.existsSync(`${clone}/${RUN}/work`), false);
  const outcome = git(clone, "show", `HEAD:${RUN}/outcome.md`);
  assert.match(outcome, /T1 - one.*done/);
  assert.match(outcome, /T2 - two.*the run was abandoned/);
  assert.equal(git(clone, "show", "HEAD:src/a.txt"), "one\n");
});

it("a build hands the writer of its findings log the class names of the earlier logs and commits the new one as it closes", () => {
  writeFiles(origin, {
    "one.md": ONE_TASK,
    ".claude/memory/log/other-P1.md": "- missing-null-check | critical | src/old.ts | fixed | An empty answer was read as a value. | other-P1 | 2026-01-02\n",
  });
  commitAll(origin);

  const { brief, end } = closedBuild();

  assert.match(brief, /^classes: missing-null-check$/m);
  assert.match(end, /^END\n/);
  assert.doesNotMatch(end, /findings log/);
  assert.equal(git(origin, "show", "--format=%s", "--name-status", "HEAD", "--", LOG), `chore(viber): close change/P1\n\nA\t${LOG}\n`);
  assert.match(git(origin, "show", `HEAD:${LOG}`), LOGGED);
});

it("a build whose findings log git ignores closes without it, leaves it on the disk and says so", () => {
  writeFiles(origin, { "one.md": ONE_TASK, ".gitignore": ".claude/memory/log/\n" });
  commitAll(origin);

  const { end } = closedBuild();

  assert.match(end, /^END\n/);
  assert.ok(end.split("\n").includes(`The findings log did not get into the commit, git ignores it: ${LOG}`));
  assert.equal(git(origin, "log", "-1", "--format=%s"), "chore(viber): close change/P1\n");
  assert.equal(git(origin, "ls-tree", "-r", "--name-only", "HEAD", ".claude"), "");
  assert.match(fs.readFileSync(`${origin}/${LOG}`, "utf-8"), LOGGED);
});
