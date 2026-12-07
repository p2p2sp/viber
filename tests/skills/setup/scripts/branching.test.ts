/*
 * The entry branching.ts of setup, run as a child process in a repository.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { branchingRules } from "../../../../viber/scripts/lib/branching-rules.ts";
import { branchingLines } from "../../../../viber/skills/setup/scripts/lib/branching-detect.ts";
import { fakeGh } from "../../../fake-ports.ts";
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

// The write command of the directive line of setup, built by branchingLines and run by a shell as the model runs it.
const PLUGIN = `${REPO}/viber`;
const ASK = "ASK: branching | write -> ";

/** A gh answering the merged pull request list with these heads and targets, none by a bot. */
const ghOf = (prs: Array<[string, string]>) =>
  fakeGh((args) => ({ out: JSON.stringify(prs.map(([head, base]) => ({ headRefName: head, baseRefName: base, mergedAt: "2026-01-01T00:00:00Z", author: { login: "u", is_bot: false } }))) }));
const three = (head: string, base: string): Array<[string, string]> => [1, 2, 3].map((i) => [head.replace("#", String(i)), base]);

/** The `<command>` of the directive line among the lines. */
function commandOf(lines: string[]): string {
  const line = lines.find((l) => l.startsWith(ASK));
  assert.ok(line, `no directive line in ${JSON.stringify(lines)}`);
  assert.ok(line.endsWith(" | keep"));
  return line.slice(ASK.length, -" | keep".length);
}

/** Runs the command as one line of a shell in dir. */
const shell = (dir: string, command: string) => spawnSync("bash", ["-c", command], { cwd: dir, encoding: "utf-8" });

test("the write command of the directive line writes exactly the detected types, in the order of the branching line", () => {
  const dir = tempDir(true);
  try {
    writeFiles(dir, { ".claude/viber.yml": BARE });
    const lines = branchingLines(BARE, ghOf([...three("fix/#-a", "main"), ...three("feature/#-a", "develop"), ["feature/b", "develop"]]), dir, PLUGIN);
    assert.equal(lines[0], "branching: detected feature base=develop name=feature/{issue}-{slug} target=develop | fix base=main name=fix/{issue}-{slug} target=main");
    const done = shell(dir, commandOf(lines));
    assert.equal(done.status, 0);
    assert.equal(done.stdout, "branching: written feature, fix\n");
    assert.equal(file(dir), BARE + GROUP + "    fix:\n      base: main\n      name: fix/{issue}-{slug}\n      target: main\n");
  } finally {
    removeDir(dir);
  }
});

test("shell metacharacters and an apostrophe in a type key or branch reach the write call as literal text, running nothing", () => {
  const dir = tempDir(true);
  try {
    writeFiles(dir, { ".claude/viber.yml": BARE });
    // No blank and no brace: a git branch name holds no blank and a brace makes no type, so each `>p<n>` would create a file if run.
    const type = "a$(>p1);>p2&>p3|d`>p4`e'f";
    const base = "dev'$(>p5)";
    const done = shell(dir, commandOf(branchingLines(BARE, ghOf(three(`${type}/#-x`, base)), dir, PLUGIN)));
    assert.equal(done.status, 0);
    assert.equal(file(dir), `${BARE}branching:\n  types:\n    ${type}:\n      base: ${base}\n      name: ${type}/{issue}-{slug}\n      target: ${base}\n`);
    assert.deepEqual(fs.readdirSync(dir).sort(), [".claude", ".git"]);
    assert.equal(done.stdout, `branching: written ${type}\n`);
  } finally {
    removeDir(dir);
  }
});

test("detection writes and remembers nothing: the same directive line on a second run, and again once a written group is deleted", () => {
  const dir = tempDir(true);
  try {
    writeFiles(dir, { ".claude/viber.yml": BARE });
    const gh = ghOf(three("feature/#-a", "develop"));
    const first = branchingLines(file(dir), gh, dir, PLUGIN);
    assert.equal(file(dir), BARE);
    assert.deepEqual(branchingLines(file(dir), gh, dir, PLUGIN), first);
    shell(dir, commandOf(first));
    assert.deepEqual(branchingLines(file(dir), gh, dir, PLUGIN), ["branching: present (left untouched)"]);
    fs.writeFileSync(`${dir}/.claude/viber.yml`, file(dir).replace(GROUP, ""));
    assert.equal(file(dir), BARE);
    assert.deepEqual(branchingLines(file(dir), gh, dir, PLUGIN), first);
  } finally {
    removeDir(dir);
  }
});

const TEMPLATE_FILE = `${REPO}/viber/skills/setup/templates/viber.yml`;
const compare = (dir: string) => spawnSync(process.execPath, [`${REPO}/${ENTRY}`, "compare"], { cwd: dir, encoding: "utf-8" });

test("the comparison reports a match for the template given the group by the write call, and a difference elsewhere", () => {
  const dir = tempDir(true);
  try {
    const template = fs.readFileSync(TEMPLATE_FILE, "utf-8");
    writeFiles(dir, { ".claude/viber.yml": template });
    assert.equal(compare(dir).stdout, "viber.yml: matches\n");
    write(dir, FEATURE);
    assert.ok(file(dir).includes("branching:"));
    const done = compare(dir);
    assert.equal(done.status, 0);
    assert.equal(done.stdout, "viber.yml: matches\n");
    fs.writeFileSync(`${dir}/.claude/viber.yml`, file(dir).replace("qa: false", "qa: true"));
    assert.equal(compare(dir).stdout, "viber.yml: differs\n");
    fs.writeFileSync(`${dir}/.claude/viber.yml`, template.replace("qa: false", "qa: true"));
    assert.equal(compare(dir).stdout, "viber.yml: differs\n");
  } finally {
    removeDir(dir);
  }
});

test("the comparison prints no line without a viber.yml and still exits 0", () => {
  const dir = tempDir(true);
  try {
    const done = compare(dir);
    assert.equal(done.status, 0);
    assert.equal(done.stdout, "");
  } finally {
    removeDir(dir);
  }
});

const BOOTSTRAP = `${REPO}/viber/skills/setup/scripts/bootstrap.sh`;
const RESET_ASK = `ASK: viber.yml | reset -> "${REPO.replaceAll("\\", "/")}/viber/skills/setup/scripts/reset-file.sh" viber.yml | keep`;
/** The stdout lines of the setup preload script run in dir; viber.yml carries the group in every case, so no gh is run. */
const bootstrap = (dir: string): string[] => {
  const done = spawnSync("bash", [BOOTSTRAP], { cwd: dir, encoding: "utf-8" });
  assert.equal(done.status, 0);
  return done.stdout.split("\n").filter((line) => line !== "");
};

test("setup asks nothing about a viber.yml that differs from the template only by the group, and asks reset or keep in its place of today for any other difference", () => {
  const dir = tempDir(true);
  try {
    writeFiles(dir, { ".claude/viber.yml": fs.readFileSync(TEMPLATE_FILE, "utf-8") });
    write(dir, FEATURE);
    const matching = bootstrap(dir);
    assert.ok(matching.includes("viber.yml: already present (left untouched)"));
    assert.ok(!matching.some((line) => line.startsWith("ASK: viber.yml")), JSON.stringify(matching));
    fs.writeFileSync(`${dir}/.claude/viber.yml`, file(dir).replace("qa: false", "qa: true"));
    const differing = bootstrap(dir);
    const refs = differing.findIndex((line) => line.startsWith("refs: "));
    assert.equal(differing[refs + 1], RESET_ASK);
  } finally {
    removeDir(dir);
  }
});
