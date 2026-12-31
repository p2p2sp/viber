/*
 * Characterization of the node-or-section pattern of memory-run.ts (on a file
 * name, the root directory excluded), driven through `memory.sh prepare
 * <id> rewrite all`: it refuses every untracked node or section below the root.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import { after, afterEach, before, describe, it } from "node:test";
import { commitAll, removeDir, runEntry, tempDir, writeFiles } from "../../../../temp-repo.ts";

// [path, a node or section of the memory skill today]
// Changed on purpose: no root CLAUDE.md here, an uncommitted one is refused on its own (below).
const TABLE: Array<[string, boolean]> = [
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
    refused = runEntry("viber/skills/memory/scripts/memory.ts", ["prepare", "t1", "rewrite", "all"], dir);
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
  // Changed on purpose: the files are committed, an uncommitted root to write anew is refused.
  const fresh = (files: Record<string, string>): void => {
    if (dir !== "") removeDir(dir);
    dir = tempDir(true);
    writeFiles(dir, files);
    commitAll(dir);
  };
  const labelled = (name: string, label: string): string[] => briefLines(name).filter((line) => line.startsWith(`${label}: `));

  it("every target brief names both directories when they exist", () => {
    fresh({ "CLAUDE.md": "x\n", "a/f.txt": "x\n", "docs/specs/s/spec.md": "x\n", "docs/adr/0001.md": "x\n" });
    runEntry(ENTRY, ["prepare", "r1", "update", "a", "all"], dir);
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
    fresh({ "CLAUDE.md": "x\n", ".claude/viber.yml": "build:\n  specifications: archive\n", "docs/archive/s/spec.md": "x\n", "docs/specs/s/spec.md": "x\n" });
    runEntry(ENTRY, ["prepare", "r1", "update", "all"], dir);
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

describe("memory-run: the root the run writes", () => {
  const ENTRY = "viber/skills/memory/scripts/memory.ts";
  let dir = "";
  after(() => removeDir(dir));

  const work = (): string => `${dir}/.temp/viber/r1/memory`;
  const text = (name: string): string => fs.readFileSync(`${work()}/${name}`, "utf-8");
  const call = (...args: string[]): string[] => runEntry(ENTRY, args, dir);
  const fresh = (files: Record<string, string>, commit = true): void => {
    if (dir !== "") removeDir(dir);
    dir = tempDir(true);
    writeFiles(dir, files);
    if (commit) commitAll(dir);
  };

  it("a missing root: only the ROOT line, root: new in the target brief, no root: rewrite", () => {
    fresh({ "a/f.txt": "x\n" });
    assert.deepEqual(call("prepare", "r1", "update", "a"), [`ROOT: ${work()}/brief-root.md`]);
    assert.ok(text("brief-1.md").includes("\nroot: new\n"));
    assert.ok(!text("brief-root.md").includes("root: rewrite"));
  });

  it("a committed root and all: written anew, with specs: and adr:", () => {
    fresh({ "CLAUDE.md": "x\n", "a/f.txt": "x\n", "docs/specs/s/spec.md": "x\n", "docs/adr/0001.md": "x\n" });
    assert.deepEqual(call("prepare", "r1", "update", "all"), [`ROOT: ${work()}/brief-root.md`]);
    assert.equal(text("brief-root.md"), `mode: root\nrepo: ${dir}\nnote: .temp/viber/r1/memory/note-root.md\nroot: rewrite\nspecs: ${dir}/docs/specs\nadr: ${dir}/docs/adr\n`);
    assert.ok(text("brief-1.md").includes("\ntarget: .\n"));
    assert.ok(text("brief-1.md").includes("\nroot: new\n"));
  });

  // [the words after the mode]
  for (const words of [["."], []]) {
    it(`rewrite ${words.join(" ") || "with no word"}: the root alone, no target brief, every node below stays`, () => {
      fresh({ "CLAUDE.md": "x\n", "a/f.txt": "x\n", "a/CLAUDE.md": "old\n", "a/CLAUDE.api.md": "old\n", "gone/CLAUDE.md": "old\n" });
      assert.deepEqual(call("prepare", "r1", "rewrite", ...words), [`ROOT: ${work()}/brief-root.md`]);
      assert.ok(text("brief-root.md").includes("\nroot: rewrite\n"));
      assert.ok(!fs.existsSync(`${work()}/brief-1.md`));
      for (const path of ["a/CLAUDE.md", "a/CLAUDE.api.md", "gone/CLAUDE.md"]) assert.ok(fs.existsSync(`${dir}/${path}`), path);
      assert.deepEqual(call("root", "r1"), []);
      assert.deepEqual(call("check", "r1"), ["DONE"]);
      assert.deepEqual(call("report", "r1"), []);
    });
  }

  it("rewrite all deletes every committed node below the root", () => {
    fresh({ "CLAUDE.md": "x\n", "a/f.txt": "x\n", "a/CLAUDE.md": "old\n", "a/CLAUDE.api.md": "old\n" });
    call("prepare", "r1", "rewrite", "all");
    assert.ok(fs.existsSync(`${dir}/CLAUDE.md`));
    assert.ok(!fs.existsSync(`${dir}/a/CLAUDE.md`) && !fs.existsSync(`${dir}/a/CLAUDE.api.md`));
  });

  it("a directory named all is ./all", () => {
    fresh({ "CLAUDE.md": "x\n", "all/f.txt": "x\n" });
    assert.deepEqual(call("prepare", "r1", "update", "./all"), [`BRIEF: ${work()}/brief-1.md`]);
    assert.ok(text("brief-1.md").includes("\ntarget: all\n"));
  });

  it("a root alone: a move line no target holds is asked with no directory", () => {
    fresh({ "CLAUDE.md": "# P\n", "a/f.txt": "x\n" });
    call("prepare", "r1", "update", ".");
    writeFiles(dir, { ".temp/viber/r1/memory/note-root.md": "ask: a | one\nmove: a | two\n" });
    assert.deepEqual(call("root", "r1"), ["ASK: 1 | a | one", "ASK: 2 | - | two"]);
    assert.deepEqual(call("answer", "r1", "1=delete", "2=keep"), []);
    assert.equal(fs.readFileSync(`${dir}/CLAUDE.md`, "utf-8"), "# P\n- two\n");
  });

  it("reset .: the root is deleted for the agent, root gives back the pointers of existing documents, nothing asked", () => {
    const old = "# P\n- a trap\n- before a test: read `PROJECT.TESTING.md`.\r\n- before a screen: read `PROJECT.GONE.md`.\n- before a design: read `PROJECT.DESIGN.md`.";
    fresh({ "CLAUDE.md": old, "PROJECT.TESTING.md": "x\n", "PROJECT.DESIGN.md": "x\n", "a/f.txt": "x\n", "a/CLAUDE.md": "old\n", "docs/specs/s/spec.md": "x\n" });
    assert.deepEqual(call("prepare", "r1", "reset", "."), [`ROOT: ${work()}/brief-root.md`]);
    assert.equal(text("brief-root.md"), `mode: root\nrepo: ${dir}\nnote: .temp/viber/r1/memory/note-root.md\n`);
    assert.ok(!fs.existsSync(`${dir}/CLAUDE.md`));
    assert.ok(fs.existsSync(`${dir}/a/CLAUDE.md`));
    writeFiles(dir, { "CLAUDE.md": "# New" });
    assert.deepEqual(call("root", "r1"), []);
    const pointers = "- before a test: read `PROJECT.TESTING.md`.\r\n- before a design: read `PROJECT.DESIGN.md`.\n";
    assert.equal(fs.readFileSync(`${dir}/CLAUDE.md`, "utf-8"), `# New\n${pointers}`);
    assert.deepEqual(call("root", "r1"), []);
    assert.equal(fs.readFileSync(`${dir}/CLAUDE.md`, "utf-8"), `# New\n${pointers}`);
  });

  it("reset of a directory is rewrite: its nodes deleted, mode: rewrite in the brief, the root left alone", () => {
    fresh({ "CLAUDE.md": "x\n", "a/f.txt": "x\n", "a/CLAUDE.md": "old\n", "b/f.txt": "x\n", "b/CLAUDE.md": "old\n" });
    assert.deepEqual(call("prepare", "r1", "reset", "a"), [`BRIEF: ${work()}/brief-1.md`]);
    assert.ok(text("brief-1.md").startsWith("mode: rewrite\n"));
    const left = ["CLAUDE.md", "a/CLAUDE.md", "b/CLAUDE.md"].filter((path) => fs.existsSync(`${dir}/${path}`));
    assert.deepEqual(left, ["CLAUDE.md", "b/CLAUDE.md"]);
  });

  it("reset refuses an uncommitted root and deletes nothing", () => {
    fresh({ "CLAUDE.md": "x\n", "a/f.txt": "x\n" });
    writeFiles(dir, { "CLAUDE.md": "edited\n" });
    assert.deepEqual(call("prepare", "r1", "reset", "."), ["REFUSED: CLAUDE.md"]);
    assert.equal(fs.readFileSync(`${dir}/CLAUDE.md`, "utf-8"), "edited\n");
  });

  it("a committed root and no target .: the root is left alone", () => {
    fresh({ "CLAUDE.md": "x\n", "a/f.txt": "x\n" });
    assert.deepEqual(call("prepare", "r1", "update", "a"), [`BRIEF: ${work()}/brief-1.md`]);
    assert.ok(!text("brief-1.md").includes("root:"));
    assert.ok(!fs.existsSync(`${work()}/brief-root.md`));
  });

  it("an uncommitted root is refused when . is a target, in update too, and only then", () => {
    fresh({ "CLAUDE.md": "x\n", "a/f.txt": "x\n" }, false);
    assert.deepEqual(call("prepare", "r1", "update", "a", "."), ["REFUSED: CLAUDE.md"]);
    assert.ok(!fs.existsSync(work()));
    assert.deepEqual(call("prepare", "r1", "update", "a"), [`BRIEF: ${work()}/brief-1.md`]);
  });

  it("root: move lines go to the deepest target, ask lines are printed; answer applies them", () => {
    fresh({ "CLAUDE.md": "# P\n", "a/b/f.txt": "x\n" });
    call("prepare", "r1", "update", "all", "a");
    writeFiles(dir, {
      ".temp/viber/r1/memory/note-root.md": "file: CLAUDE.md | x\nmove: a/b | one | two\nmove: ./c/ | three\nask: a | four\nask: - | five\nask: . | six\n",
    });
    assert.deepEqual(call("root", "r1"), ["ASK: 1 | a | four", "ASK: 2 | - | five", "ASK: 3 | - | six"]);
    assert.equal(text("moved-2.md"), "move: a/b | one | two\n");
    assert.equal(text("moved-1.md"), "move: c | three\n");
    assert.ok(text("brief-2.md").endsWith("moved: .temp/viber/r1/memory/moved-2.md\n"));
    assert.deepEqual(call("answer", "r1", "1=move", "2=keep"), []);
    assert.deepEqual(call("answer", "r1", "1=move", "2=move", "3=delete"), []);
    assert.deepEqual(call("answer", "r1", "1=move", "2=keep", "3=delete"), [`BRIEF: ${work()}/brief-1.md`, `BRIEF: ${work()}/brief-2.md`]);
    assert.equal(text("moved-2.md"), "move: a/b | one | two\nuser: a | four\n");
    assert.equal(fs.readFileSync(`${dir}/CLAUDE.md`, "utf-8"), "# P\n- five\n");
    assert.equal(text("kept.txt"), "- five\n");
    assert.ok(text("brief-root.md").endsWith("kept: .temp/viber/r1/memory/kept.txt\n"));
    assert.deepEqual(call("answer", "r1", "1=move", "2=keep", "3=delete"), []);
  });

  it("root with no ask line prints the BRIEF lines", () => {
    fresh({ "a/f.txt": "x\n" });
    call("prepare", "r1", "update", "a");
    assert.deepEqual(call("root", "r1"), [`BRIEF: ${work()}/brief-1.md`]);
  });

  it("check: the root over 1000 bytes is sent back once for its own lines, never for the kept ones", () => {
    fresh({ "CLAUDE.md": "x\n", "a/f.txt": "x\n" });
    call("prepare", "r1", "update", ".");
    writeFiles(dir, { "CLAUDE.md": "x".repeat(1010), ".temp/viber/r1/memory/note-root.md": `ask: - | ${"k".repeat(97)}\n` });
    call("root", "r1");
    call("answer", "r1", "1=keep");
    assert.deepEqual(call("check", "r1"), [`BACK: ${work()}/brief-root.md | take off: 11 bytes from CLAUDE.md`]);
    writeFiles(dir, { "CLAUDE.md": `${"x".repeat(990)}\n- ${"k".repeat(97)}\n` });
    fs.rmSync(`${work()}/sent.txt`);
    assert.deepEqual(call("check", "r1"), ["DONE"]);
    assert.deepEqual(call("report", "r1"), ["## Over budget", "OVER: CLAUDE.md 91 bytes"]);
  });

  it("check: the lines pointing to a PROJECT document count toward no budget of the root", () => {
    fresh({ "CLAUDE.md": "x\n", "a/f.txt": "x\n" });
    call("prepare", "r1", "update", ".");
    const pointers = "- before writing a test: read `PROJECT.TESTING.md`.\r\n- vor jeder Änderung: read `PROJECT.DESIGN.md`.\n";
    writeFiles(dir, { "CLAUDE.md": `${"x".repeat(999)}\n${pointers}` });
    assert.deepEqual(call("check", "r1"), ["DONE"]);
    writeFiles(dir, { "CLAUDE.md": `${"x".repeat(1004)}\n${pointers}` });
    assert.deepEqual(call("check", "r1"), [`BACK: ${work()}/brief-root.md | take off: 5 bytes from CLAUDE.md`]);
  });
});

describe("memory-run: a target over the work of one agent is split", () => {
  const ENTRY = "viber/skills/memory/scripts/memory.ts";
  let dir = "";
  after(() => removeDir(dir));

  const many = (prefix: string, n: number): Record<string, string> =>
    Object.fromEntries(Array.from({ length: n }, (_, i) => [`${prefix}/f${i}.txt`, "x\n"]));
  const targets = (): string[] => {
    const work = `${dir}/.temp/viber/r1/memory`;
    return fs.readdirSync(work).filter((name) => /^brief-\d+\.md$/.test(name)).sort((a, b) => Number(a.slice(6, -3)) - Number(b.slice(6, -3)))
      .map((name) => fs.readFileSync(`${work}/${name}`, "utf-8").split("\n").filter((line) => /^(target|other): /.test(line)).join(" "));
  };

  before(() => {
    dir = tempDir(true);
    writeFiles(dir, { "CLAUDE.md": "x\n", ...many("big/a", 200), ...many("big/b", 100), ...many("big/c", 10), "big/x.txt": "x\n", "huge/d/one.txt": "x".repeat(1_100_000), "huge/e.txt": "x\n" });
    commitAll(dir);
  });

  it("the heaviest subdirectory is carved off until the rest fits, named after its parent and as its other:", () => {
    runEntry(ENTRY, ["prepare", "r1", "update", "big"], dir);
    assert.deepEqual(targets(), ["target: big other: big/a", "target: big/a"]);
  });

  it("a target the user named nested in another counts no more for it", () => {
    runEntry(ENTRY, ["prepare", "r1", "update", "big", "big/b"], dir);
    assert.deepEqual(targets(), ["target: big other: big/b", "target: big/b"]);
  });

  it("bytes split as files do; a directory with no subdirectory left stays one target", () => {
    runEntry(ENTRY, ["prepare", "r1", "update", "huge"], dir);
    assert.deepEqual(targets(), ["target: huge other: huge/d", "target: huge/d"]);
  });
});

describe("memory-run: the nodes a run deletes and measures", () => {
  const ENTRY = "viber/skills/memory/scripts/memory.ts";
  let dir = "";
  afterEach(() => removeDir(dir));

  const work = (): string => `${dir}/.temp/viber/r1/memory`;
  const call = (...args: string[]): string[] => runEntry(ENTRY, args, dir);
  const fresh = (files: Record<string, string>): void => {
    dir = tempDir(true);
    writeFiles(dir, { "CLAUDE.md": "x\n", ...files });
    commitAll(dir);
  };

  it("an orphan node outside the targets stays", () => {
    fresh({ "a/f.txt": "x\n", "a/gone/CLAUDE.md": "old\n", "gone/CLAUDE.md": "old\n" });
    call("prepare", "r1", "update", "a");
    assert.equal(fs.existsSync(`${dir}/gone/CLAUDE.md`), true);
    assert.deepEqual(call("report", "r1"), ["## Orphan nodes", "deleted: a/gone/CLAUDE.md"]);
  });

  it("update deletes a committed orphan node and keeps an uncommitted one, naming both", () => {
    fresh({ "a/f.txt": "x\n", "gone/CLAUDE.md": "old\n", "mine/CLAUDE.md": "old\n" });
    writeFiles(dir, { "mine/CLAUDE.md": "edited\n" });
    call("prepare", "r1", "update", "all");
    assert.equal(fs.existsSync(`${dir}/gone/CLAUDE.md`), false);
    assert.equal(fs.readFileSync(`${dir}/mine/CLAUDE.md`, "utf-8"), "edited\n");
    assert.deepEqual(call("report", "r1"), ["## Orphan nodes", "deleted: gone/CLAUDE.md", "kept, uncommitted: mine/CLAUDE.md"]);
  });

  it("rewrite deletes the committed nodes of its target, a node outside it and the root stay", () => {
    fresh({ "a/f.txt": "x\n", "a/CLAUDE.md": "old\n", "a/sub/f.txt": "x\n", "a/sub/CLAUDE.md": "old\n", "b/f.txt": "x\n", "b/CLAUDE.md": "old\n" });
    call("prepare", "r1", "rewrite", "a");
    const left = ["CLAUDE.md", "a/CLAUDE.md", "a/sub/CLAUDE.md", "b/CLAUDE.md"].filter((path) => fs.existsSync(`${dir}/${path}`));
    assert.deepEqual(left, ["CLAUDE.md", "b/CLAUDE.md"]);
  });

  // [what, the size of each node, the line check prints after its BACK brief]
  for (const [what, sizes, expected] of [
    ["a node over its limit", { "a/CLAUDE.md": 3001 }, "take off: 1 bytes from a/CLAUDE.md"],
    ["a chain over its limit", { "CLAUDE.md": 3000, "a/CLAUDE.md": 3000, "a/b/CLAUDE.md": 2001 }, "take off: 1 bytes from a/b/CLAUDE.md"],
    ["a node and a chain at their limits", { "CLAUDE.md": 3000, "a/CLAUDE.md": 3000, "a/b/CLAUDE.md": 2000 }, null],
  ] as Array<[string, Record<string, number>, string | null]>) {
    it(`check: ${what} ${expected === null ? "passes" : "is sent back"}`, () => {
      fresh({ "a/f.txt": "x\n", "a/b/f.txt": "x\n" });
      call("prepare", "r1", "update", "a");
      writeFiles(dir, Object.fromEntries(Object.entries(sizes).map(([path, bytes]) => [path, "x".repeat(bytes)])));
      assert.deepEqual(call("check", "r1"), [expected === null ? "DONE" : `BACK: ${work()}/brief-1.md | ${expected}`]);
    });
  }

  it("the note of the root agent is read with bullets, indents and CRLF", () => {
    fresh({ "src/api/f.txt": "x\n" });
    call("prepare", "r1", "update", "all", "src/api");
    writeFiles(dir, { ".temp/viber/r1/memory/note-root.md": "- move: src/api | Handlers never throw\r\n  * ask: - | Prefer small modules\r\n- missing: the test command\r\n" });
    assert.deepEqual(call("root", "r1"), ["ASK: 1 | - | Prefer small modules"]);
    assert.equal(fs.readFileSync(`${work()}/moved-2.md`, "utf-8"), "move: src/api | Handlers never throw\n");
    assert.deepEqual(call("report", "r1"), ["## Missing in CLAUDE.md", "missing: the test command"]);
  });
});
