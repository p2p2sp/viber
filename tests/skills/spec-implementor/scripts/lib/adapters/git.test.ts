/*
 * The patch of the git adapter, which build-tasks.ts parses, under git settings of the user that change its form.
 */

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { afterEach, beforeEach, describe, it } from "node:test";
import { gitCommand } from "../../../../../../viber/skills/spec-implementor/scripts/lib/adapters/git.ts";
import { lostLines } from "../../../../../../viber/skills/spec-implementor/scripts/lib/build-tasks.ts";
import { commitAll, removeDir, tempDir, writeFiles } from "../../../../../temp-repo.ts";

describe("diff", () => {
  let dir = "";
  beforeEach(() => {
    dir = tempDir(true);
    writeFiles(dir, { "pl.ts": "a: 1,\nb: 2,\n" });
    commitAll(dir);
    writeFiles(dir, { "pl.ts": "b: 2,\n" });
  });
  afterEach(() => removeDir(dir));

  for (const [key, value] of [["color.ui", "always"], ["diff.external", "echo"]]) {
    it(`is a plain patch with ${key}=${value}`, () => {
      spawnSync("git", ["config", key, value], { cwd: dir });
      assert.deepEqual(lostLines(gitCommand.diff(dir, ["pl.ts"])), ["a: 1,"]);
    });
  }
});
