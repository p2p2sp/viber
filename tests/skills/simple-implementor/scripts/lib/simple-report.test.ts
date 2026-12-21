/*
 * simple-report: the failures not repaired a test run's coder writes, the merge of a later report into the earlier ones,
 * the outcome's lines for them.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { applyReport, mergeReport, outcomeLines, readReport } from "../../../../../viber/skills/simple-implementor/scripts/lib/simple-report.ts";

describe("readReport", () => {
  // Changed on purpose: the final test run runs only the touched tests again, so Missing and Not started lines are other lines.
  it("gives the judged failures, every other line ignored", () => {
    const text = [
      "# Report",
      "- Missing | unit | the root CLAUDE.md names none",
      "- Not started | billing | Docker is off",
      "JUDGED | suite a: case 1 | old | fails at the base too",
      "- JUDGED | suite b: case 2 | unstable | passed alone",
      "JUDGED | x | sometimes | not a kind",
      "Some prose | with bars | in it",
    ].join("\n");
    assert.deepEqual(readReport(text), { judged: ["suite a: case 1 | old | fails at the base too", "suite b: case 2 | unstable | passed alone"] });
  });

  it("reads a report with CRLF line ends", () => {
    assert.deepEqual(readReport("JUDGED | a | old | base\r\n"), { judged: ["a | old | base"] });
  });

  it("gives an empty list for a text with none", () => {
    assert.deepEqual(readReport("nothing\n"), { judged: [] });
  });
});

describe("mergeReport", () => {
  it("adds the judged failures, a test judged again listed once whatever its kind or reason", () => {
    const merged = mergeReport({ judged: ["a: 1 | old | base"] }, { judged: ["a: 1 | unstable | passed alone", "b: 2 | parallel | other session"] });
    assert.deepEqual(merged.judged, ["a: 1 | old | base", "b: 2 | parallel | other session"]);
  });
});

describe("applyReport", () => {
  const earlier = { judged: ["a: 1 | old | base"] };

  it("a dispatch that wrote no report leaves the list as it was", () => {
    assert.deepEqual(applyReport(earlier, null), earlier);
  });

  it("a report with no lines keeps the judged ones", () => {
    assert.deepEqual(applyReport(earlier, ""), earlier);
  });

  it("merges a report text", () => {
    assert.deepEqual(applyReport(earlier, "JUDGED | b | old | base\n"), { judged: ["a: 1 | old | base", "b | old | base"] });
  });
});

describe("outcomeLines", () => {
  it("words the failures not repaired as lines of the outcome's notes", () => {
    assert.deepEqual(outcomeLines({ judged: ["a: 1 | old | base"] }), ["- tests | not repaired | a: 1 | old | base"]);
  });

  it("gives no line for an empty list", () => {
    assert.deepEqual(outcomeLines({ judged: [] }), []);
  });
});
