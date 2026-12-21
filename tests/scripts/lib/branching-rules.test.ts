/*
 * The reader of the `branching:` group of .claude/viber.yml in
 * branching-rules.ts, through its public function.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { branchingRules, isComplete } from "../../../viber/scripts/lib/branching-rules.ts";

const FEATURE = ["branching:", "  types:", "    feature:", "      base: develop", "      name: feature/{issue}-{slug}", "      target: develop"].join("\n");

test("one type comes back with its three keys", () => {
  assert.deepEqual(branchingRules(FEATURE), {
    present: true,
    types: [{ type: "feature", base: "develop", name: "feature/{issue}-{slug}", target: "develop" }],
  });
});

test("several types come back in file order, whatever groups stand around the group", () => {
  const yaml = [
    "build:",
    "  qa: true",
    "branching:",
    "  types:",
    "    hotfix:",
    "      base: main",
    "      name: hotfix/{slug}",
    "      target: main",
    "    feature:",
    "      base: develop",
    "      name: feature/{issue}-{slug}",
    "      target: develop",
    "directories:",
    "  specifications: specs",
    "",
  ].join("\n");
  const result = branchingRules(yaml);
  assert.deepEqual(result.types.map((t) => t.type), ["hotfix", "feature"]);
  assert.equal(result.types[0].target, "main");
  assert.equal(result.types[1].base, "develop");
});

test("a type lacking keys comes back with the keys it carries only", () => {
  const yaml = ["branching:", "  types:", "    fix:", "      name: fix/{slug}", "    chore:", "      base: main", "      target: main"].join("\n");
  const [fix, chore] = branchingRules(yaml).types;
  assert.deepEqual(fix, { type: "fix", name: "fix/{slug}" });
  assert.deepEqual(chore, { type: "chore", base: "main", target: "main" });
  assert.equal("base" in fix, false);
  assert.equal("name" in chore, false);
});

test("a single-quoted name comes back without its quotes and with its tokens", () => {
  const yaml = ["branching:", "  types:", "    feature:", "      name: 'feature/{issue}-{slug}'"].join("\n");
  assert.equal(branchingRules(yaml).types[0].name, "feature/{issue}-{slug}");
});

test("a missing group and a null text say the group is absent, told apart from an empty group", () => {
  assert.equal(branchingRules("build:\n  qa: true\n").present, false);
  assert.equal(branchingRules(null).present, false);
  assert.deepEqual(branchingRules(null).types, []);
  assert.deepEqual(branchingRules("branching:\n  types:\n"), { present: true, types: [] });
  assert.deepEqual(branchingRules("branching:\n"), { present: true, types: [] });
});

test("a key of the same name outside the group is not read", () => {
  const yaml = ["build:", "  types:", "    feature:", "      base: x", "branching:", "  types:", "    fix:", "      base: main"].join("\n");
  assert.deepEqual(branchingRules(yaml).types, [{ type: "fix", base: "main" }]);
});

test("a type is complete only with base, name and target, an empty value counting as lacking", () => {
  const full = { type: "feature", base: "develop", name: "feature/{slug}", target: "develop" };
  assert.equal(isComplete(full), true);
  for (const key of ["base", "name", "target"] as const) {
    const { [key]: _gone, ...lacking } = full;
    assert.equal(isComplete(lacking), false, `${key} absent`);
    assert.equal(isComplete({ ...full, [key]: "" }), false, `${key} empty`);
  }
  const [read] = branchingRules(["branching:", "  types:", "    fix:", "      base: main", "      name:", "      target: main"].join("\n")).types;
  assert.equal(isComplete(read), false);
});
