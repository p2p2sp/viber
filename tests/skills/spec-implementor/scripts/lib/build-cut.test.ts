import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parsePlan } from "../../../../../viber/skills/planner/scripts/lib/plan-parse.ts";
import { cutTask, readSpec } from "../../../../../viber/skills/spec-implementor/scripts/lib/build-cut.ts";

const SPEC = "# S\n\n## Requirements\n\n- R1: The screen follows prototype.html.\n- R2: The API answers.\n";
const PLAN = "# P\n\n## Tasks\n\n### T1 - Screen\nCovers: R2\nUI: forms\n\n### T2 - Api\nCovers: R2\n\n### T3 - Look\nCovers: R1\n";

const mockupIn = (spec: string, num: number): boolean => {
  const tasks = parsePlan(PLAN).tasks;
  const task = tasks.find((each) => each.num === num)!;
  return cutTask(task, tasks, readSpec(spec), "docs/x/prototype.html").includes("## Mockup\n\ndocs/x/prototype.html");
};

describe("cutTask mockup", () => {
  it("hands the mockup to a task carrying UI, to one covering the R naming it, to no other", () => {
    assert.equal(mockupIn(SPEC, 1), true);
    assert.equal(mockupIn(SPEC, 3), true);
    assert.equal(mockupIn(SPEC, 2), false);
  });

  it("hands no mockup to a UI task when no R names it", () => {
    assert.equal(mockupIn(SPEC.replace("prototype.html", "the design"), 1), false);
  });
});
