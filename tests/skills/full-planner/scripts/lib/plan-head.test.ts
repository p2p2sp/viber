/*
 * The rules of plan-head.ts on what stands above the tasks of a draft: the
 * title and the sections with the requirements and the technical facts.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { checkHead, phasesFix } from "../../../../../viber/skills/full-planner/scripts/lib/plan-head.ts";
import { parsePlan, specSections } from "../../../../../viber/skills/full-planner/scripts/lib/plan-parse.ts";

/** The check of a draft holding `body` under its title, the first line of `body` being line 3. */
const check = (body: string) => checkHead(parsePlan(`# T\n\n${body}`));
const fixes = (body: string): string[] => check(body).fix;

const REQ = "## Requirements\n\n- R1: It works.\n\n## Out of scope\n\n- Nothing.\n";

describe("checkHead sections", () => {
  it("takes every section in order, paths in Contracts and Code only", () => {
    const body = `${REQ}\n## Must not change\n\n- a\n\n## Decisions\n\n- D1: b\n\n## Contracts\n\n\`\`\`\nsrc/a.ts {{x}}\n## Any\n\`\`\`\n\n## Constraints\n\n- c\n\n## Tests\n\nd\n\n## Root cause\n\ne\n\n## Assumed\n\n- f\n\n## Code\n\n- src/a/b.ts:10-20 | reads the row | R1\n`;
    assert.deepEqual(check(body), { fix: [], open: [] });
  });

  it("refuses an unknown, a repeated, an empty and a misplaced section, and a missing mandatory one", () => {
    assert.match(fixes(`${REQ}\n## Goal\n\nWhy.\n`).join("\n"), /^FIX: line 11: unknown section 'Goal'/);
    assert.deepEqual(fixes(`${REQ}\n## Out of scope\n\n- x\n`), ["FIX: line 11: section 'Out of scope' appears twice"]);
    assert.deepEqual(fixes(`${REQ}\n## Assumed\n\n`), ["FIX: line 11: section 'Assumed' is empty: fill it or remove its heading"]);
    assert.match(fixes(`${REQ}\n## Assumed\n\n- x\n\n## Tests\n\ny\n`).join("\n"), /^FIX: line 15: section 'Tests' is out of order/);
    assert.deepEqual(fixes("## Requirements\n\n- R1: x\n"), ["FIX: mandatory section 'Out of scope' is missing"]);
  });

  it("refuses a line outside the sections and a template placeholder", () => {
    assert.match(fixes(`Intro.\n\n${REQ}`).join("\n"), /^FIX: line 3: only the title and OPEN:/);
    assert.deepEqual(fixes(`${REQ}- {{x}}\n`), ["FIX: line 10: a template placeholder is left: fill it"]);
  });

  it("refuses a code block outside Contracts and one never closed", () => {
    assert.deepEqual(fixes(`${REQ}\n## Constraints\n\n\`\`\`\nx\n\`\`\`\n`), ["FIX: line 13: code block outside Contracts"]);
    assert.deepEqual(fixes(`${REQ}\n## Contracts\n\n\`\`\`\nx\n\n## Tasks\n`), ["FIX: line 13: code block never closed"]);
  });

  it("a longer or a tilde fence holds a shorter one, no heading or path in it read", () => {
    for (const [open, close] of [["````md", "````"], ["~~~", "~~~"]]) {
      const block = `${open}\n\`\`\`\n## Tasks\nOPEN: x\n${close}\n`;
      const body = `${REQ}\n## Contracts\n\n${block}\n## Assumed\n\n- f\n`;
      assert.deepEqual(check(body), { fix: [], open: [] }, open);
      const text = `# T\n\n${body}\n## Tasks\n\n### T1 - a\n`;
      assert.deepEqual([parsePlan(text).tasks.length, [...specSections(text).keys()]], [1, ["Requirements", "Out of scope", "Contracts", "Assumed", "Tasks"]], open);
      assert.deepEqual(fixes(`${REQ}\n## Assumed\n\n${block}`), ["FIX: line 13: code block outside Contracts"], open);
    }
    assert.deepEqual(fixes(`${REQ}\n## Contracts\n\n\`\`\`\`\n\`\`\`\n`), ["FIX: line 13: code block never closed"]);
  });

  it("refuses a file path outside Contracts and Code, a link and a bare name left alone", () => {
    assert.match(fixes(`${REQ}- It keeps \`src/a/b.ts\`.\n`).join("\n"), /^FIX: line 10: file path 'src\/a\/b\.ts'/);
    assert.deepEqual(fixes(`${REQ}- As prototype.html and https://a.b/c/d.html show, 1/2.5.\n`), []);
  });
});

