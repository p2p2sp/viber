import assert from "node:assert/strict";
import fs from "node:fs";
import { afterEach, beforeEach, describe, it } from "node:test";
import { callEntry, commitAll, git, removeDir, runEntry, setUser, tempDir, writeFiles } from "../../../temp-repo.ts";

const ENTRY = "viber/skills/commit/scripts/commit.ts";

it("a new file made executable after it was staged keeps the bit, on disk and in the commit", { skip: process.platform === "win32" }, () => {
  const dir = tempDir(true);
  try {
    writeFiles(dir, { "a.txt": "a\n" });
    commitAll(dir);
    setUser(dir);
    writeFiles(dir, { "run.sh": "#!/bin/sh\n" });
    git(dir, "add", "run.sh");
    fs.chmodSync(`${dir}/run.sh`, 0o755);
    assert.match(runEntry(ENTRY, ["add run"], dir).join("\n"), /VERIFIED/);
    assert.match(git(dir, "ls-tree", "HEAD", "run.sh"), /^100755 /);
    assert.ok((fs.statSync(`${dir}/run.sh`).mode & 0o111) !== 0);
  } finally {
    removeDir(dir);
  }
});

describe("named paths", () => {
  let dir = "";
  beforeEach(() => {
    dir = tempDir(true);
    setUser(dir);
    git(dir, "checkout", "-q", "-b", "main");
    writeFiles(dir, { "a.ts": "base\n", "b.ts": "base\n" });
    commitAll(dir);
  });
  afterEach(() => removeDir(dir));

  it("commits the named path alone", () => {
    writeFiles(dir, { "a.ts": "new\n", "b.ts": "new\n" });
    git(dir, "add", "b.ts");
    assert.match(runEntry(ENTRY, ["one", "a.ts"], dir).join("\n"), /\| one \(VERIFIED\)$/);
    assert.equal(git(dir, "show", "--name-only", "--format=", "HEAD"), "a.ts\n");
    assert.equal(git(dir, "status", "--porcelain"), "M  b.ts\n");
  });

  it("commits nothing when the named path does not exist", () => {
    writeFiles(dir, { "a.ts": "new\n" });
    const done = callEntry(ENTRY, ["one", "src/gone.ts"], dir);
    assert.equal(done.status, 3);
    assert.equal(done.stdout, "");
    assert.match(done.stderr, /src\/gone\.ts/);
    assert.equal(git(dir, "log", "--format=%s"), "x\n");
  });

  it("are refused during a merge with the conflict left unresolved in the index", () => {
    git(dir, "checkout", "-q", "-b", "side");
    writeFiles(dir, { "a.ts": "side\n" });
    commitAll(dir);
    git(dir, "checkout", "-q", "main");
    writeFiles(dir, { "a.ts": "main\n" });
    commitAll(dir);
    git(dir, "merge", "side");
    assert.equal(git(dir, "status", "--porcelain"), "UU a.ts\n");
    assert.equal(callEntry(ENTRY, ["merge", "a.ts"], dir).status, 1);
    assert.equal(git(dir, "status", "--porcelain"), "UU a.ts\n");
  });

  it("are refused during a merge, which is committed whole", () => {
    git(dir, "checkout", "-q", "-b", "side");
    writeFiles(dir, { "a.ts": "side\n", "b.ts": "side\n" });
    commitAll(dir);
    git(dir, "checkout", "-q", "main");
    writeFiles(dir, { "a.ts": "main\n" });
    commitAll(dir);
    git(dir, "merge", "side");
    writeFiles(dir, { "a.ts": "both\n" });
    const head = git(dir, "rev-parse", "HEAD");

    const refused = callEntry(ENTRY, ["merge", "a.ts"], dir);
    assert.notEqual(refused.status, 0);
    assert.equal(refused.stdout, "");
    assert.match(refused.stderr, /merge is in progress/);
    assert.equal(git(dir, "rev-parse", "HEAD"), head);
    assert.ok(fs.existsSync(`${dir}/.git/MERGE_HEAD`));

    assert.match(runEntry(ENTRY, ["merge"], dir).join("\n"), /VERIFIED/);
    assert.equal(git(dir, "log", "-1", "--format=%P").trim().split(" ").length, 2);
    assert.equal(git(dir, "show", "HEAD:b.ts"), "side\n");
  });
});
