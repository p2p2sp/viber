/*
 * The entry branch.ts of the branch skill, run as a child process in a temporary
 * repository whose remote is a local bare repository.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { REPO, removeDir, runEntry, tempDir, writeFiles } from "../../../temp-repo.ts";

const ENTRY = "viber/skills/branch/scripts/branch.ts";
const YAML = ["branching:", "  types:", "    feature:", "      base: develop", "      name: feature/{issue}-{slug}", "      target: develop", ""].join("\n");

const env = { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1", GIT_DIR: undefined, GIT_WORK_TREE: undefined, GIT_INDEX_FILE: undefined };

/** Runs git in cwd as a throwaway identity; its trimmed stdout, the exit code beside it. */
function git(cwd: string, ...args: string[]): { out: string; status: number } {
  const done = spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "-c", "commit.gpgsign=false", ...args], { cwd, env, encoding: "utf-8" });
  return { out: done.stdout.trim(), status: done.status ?? 1 };
}

/** A repository on `develop` pushed to a bare remote, then the remote moved one commit ahead through a second clone: the local remote-tracking ref is stale. */
function arrange(): { dir: string; bare: string; other: string; tip: string } {
  const dir = tempDir();
  const bare = tempDir();
  const other = tempDir();
  git(bare, "init", "-q", "--bare", "-b", "develop");
  git(dir, "init", "-q", "-b", "develop");
  writeFiles(dir, { "a.txt": "a\n" });
  git(dir, "add", "a.txt");
  git(dir, "commit", "-q", "-m", "one");
  git(dir, "remote", "add", "origin", bare);
  git(dir, "push", "-q", "-u", "origin", "develop");
  fs.rmSync(other, { recursive: true });
  git(dir, "clone", "-q", bare, other);
  writeFiles(other, { "b.txt": "b\n" });
  git(other, "add", "b.txt");
  git(other, "commit", "-q", "-m", "two");
  git(other, "push", "-q", "origin", "develop");
  writeFiles(dir, { ".claude/viber.yml": YAML });
  return { dir, bare, other, tip: git(other, "rev-parse", "HEAD").out };
}

test("a type and a text make a local branch at the fetched tip of the remote base, with no upstream and no push", () => {
  const { dir, bare, other, tip } = arrange();
  try {
    const stale = git(dir, "rev-parse", "origin/develop").out;
    assert.notEqual(stale, tip);
    const lines = runEntry(ENTRY, ["feature", "Add", "login"], dir);
    assert.deepEqual(lines, ["branch: feature/add-login", "base: origin/develop", `start: ${tip}`]);
    assert.equal(git(dir, "rev-parse", "--abbrev-ref", "HEAD").out, "feature/add-login");
    assert.equal(git(dir, "rev-parse", "HEAD").out, tip);
    assert.equal(git(dir, "rev-parse", "refs/remotes/origin/develop").out, tip);
    assert.equal(git(dir, "config", "--get", "branch.feature/add-login.merge").status, 1);
    assert.equal(git(dir, "config", "--get", "branch.feature/add-login.remote").status, 1);
    assert.equal(git(bare, "rev-parse", "--verify", "--quiet", "refs/heads/feature/add-login").status, 1);
    // The local base branch stays where it was.
    assert.equal(git(dir, "rev-parse", "develop").out, stale);
    // The branch is untouched work for the user: nothing was committed or staged by the script.
    assert.equal(git(dir, "status", "--porcelain").out, "?? .claude/");
  } finally {
    for (const each of [dir, bare, other]) removeDir(each);
  }
});

test("a name already on the remote stops the script and creates nothing", () => {
  const { dir, bare, other } = arrange();
  try {
    git(other, "push", "-q", "origin", "develop:refs/heads/feature/add-login");
    const lines = runEntry(ENTRY, ["feature", "Add login"], dir);
    assert.equal(lines.length, 1);
    assert.match(lines[0], /^STOP: .*feature\/add-login/);
    assert.equal(git(dir, "rev-parse", "--abbrev-ref", "HEAD").out, "develop");
    assert.equal(git(dir, "rev-parse", "--verify", "--quiet", "refs/heads/feature/add-login").status, 1);
  } finally {
    for (const each of [dir, bare, other]) removeDir(each);
  }
});

test("the entry's Contract header states the three lines it prints", () => {
  const header = fs.readFileSync(`${REPO}/${ENTRY}`, "utf-8").split("\n").filter((line) => line.startsWith("//")).join("\n");
  for (const label of ["branch: <name>", "base: <remote>/<base>", "start: <commit>"]) assert.ok(header.includes(label), label);
});