describe("checkHead items", () => {
  const items = (lines: string): string[] => fixes(`## Requirements\n\n- R1: a\n${lines}\n## Out of scope\n\n- Nothing.\n`);

  it("takes sub-items and other indented lines under an R", () => {
    assert.deepEqual(items("  - R1.1: the list\n  - R1.2: the feed\n- R2: b\n  Given a list, R2.1 holds.\n"), []);
  });

  // Changed on purpose: the code map names an R by its number, so one that went leaves a gap.
  it("takes a gap in the numbers, of an R, a sub-item and a D", () => {
    assert.deepEqual(items("- R3: b\n"), []);
    assert.deepEqual(items("  - R1.2: b\n"), []);
    assert.deepEqual(fixes(`${REQ}\n## Decisions\n\n- D2: x\n`), []);
  });

  it("names an R a line of Code gives that a gap left out", () => {
    assert.ok(fixes(`${REQ.replace("- R1: ", "- R2: ")}\n## Code\n\n- src/a.ts | x | R1\n`).some((line) => line.endsWith("Code names R1, which Requirements does not hold")));
  });

  it("refuses a number given twice or out of order, a line that is no item and a malformed sub-item", () => {
    assert.deepEqual(items("- R1: b\n"), ["FIX: line 6: R1 stands below R1: number the items upwards, each number once"]);
    assert.deepEqual(items("prose\n"), ["FIX: line 6: line is no '- R<n>: ' item: make it one, or indent it under its item"]);
    assert.deepEqual(items("  - R2.1: b\n"), ["FIX: line 6: R2.1 is out of place: a sub-item of R1 is R1.<k>, numbered upwards, each number once"]);
    assert.deepEqual(items("  - R1.2: b\n  - R1.1: c\n"), ["FIX: line 7: R1.1 is out of place: a sub-item of R1 is R1.<k>, numbered upwards, each number once"]);
    assert.deepEqual(items("  - R1.1 b\n"), ["FIX: line 6: sub-item must be '  - R<n>.<k>: <place or case>'"]);
  });

  it("refuses a line of Code that is no entry or names an R not declared", () => {
    const line = "FIX: line 13: line of Code must be '- <path>[:<lines>] | <what is there today> | <R ids>'";
    assert.deepEqual(fixes(`${REQ}\n## Code\n\n- src/a.ts reads the row\n`), [line]);
    assert.deepEqual(fixes(`${REQ}\n## Code\n\n- src/a.ts | x | whatever\n`), [line]);
    assert.deepEqual(fixes(`${REQ}\n## Code\n\n- src/a.ts | x | R1, R2.1\n`), ["FIX: line 13: Code names R2, which Requirements does not hold"]);
  });
});

describe("checkHead gaps", () => {
  it("prints an OPEN: line and a line carrying the marker, in line order, a mention left alone", () => {
    const body = "OPEN: which one?\n\n## Requirements\n\n- R1: It works. [?] How fast?\n- R2: No line ends with `[?]`.\n- R3: It works. `[?]` How fast?\n\n## Out of scope\n\n- Nothing.\n";
    assert.deepEqual(check(body), { fix: [], open: ["OPEN: line 3: which one?", "OPEN: line 7: - R1: It works. [?] How fast?", "OPEN: line 9: - R3: It works. `[?]` How fast?"] });
  });
});

describe("phasesFix", () => {
  it("a longer fence holds a shorter one; a block never closed is told by its first line", () => {
    const open = "### P1 - one\n\n````md\n```\n### no heading\n";
    assert.deepEqual(phasesFix(`${open}\`\`\`\`\n\n### P2 - two\n`, "p.md"), []);
    assert.deepEqual(phasesFix(open, "p.md"), ["FIX: line 3 of p.md: code block never closed"]);
  });

  it("takes phases numbered from P1, a code block and a built mark among them", () => {
    assert.deepEqual(phasesFix("Shared: a.\n\n### P1 - one (built)\n\n```\n### no heading\n```\n\n### P2 - two\n", "p.md"), []);
  });

  it("refuses a gap, a malformed heading and a file with no phase", () => {
    assert.deepEqual(phasesFix("### P1 - one\n### P3 - three\n### Two\n", "p.md"), [
      "FIX: line 2 of p.md: expected P2, found P3: number from 1 without gaps",
      "FIX: line 3 of p.md: phase heading must be '### P<n> - <title>'",
    ]);
    assert.deepEqual(phasesFix("Shared only.\n", "p.md"), ["FIX: line 1 of p.md: holds no '### P1 - <title>' heading"]);
  });
});
