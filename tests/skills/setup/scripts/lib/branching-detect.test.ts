/*
 * The branching lines of setup in branching-detect.ts, through its public
 * function, with a Gh that records every call.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { branchingLines } from "../../../../../viber/skills/setup/scripts/lib/branching-detect.ts";
import { fakeGh } from "../../../../fake-ports.ts";

const PRESENT = "branching: present (left untouched)";

test("a viber.yml with the group prints the present line and runs no gh", () => {
  const gh = fakeGh();
  const yaml = ["schema: 1", "branching:", "  types:", "    feature:", "      base: develop", "      name: feature/{issue}-{slug}", "      target: develop", ""].join("\n");
  assert.deepEqual(branchingLines(yaml, gh, "/r"), [PRESENT]);
  assert.deepEqual(gh.calls, []);
});

test("a group holding no type is present too", () => {
  const gh = fakeGh();
  assert.deepEqual(branchingLines("build:\n  qa: true\nbranching:\n", gh, "/r"), [PRESENT]);
  assert.deepEqual(gh.calls, []);
});
