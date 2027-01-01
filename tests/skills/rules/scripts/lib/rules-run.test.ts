/*
 * The checks of the rules skill, in the mode `check` and in `update` and
 * `rewrite`, driven through rules.ts in a repository holding the runner of
 * setup; the test writes what the agents would.
 */

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { afterEach, beforeEach, test } from "node:test";
import { commitAll, REPO, removeDir, runEntry, tempDir, writeFiles } from "../../../../temp-repo.ts";

const RUNNER = ".claude/checks/run.test.mts";
const TEMPLATE = fs.readFileSync(`${REPO}/viber/skills/setup/templates/run.test.mts`, "utf-8");
const WORK = ".temp/viber/r1/rules";
const OLD = ".claude/checks/defs/old.mts";
const NEW = ".claude/checks/defs/new.mts";

const CHECK_RULE = ".claude/rules/viber/check-old.md";
const checkRule = (paths: string, line = "Never write OLD."): string => `---\npaths:\n  - "${paths}"\n---\n${line}\n`;
const NEW_RULE = ".claude/rules/viber/check-new.md";
const PAIR = checkRule("src/*.ts");

/** A check of src/ that catches each file holding the word. */
const checkOf = (word: string, known = "{}"): string => `export default {
  why: "it breaks the build",
  files: ["src/*.ts"],
  bad: [{ path: "src/bad.ts", text: "${word}" }],
  good: [{ path: "src/good.ts", text: "fine" }],
  known: ${known},
  check: (file) => file.text.includes("${word}") ? [{ line: 1, message: "no ${word}" }] : [],
};
`;

let dir = "";
beforeEach(() => {
  dir = tempDir(true);
  writeFiles(dir, { ".gitignore": ".temp/\n", [RUNNER]: TEMPLATE, [OLD]: checkOf("OLD"), [CHECK_RULE]: PAIR, "src/a.ts": "TODO\n" });
  commitAll(dir);
});
afterEach(() => removeDir(dir));

const rules = (...args: string[]): string[] => runEntry("viber/skills/rules/scripts/rules.ts", args, dir);
const note = (...lines: string[]): void => writeFiles(dir, { [`${WORK}/check-note.md`]: `${lines.join("\n")}\n` });
const text = (path: string): string => fs.readFileSync(`${dir}/${path}`, "utf-8");
const status = (): string[] => spawnSync("git", ["status", "--porcelain", "-uall"], { cwd: dir, encoding: "utf-8" }).stdout.split("\n").filter((line) => line !== "");

test("without the runner a request names /viber:setup, prints no brief and writes nothing", () => {
  fs.rmSync(`${dir}/${RUNNER}`);
  const out = rules("request", "r1");
  assert.equal(out.length, 1);
  assert.match(out[0], /^REFUSED: .*\/viber:setup/);
  assert.equal(fs.existsSync(`${dir}/.temp`), false);
});

test("a request briefs the check-writer although build.checks is false", () => {
  writeFiles(dir, { ".claude/viber.yml": "build:\n  checks: false\n" });
  assert.deepEqual(rules("request", "r1"), [`BRIEF: ${dir}/${WORK}/check-brief.md`, `PROMPTS: ${dir}/${WORK}/check-prompts.md`]);
  assert.ok(text(`${WORK}/check-brief.md`).includes(`note: ${dir}/${WORK}/check-note.md\n`));
});

