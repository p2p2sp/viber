/*
 * e2e.sh and e2e.ts in a fresh repository: which missing condition stops the skill.
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { afterEach, describe, it } from "node:test";
import { REPO, removeDir, runEntry, runShell, tempDir, writeFiles } from "../../../temp-repo.ts";

const ENTRY = "viber/skills/e2e/scripts/e2e.ts";
const WRAPPER = "viber/skills/e2e/scripts/e2e.sh";
const KIND = { ".claude/viber.yml": "build:\n  parallel: 2\n  verification:\n    - smoke\n    - e2e\n" };
const OTHER_KIND = { ".claude/viber.yml": "build:\n  verification:\n    - smoke\n" };
const JOB = { ".claude/verification/run.test.mts": "" };

let dir = "";
afterEach(() => removeDir(dir));

describe("the conditions", () => {
  for (const [name, files, ...lines] of [
    ["the kind and the job", { ...KIND, ...JOB }, "READY=yes", "PARALLEL=2"],
    ["another kind only", { ...OTHER_KIND, ...JOB }, "STOP=no-kind"],
    ["no job", KIND, "STOP=no-job"],
    ["no viber.yml and no job", {}, "STOP=no-kind, no-job"],
  ] as const) {
    it(`${name}: ${lines.join(", ")}`, () => {
      dir = tempDir(true);
      writeFiles(dir, files);
      assert.deepEqual(runEntry(ENTRY, [], dir), lines);
    });
  }

  it("reads the repository root from a directory below it", () => {
    dir = tempDir(true);
    writeFiles(dir, { ...KIND, ...JOB, "src/a.ts": "" });
    assert.deepEqual(runEntry(ENTRY, [], `${dir}/src`), ["READY=yes", "PARALLEL=2"]);
  });
});

describe("e2e.sh", () => {
  it("prints what e2e.ts prints and exits 0", () => {
    dir = tempDir(true);
    const done = runShell(WRAPPER, [], dir);
    assert.deepEqual([done.status, done.stdout], [0, "STOP=no-kind, no-job\n"]);
  });

  it("with no node on PATH it exits 0 on an ERROR line", { skip: process.platform === "win32" }, () => {
    dir = tempDir();
    const done = spawnSync("/bin/bash", [`${REPO}/${WRAPPER}`], { cwd: dir, env: { PATH: dir }, encoding: "utf-8" });
    assert.deepEqual([done.status, done.stdout], [0, "ERROR=node is missing on PATH (22.18 or newer)\n"]);
  });
});
