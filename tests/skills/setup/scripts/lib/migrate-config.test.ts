/*
 * The migration of a viber.yml of an earlier schema: text in, text out.
 */
import assert from "node:assert/strict";
import { it } from "node:test";
import { specificationsOf } from "../../../../../viber/skills/full-implementor/scripts/lib/build-config.ts";
import { migrated } from "../../../../../viber/skills/setup/scripts/lib/migrate-config.ts";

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