for (const [what, change, expected, line] of [
  ["added", () => writeFiles(dir, { [NEW]: checkOf("TODO", `{ "src/a.ts": 1 }`), [NEW_RULE]: PAIR }), [`?? ${NEW}`, `?? ${NEW_RULE}`], "added: new | known: 1"],
  ["corrected", () => writeFiles(dir, { [OLD]: checkOf("OLDER"), [CHECK_RULE]: checkRule("src/*.ts", "Never write OLDER.") }), [` M ${OLD}`, ` M ${CHECK_RULE}`], "corrected: old | known: 0"],
  ["removed", () => { for (const path of [OLD, CHECK_RULE]) fs.rmSync(`${dir}/${path}`); }, [` D ${OLD}`, ` D ${CHECK_RULE}`], "removed: old - the user asked"],
] as Array<[string, () => void, string[], string]>) {
  test(`a check ${what} together with its rule file on a green runner stays in the work tree, unstaged, and is reported`, () => {
    rules("request", "r1");
    change();
    note(line);
    assert.deepEqual(rules("prove", "r1"), ["DONE"]);
    assert.deepEqual(status(), expected);
    assert.deepEqual(rules("report", "r1"), ["# Rules report", "## Checks", `- ${line}`]);
  });
}

test("a first red run sends the writer back with the runner's output, and a green one after it keeps the check", () => {
  rules("request", "r1");
  writeFiles(dir, { [NEW]: checkOf("TODO") });
  assert.deepEqual(rules("prove", "r1"), [`BACK: ${dir}/${WORK}/check-brief.md | red: ${dir}/${WORK}/checks-1.log | prompts: ${dir}/${WORK}/check-prompts.md`]);
  assert.match(text(`${WORK}/checks-1.log`), /check new fails[^]*src\/a\.ts:1 no TODO/);
  assert.equal(text(NEW), checkOf("TODO"));

  writeFiles(dir, { [NEW]: checkOf("TODO", `{ "src/a.ts": 1 }`), [NEW_RULE]: PAIR });
  assert.deepEqual(rules("prove", "r1"), ["DONE"]);
  assert.deepEqual(status(), [`?? ${NEW}`, `?? ${NEW_RULE}`]);
});

test("a second red run restores the checks as they were before the writer, uncommitted changes included, and the report says so", () => {
  const mine = `// mine\n${checkOf("OLD")}`;
  const draft = ".claude/checks/defs/draft.mts";
  writeFiles(dir, { [OLD]: mine, [draft]: checkOf("DRAFT") });
  rules("request", "r1");
  fs.rmSync(`${dir}/${draft}`);
  writeFiles(dir, { [OLD]: checkOf("OLDER"), [NEW]: checkOf("TODO") });
  note("added: new | known: 0", "refused: a style problem - only style");
  rules("prove", "r1");
  assert.deepEqual(rules("prove", "r1"), ["DONE"]);

  assert.equal(text(OLD), mine);
  assert.equal(text(draft), checkOf("DRAFT"));
  assert.equal(fs.existsSync(`${dir}/${NEW}`), false);
  const report = rules("report", "r1");
  assert.ok(report.includes("## Restored checks"));
  for (const line of ["- failed: new", `- put back: ${draft}`, `- put back: ${NEW}`, `- put back: ${OLD}`, "- a style problem - only style"]) assert.ok(report.includes(line), line);
  assert.ok(!report.some((line) => line.includes("added:")));
});

test("a runner the writer changed is put back before it judges", () => {
  rules("request", "r1");
  writeFiles(dir, { [RUNNER]: "", [NEW]: checkOf("TODO") });
  assert.match(rules("prove", "r1")[0], /^BACK: /);
  assert.equal(text(RUNNER), TEMPLATE);
});

test("the report gives the reason of a refusal and the linter rule to enable", () => {
  rules("request", "r1");
  note("- refused: long names - only style", "- linter: no-console - console calls");
  rules("prove", "r1");
  assert.deepEqual(rules("report", "r1"), ["# Rules report", "## Refused checks", "- long names - only style", "## Linter rules to enable", "- no-console - console calls"]);
});

test("check <id> still judges the rules of update", () => {
  assert.deepEqual(rules("prepare", "r1", "update"), [`BRIEF: ${dir}/${WORK}/brief-1.md`]);
  writeFiles(dir, { ".claude/rules/viber/a.md": "no paths\n" });
  assert.deepEqual(rules("check", "r1"), [`BACK: ${dir}/${WORK}/brief-1.md | no paths: .claude/rules/viber/a.md`]);
  assert.deepEqual(rules("check", "r1"), ["DONE"]);
  assert.ok(rules("report", "r1").includes("- no paths: .claude/rules/viber/a.md"));
});

