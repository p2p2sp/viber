/*
 * The migration of a viber.yml of an earlier schema, text in and text out, of
 * the findings registry, over a file system held in a map, and the question
 * bootstrap.sh makes of its check.
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { it } from "node:test";
import { specificationsOf } from "../../../../../viber/skills/full-implementor/scripts/lib/build-config.ts";
import { migrateConfig, migrated } from "../../../../../viber/skills/setup/scripts/lib/migrate-config.ts";
import type { Fs } from "../../../../../viber/skills/setup/scripts/lib/ports.ts";
import { REPO, removeDir, tempDir, writeFiles } from "../../../../temp-repo.ts";

const TEMPLATE = "schema: 5 # x\n";

for (const [name, text, wanted] of [
  ["the value moves, the group and its comment go, the rest stays", "schema: 3  # mine\n\nbuild:\n    # why\n    qa: true\n\n# where\ndirectories:\n  runs: _specs\n  # name\n  specifications: 'changes' # c\n\nbranching:\n  types:\n", "schema: 5  # mine\n\nbuild:\n    specifications: changes\n    # why\n    qa: true\n\nbranching:\n  types:\n"],
  ["a group at the end of the file", "schema: 1\nbuild:\n  extensions:\n\ndirectories:\n  specifications: changes\n", "schema: 5\nbuild:\n  specifications: changes\n  extensions:\n"],
  ["a group above build:", "directories:\n  specifications: changes\nbuild:\n  qa: true\n", "schema: 5\nbuild:\n  specifications: changes\n  qa: true\n"],
  ["no build: group", "schema: 2\ndirectories:\n  specifications: changes", "schema: 5\nbuild:\n  specifications: changes\n"],
  ["a new key already there wins", "schema: 5\nbuild:\n  specifications: new\ndirectories:\n  specifications: old\n", "schema: 5\nbuild:\n  specifications: new\n"],
  ["a value that is no directory name is dropped", "schema: 3\nbuild:\n  qa: true\ndirectories:\n  specifications: a/b\n", "schema: 5\nbuild:\n  qa: true\n"],
  ["line ends of Windows", "schema: 3\r\nbuild:\r\n  qa: true\r\ndirectories:\r\n  specifications: changes\r\n", "schema: 5\r\nbuild:\r\n  specifications: changes\r\n  qa: true\r\n"],
  ["an old number alone", "schema: 3\nbuild:\n  qa: true\n", "schema: 5\nbuild:\n  qa: true\n"],
  ["schema 4 gains the number alone", "schema: 4\nbuild:\n  extensions:\n", "schema: 5\nbuild:\n  extensions:\n"],
  ["the present schema: nothing", "schema: 5\nbuild:\n  qa: true\n", null],
  ["a newer schema: nothing", "schema: 6\ndirectories:\n  specifications: changes\n", null],
] as const) {
  it(name, () => {
    const out = migrated(text, TEMPLATE);
    assert.equal(out, wanted);
    if (out?.includes("changes")) assert.equal(specificationsOf(out), "changes");
    if (out !== null) assert.equal(migrated(out, TEMPLATE), null);
  });
}

for (const [name, text, wanted] of [
  ["build.rules goes with the comment lines right above it, the other comments and blank lines stay", "# head\nschema: 7 # mine\n\nbuild:\n  # of the build\n\n  # why\n  # more\n  rules: true # on\n\n  # checks\n  checks: false\n  qa: true\nrules: kept\n", "# head\nschema: 8 # mine\n\nbuild:\n  # of the build\n\n\n  # checks\n  checks: false\n  qa: true\nrules: kept\n"],
  ["build.rules goes, the line ends of Windows stay, with none at the end too", "schema: 7\r\nbuild:\r\n  qa: true\r\n  # why\r\n  rules: true", "schema: 8\r\nbuild:\r\n  qa: true\r\n"],
  ["build.rules goes beside a directories: group above it", "schema: 3\ndirectories:\n  specifications: changes\nbuild:\n  # why\n  rules: true\n  qa: true\n", "schema: 8\nbuild:\n  specifications: changes\n  qa: true\n"],
  ["build.rules: false sets no build.memory", "schema: 7\nbuild:\n  rules: false\n  qa: true\n", "schema: 8\nbuild:\n  qa: true\n"],
  ["schema 7 without build.rules gains the number alone", "schema: 7\nbuild:\n  # why\n  qa: true\n  extensions:\n    - rules\n", "schema: 8\nbuild:\n  # why\n  qa: true\n  extensions:\n    - rules\n"],
  ["a build.rules left at schema 8 is no reason to migrate", "schema: 8\nbuild:\n  rules: true\n", null],
] as const) {
  it(name, () => assert.equal(migrated(text, "schema: 8\n"), wanted));
}

const CONFIG = "/r/.claude/viber.yml";
const REGISTRY = "/r/.claude/checks/findings.md";
const CONFIG_BACKUP = "/r/.temp/viber/setup/viber.yml.bak";
const REGISTRY_BACKUP = "/r/.temp/viber/setup/findings.md.bak";
const REMOVED = "findings.md: removed (previous file saved to .temp/viber/setup/findings.md.bak)";

/** A call over files in a map, the template at schema 8; a write to or a removal of a path of `refused` fails. */
function call(files: Record<string, string>, write: boolean, refused: string[] = []) {
  const held = new Map(Object.entries({ "/t.yml": "schema: 8\n", ...files }));
  const io: Fs = {
    readText: (path) => held.get(path) ?? null,
    readBytes: (path) => (held.has(path) ? new TextEncoder().encode(held.get(path)) : null),
    kind: (path) => (held.has(path) ? "file" : null),
    makeDir: () => true,
    writeBytes: (path, bytes) => {
      if (refused.includes(path)) return false;
      held.set(path, new TextDecoder().decode(bytes));
      return true;
    },
    replace: (from, to) => {
      const text = held.get(from);
      if (text === undefined) return false;
      held.delete(from);
      held.set(to, text);
      return true;
    },
    remove: (path) => {
      if (refused.includes(path)) return false;
      held.delete(path);
      return true;
    },
  };
  const done = migrateConfig(io, "/r", "/t.yml", write);
  held.delete("/t.yml");
  return { done, files: Object.fromEntries(held) };
}

