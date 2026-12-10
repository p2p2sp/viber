/*
 * runDirect: the files kept as the user's at start, the paths handed to the
 * commit skill, the END lines of a commit made, not made and not needed, and
 * a project with no git repository.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { runDirect } from "../../../../../viber/skills/implementor/scripts/lib/direct-run.ts";
import { fakeFs, fakeGit, ROOT } from "../../../../fake-ports.ts";

const STATE = `${ROOT}/.temp/viber/s1/direct/state.json`;

function run() {
  const fs = fakeFs();
  const git = fakeGit(["mine.ts", ".temp/x"]);
  const clock = { at: Date.UTC(2026, 0, 1) };
  const call = (...args: string[]) => runDirect(["s1", ...args], ROOT, { fs, git, tree: { root: () => ROOT, files: () => [] }, now: () => new Date(clock.at) });
  return { fs, git, clock, call };
}

describe("runDirect", () => {
  it("start keeps what differs from HEAD as the user's files, .temp/ dropped", () => {
    const { fs, call } = run();
    assert.deepEqual(call("start"), { stdout: "STARTED\n", stderr: "", exit: 0 });
    assert.deepEqual(JSON.parse(fs.readText(STATE) ?? "null").before, ["mine.ts"]);
  });

  it("start with the fixer's failing test leaves it out of the user's files, so done hands it to the commit skill", () => {
    const { fs, git, call } = run();
    git.dirtyPaths.push("tests/a.test.ts");
    assert.equal(call("start", ".\\tests\\a.test.ts").stdout, "STARTED\n");
    assert.deepEqual(JSON.parse(fs.readText(STATE) ?? "null").before, ["mine.ts"]);
    assert.equal(call("done", "").stdout, "SKILL: viber:commit\ntests/a.test.ts\n");
  });

  // Changed on purpose: a file no coder reported is committed with the change.
  it("done: every file the build changed goes to the commit skill, reported or not; committed names the commit and the rest", () => {
    const { git, clock, call } = run();
    call("start");
    clock.at += 3_725_000;
    git.dirtyPaths.push("src/a.ts", "src/b.ts", "my file.ts", "stray.log");
    assert.equal(call("done", `src\\a.ts, ${ROOT}/src/b.ts, ./mine.ts, my file.ts, .temp/x, gone.ts`).stdout, "SKILL: viber:commit\nsrc/a.ts src/b.ts stray.log\n");
    git.dirtyPaths = ["mine.ts", ".temp/x", "my file.ts"];
    git.head = () => "1111111aaaa";
    assert.equal(
      call("committed").stdout,
      [
        "END",
        // Changed on purpose: END opens with the build time.
        "Build time: 1 h 2 min 5 s.",
        "The change is committed: 1111111.",
        "Left uncommitted: my file.ts",
        "Left uncommitted, changed before the run too: mine.ts",
        "",
      ].join("\n"),
    );
  });

  it("committed with HEAD where it was: not committed, the files named", () => {
    const { git, call } = run();
    call("start");
    git.dirtyPaths.push("src/a.ts");
    call("done", "src/a.ts");
    assert.equal(call("committed").stdout, "END\nBuild time: 0 s.\nThe change is not committed.\nLeft uncommitted: src/a.ts\n");
  });

  it("done with no file that differs: END, nothing to commit", () => {
    const { call } = run();
    call("start");
    assert.equal(call("done").stdout, "END\nBuild time: 0 s.\nNothing to commit.\n");
    assert.equal(call("committed").stdout, "END\nBuild time: 0 s.\nNothing to commit.\n");
  });

  it("no git repository with a commit: start succeeds, done ends with no commit", () => {
    const { git, call } = run();
    git.head = () => null;
    assert.equal(call("start").stdout, "STARTED\n");
    assert.equal(call("done", "src/a.ts").stdout, "END\nBuild time: 0 s.\nNo git repository with a commit: nothing is committed.\n");
  });

  it("refused: a call before start, a bad session id, a call of no form", () => {
    const { fs, git, call } = run();
    assert.deepEqual(call("done"), { stdout: "", stderr: "direct.sh: no build of this session: call 'direct.sh <session-id> start' first\n", exit: 2 });
    assert.equal(runDirect(["..", "start"], ROOT, { fs, git, tree: { root: () => ROOT, files: () => [] } }).stderr, "direct.sh: .. is no session id\n");
    assert.equal(call("start", "x", "y").exit, 2);
    assert.equal(call("finish").exit, 2);
    // Changed on purpose: a build that could not finish is closed by `done` too, so its files are committed.
    assert.equal(call("stopped").exit, 2);
    assert.equal(runDirect([], ROOT, { fs, git, tree: { root: () => ROOT, files: () => [] } }).exit, 2);
  });
});
