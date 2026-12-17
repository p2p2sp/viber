/*
 * simple-report: the three lists a test run's coder writes (R14), the merge of a later report into the earlier ones (R17, R18),
 * the outcome's lines for them (R15).
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { applyReport, mergeReport, outcomeLines, readReport } from "../../../../../viber/skills/simple-implementor/scripts/lib/simple-report.ts";

describe("readReport", () => {
  it("gives the missing kinds, the integration tests not run and the judged failures, every other line ignored", () => {
    const text = [
      "# Report",
      "- Missing | unit | the root CLAUDE.md names none",
      "- Missing | integration | none either",
      "- Not started | billing | Docker is off",
      "- Not started | api | the start command fails",
      "JUDGED | suite a: case 1 | old | fails at the base too",
      "- JUDGED | suite b: case 2 | unstable | passed alone",
      "- Missing | e2e | not a kind",
      "JUDGED | x | sometimes | not a kind",
      "Some prose | with bars | in it",
    ].join("\n");
    assert.deepEqual(readReport(text), {
      missing: ["unit", "integration"],
      notStarted: ["billing | Docker is off", "api | the start command fails"],
      judged: ["suite a: case 1 | old | fails at the base too", "suite b: case 2 | unstable | passed alone"],
    });
  });

  it("reads a report with CRLF line ends", () => {
    assert.deepEqual(readReport("- Missing | unit | none\r\n- Not started | billing | Docker is off\r\n"), { missing: ["unit"], notStarted: ["billing | Docker is off"], judged: [] });
  });

  it("gives empty lists for a text with none", () => {
    assert.deepEqual(readReport("nothing\n"), { missing: [], notStarted: [], judged: [] });
  });
});

describe("mergeReport", () => {
  const earlier = { missing: ["unit", "integration"], notStarted: ["billing | Docker is off"], judged: ["a: 1 | old | base"] };

  it("takes the later report's missing commands and integration tests not run in place of the earlier ones", () => {
    assert.deepEqual(mergeReport(earlier, { missing: ["unit"], notStarted: ["api | down"], judged: [] }), { missing: ["unit"], notStarted: ["api | down"], judged: ["a: 1 | old | base"] });
  });

  it("empty later lists clear the earlier ones", () => {
    assert.deepEqual(mergeReport(earlier, { missing: [], notStarted: [], judged: [] }), { missing: [], notStarted: [], judged: ["a: 1 | old | base"] });
  });

  it("adds the judged failures, a test judged again listed once whatever its kind or reason", () => {
    const merged = mergeReport(earlier, { missing: [], notStarted: [], judged: ["a: 1 | unstable | passed alone", "b: 2 | parallel | other session"] });
    assert.deepEqual(merged.judged, ["a: 1 | old | base", "b: 2 | parallel | other session"]);
  });
});

describe("applyReport", () => {
  const earlier = { missing: ["unit"], notStarted: ["billing | Docker is off"], judged: ["a: 1 | old | base"] };

  it("a dispatch that wrote no report leaves every list as it was", () => {
    assert.deepEqual(applyReport(earlier, null), earlier);
  });

  it("a report with no lines clears the missing commands and the integration tests not run and keeps the judged ones", () => {
    assert.deepEqual(applyReport(earlier, ""), { missing: [], notStarted: [], judged: ["a: 1 | old | base"] });
  });

  it("merges a report text", () => {
    assert.deepEqual(applyReport(earlier, "- Missing | integration | none\nJUDGED | b | old | base\n"), { missing: ["integration"], notStarted: [], judged: ["a: 1 | old | base", "b | old | base"] });
  });
});

describe("outcomeLines", () => {
  it("words the missing commands, the integration tests not run and the failures not repaired as lines of the outcome's notes", () => {
    assert.deepEqual(outcomeLines({ missing: ["unit", "integration"], notStarted: ["billing | Docker is off"], judged: ["a: 1 | old | base"] }), [
      "- tests | no command in the root CLAUDE.md | all unit and component tests",
      "- tests | no command in the root CLAUDE.md | one package's integration tests",
      "- tests | integration tests did not run | billing | Docker is off",
      "- tests | not repaired | a: 1 | old | base",
    ]);
  });

  it("gives no line for empty lists", () => {
    assert.deepEqual(outcomeLines({ missing: [], notStarted: [], judged: [] }), []);
  });
});
