import assert from "node:assert/strict";
import { it } from "node:test";
import { stopLines, stopsRun } from "../../../viber/scripts/lib/stop.ts";

const NONE = ["SAY: Nothing stopped."];
const OVER = ["SAY: That step already finished."];

for (const [words, open, list, lines] of [
  ["T3", ["T3.coder.1", "T30.coder.1"], [], ["STOP", "T3.coder.1"]],
  ["t2", ["stage2.4"], [], ["STOP", "stage2.4"]],
  ["tests", ["test-fix.7"], [], ["STOP", "test-fix.7"]],
  ["all writers", ["memory.4", "rules.5", "qa.6", "checks.7", "finalize.9"], [], ["STOP", "memory.4", "qa.6", "checks.7"]],
  ["rules", ["memory.4", "rules.5"], ["completed | Update project rules"], NONE],
  ["my-agent", ["ext.my-agent.3"], [], ["STOP", "ext.my-agent.3"]],
  ["code-review", ["code-review.3", "final-review.2"], [], ["STOP", "code-review.3"]],
  ["code-review", ["review.5"], [], ["STOP", "review.5"]],
  ["finalizer", ["finalize.3"], [], NONE],
  ["finalizer, tests", ["finalize.3", "tests.2"], [], ["STOP", "tests.2"]],
  ["T1", ["T2.coder.1"], ["completed | T1 [TDD] - a"], OVER],
  ["memory", ["qa.2"], ["completed | Update project memory"], OVER],
  ["T1", ["T2.coder.1"], ["pending | T1 - a"], NONE],
] as const)
  it(`'${words}' with ${open.join(", ")} running: ${lines.join(" ")}`, () => assert.deepEqual(stopLines([...open], [...list], words), lines));

for (const [words, whole] of [["", true], [" , ", true], ["tests", false], ["T3, qa", false]] as const)
  it(`a stop on '${words}' ${whole ? "stops the whole run" : "leaves the run going"}`, () => assert.equal(stopsRun(words), whole));
