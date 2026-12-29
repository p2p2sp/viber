/*
 * parseStages: the `## <n>. <goal>` headings in order, each with the paths of
 * the `Files:` line under it; the free lines above them are no stage.
 * cutStage: what the coder of one stage is handed.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { cutStage, parseStages, unclosedBlock } from "../../../../../viber/skills/simple-implementor/scripts/lib/simple-stages.ts";

describe("parseStages", () => {
  it("reads each heading and its Files line, in plan order", () => {
    const plan = "Plan: /p/plan.md\nThe facts.\nFiles: not/a/stage.ts\n\n## 1. Add the parser\nFiles: a.ts, `b\\c.ts`\n\n## 2. Wire it in\n";
    assert.deepEqual(parseStages(plan), [
      { num: 1, goal: "Add the parser", files: ["a.ts", "b/c.ts"] },
      { num: 2, goal: "Wire it in", files: [] },
    ]);
  });

  it("no stage heading: none", () => {
    assert.deepEqual(parseStages("# Plan\n\n## Notes\nFiles: a.ts\n"), []);
  });
});

describe("cutStage", () => {
  const PLAN = [
    "Invoke the viber:simple-implementor skill to implement this plan.", "Plan: /p/plan.md", "Issue: #7", "Mockup: m.html",
    "- binds all", "- [stages 1, 3] binds one and three", "  - its detail", "[stages 2-3] the shape", "```ts", "## 9. no heading", "```", "Assumed: guess", "",
    "## Phases", "", "- phase fact", "", "### P2 - Later", "",
    "## 1. Read", "Files: a.ts", "- fact one", "", "## 2. Write", "Screen: the form", "- fact two", "```", "Files: not/a/field", "```", "", "## 3. Show", "",
  ].join("\n");

  it("holds the stage's own facts, the shared ones that bind it and the goals of the others", () => {
    assert.equal(
      cutStage(PLAN, 1).text,
      [
        "# Stage 2 - Write", "Screen: the form", "", "## Facts of this stage", "", "- fact two", "```", "Files: not/a/field", "```", "",
        "## Shared facts", "", "- binds all", "[stages 2-3] the shape", "```ts", "## 9. no heading", "```", "Assumed: guess", "",
        "## Built before", "", "- Stage 1 - Read | Files: a.ts", "", "## Built later, not by you", "", "- Stage 3 - Show", "",
      ].join("\n"),
    );
    const three = cutStage(PLAN, 2).text;
    assert.ok(three.includes("  - its detail") && three.includes("the shape") && !three.includes("fact two"));
  });

  it("hands the mockup to the stages with a Screen line, to every stage of a plan with none", () => {
    assert.deepEqual([0, 1, 2].map((index) => cutStage(PLAN, index).mockup), [false, true, false]);
    assert.equal(cutStage("## 1. A\n\n## 2. B\n", 0).mockup, true);
  });

  it("loses no fact: a mark naming a stage the plan lacks binds all, a section of another name is shared", () => {
    const text = cutStage("[stages 1, 8] odd mark\n\n## Notes\n- noted\n\n## 1. A\n\n## 2. B\n", 1).text;
    assert.ok(text.includes("odd mark") && text.includes("- noted"));
  });

  it("a mark with a reversed range binds every stage", () => {
    for (const mark of ["[stages 2-1]", "[stages 1, 3-2]"]) {
      const plan = `- ${mark} must keep X\n\n## 1. A\n\n## 2. B\n\n## 3. C\n`;
      for (const index of [0, 1, 2]) assert.ok(cutStage(plan, index).text.includes("must keep X"), `${mark} in stage ${index + 1}`);
    }
  });

  it("keeps facts that only look like the script's lines or a mark, and reads a bulleted Screen", () => {
    const plan = "Plan: p.md\n- Plan: free accounts export 100 rows\n- The row:\n  - Issue: its number\n- Stage 1: Lead, grey\n\n## 1. A\n- Screen: list\n\n## 2. B\n";
    const { text } = cutStage(plan, 1);
    for (const fact of ["free accounts", "  - Issue: its number", "Stage 1: Lead"]) assert.ok(text.includes(fact), fact);
    assert.ok(!text.includes("p.md"));
    assert.deepEqual([0, 1].map((index) => cutStage(plan, index).mockup), [true, false]);
  });

  it("a code line closed on itself hides no stage; a block never closed is told", () => {
    const plan = "## 1. A\n```npm test``` first\n\n## 2. B\n";
    assert.deepEqual([parseStages(plan).length, unclosedBlock(plan)], [2, false]);
    assert.equal(unclosedBlock("## 1. A\n```\n\n## 2. B\n"), true);
  });

  it("a block closes only on a fence of its own mark, no shorter and with no info", () => {
    for (const [open, inner, close] of [["````md", "```", "````"], ["~~~", "```", "~~~"], ["```md", "```ts", "````"]]) {
      const plan = `## 1. A\n${open}\n${inner}\n## 3. inner\n${close}\n- after\n\n## 2. B\n`;
      assert.deepEqual([parseStages(plan).map((stage) => stage.goal), unclosedBlock(plan)], [["A", "B"], false], open);
      assert.ok(cutStage(plan, 0).text.includes(`${inner}\n## 3. inner\n${close}\n- after`), open);
    }
  });
});
