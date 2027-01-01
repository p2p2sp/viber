/*
 * simple-report: the failures not repaired a test run's coder writes, the merge of a later report into the earlier ones,
 * the outcome's lines for them, the findings a fix coder left, the candidates for the log a report adds.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { applyCandidates, applyReport, fixResults, mergeReport, outcomeLines, readReport } from "../../../../../viber/skills/simple-implementor/scripts/lib/simple-report.ts";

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

describe("fixResults", () => {
  it("matches findings to the coder's lines by place: one named by both is unfixed, one named by neither fixed", () => {
    const [a, b, c] = ["- important | src/a.ts:3 | x", "- important | src/b.ts:4 | y", "- important | src/c.ts:5 | z"];
    const text = "# Notes\r\n- UNFIXED | `src/a.ts:3` | needs an API\r\nDISPUTE | src/a.ts:3 | fine\r\nDISPUTE | src/b.ts:4 | awaited\r\n";
    assert.deepEqual(fixResults([a, b, c], text), { fixed: [c], unfixed: [a], disputed: [b], notes: ["- unfixed | `src/a.ts:3` | needs an API", "- dispute | src/a.ts:3 | fine", "- dispute | src/b.ts:4 | awaited"] });
  });

  it("findings of one place are disputed only with a DISPUTE line for each, else one of them was fixed", () => {
    const [a, b] = ["- important | - | x", "- important | - | y"];
    assert.deepEqual(fixResults([a, b], "DISPUTE | - | y holds\n"), { fixed: [a, b], unfixed: [], disputed: [], notes: ["- dispute | - | y holds"] });
    assert.deepEqual(fixResults([a, b], "DISPUTE | - | x holds\nDISPUTE | - | y holds\n").disputed, [a, b]);
  });
});

describe("applyCandidates", () => {
  const A = { kind: "test" as const, path: "-", text: "a: 1 | old | base" };

  it("adds the tests judged old or unstable, a test once whatever its reason, and none judged parallel", () => {
    const text = "JUDGED | a: 1 | unstable | passed alone\nJUDGED | b: 2 | parallel | other session\nJUDGED | c: 3 | unstable | passed alone\n";
    assert.deepEqual(applyCandidates("/repo", [A], text, true), [A, { kind: "test", path: "-", text: "c: 3 | unstable | passed alone" }]);
  });

  it("adds a test judged old after a parallel failure of it", () => {
    assert.deepEqual(applyCandidates("/repo", [], "JUDGED | a: 1 | parallel | other session\nJUDGED | a: 1 | old | base\n", true), [A]);
  });

  it("adds no judged test of a coder that judges none, and no cause for a deviation or a decision", () => {
    assert.deepEqual(applyCandidates("/repo", [], "JUDGED | a: 1 | old | base\nDEVIATION: the fact | the change\nDECISION | open | chosen\nCAUSE | src/a.ts | the index began at 1\n", false), [{ kind: "cause", path: "src/a.ts", text: "the index began at 1" }]);
  });
});
