/*
 * Characterization of the task loop at its seam: what a stopped task coder leads to.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parsePlan } from "../../../../../viber/skills/planner/scripts/lib/plan-parse.ts";
import { freshTask, runOf, type Ctx } from "../../../../../viber/skills/spec-implementor/scripts/lib/build-state.ts";
import { dispatchReady, taskEvent, tasksInFlight } from "../../../../../viber/skills/spec-implementor/scripts/lib/build-tasks.ts";
import { fakeCtx, fakeFs } from "../../../../fake-ports.ts";

const task = (num: number, file: string, blockedBy: string) =>
  `### T${num} - task ${num}\nDelivers: x\nCovers: R1\nFiles: ${file}\nBlocked-by: ${blockedBy}\nTDD: none (shape)\nTests: none\nSeam: none\nDoD:\n- it works (R1)\nVerify: true\n`;

// T1 and T3 are independent, T2 runs after T1, T4 after T2.
function started(): Ctx {
  const plan = parsePlan(`# T\n\n## Tasks\n\n${task(1, "src/a.ts", "none")}\n${task(2, "src/b.ts", "T1")}\n${task(3, "src/c.ts", "none")}\n${task(4, "src/d.ts", "T2")}`);
  const ctx = fakeCtx({ fs: fakeFs({ "/r/src/a.ts": "a", "/r/src/c.ts": "c" }) });
  ctx.tasks = plan.tasks;
  const after: Record<number, number[]> = { 1: [], 2: [1], 3: [], 4: [2] };
  for (const each of plan.tasks) ctx.state.tasks[String(each.num)] = freshTask(after[each.num], 0);
  dispatchReady(ctx);
  ctx.out.length = 0;
  return ctx;
}

describe("a stopped task coder", () => {
  it("holds its task at once with the user's reason and sends no second coder", () => {
    const ctx = started();
    assert.equal(runOf(ctx, 1).open, "T1.coder.1");
    taskEvent(ctx, 1, "T1.coder.1", "STOPPED", "");
    assert.equal(runOf(ctx, 1).state, "held");
    assert.equal(runOf(ctx, 1).why, "stopped by the user");
    assert.equal(runOf(ctx, 1).open, null);
    assert.equal(runOf(ctx, 1).seq, 1);
    dispatchReady(ctx);
    assert.deepEqual(ctx.out.filter((block) => block.id.startsWith("T1.")), []);
  });

  it("a coder returning BLOCKED the first time is still sent once more", () => {
    const ctx = started();
    taskEvent(ctx, 1, "T1.coder.1", "BLOCKED", "");
    assert.equal(runOf(ctx, 1).state, "coder");
    assert.equal(runOf(ctx, 1).open, "T1.coder.2");
  });

  it("skips every task running after it and leaves an independent task running", () => {
    const ctx = started();
    taskEvent(ctx, 1, "T1.coder.1", "STOPPED", "");
    assert.equal(runOf(ctx, 2).state, "skipped");
    assert.equal(runOf(ctx, 2).why, "after T1");
    assert.equal(runOf(ctx, 4).state, "skipped");
    assert.equal(runOf(ctx, 3).state, "coder");
    assert.equal(runOf(ctx, 3).open, "T3.coder.1");
    assert.ok(tasksInFlight(ctx));
    dispatchReady(ctx);
    assert.deepEqual(ctx.out, []);
  });

  it("a stop return for an id the task does not await changes nothing", () => {
    const ctx = started();
    taskEvent(ctx, 1, "T1.coder.7", "STOPPED", "");
    assert.equal(runOf(ctx, 1).state, "coder");
    assert.equal(runOf(ctx, 2).state, "todo");
  });
});
