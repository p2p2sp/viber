import assert from "node:assert/strict";
import { it } from "node:test";
import { interruptedLines } from "../../../viber/scripts/lib/run-interruption.ts";

for (const flow of ["full", "simple"] as const)
  it(`an interrupted ${flow} run names its reason, its states and the commands that resume and abandon it`, () =>
    assert.deepEqual(interruptedLines({ flow, plan: "docs/a b/work/plan.md", reason: ["The user stopped the run."], states: ["T1 - one: done abc1234", "T2 - two: todo"] }), [
      "The run is interrupted and stays open.",
      "The user stopped the run.",
      "T1 - one: done abc1234",
      "T2 - two: todo",
      "To resume the run:",
      `/viber:${flow}-implementor "docs/a b/work/plan.md"`,
      "To abandon the run:",
      `/viber:${flow}-implementor abandon "docs/a b/work/plan.md"`,
    ]));
