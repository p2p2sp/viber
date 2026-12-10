/*
 * Characterization of the task loop at its seam: what a stopped task coder leads to.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parsePlan } from "../../../../../viber/skills/planner/scripts/lib/plan-parse.ts";
import { freshTask, runOf, type Ctx } from "../../../../../viber/skills/spec-implementor/scripts/lib/build-state.ts";
import { dispatchReady, taskEvent, tasksInFlight } from "../../../../../viber/skills/spec-implementor/scripts/lib/build-tasks.ts";
import { fakeCtx, fakeFs, fakeGit } from "../../../../fake-ports.ts";

const task = (num: number, file: string, blockedBy: string, tdd = "none (shape)", ui = "") =>
  `### T${num} - task ${num}\nDelivers: x\nCovers: R1\nFiles: ${file}\nBlocked-by: ${blockedBy}\nTDD: ${tdd}\nTests: none\nSeam: none\n${ui === "" ? "" : `UI: ${ui}\n`}DoD:\n- it works (R1)\nVerify: true\n`;

const logOf = (ctx: Ctx, num: number) => `${ctx.work}/blocked/T${num}.md.verify.log`;
/** What a coder leaves when it ran Verify: the log of the run, its last line the exit code. */
const verified = (ctx: Ctx, num: number, last = "exit=0") => ctx.fs.writeText(logOf(ctx, num), `ok\n${last}\n`);

