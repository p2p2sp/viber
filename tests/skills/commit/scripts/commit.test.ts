import assert from "node:assert/strict";
import fs from "node:fs";
import { afterEach, beforeEach, describe, it } from "node:test";
import { callEntry, commitAll, git, removeDir, runEntry, setUser, tempDir, writeFiles } from "../../../temp-repo.ts";

import { nodeFs } from "../../../../viber/skills/commit/scripts/lib/adapters/fs.ts";
import { gitCommand } from "../../../../viber/skills/commit/scripts/lib/adapters/git.ts";
import { gitWriteCommand } from "../../../../viber/skills/commit/scripts/lib/adapters/git-write.ts";
import { runCommit } from "../../../../viber/skills/commit/scripts/lib/commit.ts";

const ENTRY = "viber/skills/commit/scripts/commit.ts";
// The adapters run in this process too: from a git hook these would name the developer's repository.
for (const name of ["GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE"]) delete process.env[name];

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

  it("takes a changed, a new, a deleted and a git-removed path and a directory, however it is spelled, and leaves an ignored file out", () => {
    writeFiles(dir, { "c.ts": "c\n", "d.ts": "d\n", "sub/e.ts": "e\n", ".gitignore": "*.log\n" });
    commitAll(dir);
    writeFiles(dir, { "a.ts": "new\n", "n.ts": "n\n", "sub/e.ts": "new\n", "sub/f.ts": "f\n", "x.log": "x\n", "abs.ts": "x\n", "za\u017c\u00f3\u0142\u0107.ts": "x\n", "left.ts": "x\n" });
    fs.rmSync(`${dir}/c.ts`);
    git(dir, "rm", "-q", "d.ts");
    const out = runEntry(ENTRY, ["all kinds", `a.ts n.ts c.ts d.ts sub/ x.log ${dir}/abs.ts za\u017c\u00f3\u0142\u0107.ts`], dir);
    assert.match(out.join("\n"), /VERIFIED/);
    const names = git(dir, "show", "--name-status", "--no-renames", "--format=", "-z", "HEAD").split("\0").filter((part) => part !== "");
    assert.deepEqual(names.filter((_, i) => i % 2 === 1).sort(), ["a.ts", "abs.ts", "c.ts", "d.ts", "n.ts", "sub/e.ts", "sub/f.ts", "za\u017c\u00f3\u0142\u0107.ts"]);
    assert.equal(git(dir, "status", "--porcelain"), "?? left.ts\n");
  });

  it("are staged in as many git calls for thirty paths as for three", () => {
    const calls = (count: number): number => {
      const names = Array.from({ length: count }, (_, i) => `n${count}-${i}.ts`);
      writeFiles(dir, Object.fromEntries(names.map((name) => [name, "x\n"])));
      let made = 0;
      const counted = <T extends object>(port: T): T =>
        new Proxy(port, { get: (target, key) => (...args: unknown[]) => (made++, (Reflect.get(target, key) as (...args: unknown[]) => unknown).apply(target, args)) });
      const done = runCommit([`${count} files`, names.join(" ")], dir, { fs: nodeFs, git: counted(gitCommand), write: counted(gitWriteCommand) });
      assert.match(done.stdout, /VERIFIED/);
      return made;
    };
    assert.equal(calls(30), calls(3));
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
