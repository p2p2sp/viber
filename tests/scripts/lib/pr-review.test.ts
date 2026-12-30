import assert from "node:assert/strict";
import { it } from "node:test";
import { buildReview, parseFindings, patchLines, type Finding } from "../../../viber/scripts/lib/pr-review.ts";

const PATCH = ["@@ -1,3 +1,4 @@ head", " a", "-b", "+B", "+c", " d", "@@ -20 +21,2 @@", " x", "+y", "\\ No newline at end of file"].join("\n");

const finding = (over: Partial<Finding>): Finding => ({ file: "src/a.ts", line: 4, severity: "", summary: "s", scenario: "", ...over });

it("patchLines holds the new-side numbers of the added and context lines of every hunk", () => {
  assert.deepEqual([...patchLines(PATCH)], [1, 2, 3, 4, 21, 22]);
  assert.deepEqual([...patchLines("Binary files differ")], []);
});

it("buildReview puts a finding on a shown line inline and every other one in the text, with its link", () => {
  const findings = [
    finding({ severity: "important", scenario: "it breaks" }),
    finding({ line: 5 }),
    finding({ file: "src/b c.ts", line: null, summary: "whole file" }),
  ];
  const review = buildReview(findings, new Map([["src/a.ts", patchLines(PATCH)]]), "https://h/o/r/blob/abc", "abc");
  assert.deepEqual([review.inline, review.outside], [1, 2]);
  assert.deepEqual(review.payload, {
    commit_id: "abc",
    event: "COMMENT",
    comments: [{ path: "src/a.ts", line: 4, side: "RIGHT", body: "**important**: s\n\nFailure scenario: it breaks" }],
    body: "## Findings outside the diff\n\n### `src/a.ts:5`\n\ns\n\nhttps://h/o/r/blob/abc/src/a.ts#L5\n\n### `src/b c.ts`\n\nwhole file\n\nhttps://h/o/r/blob/abc/src/b%20c.ts",
  });
  assert.equal("body" in buildReview([findings[0]], new Map([["src/a.ts", patchLines(PATCH)]]), "", "abc").payload, false);
});

it("parseFindings reads a findings file and says why one holds nothing to post", () => {
  const text = JSON.stringify([
    { file: ".\\src\\a.ts", line: "7", severity: "nit", summary: " s ", failure_scenario: "f" },
    { file: "b.ts", line: 0, summary: "s" },
  ]);
  assert.deepEqual(parseFindings(`\uFEFF${text}`), [
    { file: "src/a.ts", line: 7, severity: "nit", summary: "s", scenario: "f" },
    { file: "b.ts", line: null, severity: "", summary: "s", scenario: "" },
  ]);
  assert.equal(parseFindings("nope"), "the findings file is not JSON");
  assert.equal(parseFindings("{}"), "the findings file is not a JSON array");
  assert.equal(parseFindings("[]"), "the findings file holds no finding");
  assert.equal(parseFindings('[{"file":"a.ts","summary":"s"},{"file":"a.ts"}]'), "finding 2 has no file or no summary");
});
