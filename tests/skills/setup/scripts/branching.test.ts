/*
 * The entry branching.ts of setup, run as a child process in a repository.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { branchingRules } from "../../../../viber/scripts/lib/branching-rules.ts";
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

const FEATURE = ["feature", "develop", "feature/{issue}-{slug}", "develop"];
const BARE = "schema: 1\nbuild:\n  qa: true\n";
const GROUP = "branching:\n  types:\n    feature:\n      base: develop\n      name: feature/{issue}-{slug}\n      target: develop\n";
const file = (dir: string): string => fs.readFileSync(`${dir}/.claude/viber.yml`, "utf-8");
const write = (dir: string, args: string[]) => spawnSync(process.execPath, [`${REPO}/${ENTRY}`, "write", ...args], { cwd: dir, encoding: "utf-8" });

test("a write call appends the group at the end, every earlier line byte-identical, and the reader returns the type", () => {
  const dir = tempDir(true);
  try {
    writeFiles(dir, { ".claude/viber.yml": BARE });
    const done = write(dir, FEATURE);
    assert.equal(done.status, 0);
    assert.equal(file(dir), BARE + GROUP);
    assert.deepEqual(branchingRules(file(dir)).types, [{ type: "feature", base: "develop", name: "feature/{issue}-{slug}", target: "develop" }]);
    assert.match(done.stdout.trim(), /^branching: .*written/);
    assert.equal(done.stdout.trim().split("\n").length, 1);
  } finally {
    removeDir(dir);
  }
});

test("several types are written and read back in the order the call carries them", () => {
  const dir = tempDir(true);
  try {
    writeFiles(dir, { ".claude/viber.yml": BARE });
    write(dir, ["fix", "main", "fix/{slug}", "main", ...FEATURE, "docs", "main", "docs/{slug}", "main"]);
    assert.deepEqual(branchingRules(file(dir)).types.map((t) => t.type), ["fix", "feature", "docs"]);
  } finally {
    removeDir(dir);
  }
});

test("a file with no final newline gets the group on a line of its own and keeps its last line", () => {
  const dir = tempDir(true);
  try {
    writeFiles(dir, { ".claude/viber.yml": "schema: 1\nbuild:\n  qa: true" });
    write(dir, FEATURE);
    assert.equal(file(dir), "schema: 1\nbuild:\n  qa: true\n" + GROUP);
  } finally {
    removeDir(dir);
  }
});

test("a file that already carries the group is left untouched, the line says so and the exit is 0", () => {
  const dir = tempDir(true);
  try {
    writeFiles(dir, { ".claude/viber.yml": YAML });
    const done = write(dir, ["fix", "main", "fix/{slug}", "main"]);
    assert.equal(done.status, 0);
    assert.equal(file(dir), YAML);
    assert.equal(done.stdout.trim(), "branching: present (left untouched)");
  } finally {
    removeDir(dir);
  }
});
