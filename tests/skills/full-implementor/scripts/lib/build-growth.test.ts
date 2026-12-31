/*
 * Characterization of which paths the build measures: the memory-file pattern
 * of memoryPaths (on a repo-relative path), the `before` filter of
 * memoryPaths and rulesPaths, the record filter of writerPaths and the files
 * overLines names.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { memoryPaths, overLines, rulesPaths, writerPaths } from "../../../../../viber/skills/full-implementor/scripts/lib/build-growth.ts";
import { fakeCtx, fakeFs, fakeGit, NAME, OWNED, ROOT } from "../../../../fake-ports.ts";

// [path, a memory file of the build]
const TABLE: Array<[string, boolean]> = [
  ["CLAUDE.md", false],
  ["CLAUDE.api.md", false],
  ["CLAUDE.local.md", false],
  ["src/CLAUDE.md", true],
  ["src/CLAUDE.api.md", true],
  ["a/b/CLAUDE.x.y.md", true],
  ["src/CLAUDE.local.x.md", true],
  // Changed on purpose: <dir>/CLAUDE.local.md is the user's, not a memory file.
  ["src/CLAUDE.local.md", false],
  ["src/CLAUDE.md.bak", false],
  ["src/MYCLAUDE.md", false],
  ["src/README.md", false],
];

describe("memoryPaths: the memory file pattern", () => {
  for (const [path, expected] of TABLE) {
    it(`${path}: ${expected ? "a memory file" : "not a memory file"}`, () => {
      const ctx = fakeCtx({ git: fakeGit([path]) });
      assert.deepEqual(memoryPaths(ctx), expected ? [path] : []);
    });
  }
});

describe("the before filter", () => {
  it("memoryPaths leaves out a path of before", () => {
    const ctx = fakeCtx({ git: fakeGit(["src/CLAUDE.md", "lib/CLAUDE.md"]), before: ["src/CLAUDE.md"] });
    assert.deepEqual(memoryPaths(ctx), ["lib/CLAUDE.md"]);
  });

  it("rulesPaths leaves out a path of before and every path outside .claude/rules/viber/", () => {
    const ctx = fakeCtx({ git: fakeGit([".claude/rules/viber/a.md", ".claude/rules/viber/b.md", ".claude/rules/other.md"]), before: [".claude/rules/viber/b.md"] });
    assert.deepEqual(rulesPaths(ctx), [".claude/rules/viber/a.md"]);
  });

  it("a state without before has no user files", () => {
    const ctx = fakeCtx({ git: fakeGit(["src/CLAUDE.md", ".claude/rules/viber/a.md"]) });
    assert.equal(ctx.state.before, undefined);
    assert.deepEqual(memoryPaths(ctx), ["src/CLAUDE.md"]);
    assert.deepEqual(rulesPaths(ctx), [".claude/rules/viber/a.md"]);
  });
});

describe("overLines: the memory files past 3000 bytes above the changed paths", () => {
  const big = "a".repeat(3010);
  const at = (files: Record<string, string>) => fakeFs(Object.fromEntries(Object.entries(files).map(([path, text]) => [`${ROOT}/${path}`, text])));

  it("names a node above a changed path and a section that node names, by its excess", () => {
    const fs = at({ "a/CLAUDE.md": "- `CLAUDE.api.md`: before the API.\n", "a/CLAUDE.api.md": big, "a/b/CLAUDE.md": big });
    assert.deepEqual(overLines(fakeCtx({ fs }), ["a/b/c/x.ts"]), ["over: 10 bytes in a/CLAUDE.api.md", "over: 10 bytes in a/b/CLAUDE.md"]);
  });

  it("leaves out the root, a node beside the path, CLAUDE.local.md, a file of 3000 bytes and one of before", () => {
    const fs = at({ "CLAUDE.md": big, "z/CLAUDE.md": big, "a/CLAUDE.md": "`CLAUDE.local.md`", "a/CLAUDE.local.md": big, "b/CLAUDE.md": "a".repeat(3000), "c/CLAUDE.md": big });
    assert.deepEqual(overLines(fakeCtx({ fs, before: ["c/CLAUDE.md"] }), ["x.ts", "a/x.ts", "b/x.ts", "c/x.ts"]), []);
  });
});

describe("writerPaths: the files a writer's step takes (R14)", () => {
  const kept = `${ROOT}/.temp/viber/${NAME}/record.json`;
  const record = `${ROOT}/.temp/viber/records/s1`;
  const line = (path: string): string => `${ROOT}/${path}\n`;
  const V = ".claude/rules/viber";

  /** A record holding `early` when the step was entered and `late` after it; `withRecord` false leaves record.json out. */
  function recorded(early: string[], late: string[], dirty: string[], before?: string[], withRecord = true) {
    const fs = fakeFs(withRecord ? { [kept]: JSON.stringify({ record: "s1", marks: { writers: early.length } }), [record]: OWNED + [...early, ...late].map(line).join("") } : {});
    return fakeCtx({ fs, git: fakeGit(dirty), before });
  }

  it("R14.1: a memory file recorded since the entry or named by FILES: is taken, one recorded before the entry or by neither is not", () => {
    const ctx = recorded(["b/CLAUDE.md"], ["a/CLAUDE.md"], ["a/CLAUDE.md", "b/CLAUDE.md", "c/CLAUDE.md", "d/CLAUDE.md"]);
    assert.deepEqual(writerPaths(ctx, "memory", ["c/CLAUDE.md"]), ["a/CLAUDE.md", "c/CLAUDE.md"]);
  });

  it("R14.1: a path under .claude/rules/viber/ follows the same rule, one outside it is never taken", () => {
    const ctx = recorded([`${V}/early.md`], [`${V}/late.md`, ".claude/rules/other.md"], [`${V}/early.md`, `${V}/late.md`, `${V}/named.md`, `${V}/user.md`, ".claude/rules/other.md"]);
    assert.deepEqual(writerPaths(ctx, "rules", [`${V}/named.md`]), [`${V}/late.md`, `${V}/named.md`]);
  });

  it("R14.1: a file that is not a memory file is never taken, though recorded and named", () => {
    const ctx = recorded([], ["README.md", "src/CLAUDE.local.md"], ["README.md", "src/CLAUDE.local.md"]);
    assert.deepEqual(writerPaths(ctx, "memory", ["README.md", "src/CLAUDE.local.md"]), []);
  });

  it("R14.4: qa.md of the run directory follows the same rule, no other file of it is taken", () => {
    const dir = "docs/specs/run1/P1";
    const late = recorded([], [`${dir}/qa.md`, `${dir}/spec.md`], [`${dir}/qa.md`, `${dir}/spec.md`]);
    assert.deepEqual(writerPaths(late, "qa", [`${dir}/spec.md`]), [`${dir}/qa.md`]);
    const early = recorded([`${dir}/qa.md`], [], [`${dir}/qa.md`, `${dir}/spec.md`]);
    assert.deepEqual(writerPaths(early, "qa", [`${dir}/spec.md`]), []);
    assert.deepEqual(writerPaths(early, "qa", [`${dir}/qa.md`]), [`${dir}/qa.md`]);
  });

  it("DoD.5: a file of before is taken whatever the record and FILES: say", () => {
    const ctx = recorded([], ["src/CLAUDE.md", "lib/CLAUDE.md"], ["src/CLAUDE.md", "lib/CLAUDE.md"], ["src/CLAUDE.md"]);
    assert.deepEqual(writerPaths(ctx, "memory", ["src/CLAUDE.md"]), ["lib/CLAUDE.md"]);
  });

  it("DoD.6 (R7): with no readable record.json only the files FILES: named count", () => {
    const ctx = recorded([], [], ["a/CLAUDE.md", "b/CLAUDE.md"], undefined, false);
    assert.deepEqual(writerPaths(ctx, "memory", ["b/CLAUDE.md"]), ["b/CLAUDE.md"]);
    assert.deepEqual(writerPaths(ctx, "memory", []), []);
  });

  it("DoD.6: a record never marked at the entry of the step records nothing since", () => {
    const fs = fakeFs({ [kept]: JSON.stringify({ record: "s1" }), [record]: OWNED + line("a/CLAUDE.md") });
    const ctx = fakeCtx({ fs, git: fakeGit(["a/CLAUDE.md"]) });
    assert.deepEqual(writerPaths(ctx, "memory", []), []);
  });
});
