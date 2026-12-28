/*
 * The model a task's fields give its first coder.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { modelOf } from "../../../../../viber/skills/planner/scripts/lib/plan-order.ts";
import { parsePlan } from "../../../../../viber/skills/planner/scripts/lib/plan-parse.ts";

const model = (tdd: string, extra = "") =>
  modelOf(parsePlan(`# T\n\n## Tasks\n\n### T1 - a\nDelivers: x\nCovers: R1\nFiles: src/a.ts\nBlocked-by: none\nTDD: ${tdd}\nTests: none\nSeam: none\n${extra}DoD:\n- done\nVerify: true\n`).tasks[0]);

describe("modelOf", () => {
  it("gives a task with a decision in the logic to opus", () => {
    for (const tdd of ["required", "optional", "none (repro)"]) assert.equal(model(tdd), "opus", tdd);
  });

  it("gives a refactor to sonnet, a task with no runtime behaviour or only a shape to haiku", () => {
    assert.equal(model("none (refactor)"), "sonnet");
    assert.equal(model("none (no-runtime)"), "haiku");
    assert.equal(model("none (shape)"), "haiku");
  });

  it("gives a UI or Hard task to opus, whatever its TDD", () => {
    for (const extra of ["UI: forms\n", "Hard: ordering\n"]) {
      for (const tdd of ["none (shape)", "none (refactor)"]) assert.equal(model(tdd, extra), "opus");
    }
  });
});
