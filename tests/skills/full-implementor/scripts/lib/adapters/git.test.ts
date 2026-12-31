/*
 * The git adapter: the patch and the log, which build-tasks.ts parses, under git settings of the user that change
 * their form, a deletion a command already staged, and the reads a recovery of a run rests on.
 */

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { afterEach, beforeEach, describe, it } from "node:test";
import { gitCommand } from "../../../../../../viber/skills/full-implementor/scripts/lib/adapters/git.ts";
import { lostLines } from "../../../../../../viber/skills/full-implementor/scripts/lib/build-tasks.ts";
import { commitAll, git, removeDir, tempDir, writeFiles } from "../../../../../temp-repo.ts";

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

describe("a deletion already staged", () => {
  let dir = "";
  const git = (...args: string[]): string => spawnSync("git", args, { cwd: dir, encoding: "utf-8" }).stdout;
  beforeEach(() => {
    dir = tempDir(true);
    for (const [key, value] of [["user.name", "t"], ["user.email", "t@t"], ["commit.gpgsign", "false"], ["diff.renames", "true"]]) git("config", key, value);
    writeFiles(dir, { "old.ts": "a: 1,\n", "other.ts": "x\n" });
    commitAll(dir);
  });
  afterEach(() => removeDir(dir));

  it("of git mv is in the patch and in the commit", () => {
    git("mv", "old.ts", "new.ts");
    assert.match(gitCommand.diff(dir, ["old.ts", "new.ts"]), /^rename from old\.ts$/m);
    assert.equal(gitCommand.commit(dir, "move", ["old.ts", "new.ts"]).kind, "done");
    assert.equal(git("ls-tree", "--name-only", "HEAD"), "new.ts\nother.ts\n");
    assert.equal(git("status", "--porcelain"), "");
  });

  it("of a directory moved on disk is in the commit with its new place, though the paths fill more than one command line", () => {
    const paths = Array.from({ length: 400 }, (_, i) => `docs/specs/${"x".repeat(80)}${i}`);
    writeFiles(dir, Object.fromEntries(paths.map((path) => [`${path}/a.md`, path])));
    commitAll(dir);
    const moved = paths.map((path) => path.replace("specs/", "specs/2026/"));
    fs.mkdirSync(`${dir}/docs/specs/2026`);
    for (const [i, path] of paths.entries()) fs.renameSync(`${dir}/${path}`, `${dir}/${moved[i]}`);
    assert.equal(gitCommand.commit(dir, "move", [...paths, ...moved]).kind, "done");
    assert.equal(git("status", "--porcelain"), "");
    assert.equal(git("ls-files", "docs/specs/2026").trim().split("\n").length, 400);
  });

  it("of git rm alone is committed, and what else changed stays out", () => {
    git("rm", "-q", "old.ts");
    writeFiles(dir, { "other.ts": "y\n" });
    const patch = gitCommand.diff(dir, ["old.ts"]);
    assert.deepEqual(lostLines(patch), ["a: 1,"]);
    assert.doesNotMatch(patch, /other\.ts/);
    assert.equal(gitCommand.commit(dir, "drop", ["old.ts"]).kind, "done");
    assert.equal(git("ls-tree", "--name-only", "HEAD"), "other.ts\n");
    assert.equal(git("status", "--porcelain"), " M other.ts\n");
  });

  it("another file the user staged stays staged and out of the commit", () => {
    writeFiles(dir, { "old.ts": "a: 2,\n", "other.ts": "y\n" });
    git("add", "other.ts");
    assert.equal(gitCommand.commit(dir, "named", ["old.ts"]).kind, "done");
    assert.equal(git("show", "--name-only", "--format=", "HEAD"), "old.ts\n");
    assert.equal(git("status", "--porcelain"), "M  other.ts\n");
  });

  it("does not bring in a path nothing holds", () => {
    assert.deepEqual(gitCommand.commit(dir, "none", ["gone.ts"]), { kind: "none" });
  });
});