const RULE = ".claude/rules/viber/a.md";
const LINES = ["Never write TODO in src.", "Never log a secret, and rotate it monthly.", "No console calls.", "Ask before a migration."];
const ruleText = (lines: string[]): string => `---\npaths:\n  - "src/**"\n---\n${lines.map((line) => `- ${line}\n`).join("")}`;
const editorNote = (...lines: string[]): void => writeFiles(dir, { [`${WORK}/note-1.md`]: `${lines.join("\n")}\n` });

/** prepare, and an editor that leaves every rule in its file, the first three checkable. */
function edited(mode: string): void {
  writeFiles(dir, { [RULE]: ruleText(LINES) });
  commitAll(dir);
  rules("prepare", "r1", mode);
  writeFiles(dir, { [RULE]: ruleText(LINES) });
  editorNote(`file: ${RULE} | src/a.ts`, ...LINES.slice(0, 3).map((line) => `checkable: ${RULE} | ${line}`), `text: ${RULE} | ${LINES[3]} - it is about what a person does`);
}

for (const mode of ["update", "rewrite"]) {
  test(`${mode} hands the checkable rules to one check-writer, and only a rule whose check stands is cut`, () => {
    edited(mode);
    assert.ok(text(`${WORK}/brief-1.md`).includes("\nchecks: on\n"));
    assert.deepEqual(rules("turn", "r1"), [`BRIEF: ${dir}/${WORK}/check-brief.md`, `PROMPTS: ${dir}/${WORK}/check-prompts.md`]);
    const candidates = text(`${WORK}/check-brief.md`).split("\n").filter((line) => line.startsWith("candidate:"));
    assert.deepEqual(candidates, LINES.slice(0, 3).map((line, i) => `candidate: ${i + 1} | ${dir}/${RULE} | ${line}`));

    writeFiles(dir, { [NEW]: checkOf("TODO", `{ "src/a.ts": 1 }`), [NEW_RULE]: PAIR });
    note("added: new | known: 1", "covers: 1 | new | all", "refused: 2 - guesses intent", "linter: 3 - no-console - console calls");
    assert.deepEqual(rules("prove", "r1"), [`CUT: ${dir}/${WORK}/brief-1.md | cut: ${dir}/${WORK}/cut-1.md`, "DONE"]);
    assert.equal(text(`${WORK}/cut-1.md`), `rule: ${dir}/${RULE} | ${LINES[0]}\ncheck: new\ncovered: all\n`);
    assert.deepEqual(rules("report", "r1"), [
      "# Rules report",
      "## Checks",
      "- added: new | known: 1",
      "## Refused checks",
      `- ${RULE} | ${LINES[1]} - guesses intent`,
      "## Linter rules to enable",
      `- ${RULE} | ${LINES[2]} - no-console - console calls`,
      "## Rules kept as text",
      `- ${RULE} | ${LINES[3]} - it is about what a person does`,
    ]);
  });

  test(`${mode} cuts no rule when the runner stays red after the correction`, () => {
    edited(mode);
    rules("turn", "r1");
    writeFiles(dir, { [NEW]: checkOf("TODO") });
    note("added: new | known: 0", "covers: 1 | new | all");
    assert.deepEqual(rules("prove", "r1"), [`BACK: ${dir}/${WORK}/check-brief.md | red: ${dir}/${WORK}/checks-1.log | prompts: ${dir}/${WORK}/check-prompts.md`]);
    assert.deepEqual(rules("prove", "r1"), ["DONE"]);
    assert.equal(fs.existsSync(`${dir}/${NEW}`), false);
    assert.equal(text(RULE), ruleText(LINES));
    assert.ok(rules("report", "r1").some((line) => line.startsWith(`- ${RULE} | ${LINES[0]} - its check was put back`)));
  });

  test(`${mode} hands the checkable rules to the check-writer although build.checks is false`, () => {
    writeFiles(dir, { ".claude/viber.yml": "build:\n  checks: false\n" });
    edited(mode);
    assert.ok(text(`${WORK}/brief-1.md`).includes("\nchecks: on\n"));
    assert.deepEqual(rules("turn", "r1"), [`BRIEF: ${dir}/${WORK}/check-brief.md`, `PROMPTS: ${dir}/${WORK}/check-prompts.md`]);
    const candidates = text(`${WORK}/check-brief.md`).split("\n").filter((line) => line.startsWith("candidate:"));
    assert.deepEqual(candidates, LINES.slice(0, 3).map((line, i) => `candidate: ${i + 1} | ${dir}/${RULE} | ${line}`));
  });

  test(`${mode} with no runner sends no check-writer and only proposes checks`, () => {
    fs.rmSync(`${dir}/${RUNNER}`);
    rules("prepare", "r1", mode);
    assert.equal(text(`${WORK}/brief-1.md`), `mode: ${mode}\ntarget: ${dir}\nrule limit: 2000 bytes\nroom: 20000 bytes\nnote: ${dir}/${WORK}/note-1.md\n`);
    editorNote("check: no-console", `checkable: ${RULE} | x`);
    assert.deepEqual(rules("turn", "r1"), ["DONE"]);
    assert.deepEqual(rules("report", "r1"), ["# Rules report", "## Proposed checks", "- no-console"]);
  });
}

