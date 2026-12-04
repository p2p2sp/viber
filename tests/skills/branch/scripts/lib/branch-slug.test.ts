/*
 * The slug and name functions of the branch skill.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { nameOf, slugOf } from "../../../../../viber/skills/branch/scripts/lib/branch-slug.ts";

test("the slug is lowercase, folds diacritics to ASCII, joins every other run with one hyphen and has none at the edges", () => {
  assert.equal(slugOf("Add Login"), "add-login");
  assert.equal(slugOf("  --Fix: crash (v2)!!  "), "fix-crash-v2");
  assert.equal(slugOf("Zażółć gęślą jaźń Åse Crème"), "zazolc-gesla-jazn-ase-creme");
  assert.equal(slugOf("Łódź Ørsted Đurđevac Straße Æther"), "lodz-orsted-durdevac-strasse-aether");
  assert.equal(slugOf("Œuvre"), "oeuvre");
});

test("a slug over 40 characters is cut at the last word boundary within 40", () => {
  // The 40th character ends a word: kept whole.
  assert.equal(slugOf("aaaaaaaaaa bbbbbbbbbb cccccccccc ddddddd eeee"), "aaaaaaaaaa-bbbbbbbbbb-cccccccccc-ddddddd");
  // The 40th character lies inside a word: that word goes.
  assert.equal(slugOf("aaaaaaaaaa bbbbbbbbbb cccccccccc dddddddd eeee"), "aaaaaaaaaa-bbbbbbbbbb-cccccccccc");
  assert.equal(slugOf("aaaaaaaaaa bbbbbbbbbb cccccccccc ddddddddd"), "aaaaaaaaaa-bbbbbbbbbb-cccccccccc");
  assert.equal(slugOf("a".repeat(40)), "a".repeat(40));
});

test("a first word over 40 characters is cut hard at 40", () => {
  assert.equal(slugOf(`${"x".repeat(50)} tail`), "x".repeat(40));
});

test("a cut that falls on a hyphen leaves no hyphen at the end", () => {
  assert.equal(slugOf(`${"a".repeat(39)} bbb`), "a".repeat(39));
  assert.equal(slugOf(`${"a".repeat(40)} bbb`), "a".repeat(40));
  assert.equal(slugOf(`${"a".repeat(45)}-bbb`), "a".repeat(40));
});

test("a text with no a-z0-9 character after folding gives an empty slug", () => {
  assert.equal(slugOf("!!! ---"), "");
  assert.equal(slugOf(""), "");
  assert.equal(slugOf("  \u00b7\u2014 "), "");
});

test("the name replaces {slug} and {issue}", () => {
  assert.equal(nameOf("feature/{issue}-{slug}", "add-login", "123"), "feature/123-add-login");
  assert.equal(nameOf("fix/{slug}", "add-login"), "fix/add-login");
});

test("without an issue {issue} disappears with one - _ or . directly after it", () => {
  assert.equal(nameOf("feature/{issue}-{slug}", "add-login"), "feature/add-login");
  assert.equal(nameOf("feature/{issue}_{slug}", "add-login"), "feature/add-login");
  assert.equal(nameOf("feature/{issue}.{slug}", "add-login"), "feature/add-login");
  assert.equal(nameOf("feature/{issue}--{slug}", "add-login"), "feature/-add-login");
  assert.equal(nameOf("{slug}-{issue}", "add-login"), "add-login-");
});