describe("log", () => {
  let dir = "";
  beforeEach(() => {
    dir = tempDir(true);
    writeFiles(dir, { "a.ts": "1\n" });
    commitAll(dir);
  });
  afterEach(() => removeDir(dir));

  for (const [key, value] of [["log.decorate", "short"], ["color.ui", "always"]]) {
    it(`is \`<short sha> <subject>\` with ${key}=${value}`, () => {
      const base = gitCommand.head(dir) ?? "";
      writeFiles(dir, { "a.ts": "2\n" });
      commitAll(dir);
      spawnSync("git", ["config", key, value], { cwd: dir });
      assert.match(gitCommand.log(dir, base) ?? "", /^[0-9a-f]+ x$/);
    });
  }
});

describe("the state of the work tree", () => {
  let dir = "";
  beforeEach(() => {
    dir = tempDir(true);
    writeFiles(dir, { "a.ts": "a\n", "b.ts": "b\n", "old.ts": "one\ntwo\nthree\n" });
    commitAll(dir);
  });
  afterEach(() => removeDir(dir));
  const text = (path: string): string => fs.readFileSync(`${dir}/${path}`, "utf-8");

  it("restore of no path changes nothing", () => {
    writeFiles(dir, { "a.ts": "mine\n", "new.ts": "new\n" });
    assert.equal(gitCommand.restore(dir, []), true);
    assert.equal(text("a.ts"), "mine\n");
    assert.equal(text("new.ts"), "new\n");
  });

  it("restore takes a named file back to HEAD and removes a named new one, the others stay", () => {
    writeFiles(dir, { "a.ts": "mine\n", "b.ts": "mine\n", "new.ts": "new\n", "kept.ts": "new\n" });
    assert.equal(gitCommand.restore(dir, ["a.ts", "new.ts"]), true);
    assert.equal(text("a.ts"), "a\n");
    assert.equal(fs.existsSync(`${dir}/new.ts`), false);
    assert.equal(text("b.ts"), "mine\n");
    assert.equal(text("kept.ts"), "new\n");
  });

  it("dirty names both paths of a staged rename, each file of a new directory and a non-ASCII name as it is", () => {
    git(dir, "mv", "old.ts", "moved.ts");
    writeFiles(dir, { "sub/x.ts": "x\n", "sub/żółw.ts": "x\n" });
    assert.deepEqual(gitCommand.dirty(dir, ["."]).sort(), ["moved.ts", "old.ts", "sub/x.ts", "sub/żółw.ts"].sort());
    assert.deepEqual(gitCommand.dirty(dir, ["sub/x.ts"]), ["sub/x.ts"]);
    assert.deepEqual(gitCommand.dirty(dir, []), []);
  });

  it("changes gives a rename one line with both paths and the file after it its own", () => {
    const base = gitCommand.head(dir) ?? "";
    git(dir, "config", "diff.renames", "true");
    git(dir, "mv", "old.ts", "moved.ts");
    writeFiles(dir, { "z.ts": "z\n" });
    commitAll(dir);
    assert.equal(gitCommand.changes(dir, base), "R100\told.ts\tmoved.ts\nA\tz.ts");
  });
});

describe("the commits of a run", () => {
  let dir = "";
  beforeEach(() => {
    dir = tempDir(true);
  });
  afterEach(() => removeDir(dir));

  it("on the branch are told from one a reset took off it, listed for a file newest first, each with the text it had", () => {
    const committed = (path: string, text: string): string => {
      writeFiles(dir, { [path]: text });
      commitAll(dir);
      return git(dir, "rev-parse", "HEAD").trim();
    };
    const first = committed("run/state.json", "one\n");
    const second = committed("run/state.json", "two\n");
    const other = committed("a.ts", "a\n");
    const lost = committed("run/state.json", "lost\n");
    git(dir, "reset", "-q", "--hard", other);

    assert.equal(git(dir, "cat-file", "-t", lost), "commit\n");
    assert.deepEqual([first, other, lost].map((sha) => gitCommand.onBranch(dir, sha)), [true, true, false]);
    assert.deepEqual(gitCommand.history(dir, "run/state.json"), [second, first]);
    assert.equal(gitCommand.textAt(dir, first, "run/state.json"), "one\n");
  });
});
