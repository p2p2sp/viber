/*
 * findings-register.ts: the classes read from the check-writer's note and the
 * lines of the register.
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { classesIn, recurrencesIn, withClasses, withFindings, withoutClasses } from "../../../viber/scripts/lib/findings-register.ts";

const line = (name: string, date = "2026-01-01", build = "old-P1"): string => `- ${name} | a.ts | ${date} | ${build}`;
const linesOf = (register: string): string[] => register.split("\n").filter((each) => each.startsWith("- "));

test("a finding is kept once a review, and again when another review reports it", () => {
  const once = withFindings([], "T1", ["- a", "- b\n  quote"]);
  const twice = withFindings(once, "T1", ["- b\n  another quote", "- c"]);
  assert.deepEqual(withFindings(twice, "final", ["- a"]).map(({ review, text }) => `${review} ${text}`), ["T1 - a", "T1 - b\n  quote", "T1 - c", "final - a"]);
});

test("the note's classes: each once, the file repo-relative whatever its writing, other lines ignored", () => {
  const note = "class: missing-await | src\\a.ts\n- class: `raw-sql` | `/r/src/b.ts:12`\nclass: missing-await | src/c.ts\nclass: none\nclass: | src/d.ts\nruled: no-foo | kept | x\n";
  assert.deepEqual(classesIn(note, "/r"), [
    { name: "missing-await", file: "src/a.ts" },
    { name: "raw-sql", file: "src/b.ts" },
  ]);
});

test("a new class gets a line with its file, date and build; one the register holds keeps its own", () => {
  const first = withClasses(null, [{ name: "raw-sql", file: "src/b.ts" }], "2026-12-28", "one-P1");
  assert.deepEqual(linesOf(first), ["- raw-sql | src/b.ts | 2026-12-28 | one-P1"]);
  const second = withClasses(first, [{ name: "raw-sql", file: "src/z.ts" }, { name: "missing-await", file: "src/a.ts" }], "2026-12-29", "two-P1");
  assert.deepEqual(linesOf(second), ["- raw-sql | src/b.ts | 2026-12-28 | one-P1", "- missing-await | src/a.ts | 2026-12-29 | two-P1"]);
  assert.ok(second.startsWith(first.trimEnd()));
});

test("a 51st line drops the oldest by date, wherever a merge left it", () => {
  const held = Array.from({ length: 50 }, (_, i) => line(`c${i}`, i === 7 ? "2025-12-31" : "2026-01-01"));
  const names = linesOf(withClasses(`# Mine\n\n${held.join("\n")}\n`, [{ name: "new", file: "b.ts" }], "2026-12-29", "two-P1"));
  assert.equal(names.length, 50);
  assert.ok(!names.some((each) => each.startsWith("- c7 ")));
  assert.equal(names[49], "- new | b.ts | 2026-12-29 | two-P1");
});

test("a 51st line drops the oldest line itself when a merge left a newer one of its class above it", () => {
  const held = [line("twice", "2026-03-01", "newer-P1"), ...Array.from({ length: 48 }, (_, i) => line(`c${i}`, "2026-02-01")), line("twice", "2026-01-01", "oldest-P1")];
  const kept = linesOf(withClasses(`# Mine\n\n${held.join("\n")}\n`, [{ name: "new", file: "b.ts" }], "2026-12-29", "two-P1"));
  assert.deepEqual(kept, [...held.slice(0, 49), "- new | b.ts | 2026-12-29 | two-P1"]);
});

test("a class recurs only with a line of another build: one of this build, one that dropped out and a new one do not", () => {
  const held = Array.from({ length: 50 }, (_, i) => line(`c${i}`, i === 0 ? "2025-12-31" : "2026-01-01"));
  const register = withClasses(`# Mine\n\n${held.join("\n")}\n`, [{ name: "twice-here", file: "b.ts" }], "2026-12-29", "two-P1");
  const note = ["c0", "c1", "twice-here", "never-seen"].map((name) => `recurring: ${name} | written | no-${name} | known: 0`).join("\n");
  assert.deepEqual(recurrencesIn(note, register, "two-P1").map(({ name }) => name), ["c1"]);
});

test("the note's recurring lines: the check with its old violations, or the reason of a refusal; the last line of a class stands", () => {
  const register = ["a", "b", "c", "d"].map((name) => line(name)).join("\n");
  const note = "recurring: a | refused | early\n- recurring: `a` | written | `.claude/checks/defs/no-a.mts` | known: 3\nrecurring: b | covered | no-b\nrecurring: c | refused | seen only by running | code\nrecurring: d | postponed\n";
  assert.deepEqual(recurrencesIn(note, register, "two-P1"), [
    { name: "a", check: "no-a", known: 3 },
    { name: "b", check: "no-b" },
    { name: "c", refused: "seen only by running | code" },
  ]);
});

test("every line of a class leaves, the rest of the register stays as it is", () => {
  const text = `# Mine\r\n\n${line("a")}\n${line("ab")}\n${line("a", "2026-02-01", "newer-P1")}\nby hand\n`;
  assert.equal(withoutClasses(text, ["a"]), `# Mine\r\n\n${line("ab")}\nby hand\n`);
});
