/*
 * checks.ts on a real directory: the copy of the checks and the way back;
 * and, git faked, the way back to HEAD.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import { afterEach, beforeEach, test } from "node:test";
import { changedChecks, checkIdOf, checkIds, isOutdated, isProven, outdatedSentences, restoreChecks, restoreNotes, restoreSentences, restoreToHead, rulingsIn, saveChecks, withOutdated } from "../../../viber/scripts/lib/checks.ts";
import { fakeGit } from "../../fake-ports.ts";
import { removeDir, tempDir, writeFiles } from "../../temp-repo.ts";

let dir = "";
beforeEach(() => {
  dir = tempDir();
});
afterEach(() => removeDir(dir));

const readCheck = (name: string): string => fs.readFileSync(`${dir}/.claude/checks/${name}`, "utf-8");

test("only the files of the defs directory are checks, and without it there is none", () => {
  writeFiles(dir, { ".claude/checks/run.test.mts": "", ".claude/checks/notes.md": "" });
  assert.deepEqual(checkIds(dir), []);

  writeFiles(dir, { ".claude/checks/defs/b.mts": "", ".claude/checks/defs/a.mts": "", ".claude/checks/defs/data.json": "" });
  assert.deepEqual(checkIds(dir), ["a", "b"]);
  assert.equal(checkIdOf(".claude/checks/defs/a.mts"), "a");
  assert.equal(checkIdOf(".claude/checks/run.test.mts"), null);
});

test("a restore undoes a change, a deletion and an addition, and names only those files", () => {
  writeFiles(dir, { ".claude/checks/defs/changed.mts": "1", ".claude/checks/deep/deleted.json": "2", ".claude/checks/defs/same.mts": "3" });
  saveChecks(dir, `${dir}/copy`);
  fs.rmSync(`${dir}/.claude/checks/deep`, { recursive: true });
  writeFiles(dir, { ".claude/checks/defs/changed.mts": "x", ".claude/checks/defs/added.mts": "x" });

  assert.deepEqual(restoreChecks(dir, `${dir}/copy`), [".claude/checks/deep/deleted.json", ".claude/checks/defs/added.mts", ".claude/checks/defs/changed.mts"]);
  assert.equal(readCheck("defs/changed.mts"), "1");
  assert.equal(readCheck("deep/deleted.json"), "2");
  assert.equal(readCheck("defs/same.mts"), "3");
  assert.equal(fs.existsSync(`${dir}/.claude/checks/defs/added.mts`), false);
});

test("a restore puts a directory back where a file was added in its place", () => {
  writeFiles(dir, { ".claude/checks/data/a.json": "1" });
  saveChecks(dir, `${dir}/copy`);
  fs.rmSync(`${dir}/.claude/checks/data`, { recursive: true });
  writeFiles(dir, { ".claude/checks/data": "x" });

  restoreChecks(dir, `${dir}/copy`);
  assert.equal(readCheck("data/a.json"), "1");
});

test("a restore puts back a deleted relative link that points outside the checks", () => {
  writeFiles(dir, { "src/shared.json": "1", ".claude/checks/z.json": "2" });
  fs.symlinkSync("../../src/shared.json", `${dir}/.claude/checks/shared.json`);
  saveChecks(dir, `${dir}/deep/er/copy`);
  fs.rmSync(`${dir}/.claude/checks`, { recursive: true });

  assert.deepEqual(restoreChecks(dir, `${dir}/deep/er/copy`), [".claude/checks/shared.json", ".claude/checks/z.json"]);
  assert.equal(fs.readlinkSync(`${dir}/.claude/checks/shared.json`), "../../src/shared.json");
  assert.equal(readCheck("shared.json"), "1");
  assert.equal(readCheck("z.json"), "2");
});

for (const kind of ["relative", "absolute"]) {
  test(`a save and a restore keep a ${kind} link to a directory and never touch the files behind it`, () => {
    writeFiles(dir, { "src/d/f": "1", ".claude/checks/z.json": "2" });
    const target = kind === "relative" ? "../../src/d" : `${dir}/src/d`;
    const link = `${dir}/.claude/checks/dirlink`;
    fs.symlinkSync(target, link);
    saveChecks(dir, `${dir}/deep/er/copy`);
    assert.equal(fs.readFileSync(`${dir}/src/d/f`, "utf-8"), "1");
    fs.unlinkSync(link);
    fs.symlinkSync(target, `${dir}/.claude/checks/added`);

    assert.deepEqual(restoreChecks(dir, `${dir}/deep/er/copy`), [".claude/checks/added", ".claude/checks/dirlink"]);
    assert.equal(fs.readlinkSync(link), target);
    assert.deepEqual(fs.readdirSync(`${dir}/.claude/checks`).sort(), ["dirlink", "z.json"]);
    assert.equal(fs.readFileSync(`${dir}/src/d/f`, "utf-8"), "1");
  });
}

test("a restore limited to one path leaves the others", () => {
  writeFiles(dir, { ".claude/checks/defs/one.mts": "1", ".claude/checks/defs/two.mts": "2" });
  saveChecks(dir, `${dir}/copy`);
  writeFiles(dir, { ".claude/checks/defs/one.mts": "x", ".claude/checks/defs/two.mts": "x" });

  assert.deepEqual(restoreChecks(dir, `${dir}/copy`, ".claude/checks/defs/one.mts"), [".claude/checks/defs/one.mts"]);
  assert.equal(readCheck("defs/one.mts"), "1");
  assert.equal(readCheck("defs/two.mts"), "x");
});

test("a restore to HEAD leaves the exempt files and those no agent wrote and goes on past one git refuses", () => {
  const git = fakeGit([".claude/checks/defs/a.mts", ".claude/checks/defs/mine.mts", ".claude/checks/defs/users.mts", ".claude/checks/defs/z.mts", ".claude/checks-old/b.mts"]);
  const written = [".claude/checks", ...git.dirtyPaths.filter((path) => !path.endsWith("users.mts"))];
  git.restore = (_root, paths) => !paths.includes(".claude/checks/defs/a.mts");

  assert.deepEqual(restoreToHead(git, "/r", [".claude/checks/defs/mine.mts"], written), { restored: [".claude/checks/defs/z.mts"], refused: [".claude/checks/defs/a.mts"] });
});

test("the summary names each restored file once, and a refused one only while it still differs from HEAD", () => {
  const notes = [
    ...restoreNotes({ restored: [".claude/checks/defs/a.mts"], refused: [".claude/checks/defs/b.mts", ".claude/checks/defs/c.mts"] }),
    "- decision | x | y",
    ...restoreNotes({ restored: [".claude/checks/defs/a.mts", ".claude/checks/defs/b.mts"], refused: [] }),
  ];

  assert.deepEqual(restoreSentences(notes, [".claude/checks/defs/c.mts"]), [
    "Changes of a coder to checks restored to HEAD: .claude/checks/defs/a.mts, .claude/checks/defs/b.mts.",
    "Changes of a coder to checks git could not restore: .claude/checks/defs/c.mts.",
  ]);
  assert.deepEqual(restoreSentences(["- decision | x | y"], []), []);
});

test("a report names its check by id, path or test name; the first one of a check stands and a line lacking a part is none", () => {
  const text = [
    "DECISION | x | y",
    "OUTDATED | no-foo | R1 orders foo",
    "- OUTDATED | `.claude/checks/defs/no-bar.mts` | R2 | allows bar ",
    "OUTDATED | check no-baz in src/a.ts | R3 orders baz",
    "OUTDATED | no-foo | said again",
    "OUTDATED | no-reason |",
    "OUTDATED | <check id> | <reason>",
  ].join("\r\n");

  assert.deepEqual(withOutdated([{ check: "no-baz", reason: "kept" }], text), [
    { check: "no-baz", reason: "kept" },
    { check: "no-foo", reason: "R1 orders foo" },
    { check: "no-bar", reason: "R2 | allows bar" },
  ]);
});

test("a report covers the violations of its own check only, in any file", () => {
  const reported = [{ check: "no-foo", reason: "r" }];
  assert.equal(isOutdated("check no-foo in src/a.ts", reported), true);
  assert.equal(isOutdated("check no-foo-bar in src/a.ts", reported), false);
  assert.equal(isOutdated("no-foo works", reported), false);
});

test("the summary of a report holds the name, the reason and a command whose description holds no inner double quote", () => {
  assert.deepEqual(outdatedSentences([{ check: "no-foo", reason: 'R1 orders "foo"' }]), [
    `The check no-foo is outdated and was left as it is (R1 orders "foo"). To settle it, run: /viber:memory check "The check no-foo is outdated, correct or remove it: R1 orders 'foo'"`,
  ]);
});

test("a copy that is gone changes nothing on a restore", () => {
  writeFiles(dir, { ".claude/checks/defs/one.mts": "1" });

  assert.deepEqual(changedChecks(dir, `${dir}/gone`), []);
  assert.deepEqual(restoreChecks(dir, `${dir}/gone`), []);
  assert.equal(readCheck("defs/one.mts"), "1");
});

test("the rulings of a note: each kind, the last line of a check standing, a line lacking its reason none", () => {
  const note = [
    "ruled: a | corrected | known: 3 | R1 | allows it",
    "- ruled: `b.mts` | removed | first",
    "ruled: b | kept | second",
    "ruled: c | corrected | no count",
    "ruled: d | kept |",
    "ruled: e | refused | x",
    "added: f | known: 0",
  ].join("\n");

  assert.deepEqual([...rulingsIn(note)], [
    ["a", { kind: "corrected", known: 3, reason: "R1 | allows it" }],
    ["b", { kind: "kept", reason: "second" }],
    ["c", { kind: "corrected", reason: "no count" }],
  ]);
});

test("a red run is proven only when it names checks and every one is excused", () => {
  const red = { green: false, output: "Error: check no-foo fails\nwhy: x\ncheck no-bar fails\n" };
  assert.equal(isProven(red, ["no-foo", "no-bar"]), true);
  assert.equal(isProven(red, ["no-foo"]), false);
  assert.equal(isProven({ green: false, output: "SyntaxError" }, ["no-foo"]), false);
});

test("a rule file named after a check is not copied, compared or restored, nor is what a copy of an earlier version kept beside it", () => {
  const RULE = ".claude/rules/viber/check-one.md";
  writeFiles(dir, { ".claude/checks/defs/one.mts": "1", [RULE]: "1" });
  saveChecks(dir, `${dir}/copy`);
  assert.equal(fs.existsSync(`${dir}/copy-rules`), false);
  writeFiles(dir, { "copy-rules/check-one.md": "1", "copy-rules/check-gone.md": "2", ".claude/checks/defs/one.mts": "x", [RULE]: "x" });

  assert.deepEqual(changedChecks(dir, `${dir}/copy`), [".claude/checks/defs/one.mts"]);
  assert.deepEqual(restoreChecks(dir, `${dir}/copy`), [".claude/checks/defs/one.mts"]);
  assert.equal(fs.readFileSync(`${dir}/${RULE}`, "utf-8"), "x");
  assert.equal(fs.existsSync(`${dir}/.claude/rules/viber/check-gone.md`), false);
  assert.equal(checkIdOf(RULE), null);
});