test("a part the check covers reaches the cut as that part, and a check that is not there cuts nothing", () => {
  edited("update");
  rules("turn", "r1");
  writeFiles(dir, { [NEW]: checkOf("SECRET"), [NEW_RULE]: PAIR });
  note("added: new | known: 0", "covers: 2 | new | never log a secret", "covers: 3 | gone | all");
  rules("prove", "r1");
  assert.equal(text(`${WORK}/cut-1.md`), `rule: ${dir}/${RULE} | ${LINES[1]}\ncheck: new\ncovered: never log a secret\n`);
  assert.ok(rules("report", "r1").includes(`- ${RULE} | ${LINES[2]} - the check-writer left no check and no reason`));
});

test("a rule the editor gives to a linter rule is no candidate, and the report names that linter rule", () => {
  edited("update");
  editorNote(`file: ${RULE} | src/a.ts`, `checkable: ${RULE} | ${LINES[0]}`, `linter: no-console - ${RULE} | ${LINES[2]}`);
  rules("turn", "r1");
  assert.deepEqual(text(`${WORK}/check-brief.md`).split("\n").filter((line) => line.startsWith("candidate:")), [`candidate: 1 | ${dir}/${RULE} | ${LINES[0]}`]);
  note("refused: 1 - guesses intent");
  rules("prove", "r1");
  assert.deepEqual(rules("report", "r1"), ["# Rules report", "## Refused checks", `- ${RULE} | ${LINES[0]} - guesses intent`, "## Linter rules to enable", `- no-console - ${RULE} | ${LINES[2]}`]);
});

test("a second turn keeps the first copy of the checks", () => {
  edited("update");
  rules("turn", "r1");
  writeFiles(dir, { [NEW]: checkOf("TODO") });
  rules("turn", "r1");
  rules("prove", "r1");
  rules("prove", "r1");
  assert.equal(fs.existsSync(`${dir}/${NEW}`), false);
});

test("the report names a rule file that stays with no reason", () => {
  edited("update");
  editorNote(`file: ${RULE} | src/a.ts`);
  assert.deepEqual(rules("turn", "r1"), ["DONE"]);
  assert.deepEqual(rules("report", "r1"), ["# Rules report", "## Rules kept as text", `- no reason given: ${RULE}`]);
});

