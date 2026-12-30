/*
 * scope.test.ts - the wrapper scope.sh of the architect skill, run in a
 * temporary directory with the real git, file system and clock.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { git, removeDir, runShell, tempDir, writeFiles } from "../../../temp-repo.ts";

const SCRIPT = "viber/skills/architect/scripts/scope.sh";

const daysAgo = (days: number): string => new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

/** Commits a change of each file, made the given number of days ago. */
function commitAt(dir: string, days: number, files: string[]): void {
  writeFiles(dir, Object.fromEntries(files.map((file) => [file, `${days}\n`])));
  git(dir, "add", "-A");
  // `git log --since` reads the committer date, which only the environment sets.
  const env = { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1", GIT_DIR: undefined, GIT_WORK_TREE: undefined, GIT_INDEX_FILE: undefined, GIT_COMMITTER_DATE: daysAgo(days) };
  const done = spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "-m", "x"], { cwd: dir, env, encoding: "utf-8" });
  assert.equal(done.status, 0, done.stderr);
}

test("a repository of 20 commits gives its files by their recent commits and the distinct recent commits of two files", () => {
  const dir = tempDir(true);
  try {
    // Oldest first. With the old commits counted, src/a.ts and src/old.ts would lead.
    for (let i = 0; i < 12; i++) commitAt(dir, 300 - i, ["src/a.ts", "src/old.ts"]);
    const recent = [["src/a.ts", "src/b c.ts"], ["src/a.ts", "src/b c.ts"], ["src/a.ts"], ["src/b c.ts"], ["src/b c.ts"], ["src/b c.ts"], ["src/łan.ts"], ["src/łan.ts"]];
    recent.forEach((files, i) => commitAt(dir, 30 - i, files));
    assert.equal(git(dir, "rev-list", "--count", "HEAD").trim(), "20");

    const out = `${dir}/.temp/out`;
    const started = runShell(SCRIPT, ["start", out], dir);
    assert.equal(started.status, 0, started.stderr);
    const [history, stamp, ...rest] = started.stdout.split("\n");
    assert.equal(history, "HISTORY=yes");
    assert.match(stamp, /^STAMP=\d{14}$/);
    assert.deepEqual(rest, [`FILES=${out}/files.txt`, ""]);
    assert.equal(fs.readFileSync(`${out}/files.txt`, "utf-8"), "5 src/b c.ts\n3 src/a.ts\n2 src/łan.ts\n");

    const counted = runShell(SCRIPT, ["commits", "src/a.ts", "src/b c.ts"], dir);
    assert.deepEqual({ status: counted.status, stdout: counted.stdout }, { status: 0, stdout: "COMMITS=6\n" }, counted.stderr);
  } finally {
    removeDir(dir);
  }
});

test("a directory without git has no history and is no failure", () => {
  const dir = tempDir();
  try {
    const { status, stdout, stderr } = runShell(SCRIPT, ["start", `${dir}/out`], dir);
    assert.equal(status, 0, stderr);
    assert.match(stdout, /^HISTORY=no\nSTAMP=\d{14}\n$/);
  } finally {
    removeDir(dir);
  }
});
