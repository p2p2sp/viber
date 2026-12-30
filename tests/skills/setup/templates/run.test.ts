/*
 * The template run.test.mts of setup, installed in a repository and run by the
 * command its users run.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { commitAll, REPO, removeDir, tempDir, writeFiles } from "../../../temp-repo.ts";

const RUNNER = ".claude/checks/run.test.mts";
const TEMPLATE = fs.readFileSync(`${REPO}/viber/skills/setup/templates/run.test.mts`, "utf-8");

/** A check that catches each line holding `TODO`; `fields` replaces or adds source text by field. */
function todoCheck(fields: Record<string, string> = {}): string {
  const all: Record<string, string> = {
    why: `"a todo is lost once merged"`,
    files: `["src/**/*.ts"]`,
    bad: `[{ path: "src/bad.ts", text: "// TODO" }]`,
    good: `[{ path: "src/good.ts", text: "// done" }]`,
    known: `{}`,
    check: `(file) => file.text.split("\\n").flatMap((text, i) => text.includes("TODO") ? [{ line: i + 1, message: "todo left" }] : [])`,
    ...fields,
  };
  return `export default {\n${Object.entries(all).map(([field, source]) => `  ${field}: ${source},\n`).join("")}};\n`;
}

/** Runs the runner in a fresh repository of these files. */
function run(files: Record<string, string>, commit = false): { status: number | null; output: string } {
  const dir = tempDir(true);
  try {
    writeFiles(dir, { [RUNNER]: TEMPLATE, ...files });
    if (commit) commitAll(dir);
    const env: NodeJS.ProcessEnv = { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" };
    // Set by the test run around this one: with it a nested `node --test` runs nothing and exits 0.
    delete env.NODE_TEST_CONTEXT;
    const done = spawnSync(process.execPath, ["--test", RUNNER], { cwd: dir, env, encoding: "utf-8" });
    return { status: done.status, output: done.stdout + done.stderr };
  } finally {
    removeDir(dir);
  }
}

function assertFails(files: Record<string, string>, texts: string[]): void {
  const { status, output } = run(files);
  assert.equal(status, 1, output);
  for (const text of texts) assert.ok(output.includes(text), `no "${text}" in:\n${output}`);
}

function assertPasses(files: Record<string, string>): void {
  const { status, output } = run(files);
  assert.equal(status, 0, output);
}

test("a repository with no check passes", () => {
  assertPasses({ "src/a.ts": "// TODO\n" });
});

test("every check in the defs directory runs, and the run passes when all hold", () => {
  const { status, output } = run({ ".claude/checks/defs/one.mts": todoCheck(), ".claude/checks/defs/two.mts": todoCheck(), "src/a.ts": "// done\n" });
  assert.equal(status, 0, output);
  assert.match(output, /\bone\b/);
  assert.match(output, /\btwo\b/);
});

test("one failing check fails the run although another holds", () => {
  assertFails({ ".claude/checks/defs/holds.mts": todoCheck({ files: `["lib/*.ts"]` }), ".claude/checks/defs/no-todo.mts": todoCheck(), "src/a.ts": "// TODO\n" }, ["check no-todo fails"]);
});

test("an undetected bad example fails the run and is named", () => {
  const bad = `[{ path: "src/bad.ts", text: "// TODO" }, { path: "src/missed.ts", text: "// todo" }]`;
  assertFails({ ".claude/checks/defs/no-todo.mts": todoCheck({ bad }) }, ["check no-todo fails", "bad[1] (src/missed.ts) is not detected"]);
});

test("a caught good example fails the run and is named", () => {
  const good = `[{ path: "src/good.ts", text: "// done" }, { path: "src/caught.ts", text: "// no TODO" }]`;
  assertFails({ ".claude/checks/defs/no-todo.mts": todoCheck({ good }) }, ["check no-todo fails", "good[1] (src/caught.ts) is caught"]);
});

test("a violation in a file absent from known fails the run with the why, the file, the line and the message", () => {
  const files = { ".claude/checks/defs/no-todo.mts": todoCheck({ known: `{ "src/old.ts": 1 }` }), "src/old.ts": "// TODO\n", "src/new.ts": "\n// TODO\n" };
  assertFails(files, ["check no-todo fails", "a todo is lost once merged", "src/new.ts:2 todo left"]);
});

test("more violations than the number in known fail the run", () => {
  const files = { ".claude/checks/defs/no-todo.mts": todoCheck({ known: `{ "src/old.ts": 1 }` }), "src/old.ts": "// TODO\n// TODO\n" };
  assertFails(files, ["check no-todo fails", "src/old.ts holds 2 violation(s), 1 known", "src/old.ts:2 todo left"]);
});

test("as many violations as the number in known, or fewer, pass", () => {
  assertPasses({
    ".claude/checks/defs/no-todo.mts": todoCheck({ known: `{ "src/same.ts": 1, "src/fewer.ts": 2, "src/gone.ts": 3 }` }),
    "src/same.ts": "// TODO\n",
    "src/fewer.ts": "// TODO\n",
  });
});

test("a check gets exactly the files its globs match, committed or not, git-ignored ones left out", () => {
  // It catches every file of the repository, so the output lists what it got.
  const check = `(file) => file.path === "good" ? [] : [{ line: 1, message: "got <" + file.path + ">" }]`;
  const checks = { ".claude/checks/defs/all.mts": todoCheck({ files: `["src/**/*.ts", "docs/*.md"]`, good: `[{ path: "good", text: "" }]`, check }) };
  const files = { ".gitignore": "ignored.ts\n", "src/a.ts": "", "src/deep/b.ts": "", "src/ignored.ts": "", "src/c.js": "", "docs/d.md": "", "docs/deep/e.md": "", "f.ts": "" };
  for (const commit of [false, true]) {
    const { output } = run({ ...checks, ...files }, commit);
    const got = [...new Set([...output.matchAll(/got <(.*?)>/g)].map((match) => match[1]))].filter((path) => path !== "src/bad.ts");
    assert.deepEqual(got.sort(), ["docs/d.md", "src/a.ts", "src/deep/b.ts"]);
  }
});

test("a later check sees the file list and the texts of the first one", () => {
  const changes = `(file) => {
    if (file.path === "src/a.ts") {
      writeFileSync("src/a.ts", "// TODO");
      writeFileSync("src/b.ts", "// TODO");
    }
    return file.text.includes("TODO") ? [{ line: 1, message: "todo left" }] : [];
  }`;
  assertPasses({
    ".claude/checks/defs/1-changes.mts": `import { writeFileSync } from "node:fs";\n${todoCheck({ check: changes })}`,
    ".claude/checks/defs/2-reads.mts": todoCheck(),
    "src/a.ts": "// done\n",
  });
});

for (const [field, source] of [
  ["why", `""`],
  ["files", `"src/**"`],
  ["bad", `[]`],
  ["good", `["// done"]`],
  ["known", `["src/a.ts"]`],
  ["check", `undefined`],
  ["check", `() => true`],
  ["check", `() => [{ message: "no line" }]`],
]) {
  test(`a check whose ${field} is ${source} fails the run, the check and the field named`, () => {
    assertFails({ ".claude/checks/defs/off.mts": todoCheck({ [field]: source }) }, ["check off fails", `field \`${field}\``]);
  });
}

test("a module with no default export fails the run and is named", () => {
  assertFails({ ".claude/checks/defs/off.mts": "export const why = 1;\n" }, ["check off fails", "default export"]);
});

test("the runner and a typed check run in a commonjs host", () => {
  const check = `import type { Check } from "../run.test.mts";\n${todoCheck().replace("export default", "const check: Check =")}export default check;\n`;
  assertPasses({ "package.json": `{ "type": "commonjs" }\n`, ".claude/checks/defs/no-todo.mts": check, "src/a.ts": "// done\n" });
});
