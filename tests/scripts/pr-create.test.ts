/*
 * pr-create.sh with a substituted `gh` and a bare repository as `origin`: the
 * body file is gone only once the pull request exists.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import { afterEach, beforeEach, it } from "node:test";
import { git, removeDir, runShell, tempDir, writeFiles } from "../temp-repo.ts";

const URL = "https://github.com/o/r/pull/5";
let dir = "";
let remote = "";
beforeEach(() => {
  dir = tempDir(true);
  remote = tempDir();
  git(remote, "init", "-q", "--bare");
  git(dir, "remote", "add", "origin", remote);
  git(dir, "checkout", "-q", "-b", "feature/x");
  git(dir, "commit", "-q", "--allow-empty", "-m", "x");
  writeFiles(dir, { "body.md": "text\n" });
});
afterEach(() => {
  removeDir(dir);
  removeDir(remote);
});

const create = (gh: string) => runShell("viber/scripts/pr-create.sh", ["body.md", "A title", "--base", "main"], dir, gh);
const pushed = (): boolean => git(remote, "rev-parse", "--verify", "-q", "refs/heads/feature/x") !== "";
const bodyLeft = (): boolean => fs.existsSync(`${dir}/body.md`);

it("a failed push creates nothing and leaves the body", () => {
  git(dir, "remote", "set-url", "origin", `${remote}/none`);
  const done = create(`echo ${URL}`);
  assert.deepEqual([done.status, done.stdout, done.calls, bodyLeft()], [1, "", [], true]);
  assert.match(done.stderr, /^ERROR pr-create\.sh: git push failed/);
});

for (const [what, gh] of [
  ["a failed creation", 'echo "no permission"; exit 1'],
  ["a failed creation that names a pull request", `echo ${URL}; exit 1`],
  ["an answer without a pull request link", "echo created"],
]) {
  it(`${what} is an error naming the pushed branch and leaves the body`, () => {
    const done = create(gh);
    assert.deepEqual([done.status, done.stdout, bodyLeft(), pushed()], [1, "", true, true]);
    assert.match(done.stderr, /^ERROR pr-create\.sh: gh pr create failed, branch origin\/feature\/x is pushed/);
  });
}

for (const [assignee, edit] of [["@me", "exit 0"], ["dropped", "exit 1"]]) {
  it(`a created pull request is printed and its body removed, assignee ${assignee}`, () => {
    const done = create(`case "$2" in create) echo ${URL} ;; edit) ${edit} ;; esac`);
    assert.equal(done.status, 0);
    assert.deepEqual(done.stdout.trimEnd().split("\n"), [`PR_URL=${URL}`, "PR_NUMBER=5", "PUSHED=origin/feature/x", `ASSIGNEE=${assignee}`, "LINK=none", "LINK_REASON="]);
    assert.equal(done.calls[0], "pr create --base main --head feature/x --title A title --body-file body.md");
    assert.deepEqual([bodyLeft(), pushed()], [false, true]);
  });
}
