/*
 * The matching of a branch to a type of the `branching:` group in pr-branch.ts,
 * through its public functions.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { issueOf, matchType, targetOf } from "../../../viber/scripts/lib/pr-branch.ts";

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

test("a type lacking base, name or target is skipped: no match when it is the only one", () => {
  const lacking: Array<[string, { type: string; base?: string; name?: string; target?: string }]> = [
    ["base", { type: "x", name: "x/{slug}", target: "main" }],
    ["target", { type: "x", base: "main", name: "x/{slug}" }],
    ["name", { type: "x", base: "main", target: "main" }],
  ];
  for (const [, incomplete] of lacking) assert.equal(matchType([incomplete], "x/1"), null);
});

test("a type holding a key empty is incomplete", () => {
  const complete = type("feature", "feature/{slug}", "develop");
  for (const key of ["base", "target"]) {
    const unfinished = { ...type("ui", "feature/ui-{slug}", "develop"), [key]: "" };
    assert.equal(matchType([complete, unfinished], "feature/ui-button"), complete, key);
    assert.equal(matchType([unfinished], "feature/ui-button"), null, key);
  }
});

test("an incomplete type with the longer prefix gives way to a complete one with the shorter prefix", () => {
  const complete = type("feature", "feature/{slug}", "develop");
  const incomplete = { type: "sub", name: "feature/ui/{slug}", target: "ui" };
  assert.equal(matchType([incomplete, complete], "feature/ui/button"), complete);
  assert.equal(matchType([complete, incomplete], "feature/ui/button"), complete);
});

test("targetOf reads the group of the text and answers the target of the matching type", () => {
  const yaml = ["branching:", "  types:", "    feature:", "      base: develop", "      name: feature/{slug}", "      target: develop"].join("\n");
  assert.equal(targetOf(yaml, "feature/login"), "develop");
  assert.equal(targetOf(yaml, "chore/login"), "");
  assert.equal(targetOf(null, "feature/login"), "");
});

const feature = (name: string) =>
  ["branching:", "  types:", "    feature:", "      base: develop", `      name: ${name}`, "      target: develop"].join("\n");

test("issueOf reads the digits at the place of {issue} whether it stands before or after {slug}", () => {
  assert.equal(issueOf(feature("feature/{issue}-{slug}"), "feature/12-login"), "12");
  assert.equal(issueOf(feature("feature/{slug}-{issue}"), "feature/login-34"), "34");
});

test("issueOf answers none unless the whole branch name matches the pattern", () => {
  assert.equal(issueOf(feature("feature/{issue}-{slug}"), "feature/12"), "");
  assert.equal(issueOf(feature("feature/{issue}-{slug}"), "feature/x12-login"), "");
  assert.equal(issueOf(feature("feature/{slug}-{issue}"), "feature/login-34-more"), "");
  assert.equal(issueOf(feature("feature/{issue}-{slug}"), "chore/12-login"), "");
  assert.equal(issueOf(feature("feature/{slug}"), "feature/login"), "");
  assert.equal(issueOf(null, "feature/12-login"), "");
});

test("issueOf takes literal text of the name literally, regex characters included", () => {
  assert.equal(issueOf(feature("feat.ure/{issue}-{slug}"), "featXure/12-login"), "");
  assert.equal(issueOf(feature("feat.ure/{issue}-{slug}"), "feat.ure/12-login"), "12");
});
