/*
 * simple-commit: a FILES value made repo-relative whatever the spelling of the
 * root, and an entry naming a directory covering the paths below it.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { changePaths, leftLines, pathsOf } from "../../../../../viber/skills/simple-implementor/scripts/lib/simple-commit.ts";

describe("pathsOf", () => {
  it("makes an absolute path below the root repo-relative in another drive case, with backslashes or in Git Bash form", () => {
    const files = "c:\\Projects\\app\\package-lock.json, /c/Projects/app/src/a.ts, C:/Projects/app/b.ts, D:/other/c.ts";
    assert.deepEqual(pathsOf("C:/Projects/app", files), ["package-lock.json", "src/a.ts", "b.ts", "D:/other/c.ts"]);
  });

  it("reads a Git Bash form as a plain path against a root with no drive", () => {
    assert.deepEqual(pathsOf("/c/app", "/c/app/a.ts"), ["a.ts"]);
    assert.deepEqual(pathsOf("/home/app", "/c/app/a.ts"), ["/c/app/a.ts"]);
  });
});

describe("project documents", () => {
  const DOC = "PROJECT.SECURITY.md";
  const dirty = ["src/a.ts", DOC, "docs/PROJECT.SECURITY.md"];

  it("are never in the change, though the run names them; a file of that name below the root is", () => {
    assert.deepEqual(changePaths(dirty, [], dirty), ["src/a.ts", "docs/PROJECT.SECURITY.md"]);
  });

  it("stand in a line of their own, whoever wrote them, bar one of before", () => {
    const line = `Left uncommitted, project documents only the user commits: ${DOC}`;
    assert.deepEqual(leftLines([DOC], [], [DOC], []), [line]);
    assert.deepEqual(leftLines([DOC], [], [], []), [line]);
    assert.deepEqual(leftLines([DOC], [DOC], [], []), []);
    assert.deepEqual(leftLines([DOC], [DOC], [DOC], []), [`Left uncommitted, changed before the run too: ${DOC}`]);
  });
});

describe("own paths naming a directory", () => {
  const dirty = ["src/gen/a.ts", "src/gen/b.ts", "src/generated.ts", "ok.ts"];

  it("commits every path below a directory entry, with or without its trailing slash", () => {
    assert.deepEqual(changePaths(dirty, [], ["src/gen/", "ok.ts"]), ["src/gen/a.ts", "src/gen/b.ts", "ok.ts"]);
    assert.deepEqual(changePaths(dirty, [], ["src/gen"]), ["src/gen/a.ts", "src/gen/b.ts"]);
  });

  it("names the paths below a reported directory as the run's in the END lines", () => {
    assert.deepEqual(leftLines(dirty, [], ["src/gen/"], []), [
      "Left uncommitted: src/gen/a.ts, src/gen/b.ts",
      "Left uncommitted, written by no agent of this run: src/generated.ts, ok.ts",
    ]);
  });
});