test("a rewrite deletes the rules but no rule file of a check, and one with uncommitted changes refuses nothing", () => {
  const committed = ".claude/rules/viber/check-new.md";
  writeFiles(dir, { [RULE]: ruleText(LINES), [committed]: checkRule("src/*.ts"), [CHECK_RULE]: checkRule("src/*.ts") });
  commitAll(dir);
  const mine = checkRule("src/*.ts", "Never write OLD again.");
  writeFiles(dir, { [CHECK_RULE]: mine });
  assert.deepEqual(rules("prepare", "r1", "rewrite"), [`BRIEF: ${dir}/${WORK}/brief-1.md`]);
  assert.equal(fs.existsSync(`${dir}/${RULE}`), false);
  assert.equal(text(CHECK_RULE), mine);
  assert.equal(text(committed), checkRule("src/*.ts"));
});

test("a rule file of a check whose paths match no file stays and is reported as no dead rule", () => {
  const dead = ".claude/rules/viber/dead.md";
  writeFiles(dir, { [dead]: checkRule("gone/**"), [CHECK_RULE]: checkRule("gone/**") });
  commitAll(dir);
  rules("prepare", "r1", "update");
  assert.equal(text(CHECK_RULE), checkRule("gone/**"));
  assert.deepEqual(rules("report", "r1").slice(0, 3), ["# Rules report", "## Dead rules", `- deleted: ${dead}`]);
});

test("rule files of checks neither enter a brief nor take room, and none sends the editor back", () => {
  writeFiles(dir, { [RULE]: ruleText(LINES) });
  commitAll(dir);
  rules("prepare", "r1", "update");
  const without = text(`${WORK}/brief-1.md`);
  assert.ok(without.includes(`rule: ${dir}/${RULE}\n`));

  writeFiles(dir, { [CHECK_RULE]: checkRule("src/*.ts", "x".repeat(25000)) });
  commitAll(dir);
  rules("prepare", "r1", "update");
  assert.equal(text(`${WORK}/brief-1.md`), without);

  writeFiles(dir, { [CHECK_RULE]: "x".repeat(50000), ".claude/rules/viber/check-new.md": "x".repeat(3000) });
  assert.deepEqual(rules("check", "r1"), ["DONE"]);
});

test("a user rule named like the rule file of a check is not adopted", () => {
  const user = ".claude/rules/Check-mine.md";
  writeFiles(dir, { [user]: checkRule("src/*.ts") });
  assert.deepEqual(rules("prepare", "r1", "update", "--adopt", user), []);
  assert.equal(text(user), checkRule("src/*.ts"));
  assert.equal(fs.existsSync(`${dir}/.temp`), false);
});

/** The two files of an added check, the runner green, its rule file with other `paths:`. */
const mismatched = { [NEW]: checkOf("TODO", `{ "src/a.ts": 1 }`), [NEW_RULE]: checkRule("lib/*.ts") };

for (const [mode, start] of [
  ["request", () => rules("request", "r1")],
  ["turn", () => { edited("update"); rules("turn", "r1"); }],
] as Array<[string, () => void]>) {
  test(`after ${mode} a pair that does not match sends the writer back on a green runner, and a second mismatch restores both files of each pair`, () => {
    start();
    writeFiles(dir, { ...mismatched, [OLD]: checkOf("OLDER"), [CHECK_RULE]: checkRule("src/*.ts", "Never write OLDER.") });
    note("added: new | known: 1", "corrected: old | known: 0", ...(mode === "turn" ? ["covers: 1 | new | all"] : []));
    assert.deepEqual(rules("prove", "r1"), [`BACK: ${dir}/${WORK}/check-brief.md | red: ${dir}/${WORK}/checks-1.log | prompts: ${dir}/${WORK}/check-prompts.md`]);
    assert.match(text(`${WORK}/checks-1.log`), /^check new fails: the `paths:` of \.claude\/rules\/viber\/check-new\.md differ/m);
    assert.equal(text(NEW_RULE), mismatched[NEW_RULE]);

    assert.deepEqual(rules("prove", "r1"), ["DONE"]);
    assert.deepEqual([NEW, NEW_RULE].filter((path) => fs.existsSync(`${dir}/${path}`)), []);
    assert.deepEqual([text(OLD), text(CHECK_RULE)], [checkOf("OLD"), PAIR]);
    const report = rules("report", "r1");
    assert.ok(report.some((line) => line.startsWith("- a check and its rule file did not match")));
    for (const line of ["- failed: new", ...[NEW, NEW_RULE, OLD, CHECK_RULE].map((path) => `- put back: ${path}`)]) assert.ok(report.includes(line), line);
    assert.ok(!report.some((line) => line.includes("added:")));
  });
}

