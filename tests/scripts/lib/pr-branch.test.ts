/*
 * The matching of a branch to a type of the `branching:` group in pr-branch.ts,
 * through its public functions.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { matchType, targetOf } from "../../../viber/scripts/lib/pr-branch.ts";

const type = (key: string, name: string, target: string) => ({ type: key, base: target, name, target });

test("a branch starting with the literal text of a name before its first brace matches that type", () => {
  const feature = type("feature", "feature/{issue}-{slug}", "develop");
  assert.equal(matchType([feature], "feature/12-login"), feature);
  assert.equal(matchType([feature], "bugfix/12-login"), null);
});

test("the longest matching prefix wins whatever the order of the types", () => {
  const short = type("feature", "feature/{slug}", "develop");
  const long = type("sub", "feature/ui/{slug}", "ui");
  assert.equal(matchType([short, long], "feature/ui/button"), long);
  assert.equal(matchType([long, short], "feature/ui/button"), long);
  assert.equal(matchType([long, short], "feature/api"), short);
});

test("a name with no literal text before its first brace matches no branch", () => {
  assert.equal(matchType([type("any", "{slug}", "main")], "anything"), null);
  assert.equal(matchType([type("any", "{issue}-{slug}", "main")], "12-login"), null);
});

test("a name with no brace is a literal prefix", () => {
  const fixed = type("release", "release", "main");
  assert.equal(matchType([fixed], "release"), fixed);
});

test("a type without a name never matches", () => {
  assert.equal(matchType([{ type: "x", target: "main" }], "x/1"), null);
});

test("targetOf reads the group of the text and answers the target of the matching type", () => {
  const yaml = ["branching:", "  types:", "    feature:", "      base: develop", "      name: feature/{slug}", "      target: develop"].join("\n");
  assert.equal(targetOf(yaml, "feature/login"), "develop");
  assert.equal(targetOf(yaml, "chore/login"), "");
  assert.equal(targetOf(null, "feature/login"), "");
});
