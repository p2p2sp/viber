/*
 * checks.ts on a real directory: the copy of the checks with their rule files
 * and the way back, and what does not match between the two files of a pair;
 * and, git faked, the way back to HEAD.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import { afterEach, beforeEach, test } from "node:test";
import { changedChecks, checkIdOf, checkIds, isOutdated, isProven, mismatches, outdatedSentences, restoreChecks, restoreNotes, restoreSentences, restoreToHead, rulingsIn, saveChecks, withOutdated } from "../../../viber/scripts/lib/checks.ts";
import { fakeGit } from "../../fake-ports.ts";
import { removeDir, tempDir, writeFiles } from "../../temp-repo.ts";

let dir = "";
beforeEach(() => {
  dir = tempDir();
});
afterEach(() => removeDir(dir));

const readCheck = (name: string): string => fs.readFileSync(`${dir}/.claude/checks/${name}`, "utf-8");

test("only the files of the defs directory are checks, and without it there is none", () => {
  writeFiles(dir, { ".claude/checks/run.test.mts": "", ".claude/checks/findings.md": "" });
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
    `The check no-foo is outdated and was left as it is (R1 orders "foo"). To settle it, run: /viber:rules check "The check no-foo is outdated, correct or remove it: R1 orders 'foo'"`,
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

const RULES = ".claude/rules/viber";
const pairRule = (paths: string[], body = "Never write TODO.\n"): string => `---\npaths:\n${paths.map((glob) => `  - "${glob}"\n`).join("")}---\n${body}`;

test("a restore puts both files of a pair back and leaves every other viber rule", () => {
  writeFiles(dir, { ".claude/checks/defs/changed.mts": "1", [`${RULES}/check-changed.md`]: "1", ".claude/checks/defs/removed.mts": "2", [`${RULES}/check-removed.md`]: "2", [`${RULES}/topic.md`]: "3" });
  saveChecks(dir, `${dir}/copy`);
  for (const path of [".claude/checks/defs/removed.mts", `${RULES}/check-removed.md`]) fs.rmSync(`${dir}/${path}`);
  writeFiles(dir, { ".claude/checks/defs/changed.mts": "x", [`${RULES}/check-changed.md`]: "x", ".claude/checks/defs/added.mts": "x", [`${RULES}/check-added.md`]: "x", [`${RULES}/topic.md`]: "x", [`${RULES}/new.md`]: "x" });

  const undone = ["added", "changed", "removed"];
  assert.deepEqual(restoreChecks(dir, `${dir}/copy`), [...undone.map((id) => `.claude/checks/defs/${id}.mts`), ...undone.map((id) => `${RULES}/check-${id}.md`)]);
  assert.deepEqual(fs.readdirSync(`${dir}/.claude/checks/defs`).sort(), ["changed.mts", "removed.mts"]);
  assert.deepEqual(fs.readdirSync(`${dir}/${RULES}`).sort(), ["check-changed.md", "check-removed.md", "new.md", "topic.md"]);
  for (const [name, content] of [["check-changed", "1"], ["check-removed", "2"], ["topic", "x"], ["new", "x"]]) assert.equal(fs.readFileSync(`${dir}/${RULES}/${name}.md`, "utf-8"), content);
});

test("a restore from a copy made without rule files deletes no rule file", () => {
  writeFiles(dir, { "copy/defs/one.mts": "1", ".claude/checks/defs/one.mts": "x", [`${RULES}/check-one.md`]: "x" });

  assert.deepEqual(restoreChecks(dir, `${dir}/copy`), [".claude/checks/defs/one.mts"]);
});

const GLOBS = ["src/**/*.{ts,tsx}", ".github/*.yml"];
const EXACT = `Never write ${"\u00e9".repeat(69)}`;

for (const [what, rule, expected] of [
  ["no rule file", null, /it has no rule file \.claude\/rules\/viber\/check-no-todo\.md$/],
  ["a glob missing in its paths", pairRule([GLOBS[0]]), /`paths:` of .* differ from its `files`/],
  ["a glob its files lack", pairRule([...GLOBS, "lib/*.ts"]), /`paths:` of .* differ from its `files`/],
  ["no frontmatter", "Never write TODO.\n", /`paths:` of .* differ from its `files`/],
  ["a text of two lines", pairRule(GLOBS, "Never write TODO.\nIt is lost.\n"), /one line of at most 150 bytes/],
  ["no text", pairRule(GLOBS, "\n"), /one line of at most 150 bytes/],
  ["a line of 151 bytes", pairRule(GLOBS, `${EXACT}!\n`), /one line of at most 150 bytes/],
] as Array<[string, string | null, RegExp]>) {
  test(`a check with ${what} does not match its rule file`, () => {
    writeFiles(dir, { ".claude/checks/defs/no-todo.mts": `console.log("loaded");\nexport default { files: ${JSON.stringify(GLOBS)} };\n`, ...(rule === null ? {} : { [`${RULES}/check-no-todo.md`]: rule }) });
    const found = mismatches(dir, ["no-todo"]);
    assert.equal(found.length, 1);
    assert.match(found[0], /^check no-todo fails: /);
    assert.match(found[0], expected);
  });
}

test("a rule file whose check is gone is a mismatch, a pair gone as a whole is none", () => {
  writeFiles(dir, { ".claude/checks/defs/other.mts": "", [`${RULES}/check-left.md`]: pairRule(GLOBS) });

  assert.deepEqual(mismatches(dir, ["left", "gone"]), [`check left fails: its rule file ${RULES}/check-left.md stands without the check`]);
});

test("a pair with the globs of the check and one line of 150 bytes matches", () => {
  assert.equal(Buffer.byteLength(EXACT), 150);
  writeFiles(dir, { ".claude/checks/defs/no-todo.mts": `export default { files: ${JSON.stringify(GLOBS)} };\n`, [`${RULES}/check-no-todo.md`]: pairRule(GLOBS, `${EXACT}\n`) });

  assert.deepEqual(mismatches(dir, ["no-todo"]), []);
});