test("a red first run names the mismatches too, so one correction can settle both", () => {
  rules("request", "r1");
  writeFiles(dir, { [NEW]: checkOf("TODO") });
  rules("prove", "r1");
  assert.match(text(`${WORK}/checks-1.log`), /^check new fails: it has no rule file/m);
});

test("a rule file the writer left behind when it removed the check sends it back", () => {
  rules("request", "r1");
  fs.rmSync(`${dir}/${OLD}`);
  note("removed: old - the user asked");
  assert.match(rules("prove", "r1")[0], /^BACK: /);
});

test("a check the run is not about sends nobody back for its rule file and undoes nothing", () => {
  writeFiles(dir, { ".claude/checks/defs/third.mts": checkOf("THIRD"), ".claude/rules/viber/check-third.md": checkRule("lib/*.ts") });
  commitAll(dir);
  rules("request", "r1");
  writeFiles(dir, { [NEW]: checkOf("NEW"), [NEW_RULE]: PAIR });
  note("added: new | known: 0");
  assert.deepEqual(rules("prove", "r1"), ["DONE"]);
  assert.deepEqual(status(), [`?? ${NEW}`, `?? ${NEW_RULE}`]);
});

test("an existing check covering a candidate cuts the rule only once it has its rule file", () => {
  fs.rmSync(`${dir}/${CHECK_RULE}`);
  edited("rewrite");
  rules("turn", "r1");
  note("covers: 1 | old | all", "refused: 2 - guesses intent", "refused: 3 - guesses intent");
  assert.deepEqual(rules("prove", "r1"), [`BACK: ${dir}/${WORK}/check-brief.md | red: ${dir}/${WORK}/checks-1.log | prompts: ${dir}/${WORK}/check-prompts.md`]);
  assert.equal(fs.existsSync(`${dir}/${WORK}/cut-1.md`), false);

  writeFiles(dir, { [CHECK_RULE]: PAIR });
  assert.deepEqual(rules("prove", "r1"), [`CUT: ${dir}/${WORK}/brief-1.md | cut: ${dir}/${WORK}/cut-1.md`, "DONE"]);
  assert.equal(text(CHECK_RULE), PAIR);
});

const missingIn = (): string[] => text(`${WORK}/check-brief.md`).split("\n").filter((line) => line.startsWith("no rule file:"));

/** Two checks with no rule file, old and third, beside one that has its own. */
function unpaired(): void {
  fs.rmSync(`${dir}/${CHECK_RULE}`);
  writeFiles(dir, { ".claude/checks/defs/third.mts": checkOf("THIRD"), [NEW]: checkOf("NEW"), [NEW_RULE]: PAIR });
  commitAll(dir);
}

test("after update turn briefs each check with no rule file although no editor named a candidate", () => {
  unpaired();
  rules("prepare", "r1", "update");
  assert.deepEqual(rules("turn", "r1"), [`BRIEF: ${dir}/${WORK}/check-brief.md`, `PROMPTS: ${dir}/${WORK}/check-prompts.md`]);
  assert.deepEqual(missingIn(), ["no rule file: old", "no rule file: third"]);
});