it("the registry file is copied, then removed, and the config at the present schema stays", () => {
  const { done, files } = call({ [CONFIG]: "schema: 8 # mine\n", [REGISTRY]: "- a\r\n" }, true);
  assert.deepEqual(done, { lines: [REMOVED], failed: false });
  assert.deepEqual(files, { [CONFIG]: "schema: 8 # mine\n", [REGISTRY_BACKUP]: "- a\r\n" });
});

it("one migration brings an outdated config to the schema and removes the registry file", () => {
  const { done, files } = call({ [CONFIG]: "schema: 7\n", [REGISTRY]: "- a\n" }, true);
  assert.deepEqual(done, { lines: ["viber.yml: migrated to schema 8 (previous file saved to .temp/viber/setup/viber.yml.bak)", REMOVED], failed: false });
  assert.deepEqual(files, { [CONFIG]: "schema: 8\n", [CONFIG_BACKUP]: "schema: 7\n", [REGISTRY_BACKUP]: "- a\n" });
});

it("a failed backup leaves the registry file in place and is reported", () => {
  const before = { [CONFIG]: "schema: 8\n", [REGISTRY]: "- a\n" };
  const { done, files } = call(before, true, [REGISTRY_BACKUP]);
  assert.deepEqual(done, { lines: ["findings.md: backup failed - left untouched"], failed: true });
  assert.deepEqual(files, before);
});

it("a registry file that cannot be removed is reported as a failure", () => {
  const { done } = call({ [REGISTRY]: "- a\n" }, true, [REGISTRY]);
  assert.deepEqual(done, { lines: [`findings.md: remove failed (cannot remove ${REGISTRY})`], failed: true });
});

for (const [name, files, lines] of [
  ["the check reports a registry file left alone and changes nothing", { [CONFIG]: "schema: 8\n", [REGISTRY]: "- a\n" }, ["findings.md: migrate"]],
  ["the check reports an outdated config and the registry file and changes nothing", { [CONFIG]: "schema: 7\n", [REGISTRY]: "- a\n" }, ["viber.yml: migrate", "findings.md: migrate"]],
  ["the check prints nothing with nothing left to migrate", { [CONFIG]: "schema: 8\n" }, []],
] as const) {
  it(name, () => {
    const checked = call(files, false);
    assert.deepEqual(checked.done, { lines, failed: false });
    assert.deepEqual(checked.files, files);
  });
}

it("setup offers migrate without a reset when only the registry file is left, and nothing once it is gone", () => {
  const setup = `${REPO.replaceAll("\\", "/")}/viber/skills/setup`;
  // The user's git config stays out; the branching group below keeps the real gh from being run.
  const env = { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1", GIT_DIR: undefined, GIT_WORK_TREE: undefined, GIT_INDEX_FILE: undefined };
  const dir = tempDir(true);
  const asked = () => {
    const done = spawnSync("bash", [`${setup}/scripts/bootstrap.sh`], { cwd: dir, env, encoding: "utf-8" });
    return done.stdout.split("\n").filter((line) => line.startsWith("ASK: viber.yml "));
  };
  try {
    writeFiles(dir, { ".claude/viber.yml": `${fs.readFileSync(`${setup}/templates/viber.yml`, "utf-8")}branching:\n  types:\n`, ".claude/checks/findings.md": "- a\n" });
    assert.deepEqual(asked(), [`ASK: viber.yml | migrate -> "${setup}/scripts/migrate.sh" | keep`]);
    fs.rmSync(`${dir}/.claude/checks/findings.md`);
    assert.deepEqual(asked(), []);
  } finally {
    removeDir(dir);
  }
});
