/*
 * The entry branching.ts of setup, run as a child process in a repository.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { REPO, removeDir, runEntry, tempDir, writeFiles } from "../../../temp-repo.ts";

const ENTRY = "viber/skills/setup/scripts/branching.ts";
const YAML = ["schema: 1", "branching:", "  types:", "    feature:", "      base: develop", "      name: feature/{issue}-{slug}", "      target: develop", ""].join("\n");

test("a repository whose viber.yml carries the group prints the present line and leaves the file byte-identical", () => {
  const dir = tempDir(true);
  try {
    writeFiles(dir, { ".claude/viber.yml": YAML });
    assert.deepEqual(runEntry(ENTRY, [], dir), ["branching: present (left untouched)"]);
    assert.equal(fs.readFileSync(`${dir}/.claude/viber.yml`, "utf-8"), YAML);
  } finally {
    removeDir(dir);
  }
});

test("the entry exits 0 with the group present and with no viber.yml at all", () => {
  const dir = tempDir(true);
  try {
    const exit = () => spawnSync(process.execPath, [`${REPO}/${ENTRY}`], { cwd: dir, encoding: "utf-8" });
    assert.equal(exit().status, 0);
    writeFiles(dir, { ".claude/viber.yml": YAML });
    assert.equal(exit().status, 0);
  } finally {
    removeDir(dir);
  }
});