test("after update turn briefs the checks with no rule file beside the candidates", () => {
  unpaired();
  edited("update");
  rules("turn", "r1");
  assert.deepEqual(missingIn(), ["no rule file: old", "no rule file: third"]);
  assert.ok(text(`${WORK}/check-brief.md`).includes(`\ncandidate: 3 | ${dir}/${RULE} | ${LINES[2]}\n`));
});

test("after rewrite turn briefs the candidates and no check with no rule file", () => {
  unpaired();
  edited("rewrite");
  assert.deepEqual(rules("turn", "r1"), [`BRIEF: ${dir}/${WORK}/check-brief.md`, `PROMPTS: ${dir}/${WORK}/check-prompts.md`]);
  assert.deepEqual(missingIn(), []);
});

test("with build.checks false an update still briefs each check with no rule file", () => {
  unpaired();
  writeFiles(dir, { ".claude/viber.yml": "build:\n  checks: false\n" });
  rules("prepare", "r1", "update");
  assert.deepEqual(rules("turn", "r1"), [`BRIEF: ${dir}/${WORK}/check-brief.md`, `PROMPTS: ${dir}/${WORK}/check-prompts.md`]);
  assert.deepEqual(missingIn(), ["no rule file: old", "no rule file: third"]);
});

test("an update with every check paired and no candidate briefs no check-writer", () => {
  rules("prepare", "r1", "update");
  assert.deepEqual(rules("turn", "r1"), ["DONE"]);
});

test("prove accepts the added rule files with their checks unchanged, after sending the writer back once for one still missing", () => {
  unpaired();
  rules("prepare", "r1", "update");
  rules("turn", "r1");
  const third = ".claude/rules/viber/check-third.md";
  writeFiles(dir, { [CHECK_RULE]: PAIR });
  note("rule file: old");
  assert.deepEqual(rules("prove", "r1"), [`BACK: ${dir}/${WORK}/check-brief.md | red: ${dir}/${WORK}/checks-1.log | prompts: ${dir}/${WORK}/check-prompts.md`]);
  assert.match(text(`${WORK}/checks-1.log`), /^check third fails: it has no rule file/m);

  writeFiles(dir, { [third]: checkRule("src/*.ts", "Never write THIRD.") });
  note("rule file: old", "rule file: third");
  assert.deepEqual(rules("prove", "r1"), ["DONE"]);
  assert.deepEqual(status(), [`?? ${CHECK_RULE}`, `?? ${third}`]);
  assert.deepEqual(rules("report", "r1").slice(0, 4), ["# Rules report", "## Checks", "- rule file: old", "- rule file: third"]);
});

test("a check red before the run neither sends the writer of missing rule files back nor undoes them", () => {
  unpaired();
  // third is itself one of the checks with no rule file, red is another.
  writeFiles(dir, { ".claude/checks/defs/red.mts": checkOf("TODO"), ".claude/rules/viber/check-red.md": PAIR, "src/b.ts": "THIRD\n" });
  commitAll(dir);
  rules("prepare", "r1", "update");
  rules("turn", "r1");
  const third = ".claude/rules/viber/check-third.md";
  writeFiles(dir, { [CHECK_RULE]: PAIR, [third]: PAIR });
  note("rule file: old", "rule file: third");
  assert.deepEqual(rules("prove", "r1"), ["DONE"]);
  assert.deepEqual(status(), [`?? ${CHECK_RULE}`, `?? ${third}`]);
});

test("a check red before the run and still red after the writer corrected it is undone", () => {
  writeFiles(dir, { "src/b.ts": "OLD\n" });
  commitAll(dir);
  rules("request", "r1");
  writeFiles(dir, { [OLD]: `// corrected\n${checkOf("OLD")}` });
  note("corrected: old | known: 0");
  assert.match(rules("prove", "r1")[0], /^BACK: /);
  assert.deepEqual(rules("prove", "r1"), ["DONE"]);
  assert.equal(text(OLD), checkOf("OLD"));
  assert.ok(rules("report", "r1").includes("- failed: old"));
});

