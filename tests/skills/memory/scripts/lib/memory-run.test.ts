/*
 * Characterization of the node-or-section pattern of memory-run.ts (on a file
 * name, the root directory excluded), driven through `memory.sh prepare
 * <id> rewrite .`: it refuses every untracked node or section below the root.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import { after, before, describe, it } from "node:test";
import { removeDir, runEntry, tempDir, writeFiles } from "../../../../temp-repo.ts";

// [path, a node or section of the memory skill today]
const TABLE: Array<[string, boolean]> = [
  ["CLAUDE.md", false],
  ["CLAUDE.api.md", false],
  ["CLAUDE.local.md", false],
  ["sub/CLAUDE.md", true],
  ["sub/CLAUDE.api.md", true],
  ["sub/deep/CLAUDE.x.y.md", true],
  ["sub/CLAUDE.local.x.md", true],
  ["sub/CLAUDE.local.md", false],
  ["sub/CLAUDE.md.bak", false],
  ["sub/MYCLAUDE.md", false],
  ["sub/README.md", false],
];

describe("memory-run: the node or section pattern", () => {
  let dir = "";
  let refused: string[] = [];

  before(() => {
    dir = tempDir(true);
    writeFiles(dir, Object.fromEntries(TABLE.map(([path]) => [path, "x\n"])));
    refused = runEntry("viber/skills/memory/scripts/memory.ts", ["prepare", "t1", "rewrite", "."], dir);
  });
  after(() => removeDir(dir));

  it("prints only REFUSED lines, in path order", () => {
    assert.deepEqual(refused, TABLE.filter(([, node]) => node).map(([path]) => `REFUSED: ${path}`).sort());
  });

  for (const [path, expected] of TABLE) {
    it(`${path}: ${expected ? "a node or section" : "not a node or section"}`, () => {
      assert.equal(refused.includes(`REFUSED: ${path}`), expected);
    });
  }
});

describe("memory-run: the specs: and adr: lines of the briefs", () => {
  const ENTRY = "viber/skills/memory/scripts/memory.ts";
  let dir = "";
  after(() => removeDir(dir));

  const briefLines = (name: string): string[] => fs.readFileSync(`${dir}/.temp/viber/r1/memory/${name}`, "utf-8").split("\n");
  const fresh = (files: Record<string, string>): void => {
    if (dir !== "") removeDir(dir);
    dir = tempDir(true);
    writeFiles(dir, files);
  };
  const labelled = (name: string, label: string): string[] => briefLines(name).filter((line) => line.startsWith(`${label}: `));

  it("every target brief names both directories when they exist", () => {
    fresh({ "CLAUDE.md": "x\n", "a/f.txt": "x\n", "docs/specs/s/spec.md": "x\n", "docs/adr/0001.md": "x\n" });
    runEntry(ENTRY, ["prepare", "r1", "update", "a", "."], dir);
    for (const k of [1, 2]) {
      assert.deepEqual(labelled(`brief-${k}.md`, "specs"), [`specs: ${dir}/docs/specs`], `brief-${k}.md`);
      assert.deepEqual(labelled(`brief-${k}.md`, "adr"), [`adr: ${dir}/docs/adr`], `brief-${k}.md`);
    }
  });

  it("a missing directory gets no line", () => {
    fresh({ "CLAUDE.md": "x\n", "a/f.txt": "x\n" });
    runEntry(ENTRY, ["prepare", "r1", "update", "a"], dir);
    assert.deepEqual(labelled("brief-1.md", "specs"), []);
    assert.deepEqual(labelled("brief-1.md", "adr"), []);
  });

  it("specs: follows the specifications directory of .claude/viber.yml", () => {
    fresh({ "CLAUDE.md": "x\n", ".claude/viber.yml": "directories:\n  specifications: archive\n", "docs/archive/s/spec.md": "x\n", "docs/specs/s/spec.md": "x\n" });
    runEntry(ENTRY, ["prepare", "r1", "update"], dir);
    assert.deepEqual(labelled("brief-1.md", "specs"), [`specs: ${dir}/docs/archive`]);
  });

  it("the root brief gets adr: and never specs:", () => {
    fresh({ "a/f.txt": "x\n", "docs/specs/s/spec.md": "x\n", "docs/adr/0001.md": "x\n" });
    runEntry(ENTRY, ["prepare", "r1", "update", "a"], dir);
    assert.deepEqual(labelled("brief-root.md", "adr"), [`adr: ${dir}/docs/adr`]);
    assert.deepEqual(labelled("brief-root.md", "specs"), []);
  });

  it("the root brief gets no adr: line without docs/adr", () => {
    fresh({ "a/f.txt": "x\n" });
    runEntry(ENTRY, ["prepare", "r1", "update", "a"], dir);
    assert.deepEqual(labelled("brief-root.md", "adr"), []);
  });
});