// T1 and T3 are independent, T2 runs after T1, T4 after T2.
function started(): Ctx {
  const plan = parsePlan(`# T\n\n## Tasks\n\n${task(1, "src/a.ts", "none")}\n${task(2, "src/b.ts", "T1")}\n${task(3, "src/c.ts", "none")}\n${task(4, "src/d.ts", "T2")}`);
  const ctx = fakeCtx({ fs: fakeFs({ "/r/src/a.ts": "a", "/r/src/c.ts": "c" }), git: fakeGit(["src/a.ts", "src/c.ts"]) });
  ctx.tasks = plan.tasks;
  const after: Record<number, number[]> = { 1: [], 2: [1], 3: [], 4: [2] };
  for (const each of plan.tasks) ctx.state.tasks[String(each.num)] = freshTask(after[each.num], 0);
  dispatchReady(ctx);
  for (const num of [1, 3]) verified(ctx, num);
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

// T1 (with a UI line) sits in review (its reviewer T1.review.2 is open); T2 runs after it.
function inReview() {
  const plan = parsePlan(`# T\n\n## Tasks\n\n${task(1, "src/a.ts", "none", "none (shape)", "forms")}\n${task(2, "src/b.ts", "T1")}`);
  const ctx = fakeCtx({ fs: fakeFs({ "/r/src/a.ts": "a" }), git: fakeGit(["src/a.ts"]) });
  ctx.tasks = plan.tasks;
  const after: Record<number, number[]> = { 1: [], 2: [1] };
  for (const each of plan.tasks) ctx.state.tasks[String(each.num)] = freshTask(after[each.num], 0);
  dispatchReady(ctx);
  verified(ctx, 1);
  taskEvent(ctx, 1, "T1.coder.1", "DONE", "src/a.ts");
  ctx.out.length = 0;
  return ctx;
}

describe("a task review with Critical findings", () => {
  const kindNotes = (ctx: Ctx) => runOf(ctx, 1).notes.filter((note) => note.startsWith("- review | Critical by kind"));

  it("notes them by kind, DoD.<k> and R<n> under their letters", () => {
    const ctx = inReview();
    ctx.fs.writeText(`${ctx.work}/review/T1-2.md`, "- Critical | src/a.ts:1 | DoD.1 | a | fix\n- Critical | src/a.ts:2 | DoD.2 | b | fix\n- Critical | src/a.ts:3 | Bug | c | fix\n- Critical | - | R3.1 | d | fix\n");
    taskEvent(ctx, 1, "T1.review.2", "FAIL", "");
    assert.deepEqual(kindNotes(ctx), ["- review | Critical by kind | DoD 2, Bug 1, R 1"]);
    assert.equal(runOf(ctx, 1).open, "T1.coder.3");
  });

  it("counts a finding standing from the last round once", () => {
    const ctx = inReview();
    const bug = "- Critical | src/a.ts:3 | Bug | c | fix\n";
    ctx.fs.writeText(`${ctx.work}/review/T1-2.md`, bug);
    taskEvent(ctx, 1, "T1.review.2", "FAIL", "");
    verified(ctx, 1);
    taskEvent(ctx, 1, "T1.coder.3", "DONE", "");
    assert.equal(runOf(ctx, 1).open, "T1.review.4");
    ctx.fs.writeText(`${ctx.work}/review/T1-4.md`, `${bug}- Critical | src/a.ts:9 | Contract | e | fix\n`);
    taskEvent(ctx, 1, "T1.review.4", "FAIL", "");
    assert.deepEqual(kindNotes(ctx), ["- review | Critical by kind | Bug 1", "- review | Critical by kind | Contract 1"]);
  });
});

describe("a stopped task reviewer", () => {
  it("commits its task at once as unreviewed, done, and sends no second reviewer", () => {
    const ctx = inReview();
    assert.equal(runOf(ctx, 1).open, "T1.review.2");
    taskEvent(ctx, 1, "T1.review.2", "STOPPED", "");
    assert.equal(runOf(ctx, 1).state, "done");
    assert.equal(runOf(ctx, 1).why, "unreviewed");
    assert.equal(runOf(ctx, 1).open, null);
    assert.equal(runOf(ctx, 1).sha, "abc1234");
    assert.deepEqual(ctx.out.filter((block) => block.id.startsWith("T1.")), []);
  });

  it("starts the task that runs after it", () => {
    const ctx = inReview();
    taskEvent(ctx, 1, "T1.review.2", "STOPPED", "");
    dispatchReady(ctx);
    assert.deepEqual(ctx.out.map((block) => block.id), ["T2.coder.1"]);
  });

  it("commits unreviewed even where a report with a finding is already on disk", () => {
    const ctx = inReview();
    ctx.fs.writeText(`${ctx.work}/review/T1-2.md`, "- Critical | src/a.ts | Bug | it fails | fix it\n");
    taskEvent(ctx, 1, "T1.review.2", "STOPPED", "");
    assert.equal(runOf(ctx, 1).state, "done");
    assert.equal(runOf(ctx, 1).why, "unreviewed");
  });

  it("a review that returns nothing the first time is still sent once more", () => {
    const ctx = inReview();
    taskEvent(ctx, 1, "T1.review.2", "LOST", "");
    assert.equal(runOf(ctx, 1).state, "review");
    assert.equal(runOf(ctx, 1).open, "T1.review.3");
  });

  it("a stop return for an id the task does not await changes nothing", () => {
    const ctx = inReview();
    taskEvent(ctx, 1, "T1.review.9", "STOPPED", "");
    assert.equal(runOf(ctx, 1).state, "review");
    assert.equal(runOf(ctx, 1).open, "T1.review.2");
  });
});

// A started task T1 of the given TDD value whose coder T1.coder.1 is open; `stale` files exist before its dispatch.
function coding(tdd: string, stale: Record<string, string> = {}, ui = ""): Ctx & { git: ReturnType<typeof fakeGit> } {
  const plan = parsePlan(`# T\n\n## Tasks\n\n${task(1, "src/a.ts", "none", tdd, ui)}`);
  const ctx = fakeCtx({ fs: fakeFs({ "/r/src/a.ts": "a", ...stale }), git: fakeGit(["src/a.ts"]) });
  ctx.tasks = plan.tasks;
  ctx.state.tasks["1"] = freshTask([], 0);
  dispatchReady(ctx);
  ctx.out.length = 0;
  return ctx;
}

const checkFile = (ctx: Ctx) => ctx.fs.readText(`${ctx.work}/fix/T1-check.md`);

describe("the Verify log of a task coder", () => {
  it("deletes the Verify log before each coder dispatch", () => {
    const first = coding("none (shape)", { "/r/docs/_specs/run1/work/blocked/T1.md.verify.log": "old\nexit=0\n" });
    assert.equal(first.fs.readText(logOf(first, 1)), null);
    // A fix round of a review sends the coder again: its log is gone again.
    const review = inReview();
    assert.notEqual(review.fs.readText(logOf(review, 1)), null);
    review.fs.writeText(`${review.work}/review/T1-2.md`, "- Critical | src/a.ts:1 | Bug | c | fix\n");
    taskEvent(review, 1, "T1.review.2", "FAIL", "");
    assert.equal(runOf(review, 1).open, "T1.coder.3");
    assert.equal(review.fs.readText(logOf(review, 1)), null);
  });

  it("checks the last line of the Verify log", () => {
    const miss = (setup: (ctx: Ctx) => void, what: RegExp) => {
      const ctx = coding("none (shape)");
      setup(ctx);
      taskEvent(ctx, 1, "T1.coder.1", "DONE", "src/a.ts");
      assert.equal(runOf(ctx, 1).open, "T1.coder.2");
      assert.equal(runOf(ctx, 1).fix, "fix/T1-check.md");
      const lines = (checkFile(ctx) ?? "").split("\n").filter((line) => line !== "");
      assert.equal(lines.length, 1);
      assert.match(lines[0], /^- Critical \| [^|]+ \| [^|]+ \| [^|]+ \| [^|]+$/);
      assert.match(lines[0], what);
      assert.ok(ctx.out[0].lines.includes(`fix: ${ctx.work}/fix/T1-check.md`));
    };
    miss(() => {}, /no Verify log/);
    miss((ctx) => verified(ctx, 1, "exit=1"), /exit=1/);
    miss((ctx) => verified(ctx, 1, "PASS"), /PASS/);
    const ok = coding("none (no-runtime)");
    verified(ok, 1);
    taskEvent(ok, 1, "T1.coder.1", "DONE", "src/a.ts");
    assert.equal(runOf(ok, 1).state, "done");
    const reviewedTask = coding("required", {}, "forms");
    verified(reviewedTask, 1);
    taskEvent(reviewedTask, 1, "T1.coder.1", "DONE", "src/a.ts");
    // Changed on purpose: the per-task reviewer is now ui-reviewer, on a task with a UI line.
    assert.equal(reviewedTask.out[0].agent, "viber:ui-reviewer");
  });

  it("checks the Verify log on every DONE return", () => {
    // After a review fix round.
    const afterReview = inReview();
    afterReview.fs.writeText(`${afterReview.work}/review/T1-2.md`, "- Critical | src/a.ts:1 | Bug | c | fix\n");
    taskEvent(afterReview, 1, "T1.review.2", "FAIL", "");
    verified(afterReview, 1, "exit=1");
    taskEvent(afterReview, 1, "T1.coder.3", "DONE", "");
    assert.equal(runOf(afterReview, 1).open, "T1.coder.4");
    assert.equal(runOf(afterReview, 1).fix, "fix/T1-check.md");
    // After a refused commit.
    const refused = coding("none (no-runtime)");
    refused.git.commit = () => ({ kind: "refused", output: "hook said no" });
    verified(refused, 1);
    taskEvent(refused, 1, "T1.coder.1", "DONE", "src/a.ts");
    assert.equal(runOf(refused, 1).open, "T1.coder.2");
    verified(refused, 1, "exit=1");
    taskEvent(refused, 1, "T1.coder.2", "DONE", "");
    assert.equal(runOf(refused, 1).open, "T1.coder.3");
    assert.equal(runOf(refused, 1).fix, "fix/T1-check.md");
    // After a fix round of fix/T1-check.md.
    const again = coding("none (shape)");
    verified(again, 1, "exit=1");
    taskEvent(again, 1, "T1.coder.1", "DONE", "src/a.ts");
    assert.equal(runOf(again, 1).fix, "fix/T1-check.md");
    assert.equal(again.fs.readText(logOf(again, 1)), null);
    verified(again, 1, "exit=1");
    taskEvent(again, 1, "T1.coder.2", "DONE", "src/a.ts");
    assert.equal(runOf(again, 1).state, "held");
  });

  it("checks the Verify log of a reviewed and of an unreviewed task", () => {
    const reviewedTask = coding("required", {}, "forms");
    verified(reviewedTask, 1, "exit=1");
    taskEvent(reviewedTask, 1, "T1.coder.1", "DONE", "src/a.ts");
    assert.deepEqual(reviewedTask.out.map((block) => block.agent), ["viber:task-coder"]);
    const unreviewed = coding("none (no-runtime)");
    verified(unreviewed, 1, "exit=1");
    taskEvent(unreviewed, 1, "T1.coder.1", "DONE", "src/a.ts");
    assert.deepEqual(unreviewed.out.map((block) => block.agent), ["viber:task-coder"]);
    assert.deepEqual(unreviewed.git.commits, []);
    assert.equal(runOf(unreviewed, 1).state, "coder");
  });

  it("holds a task on the second Verify miss in a row", () => {
    const ctx = coding("none (shape)");
    verified(ctx, 1, "exit=1");
    taskEvent(ctx, 1, "T1.coder.1", "DONE", "src/a.ts");
    assert.equal(runOf(ctx, 1).state, "coder");
    verified(ctx, 1, "exit=1");
    taskEvent(ctx, 1, "T1.coder.2", "DONE", "src/a.ts");
    assert.equal(runOf(ctx, 1).state, "held");
    assert.equal(runOf(ctx, 1).round, 0);
  });

  it("a clean DONE between two Verify misses resets the count", () => {
    const ctx = inReview();
    ctx.fs.writeText(`${ctx.work}/review/T1-2.md`, "- Critical | src/a.ts:1 | Bug | c | fix\n");
    taskEvent(ctx, 1, "T1.review.2", "FAIL", "");
    verified(ctx, 1, "exit=1");
    taskEvent(ctx, 1, "T1.coder.3", "DONE", "");
    assert.equal(runOf(ctx, 1).attempt, 1);
    verified(ctx, 1);
    taskEvent(ctx, 1, "T1.coder.4", "DONE", "");
    assert.equal(runOf(ctx, 1).attempt, 0);
    assert.equal(runOf(ctx, 1).open, "T1.review.5");
    ctx.fs.writeText(`${ctx.work}/review/T1-5.md`, "- Critical | src/a.ts:2 | Bug | d | fix\n");
    taskEvent(ctx, 1, "T1.review.5", "FAIL", "");
    verified(ctx, 1, "exit=1");
    taskEvent(ctx, 1, "T1.coder.6", "DONE", "");
    assert.equal(runOf(ctx, 1).state, "coder");
  });
});

describe("which tasks the per-task review reaches", () => {
  const mockup = "### T1 - task 1\nDelivers: x\n\n## Mockup\n\nprototype.html\n";
  // T1 of the given TDD value, its Verify log clean and, with `text`, a task file holding it; its coder returns DONE.
  function back(tdd: string, ui: string, text: string | null) {
    const ctx = coding(tdd, {}, ui);
    if (text !== null) ctx.fs.writeText(`${ctx.work}/tasks/T1.md`, text);
    ctx.fs.writeText(`${ctx.work}/blocked/T1.md.red.log`, "not ok 1 - x\nexit=1\n");
    verified(ctx, 1);
    taskEvent(ctx, 1, "T1.coder.1", "DONE", "src/a.ts");
    return ctx;
  }

  it("reviews a no-runtime task that has a UI line", () => {
    const ctx = back("none (no-runtime)", "forms", null);
    assert.deepEqual(ctx.out.map((block) => [block.agent, block.id]), [["viber:ui-reviewer", "T1.review.2"]]);
    assert.equal(runOf(ctx, 1).state, "review");
    assert.deepEqual(ctx.git.commits, []);
  });

  it("reviews a task whose task file holds a Mockup section", () => {
    const ctx = back("none (no-runtime)", "", mockup);
    assert.deepEqual(ctx.out.map((block) => block.agent), ["viber:ui-reviewer"]);
    assert.equal(runOf(ctx, 1).state, "review");
    assert.deepEqual(ctx.git.commits, []);
  });

  it("commits a task with no UI line and no Mockup section with no review", () => {
    const ctx = back("required", "", "### T1 - task 1\nDelivers: x\n");
    assert.deepEqual(ctx.out, []);
    assert.equal(runOf(ctx, 1).state, "done");
    assert.equal(ctx.git.commits.length, 1);
    assert.equal(ctx.git.commits[0].message.split("\n")[0], "T1 - task 1");
  });

  it("takes a Mockup mention inside a line for no section", () => {
    const ctx = back("required", "", "### T1 - task 1\nDoD:\n- adds `## Mockup` to the file\n");
    assert.deepEqual(ctx.out, []);
    assert.equal(runOf(ctx, 1).state, "done");
    assert.equal(ctx.git.commits.length, 1);
  });
});

describe("the Files entries of a task coder's DONE", () => {
  // T1 owns `file`; the tree holds `present`, of which `dirty` differ from HEAD.
  function owning(file: string, present: string[], dirty: string[]): Ctx {
    const plan = parsePlan(`# T\n\n## Tasks\n\n${task(1, file, "none")}`);
    const ctx = fakeCtx({ fs: fakeFs(Object.fromEntries(present.map((path) => [`/r/${path}`, "x"]))), git: fakeGit(dirty), files: present });
    ctx.tasks = plan.tasks;
    ctx.state.tasks["1"] = freshTask([], 0);
    dispatchReady(ctx);
    ctx.out.length = 0;
    verified(ctx, 1);
    taskEvent(ctx, 1, "T1.coder.1", "DONE", "");
    return ctx;
  }
  const lines = (ctx: Ctx) => (ctx.fs.readText(`${ctx.work}/fix/T1-check.md`) ?? "").split("\n").filter((line) => line !== "");

  it("requires an unmarked Files path to differ from HEAD", () => {
    const same = owning("src/a.ts", ["src/a.ts"], []);
    assert.equal(runOf(same, 1).open, "T1.coder.2");
    assert.equal(runOf(same, 1).fix, "fix/T1-check.md");
    assert.equal(lines(same).length, 1);
    assert.match(lines(same)[0], /^- Critical \| src\/a\.ts \| Files \| [^|]+ \| [^|]+$/);
    assert.equal(same.out[0].agent, "viber:task-coder");
    const changed = owning("src/a.ts", ["src/a.ts"], ["src/a.ts"]);
    assert.deepEqual(lines(changed), []);
    assert.notEqual(runOf(changed, 1).open, "T1.coder.2");
  });

  it("requires a Files glob to match a file that differs from HEAD", () => {
    const present = ["docs/a.md", "docs/b.md"];
    const same = owning("docs/*.md", present, []);
    assert.equal(lines(same).length, 1);
    assert.match(lines(same)[0], /^- Critical \| docs\/\*\.md \| Files \| /);
    assert.equal(runOf(same, 1).open, "T1.coder.2");
    const one = owning("docs/*.md", present, ["docs/b.md"]);
    assert.deepEqual(lines(one), []);
    assert.notEqual(runOf(one, 1).open, "T1.coder.2");
  });
});

describe("the red log of a task coder's DONE", () => {
  const redOf = (ctx: Ctx) => `${ctx.work}/blocked/T1.md.red.log`;
  // A TDD: required task T1 with the given DoD clauses, its Verify log clean, its coder T1.coder.1 open.
  function redCoding(clauses: string[]): Ctx {
    const text = `### T1 - task 1\nDelivers: x\nCovers: R1\nFiles: src/a.ts\nBlocked-by: none\nTDD: required\nTests: unit\nSeam: none\nUI: forms\nDoD:\n${clauses.map((clause) => `- ${clause}`).join("\n")}\nVerify: true\n`;
    const ctx = fakeCtx({ fs: fakeFs({ "/r/src/a.ts": "a" }), git: fakeGit(["src/a.ts"]) });
    ctx.tasks = parsePlan(`# T\n\n## Tasks\n\n${text}`).tasks;
    ctx.state.tasks["1"] = freshTask([], 0);
    dispatchReady(ctx);
    ctx.out.length = 0;
    verified(ctx, 1);
    return ctx;
  }
  const clause = "R1.3: x | test: parses an empty list";
  const done = (ctx: Ctx, id = "T1.coder.1") => taskEvent(ctx, 1, id, "DONE", "src/a.ts");
  const sentBack = (ctx: Ctx) => runOf(ctx, 1).open === "T1.coder.2" && ctx.out[0]?.agent === "viber:task-coder";

  it("passes a named test found in a failing red log", () => {
    const ctx = redCoding([clause]);
    ctx.fs.writeText(redOf(ctx), "not ok 1 - parses an empty list\nexit=1\n");
    done(ctx);
    // Changed on purpose: the per-task reviewer is now ui-reviewer.
    assert.equal(ctx.out[0].agent, "viber:ui-reviewer");
    assert.equal(ctx.fs.readText(`${ctx.work}/fix/T1-check.md`), null);
  });

  it("refuses a missing or passing red log", () => {
    for (const log of [null, "ok 1 - parses an empty list\nexit=0\n", "parses an empty list\nok\n"]) {
      const ctx = redCoding([clause]);
      if (log !== null) ctx.fs.writeText(redOf(ctx), log);
      done(ctx);
      assert.ok(sentBack(ctx));
      assert.equal(runOf(ctx, 1).fix, "fix/T1-check.md");
      const lines = (ctx.fs.readText(`${ctx.work}/fix/T1-check.md`) ?? "").split("\n").filter((line) => line !== "");
      assert.equal(lines.length, 1);
      // Changed on purpose: the fix field now holds the notes line's own pipes (R17).
      assert.match(lines[0], /^- Critical \| [^|]+ \| DoD\.1 \| [^|]+ \| .+$/);
    }
  });

  it("tells the fix of a red-check miss to write the named test, run no red and write a late PROOF", () => {
    for (const log of [null, "ok 1 - parses an empty list\nexit=0\n", "parses an empty list\nok\n"]) {
      const ctx = redCoding([clause]);
      if (log !== null) ctx.fs.writeText(redOf(ctx), log);
      done(ctx);
      const fix = ctx.fs.readText(`${ctx.work}/fix/T1-check.md`) ?? "";
      assert.ok(fix.includes("write the test named 'parses an empty list' under that name"));
      assert.ok(fix.includes("run no red"));
      assert.ok(fix.includes("PROOF | DoD.1 | none | late: <reason>"));
      assert.doesNotMatch(fix, /see it fail|log that red run/);
    }
  });

  it("matches the test name case sensitively", () => {
    const ctx = redCoding([clause]);
    ctx.fs.writeText(redOf(ctx), "not ok 1 - Parses An Empty List\nexit=1\n");
    done(ctx);
    assert.ok(sentBack(ctx));
    assert.match(ctx.fs.readText(`${ctx.work}/fix/T1-check.md`) ?? "", /\| DoD\.1 \|/);
  });

  it("skips integration clauses and clauses without a test field", () => {
    const ctx = redCoding(["R2: saves | test: saves the row (integration)", "R3: plain clause", "R4: nothing to test (no test)"]);
    done(ctx);
    // Changed on purpose: the per-task reviewer is now ui-reviewer.
    assert.equal(ctx.out[0].agent, "viber:ui-reviewer");
  });

  it("takes a PROOF line in place of the red log entry", () => {
    const ctx = redCoding([clause]);
    ctx.fs.writeText(`${ctx.work}/notes/T1.md`, "PROOF | DoD.1 | none | the guard exists at parse.ts:40\n");
    done(ctx);
    // Changed on purpose: the per-task reviewer is now ui-reviewer.
    assert.equal(ctx.out[0].agent, "viber:ui-reviewer");
    // A PROOF line for another clause stands in for nothing.
    const other = redCoding([clause]);
    other.fs.writeText(`${other.work}/notes/T1.md`, "PROOF | DoD.2 | none | the guard exists at parse.ts:40\n");
    done(other);
    assert.ok(sentBack(other));
  });

  it("checks the red log on every DONE return", () => {
    const ctx = redCoding([clause]);
    ctx.fs.writeText(redOf(ctx), "not ok 1 - parses an empty list\nexit=1\n");
    done(ctx);
    assert.equal(runOf(ctx, 1).open, "T1.review.2");
    ctx.fs.writeText(`${ctx.work}/review/T1-2.md`, "- Critical | src/a.ts:1 | Bug | c | fix\n");
    taskEvent(ctx, 1, "T1.review.2", "FAIL", "");
    verified(ctx, 1);
    taskEvent(ctx, 1, "T1.coder.3", "DONE", "");
    assert.equal(runOf(ctx, 1).open, "T1.review.4");
    // The same log, gone before a later DONE: a miss.
    ctx.fs.writeText(`${ctx.work}/review/T1-4.md`, "- Critical | src/a.ts:2 | Bug | d | fix\n");
    taskEvent(ctx, 1, "T1.review.4", "FAIL", "");
    verified(ctx, 1);
    ctx.fs.remove(redOf(ctx));
    taskEvent(ctx, 1, "T1.coder.5", "DONE", "");
    assert.equal(runOf(ctx, 1).open, "T1.coder.6");
    assert.equal(runOf(ctx, 1).fix, "fix/T1-check.md");
  });

  it("notes the clauses whose proof was sent back", () => {
    const ctx = redCoding([clause, "R1.4: y | test: kept apart", "R1.5: z | test: matches case"]);
    ctx.fs.writeText(redOf(ctx), "not ok - kept apart\nexit=1\n");
    done(ctx);
    assert.ok(runOf(ctx, 1).notes.includes("- proof | sent back | DoD.1, DoD.3"));
  });
});

describe("the red log in the dispatches of a TDD: required task", () => {
  it("gives the red log to the coder only", () => {
    const text = `### T1 - task 1\nDelivers: x\nCovers: R1\nFiles: src/a.ts\nBlocked-by: none\nTDD: required\nTests: unit\nSeam: none\nUI: forms\nDoD:\n- R1.1: x | test: parses an empty list\nVerify: true\n`;
    const ctx = fakeCtx({ fs: fakeFs({ "/r/src/a.ts": "a" }), git: fakeGit(["src/a.ts"]) });
    ctx.tasks = parsePlan(`# T\n\n## Tasks\n\n${text}`).tasks;
    ctx.state.tasks["1"] = freshTask([], 0);
    dispatchReady(ctx);
    const red = `red: ${ctx.work}/blocked/T1.md.red.log`;
    assert.equal(ctx.out[0].agent, "viber:task-coder");
    assert.ok(ctx.out[0].lines.includes(red));
    ctx.out.length = 0;
    verified(ctx, 1);
    ctx.fs.writeText(`${ctx.work}/blocked/T1.md.red.log`, "not ok 1 - parses an empty list\nexit=1\n");
    taskEvent(ctx, 1, "T1.coder.1", "DONE", "src/a.ts");
    // Changed on purpose: the per-task reviewer is now ui-reviewer.
    assert.equal(ctx.out[0].agent, "viber:ui-reviewer");
    assert.deepEqual(ctx.out[0].lines.filter((line) => line.startsWith("red:")), []);
  });
});

describe("the model of the first coder of a task", () => {
  const firstModel = (tdd: string, ui = "") => {
    const ctx = fakeCtx({ fs: fakeFs({ "/r/src/a.ts": "a" }), git: fakeGit(["src/a.ts"]) });
    ctx.tasks = parsePlan(`# T\n\n## Tasks\n\n${task(1, "src/a.ts", "none", tdd, ui)}`).tasks;
    ctx.state.tasks["1"] = freshTask([], 0);
    dispatchReady(ctx);
    return ctx.out[0].model;
  };

  it("sends the first coder of a TDD: required task on opus", () => {
    assert.equal(firstModel("required"), "opus");
    assert.equal(firstModel("required", "forms"), "opus");
  });

  it("keeps sonnet for a UI task that is not TDD: required and haiku for a shape task", () => {
    assert.equal(firstModel("none (repro)", "forms"), "sonnet");
    assert.equal(firstModel("none (shape)"), "haiku");
  });
});