test("a check with no rule file that does not load is named in the report and holds the others back no more", () => {
  unpaired();
  writeFiles(dir, { ".claude/checks/defs/broken.mts": "export default {" });
  commitAll(dir);
  rules("prepare", "r1", "update");
  rules("turn", "r1");
  assert.deepEqual(missingIn(), ["no rule file: old", "no rule file: third"]);
  writeFiles(dir, { [CHECK_RULE]: PAIR, ".claude/rules/viber/check-third.md": PAIR });
  note("rule file: old", "rule file: third");
  assert.deepEqual(rules("prove", "r1"), ["DONE"]);
  const report = rules("report", "r1");
  const at = report.indexOf("## Checks left with no rule file");
  assert.deepEqual(report.slice(at, at + 2), ["## Checks left with no rule file", "- broken: the check does not load"]);
});

const briefOf = (k: number, label: string): string[] =>
  text(`${WORK}/brief-${k}.md`)
    .split("\n")
    .filter((line) => line.startsWith(`${label}: `))
    .map((line) => line.slice(label.length + 2));

test("each of several editors gets its own file names, none that of a check's rule file, and the nested targets to leave alone", () => {
  writeFiles(dir, { "a/b/x.ts": "", "a-b/x.ts": "", "check/x.ts": "" });
  rules("prepare", "r1", "update", ".", "a", "a/b", "a-b", "check");
  assert.deepEqual([1, 2, 3, 4, 5].flatMap((k) => briefOf(k, "name")), ["root.", "a.", "a-b.", "a-b-2.", "dir-check."]);
  assert.deepEqual([1, 2, 3, 4, 5].map((k) => briefOf(k, "other")), [[`${dir}/a`, `${dir}/a/b`, `${dir}/a-b`, `${dir}/check`], [`${dir}/a/b`], [], [], []]);
});

test("with the root among the targets a rule goes to the innermost target holding most of its files", () => {
  const rule = (paths: string): string => `---\npaths:\n  - "${paths}"\n---\n- Keep it.\n`;
  writeFiles(dir, { "lib/b.ts": "", ".claude/rules/viber/src.md": rule("src/*.ts"), ".claude/rules/viber/lib.md": rule("lib/*.ts") });
  commitAll(dir);
  rules("prepare", "r1", "update", ".", "src");
  assert.deepEqual([1, 2].map((k) => briefOf(k, "rule")), [[`${dir}/.claude/rules/viber/lib.md`], [`${dir}/.claude/rules/viber/src.md`]]);
});

test("a rewrite is refused while a rule it would delete has uncommitted changes, and every file stays", () => {
  const [edited, untracked] = [RULE, ".claude/rules/viber/b.md"];
  writeFiles(dir, { [edited]: ruleText(LINES) });
  commitAll(dir);
  writeFiles(dir, { [edited]: ruleText(["Mine."]), [untracked]: ruleText(["Mine too."]) });
  assert.deepEqual(rules("prepare", "r1", "rewrite"), [edited, untracked].map((path) => `REFUSED: ${path} has uncommitted changes`));
  assert.equal(text(edited), ruleText(["Mine."]));
  assert.equal(text(untracked), ruleText(["Mine too."]));
});

test("a rule matching no file is deleted when it is committed, kept and named when it is not", () => {
  const [committed, untracked] = [".claude/rules/viber/dead.md", ".claude/rules/viber/dead-mine.md"];
  const dead = `---\npaths:\n  - "gone/**"\n---\n- Keep it.\n`;
  writeFiles(dir, { [committed]: dead });
  commitAll(dir);
  writeFiles(dir, { [untracked]: dead });
  rules("prepare", "r1", "update");
  assert.equal(fs.existsSync(`${dir}/${committed}`), false);
  assert.equal(text(untracked), dead);
  const report = rules("report", "r1").join("\n");
  assert.ok(report.includes(`deleted: ${committed}`), report);
  assert.ok(report.includes(`kept, uncommitted: ${untracked}`), report);
});
