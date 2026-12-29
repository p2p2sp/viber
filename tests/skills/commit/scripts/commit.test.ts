import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { it } from "node:test";
import { commitAll, removeDir, runEntry, tempDir, writeFiles } from "../../../temp-repo.ts";

const git = (dir: string, ...args: string[]): string => spawnSync("git", args, { cwd: dir, encoding: "utf-8" }).stdout;

it("a new file made executable after it was staged keeps the bit, on disk and in the commit", { skip: process.platform === "win32" }, () => {
  const dir = tempDir(true);
  try {
    writeFiles(dir, { "a.txt": "a\n" });
    commitAll(dir);
    git(dir, "config", "user.name", "t");
    git(dir, "config", "user.email", "t@t");
    writeFiles(dir, { "run.sh": "#!/bin/sh\n" });
    git(dir, "add", "run.sh");
    fs.chmodSync(`${dir}/run.sh`, 0o755);
    assert.match(runEntry("viber/skills/commit/scripts/commit.ts", ["add run"], dir).join("\n"), /VERIFIED/);
    assert.match(git(dir, "ls-tree", "HEAD", "run.sh"), /^100755 /);
    assert.ok((fs.statSync(`${dir}/run.sh`).mode & 0o111) !== 0);
  } finally {
    removeDir(dir);
  }
});
