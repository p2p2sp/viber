/*
 * The task loop at its seam: what the return of a task's coder or reviewer leads to.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parsePlan } from "../../../../../viber/skills/full-planner/scripts/lib/plan-parse.ts";
import { freshTask, runOf, type Ctx } from "../../../../../viber/skills/full-implementor/scripts/lib/build-state.ts";
import { closeStep } from "../../../../../viber/skills/full-implementor/scripts/lib/build-close.ts";
import { dispatchReady, lostLines, readFiles, taskEvent, tasksInFlight } from "../../../../../viber/skills/full-implementor/scripts/lib/build-tasks.ts";
import { fakeCtx, fakeFs, fakeGit } from "../../../../fake-ports.ts";

const task = (num: number, file: string, blockedBy: string) =>
  `### T${num} - task ${num}\nDelivers: x\nCovers: R1\nFiles: ${file}\nBlocked-by: ${blockedBy}\nTDD: none (shape)\nTests: none\nDoD:\n- it works (R1)\nVerify: true\n`;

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

describe("the effort of a task's coder", () => {
  const sent = (hard: string): Ctx => {
    const ctx = fakeCtx({ fs: fakeFs({}) });
    ctx.tasks = parsePlan(`# T\n\n## Tasks\n\n${task(1, "src/a.ts", "none").replace("DoD:", `${hard}DoD:`)}`).tasks;
    ctx.state.tasks["1"] = freshTask([], 0);
    dispatchReady(ctx);
    return ctx;
  };

  it("the first coder runs on the agent's own effort, at high with a Hard: line", () => {
    assert.equal(sent("").out[0].effort, undefined);
    assert.equal(sent("Hard: ordering\n").out[0].effort, "high");
  });

  it("every later coder runs at high", () => {
    const ctx = sent("");
    taskEvent(ctx, 1, "T1.coder.1", "BLOCKED", "");
    assert.deepEqual([ctx.out[1].id, ctx.out[1].model, ctx.out[1].effort], ["T1.coder.2", "opus", "high"]);
  });
});

describe("the tasks running at once", () => {
  /** Seven independent tasks, dispatched under this viber.yml. */
  function dispatched(files: Record<string, string>): Ctx {
    const nums = [1, 2, 3, 4, 5, 6, 7];
    const ctx = fakeCtx({ fs: fakeFs(files) });
    ctx.tasks = parsePlan(`# T\n\n## Tasks\n\n${nums.map((num) => task(num, `src/${num}.ts`, "none")).join("\n")}`).tasks;
    for (const num of nums) ctx.state.tasks[String(num)] = freshTask([], 0);
    dispatchReady(ctx);
    return ctx;
  }
  const running = (ctx: Ctx): number[] => ctx.tasks.map(({ num }) => num).filter((num) => runOf(ctx, num).state === "coder");
  const yaml = (value: number) => ({ "/r/.claude/viber.yml": `build:\n  parallel: ${value}\n` });

  it("are at most build.parallel, 3 with no viber.yml", () => {
    assert.deepEqual(running(dispatched({})), [1, 2, 3]);
    assert.deepEqual(running(dispatched(yaml(1))), [1]);
    assert.deepEqual(running(dispatched(yaml(2))), [1, 2]);
    assert.deepEqual(running(dispatched(yaml(7))), [1, 2, 3, 4, 5, 6, 7]);
  });

  it("the next one starts once one has ended", () => {
    const ctx = dispatched(yaml(2));
    taskEvent(ctx, 1, "T1.coder.1", "STOPPED", "");
    dispatchReady(ctx);
    assert.deepEqual(running(ctx), [2, 3]);
  });

  it("a task in review takes no place, and its fix coder starts past the limit, which holds back new tasks alone", () => {
    const ctx = dispatched({ ...yaml(2), "/r/src/1.ts": "a" });
    taskEvent(ctx, 1, "T1.coder.1", "DONE", "");
    assert.equal(runOf(ctx, 1).state, "review");
    dispatchReady(ctx);
    assert.deepEqual(running(ctx), [2, 3]);
    ctx.fs.writeText(`${ctx.work}/review/T1-2.md`, "- Critical | src/1.ts:3 | Bug | c | fix\n");
    taskEvent(ctx, 1, "T1.review.2", "FAIL", "");
    dispatchReady(ctx);
    assert.deepEqual(running(ctx), [1, 2, 3]);
    taskEvent(ctx, 2, "T2.coder.1", "STOPPED", "");
    dispatchReady(ctx);
    assert.deepEqual(running(ctx), [1, 3]);
  });
});

// T1 sits in review (its reviewer T1.review.2 is open); T2 runs after it.
function inReview() {
  const plan = parsePlan(`# T\n\n## Tasks\n\n${task(1, "src/a.ts", "none")}\n${task(2, "src/b.ts", "T1")}`);
  const ctx = fakeCtx({ fs: fakeFs({ "/r/src/a.ts": "a" }), git: fakeGit(["src/a.ts"]) });
  ctx.tasks = plan.tasks;
  const after: Record<number, number[]> = { 1: [], 2: [1] };
  for (const each of plan.tasks) ctx.state.tasks[String(each.num)] = freshTask(after[each.num], 0);
  dispatchReady(ctx);
  taskEvent(ctx, 1, "T1.coder.1", "DONE", "src/a.ts");
  ctx.out.length = 0;
  return ctx;
}

describe("the times of a task", () => {
  const at = (s: number) => new Date(s * 1000);

  it("started when its first coder is sent, a second coder keeps it; ended when it is held", () => {
    const ctx = started();
    assert.equal(runOf(ctx, 1).started, at(0).toISOString());
    assert.equal(runOf(ctx, 1).ended, undefined);
    assert.equal(runOf(ctx, 2).started, undefined);
    ctx.now = () => at(30);
    taskEvent(ctx, 1, "T1.coder.1", "BLOCKED", "");
    assert.equal(runOf(ctx, 1).started, at(0).toISOString());
    ctx.now = () => at(70);
    taskEvent(ctx, 1, "T1.coder.2", "STOPPED", "");
    assert.deepEqual([runOf(ctx, 1).started, runOf(ctx, 1).ended], [at(0).toISOString(), at(70).toISOString()]);
    assert.equal(runOf(ctx, 2).started, undefined);
  });

  it("ended at its commit, the review and its fix round counted in", () => {
    const ctx = inReview();
    ctx.fs.writeText(`${ctx.work}/review/T1-2.md`, "- Critical | src/a.ts:3 | Bug | c | fix\n");
    ctx.now = () => at(100);
    taskEvent(ctx, 1, "T1.review.2", "FAIL", "");
    assert.equal(runOf(ctx, 1).state, "coder");
    assert.equal(runOf(ctx, 1).ended, undefined);
    ctx.now = () => at(200);
    taskEvent(ctx, 1, "T1.coder.3", "DONE", "src/a.ts");
    ctx.now = () => at(300);
    taskEvent(ctx, 1, "T1.review.4", "PASS", "");
    assert.equal(runOf(ctx, 1).state, "done");
    assert.deepEqual([runOf(ctx, 1).started, runOf(ctx, 1).ended], [at(0).toISOString(), at(300).toISOString()]);
  });
});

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
    taskEvent(ctx, 1, "T1.coder.3", "DONE", "");
    assert.equal(runOf(ctx, 1).open, "T1.review.4");
    ctx.fs.writeText(`${ctx.work}/review/T1-4.md`, `${bug}- Critical | src/a.ts:9 | Contract | e | fix\n`);
    taskEvent(ctx, 1, "T1.review.4", "FAIL", "");
    assert.deepEqual(kindNotes(ctx), ["- review | Critical by kind | Bug 1", "- review | Critical by kind | Contract 1"]);
  });

  it("keeps them for the close, one a later round repeats once", () => {
    const ctx = inReview();
    const bug = "- Critical | src/a.ts:3 | Bug | c | fix\n  the quote";
    ctx.fs.writeText(`${ctx.work}/review/T1-2.md`, `${bug}\n- Nit | src/a.ts:4 | m\n`);
    taskEvent(ctx, 1, "T1.review.2", "FAIL", "");
    taskEvent(ctx, 1, "T1.coder.3", "DONE", "");
    ctx.fs.writeText(`${ctx.work}/review/T1-4.md`, `${bug}\n- Critical | src/a.ts:9 | Contract | e | fix\n`);
    taskEvent(ctx, 1, "T1.review.4", "FAIL", "");
    assert.deepEqual(ctx.state.findings, [
      { review: "T1", text: bug },
      { review: "T1", text: "- Critical | src/a.ts:9 | Contract | e | fix" },
    ]);
  });
});

describe("a task review with Minor findings", () => {
  const MINOR = "- Minor | src/a.ts:1 | Docs | says 200 | say 256";

  it("alone they fail no task: it is done, they are kept for the final fix, not among the Critical ones", () => {
    const ctx = inReview();
    ctx.fs.writeText(`${ctx.work}/review/T1-2.md`, `${MINOR}\n`);
    taskEvent(ctx, 1, "T1.review.2", "PASS", "");
    assert.equal(runOf(ctx, 1).state, "done");
    assert.deepEqual(ctx.state.minor, [MINOR]);
    assert.equal(ctx.state.findings, undefined);
  });

  it("beside a Critical one they go to the task's own fix round", () => {
    const ctx = inReview();
    const bug = "- Critical | src/a.ts:3 | Bug | c | fix";
    ctx.fs.writeText(`${ctx.work}/review/T1-2.md`, `${bug}\n${MINOR}\n`);
    taskEvent(ctx, 1, "T1.review.2", "FAIL", "");
    assert.equal(ctx.fs.readText(`${ctx.work}/fix/T1-1.md`), `${bug}\n${MINOR}\n`);
    assert.equal(ctx.state.minor, undefined);
  });

  it("one missing a field is noted as malformed", () => {
    const ctx = inReview();
    ctx.fs.writeText(`${ctx.work}/review/T1-2.md`, "- Minor | src/a.ts:1 | says 200\n");
    taskEvent(ctx, 1, "T1.review.2", "PASS", "");
    assert.ok(runOf(ctx, 1).notes.includes("- malformed | Minor | src/a.ts:1 | says 200"));
    assert.equal(ctx.state.minor, undefined);
  });
});

describe("the log candidates of a task", () => {
  const BUG = "- Critical | src/a.ts:3 | Bug | c | fix";
  const MINOR = "- Minor | src/a.ts:1 | Docs | says 200 | say 256";
  const NIT = "- Nit | src/a.ts:4 | m";
  const states = (ctx: Ctx) => (ctx.state.candidates ?? []).map((each) => ("state" in each ? [each.kind, each.review, each.text, each.state] : [each.kind]));
  const review = (ctx: Ctx, seq: number, report: string, word: string): void => {
    ctx.fs.writeText(`${ctx.work}/review/T1-${seq}.md`, report);
    taskEvent(ctx, 1, `T1.review.${seq}`, word, "");
  };
  const notes = (ctx: Ctx, text: string): void => void ctx.fs.writeText(`${ctx.work}/notes/T1.md`, text);

  it("each finding of its review is one, the Minor and the Nit too", () => {
    const ctx = inReview();
    review(ctx, 2, `${BUG}\n${MINOR}\n${NIT}\n`, "FAIL");
    assert.deepEqual(states(ctx), [["critical", "T1", BUG, "open"], ["minor", "T1", MINOR, "open"], ["nit", "T1", NIT, "open"]]);
  });

  it("what the next review does not repeat is fixed, a Minor too; a repeated finding and a Nit no coder got stay open", () => {
    const ctx = inReview();
    const other = "- Critical | src/a.ts:9 | Bug | d | fix";
    review(ctx, 2, `${BUG}\n${other}\n${MINOR}\n${NIT}\n`, "FAIL");
    taskEvent(ctx, 1, "T1.coder.3", "DONE", "");
    review(ctx, 4, `${other}\n`, "FAIL");
    assert.deepEqual(states(ctx).map((each) => each[3]), ["fixed", "open", "fixed", "open"]);
  });

  it("a disputed finding the next review drops is refuted, one a review repeats stays open and is fixed once the coder gives in", () => {
    const ctx = inReview();
    const other = "- Critical | src/a.ts:9 | Bug | d | fix";
    review(ctx, 2, `${BUG}\n${other}\n`, "FAIL");
    notes(ctx, "- DISPUTE | `src/a.ts:3` | c is awaited\nDISPUTE | src/a.ts:9 | d is checked\n");
    taskEvent(ctx, 1, "T1.coder.3", "DONE", "");
    review(ctx, 4, `${other}\n`, "FAIL");
    assert.deepEqual(states(ctx).map((each) => each[3]), ["refuted", "open"]);
    taskEvent(ctx, 1, "T1.coder.5", "DONE", "");
    review(ctx, 6, "", "PASS");
    assert.deepEqual(states(ctx).map((each) => each[3]), ["refuted", "fixed"]);
  });

  it("a disputed finding no later review saw stays open", () => {
    const ctx = inReview();
    review(ctx, 2, `${BUG}\n`, "FAIL");
    notes(ctx, "DISPUTE | src/a.ts:3 | c is awaited\n");
    taskEvent(ctx, 1, "T1.coder.3", "DONE", "");
    taskEvent(ctx, 1, "T1.review.4", "STOPPED", "");
    assert.equal(runOf(ctx, 1).why, "unreviewed");
    assert.deepEqual(states(ctx), [["critical", "T1", BUG, "open"]]);
  });

  it("a Minor left to the final fix stays open over the review after a refused commit", () => {
    const ctx = inReview();
    const commit = ctx.git.commit;
    ctx.git.commit = () => ({ kind: "refused", output: "lint" });
    review(ctx, 2, `${MINOR}\n`, "PASS");
    ctx.git.commit = commit;
    taskEvent(ctx, 1, "T1.coder.3", "DONE", "");
    review(ctx, 4, "", "PASS");
    assert.equal(runOf(ctx, 1).state, "done");
    assert.deepEqual(states(ctx), [["minor", "T1", MINOR, "open"]]);
  });

  for (const word of ["DONE", "BLOCKED", "STOPPED", "LOST"])
    it(`the lines in the notes of its coder are some when it returns ${word}, a decision is none`, () => {
      const ctx = started();
      notes(ctx, "CAUSE | /r/src/a.ts | stale key\nTRAP | - | the API caps pages\nINSTRUCTION | CLAUDE.md | use a | a is gone\nDECISION | open | chosen\n");
      taskEvent(ctx, 1, "T1.coder.1", word, "");
      assert.deepEqual(ctx.state.candidates, [
        { kind: "cause", path: "src/a.ts", text: "stale key" },
        { kind: "trap", path: "-", text: "the API caps pages" },
        { kind: "instruction", path: "CLAUDE.md", quote: "use a", actual: "a is gone" },
      ]);
    });
});

describe("a lost agent of a task", () => {
  it("a lost coder is sent again and its task still gets two failed attempts", () => {
    const ctx = started();
    taskEvent(ctx, 1, "T1.coder.1", "LOST", "");
    assert.equal(runOf(ctx, 1).open, "T1.coder.2");
    taskEvent(ctx, 1, "T1.coder.2", "BLOCKED", "");
    assert.equal(runOf(ctx, 1).open, "T1.coder.3");
    taskEvent(ctx, 1, "T1.coder.3", "BLOCKED", "");
    assert.equal(runOf(ctx, 1).state, "held");
  });

  it("a coder lost between two failed attempts gives its task no third one", () => {
    const ctx = started();
    for (const [n, word] of [[1, "BLOCKED"], [2, "LOST"], [3, "BLOCKED"]] as const) taskEvent(ctx, 1, `T1.coder.${n}`, word, "");
    assert.equal(runOf(ctx, 1).state, "held");
  });

  it("a coder lost twice in a row: the independent task is built, then the run is interrupted with the loss as its reason", () => {
    const ctx = started();
    taskEvent(ctx, 1, "T1.coder.1", "LOST", "");
    taskEvent(ctx, 1, "T1.coder.2", "LOST", "");
    assert.deepEqual([1, 2, 3, 4].map((num) => runOf(ctx, num).state), ["held", "skipped", "coder", "skipped"]);
    taskEvent(ctx, 3, "T3.coder.1", "DONE", "");
    taskEvent(ctx, 3, "T3.review.2", "PASS", "");
    assert.equal(runOf(ctx, 3).state, "done");
    closeStep(ctx);
    assert.deepEqual(ctx.state.interrupted, ["T1 - task 1 was not completed: its coder was lost twice in a row."]);
  });

  it("a reviewer lost twice in a row: its task is not completed and not committed, whatever its report holds", () => {
    const ctx = inReview();
    ctx.fs.writeText(`${ctx.work}/review/T1-2.md`, "- Critical | src/a.ts | Bug | it fails | fix it\n");
    taskEvent(ctx, 1, "T1.review.2", "LOST", "");
    assert.equal(runOf(ctx, 1).open, "T1.review.3");
    taskEvent(ctx, 1, "T1.review.3", "LOST", "");
    assert.deepEqual([1, 2].map((num) => runOf(ctx, num).state), ["held", "skipped"]);
    assert.deepEqual(ctx.git.commits, []);
    closeStep(ctx);
    assert.deepEqual(ctx.state.interrupted, ["T1 - task 1 was not completed: its reviewer was lost twice in a row."]);
  });

  it("a coder's return between two losses starts the count anew", () => {
    const ctx = started();
    for (const [n, word] of [[1, "LOST"], [2, "BLOCKED"], [3, "LOST"]] as const) taskEvent(ctx, 1, `T1.coder.${n}`, word, "");
    assert.equal(runOf(ctx, 1).open, "T1.coder.4");
  });

  it("a reviewer's return between two losses starts the count anew", () => {
    const ctx = inReview();
    for (const [n, word] of [[2, "LOST"], [3, "FAIL"], [4, "LOST"]] as const) taskEvent(ctx, 1, `T1.review.${n}`, word, "");
    assert.equal(runOf(ctx, 1).open, "T1.review.5");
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

// A task whose `Files` hold a literal path and a glob; the tree holds three files the glob matches. The test commits at once (no review).
const globTask = (num: number, files: string) =>
  `### T${num} - task ${num}\nDelivers: x\nCovers: R1\nFiles: ${files}\nBlocked-by: none\nTDD: none (no-runtime)\nTests: none\nDoD:\n- it works (R1)\nVerify: true\n`;

const TREE = ["src/gen/a.ts", "src/gen/b.ts", "src/gen/c.ts", "src/lit.ts", "src/other.ts"];

/** T1 owns `src/lit.ts` and the glob `src/gen/*.ts`, T2 owns `src/other.ts`; every tree file is dirty; `recorded` is what the session record holds. */
function globRun(recorded: string[]) {
  const plan = parsePlan(`# T\n\n## Tasks\n\n${globTask(1, "src/lit.ts, src/gen/*.ts")}\n${globTask(2, "src/other.ts")}`);
  const ctx = fakeCtx({ fs: fakeFs(Object.fromEntries(TREE.map((file) => [`/r/${file}`, file]))), git: fakeGit([...TREE]), files: TREE, record: "rec1", entries: recorded });
  ctx.tasks = plan.tasks;
  for (const each of plan.tasks) ctx.state.tasks[String(each.num)] = freshTask([], 0);
  const diffs: string[][] = [];
  ctx.git.diff = (_root, paths) => (diffs.push(paths), "");
  dispatchReady(ctx);
  ctx.out.length = 0;
  return { ctx, diffs };
}

/** The coder's `DONE` twice. Changed on purpose: a dirty glob match nothing names sends the coder back once, its second return stands. */
function doneTwice(ctx: ReturnType<typeof globRun>["ctx"], files: string): void {
  taskEvent(ctx, 1, "T1.coder.1", "DONE", files);
  taskEvent(ctx, 1, "T1.coder.2", "DONE", files);
}

const commitOf = (ctx: ReturnType<typeof globRun>["ctx"]) => ctx.git.commits.find((commit) => commit.message === "T1 - task 1")?.paths ?? [];

describe("the paths a glob of Files gives a task", () => {
  it("R8.1: the commit takes every literal path and the glob matches recorded or named, not a dirty one neither recorded nor named", () => {
    const { ctx } = globRun(["src/gen/a.ts"]);
    doneTwice(ctx, "src/gen/b.ts");
    const paths = commitOf(ctx);
    assert.ok(paths.includes("src/lit.ts") && paths.includes("src/gen/a.ts") && paths.includes("src/gen/b.ts"));
    assert.ok(!paths.includes("src/gen/c.ts"));
  });

  it("R8.1: with an empty record every glob match no FILES: line named stays out of the commit", () => {
    const { ctx } = globRun([]);
    doneTwice(ctx, "src/gen/b.ts");
    const paths = commitOf(ctx);
    assert.ok(paths.includes("src/lit.ts") && paths.includes("src/gen/b.ts"));
    assert.ok(!paths.includes("src/gen/a.ts") && !paths.includes("src/gen/c.ts"));
  });

  it("R8.2: the diff of the reviewer is cut over the same paths, a glob match neither recorded nor named is not in it", () => {
    const { ctx, diffs } = globRun(["src/gen/a.ts"]);
    doneTwice(ctx, "src/gen/b.ts");
    assert.equal(diffs.length, 1);
    assert.ok(diffs[0].includes("src/lit.ts") && diffs[0].includes("src/gen/a.ts") && diffs[0].includes("src/gen/b.ts"));
    assert.ok(!diffs[0].includes("src/gen/c.ts"));
  });

  it("R8.3: the left in the tree note of a held task names no dirty glob match neither recorded nor named", () => {
    const { ctx } = globRun(["src/gen/a.ts"]);
    taskEvent(ctx, 1, "T1.coder.1", "BLOCKED", "");
    taskEvent(ctx, 1, "T1.coder.2", "BLOCKED", "");
    assert.equal(runOf(ctx, 1).state, "held");
    const left = runOf(ctx, 1).notes.find((note) => note.startsWith("- left in the tree | ")) ?? "";
    assert.ok(left.includes("src/lit.ts") && left.includes("src/gen/a.ts"));
    assert.ok(!left.includes("src/gen/b.ts") && !left.includes("src/gen/c.ts"));
  });

  it("R9: a FILES: path a glob of its own Files matches is kept as named and committed with an empty record, a path of another unfinished task stays a conflict", () => {
    const { ctx } = globRun([]);
    doneTwice(ctx, "src/gen/c.ts, src/other.ts");
    const paths = commitOf(ctx);
    assert.ok(paths.includes("src/gen/c.ts"));
    assert.ok(!paths.includes("src/other.ts"));
    assert.ok(runOf(ctx, 1).notes.includes("- conflict | src/other.ts | in Files of T2, left out of the commit of T1"));
  });

  it("R18: a recorded path a glob of its Files matches enters the commit whichever coder of the session wrote it", () => {
    const { ctx } = globRun(["src/gen/c.ts"]);
    doneTwice(ctx, "");
    assert.ok(commitOf(ctx).includes("src/gen/c.ts"));
  });
});

describe("a dirty glob match of Files that nothing names", () => {
  const ask = (path: string): string =>
    `- Critical | ${path} | Files | a glob of Files matches it, it differs from HEAD and neither the session record nor FILES names it | name it in FILES when this task changed it, by a command too; leave it out when it did not; in doubt name it`;

  it("sends the coder back once with one line a path, and commits nothing", () => {
    const { ctx } = globRun(["src/gen/a.ts"]);
    taskEvent(ctx, 1, "T1.coder.1", "DONE", "");
    assert.equal(runOf(ctx, 1).state, "coder");
    assert.equal(runOf(ctx, 1).open, "T1.coder.2");
    assert.equal(ctx.fs.readText(`${ctx.work}/fix/T1-check.md`), `${ask("src/gen/b.ts")}\n${ask("src/gen/c.ts")}\n`);
    assert.deepEqual(runOf(ctx, 1).asked, ["src/gen/b.ts", "src/gen/c.ts"]);
    assert.deepEqual(ctx.git.commits, []);
  });

  it("commits the paths the second return names and leaves out the one it does not, with no third coder", () => {
    const { ctx } = globRun(["src/gen/a.ts"]);
    taskEvent(ctx, 1, "T1.coder.1", "DONE", "");
    taskEvent(ctx, 1, "T1.coder.2", "DONE", "src/gen/b.ts");
    assert.equal(runOf(ctx, 1).state, "done");
    const paths = commitOf(ctx);
    assert.ok(paths.includes("src/gen/a.ts") && paths.includes("src/gen/b.ts"));
    assert.ok(!paths.includes("src/gen/c.ts"));
  });

  it("asks after a blocked coder too, and counts the ask as no failed return", () => {
    const { ctx } = globRun(["src/gen/a.ts"]);
    taskEvent(ctx, 1, "T1.coder.1", "BLOCKED", "");
    taskEvent(ctx, 1, "T1.coder.2", "DONE", "");
    assert.equal(runOf(ctx, 1).open, "T1.coder.3");
    taskEvent(ctx, 1, "T1.coder.3", "BLOCKED", "");
    assert.equal(runOf(ctx, 1).state, "held");
  });

  it("asks for a file a command deleted, which the tree no longer lists", () => {
    const { ctx } = globRun(["src/gen/a.ts", "src/gen/b.ts", "src/gen/c.ts"]);
    ctx.git.dirtyPaths.push("src/gen/moved.ts");
    taskEvent(ctx, 1, "T1.coder.1", "DONE", "");
    assert.equal(ctx.fs.readText(`${ctx.work}/fix/T1-check.md`), `${ask("src/gen/moved.ts")}\n`);
  });

  it("asks for no file of before, no recorded or named one and none a glob does not match: the first return is committed", () => {
    const { ctx } = globRun(["src/gen/a.ts"]);
    ctx.state.before = ["src/gen/c.ts"];
    taskEvent(ctx, 1, "T1.coder.1", "DONE", "src/gen/b.ts");
    assert.equal(runOf(ctx, 1).state, "done");
    assert.equal(runOf(ctx, 1).asked, undefined);
    assert.ok(!commitOf(ctx).includes("src/gen/c.ts"));
  });
});

describe("a changed file no task's Files hold and nothing names", () => {
  const STRAY = "lib/stray.ts";
  const ask = `- Critical | ${STRAY} | Files | no task's Files hold it, it differs from HEAD and neither the session record nor FILES names it | name it in FILES only when this task changed it, by a command too; in doubt leave it out`;

  /** T1 and T2 own a file each and are both in flight; `lib/stray.ts` differs from HEAD. */
  function strayRun() {
    const plan = parsePlan(`# T\n\n## Tasks\n\n${globTask(1, "src/lit.ts")}\n${globTask(2, "src/other.ts")}`);
    const tree = ["src/lit.ts", "src/other.ts", STRAY];
    const ctx = fakeCtx({ fs: fakeFs(Object.fromEntries(tree.map((file) => [`/r/${file}`, file]))), git: fakeGit([...tree]), files: tree, record: "rec1", entries: [] });
    ctx.tasks = plan.tasks;
    for (const each of plan.tasks) ctx.state.tasks[String(each.num)] = freshTask([], 0);
    dispatchReady(ctx);
    ctx.out.length = 0;
    return ctx;
  }

  it("is asked for once, only when no other coder is at work, and committed by the coder that names it", () => {
    const ctx = strayRun();
    taskEvent(ctx, 1, "T1.coder.1", "DONE", "");
    assert.equal(runOf(ctx, 1).state, "done");
    taskEvent(ctx, 2, "T2.coder.1", "DONE", "");
    assert.equal(runOf(ctx, 2).open, "T2.coder.2");
    assert.equal(ctx.fs.readText(`${ctx.work}/fix/T2-check.md`), `${ask}\n`);
    taskEvent(ctx, 2, "T2.coder.2", "DONE", STRAY);
    assert.ok(ctx.git.commits.find((commit) => commit.message === "T2 - task 2")?.paths.includes(STRAY));
  });

  it("stays out of every commit when the asked coder leaves it out, and no later task is asked for it", () => {
    const ctx = strayRun();
    runOf(ctx, 2).state = "todo";
    runOf(ctx, 2).after = [1];
    taskEvent(ctx, 1, "T1.coder.1", "DONE", "");
    taskEvent(ctx, 1, "T1.coder.2", "DONE", "");
    assert.equal(runOf(ctx, 1).state, "done");
    dispatchReady(ctx);
    taskEvent(ctx, 2, runOf(ctx, 2).open ?? "", "DONE", "");
    assert.equal(runOf(ctx, 2).state, "done");
    assert.ok(ctx.git.commits.every((commit) => !commit.paths.includes(STRAY)));
  });

  it("is not asked for when a blocked coder reported it", () => {
    const ctx = strayRun();
    for (const n of [1, 2]) taskEvent(ctx, 2, `T2.coder.${n}`, "BLOCKED", STRAY);
    assert.equal(runOf(ctx, 2).state, "held");
    taskEvent(ctx, 1, "T1.coder.1", "DONE", "");
    assert.equal(runOf(ctx, 1).state, "done");
    assert.ok(ctx.git.commits.every((commit) => !commit.paths.includes(STRAY)));
  });

  it("costs a task one ask, however many new ones each run of its coder leaves", () => {
    const ctx = strayRun();
    runOf(ctx, 2).state = "done";
    taskEvent(ctx, 1, "T1.coder.1", "DONE", "");
    ctx.fs.writeText("/r/lib/next.ts", "x");
    ctx.git.dirtyPaths.push("lib/next.ts");
    taskEvent(ctx, 1, "T1.coder.2", "DONE", "");
    assert.equal(runOf(ctx, 1).state, "done");
  });

  it("is not asked for when FILES could not name it, as a changed submodule", () => {
    const ctx = strayRun();
    runOf(ctx, 2).state = "done";
    ctx.git.dirtyPaths = ["src/lit.ts", "vendor/lib"];
    taskEvent(ctx, 1, "T1.coder.1", "DONE", "");
    assert.equal(runOf(ctx, 1).state, "done");
  });

  for (const [name, spare] of [
    ["changed before the build", (ctx) => void (ctx.state.before = [STRAY])],
    ["the session record holds", (ctx) => void ctx.recorded.push(STRAY)],
    ["another task's coder reported", (ctx) => void runOf(ctx, 2).extra.push(STRAY)],
  ] as Array<[string, (ctx: ReturnType<typeof strayRun>) => void]>) {
    it(`is not asked for when it is one ${name}`, () => {
      const ctx = strayRun();
      runOf(ctx, 2).state = "done";
      spare(ctx);
      taskEvent(ctx, 1, "T1.coder.1", "DONE", "");
      assert.equal(runOf(ctx, 1).state, "done");
    });
  }
});

describe("a task coder's changes to checks", () => {
  const C = ".claude/checks";
  const CHANGED = ["src/lit.ts", `${C}/defs/edited.mts`, `${C}/defs/new.mts`, `${C}/defs/theirs.mts`, `${C}/defs/user.mts`];
  const restoredNotes = [`- checks | restored to HEAD | ${C}/defs/edited.mts`, `- checks | restored to HEAD | ${C}/defs/new.mts`];

  /** T1 owns `src/lit.ts` and globs matching two checks, T2, in flight too, names one check literally; the user changed another before the build. */
  function checksRun(tdd = "none (no-runtime)") {
    const plan = parsePlan(`# T\n\n## Tasks\n\n${globTask(1, `src/lit.ts, ${C}/defs/e*.mts, ${C}/defs/n*.mts`).replace("none (no-runtime)", tdd)}\n${globTask(2, `${C}/defs/theirs.mts`)}`);
    const fs = fakeFs(Object.fromEntries(CHANGED.map((file) => [`/r/${file}`, "changed"])));
    const git = fakeGit([...CHANGED], { [`${C}/defs/edited.mts`]: 1, [`${C}/defs/theirs.mts`]: 1, [`${C}/defs/user.mts`]: 1 });
    // As git does: a file HEAD holds is no longer dirty, one it lacks is gone.
    git.restore = (_root, paths) => {
      if (!git.restoreOk) return false;
      git.dirtyPaths = git.dirtyPaths.filter((path) => !paths.includes(path));
      for (const path of paths) if (git.sizeAtHead("/r", path) === null) fs.remove(`/r/${path}`);
      return true;
    };
    const ctx = fakeCtx({ fs, git, files: CHANGED, before: [`${C}/defs/user.mts`], record: "rec1", entries: [`${C}/defs/edited.mts`, `${C}/defs/new.mts`] });
    ctx.tasks = plan.tasks;
    for (const each of plan.tasks) ctx.state.tasks[String(each.num)] = freshTask([], 0);
    dispatchReady(ctx);
    return ctx;
  }

  it("are at HEAD before the diff of its review, but for the file another task names and the one the user changed before", () => {
    const ctx = checksRun("none (shape)");
    let atDiff: string[] = [];
    ctx.git.diff = () => ((atDiff = [...ctx.git.dirtyPaths]), "");
    taskEvent(ctx, 1, "T1.coder.1", "DONE", `src/lit.ts, ${C}/defs/edited.mts, ./${C}/defs/new.mts`);
    assert.equal(runOf(ctx, 1).state, "review");
    assert.deepEqual(atDiff, ["src/lit.ts", `${C}/defs/theirs.mts`, `${C}/defs/user.mts`]);
    assert.equal(ctx.fs.exists(`/r/${C}/defs/new.mts`), false);
    assert.deepEqual(runOf(ctx, 1).notes.filter((note) => note.startsWith("- checks |")), restoredNotes);
  });

  for (const word of ["BLOCKED", "LOST", "STOPPED"]) {
    it(`are at HEAD after a return ${word} too`, () => {
      const ctx = checksRun();
      taskEvent(ctx, 1, "T1.coder.1", word, "");
      assert.deepEqual(ctx.git.dirtyPaths, ["src/lit.ts", `${C}/defs/theirs.mts`, `${C}/defs/user.mts`]);
      assert.deepEqual(runOf(ctx, 1).notes.filter((note) => note.startsWith("- checks |")), restoredNotes);
    });
  }

  it("one neither the record nor FILES names is the user's: left", () => {
    const ctx = checksRun();
    ctx.recorded = [];
    taskEvent(ctx, 1, "T1.coder.1", "DONE", `src/lit.ts, ./${C}/defs/edited.mts`);
    assert.ok(ctx.git.dirtyPaths.includes(`${C}/defs/new.mts`) && !ctx.git.dirtyPaths.includes(`${C}/defs/edited.mts`));
    assert.equal(ctx.fs.exists(`/r/${C}/defs/new.mts`), true);
  });

  it("a project document its Files name and its coder reports reaches no commit and stays in the tree", () => {
    const DOC = "PROJECT.PRODUCT.md";
    const git = fakeGit(["src/lit.ts", DOC]);
    const ctx = fakeCtx({ fs: fakeFs({ "/r/src/lit.ts": "x", [`/r/${DOC}`]: "x" }), git, files: ["src/lit.ts", DOC], record: "rec1", entries: ["src/lit.ts", DOC] });
    ctx.tasks = parsePlan(`# T\n\n## Tasks\n\n${globTask(1, `src/lit.ts, ${DOC}`)}`).tasks;
    ctx.state.tasks["1"] = freshTask([], 0);
    dispatchReady(ctx);
    taskEvent(ctx, 1, "T1.coder.1", "DONE", `src/lit.ts, ${DOC}`);
    const paths = git.commits.flatMap((commit) => commit.paths);
    assert.ok(paths.includes("src/lit.ts") && !paths.includes(DOC));
    assert.deepEqual(git.restores, []);
  });

  it("that git refuses to restore are noted and reach no commit, the task is done", () => {
    const ctx = checksRun();
    ctx.git.restoreOk = false;
    taskEvent(ctx, 1, "T1.coder.1", "DONE", `src/lit.ts, ${C}/defs/edited.mts`);
    assert.equal(runOf(ctx, 1).state, "done");
    assert.ok(runOf(ctx, 1).notes.includes(`- checks | git could not restore it to HEAD, the change is left in the tree | ${C}/defs/edited.mts`));
    const paths = ctx.git.commits.flatMap((commit) => commit.paths);
    assert.ok(paths.includes("src/lit.ts"));
    assert.deepEqual(paths.filter((path) => path.startsWith(`${C}/`)), []);
  });
});

describe("a task coder's report of an outdated check", () => {
  const LINE = "OUTDATED | no-foo | R1 orders foo\n";
  const KEPT = [{ check: "no-foo", reason: "R1 orders foo" }];

  it("is kept once over two coders, and the tasks go on to their reviews", () => {
    const ctx = started();
    ctx.fs.writeText(`${ctx.work}/notes/T1.md`, LINE);
    ctx.fs.writeText(`${ctx.work}/notes/T3.md`, "OUTDATED | no-foo | said again\n");
    taskEvent(ctx, 1, "T1.coder.1", "DONE", "");
    taskEvent(ctx, 3, "T3.coder.1", "DONE", "");
    assert.deepEqual(ctx.state.outdated, KEPT);
    assert.deepEqual([runOf(ctx, 1).state, runOf(ctx, 3).state], ["review", "review"]);
  });

  it("is kept when the task is held for another reason", () => {
    const ctx = started();
    ctx.fs.writeText(`${ctx.work}/notes/T1.md`, LINE);
    taskEvent(ctx, 1, "T1.coder.1", "STOPPED", "");
    assert.deepEqual(ctx.state.outdated, KEPT);
  });

  it("none: the state gets no field", () => {
    const ctx = started();
    taskEvent(ctx, 1, "T1.coder.1", "DONE", "");
    assert.ok(!("outdated" in ctx.state));
  });
});

describe("a task its tests may prove", () => {
  const TEST = "tests/a.test.ts";
  const RED = "✖ adds two numbers (1ms)\n✖ rejects a blank (1ms)\nexit=1\n";

  interface Setup {
    tdd?: string;
    tests?: string;
    /** Whole lines of the task's block, such as `UI: forms`. */
    lines?: string;
    clause?: string;
    /** Added to the task file: a section of the cut. */
    section?: string;
    verifies?: string;
  }

  /** T1 with two clauses, its first coder in flight. */
  function sent({ tdd = "optional", tests = "unit", lines = "", clause = "it rejects a blank (R2)", section = "", verifies = "true => all tests pass" }: Setup = {}) {
    const plan = parsePlan(
      `# T\n\n## Tasks\n\n### T1 - task 1\nDelivers: x\nCovers: R1\nFiles: src/a.ts, ${TEST}\nBlocked-by: none\nTDD: ${tdd}\nTests: ${tests}\n${lines}DoD:\n- it adds (R1)\n- ${clause}\nVerify: ${verifies}\n`,
    );
    const ctx = fakeCtx({ fs: fakeFs({ "/r/src/a.ts": "a", [`/r/${TEST}`]: 'it("adds two numbers")\nit("rejects a blank")\n' }), git: fakeGit(["src/a.ts", TEST]) });
    ctx.tasks = plan.tasks;
    ctx.state.tasks["1"] = freshTask([], 0);
    ctx.fs.writeText(`${ctx.work}/tasks/T1.md`, `# T1 - task 1\n\n## Spec\n\n- R1: x\n${section}`);
    dispatchReady(ctx);
    ctx.out.length = 0;
    return ctx;
  }
  type Run = ReturnType<typeof sent>;

  const file = (ctx: Run, name: string) => `${ctx.work}/${name}`;
  const verify = (ctx: Run, n: number, exit: number) => ctx.fs.writeText(file(ctx, `blocked/T1.md.${n}.log`), `ran\nexit=${exit}\n`);

  /** Every proof as the coder in flight leaves it. */
  function prove(ctx: Run): void {
    ctx.fs.writeText(file(ctx, "notes/T1.md"), "DoD.1 -> adds two numbers\n- DoD.2 -> rejects a blank\n");
    ctx.fs.writeText(file(ctx, "blocked/T1.md.red.log"), RED);
    verify(ctx, 1, 0);
  }

  const done = (ctx: Run) => taskEvent(ctx, 1, runOf(ctx, 1).open ?? "", "DONE", "");
  const decision = (ctx: Run) => runOf(ctx, 1).notes.filter((note) => /^- review \| (skipped|sent)/.test(note));
  const reviews = (ctx: Run) => ctx.out.filter((block) => block.agent === "viber:task-reviewer");

  function assertSent(ctx: Run, why: string): void {
    assert.equal(runOf(ctx, 1).state, "review");
    assert.equal(reviews(ctx).length, 1);
    assert.deepEqual(decision(ctx), [`- review | sent | ${why}`]);
    assert.equal(runOf(ctx, 1).proven, undefined);
  }

  function assertSkipped(ctx: Run): void {
    assert.equal(runOf(ctx, 1).state, "done");
    assert.equal(runOf(ctx, 1).sha, "abc1234");
    assert.equal(runOf(ctx, 1).proven, true);
    assert.deepEqual(reviews(ctx), []);
    assert.deepEqual(decision(ctx), ["- review | skipped, proven"]);
  }

  it("is committed with no review when every proof holds", () => {
    const ctx = sent();
    prove(ctx);
    done(ctx);
    assertSkipped(ctx);
  });

  const note = (ctx: Run, ...lines: string[]) => ctx.fs.writeText(file(ctx, "notes/T1.md"), `${lines.join("\n")}\n`);
  const NO_TEST = "DoD.2 -> no test | src/a.ts | it only compiles";

  it("is skipped with a clause no test can prove, whose file the task changed", () => {
    const ctx = sent();
    prove(ctx);
    note(ctx, "DoD.1 -> adds two numbers", NO_TEST);
    done(ctx);
    assertSkipped(ctx);
  });

  for (const result of ["all tests pass", "the build passes"]) {
    it(`a shape is skipped on a passed Verify declaring ${result}`, () => {
      const ctx = sent({ tdd: "none (shape)", tests: "none", verifies: `true => ${result}` });
      verify(ctx, 1, 0);
      done(ctx);
      assert.deepEqual([runOf(ctx, 1).state, runOf(ctx, 1).proven, reviews(ctx).length], ["done", true, 0]);
      assert.deepEqual(decision(ctx), ["- review | skipped, shape"]);
    });
  }

  it("a shape is reviewed when its Verify failed or declares another result", () => {
    const failed = sent({ tdd: "none (shape)", tests: "none" });
    verify(failed, 1, 1);
    done(failed);
    assertSent(failed, "the last Verify run did not pass");
    const other = sent({ tdd: "none (shape)", tests: "none", verifies: "grep -c old src/a.ts => 0" });
    verify(other, 1, 0);
    done(other);
    assertSent(other, "the Verify result is neither `all tests pass` nor `the build passes`");
  });

  it("is reviewed when its Verify only builds, although tests are named", () => {
    const ctx = sent({ verifies: "true => the build passes" });
    prove(ctx);
    done(ctx);
    assertSent(ctx, "the Verify result is not `all tests pass`");
  });

  const missing: Array<[string, string, (ctx: Run) => void]> = [
    ["a clause has no pair", "no test named for DoD.2", (ctx) => ctx.fs.writeText(file(ctx, "notes/T1.md"), "DoD.1 -> adds two numbers\n")],
    ["no clause has a test", "no clause names a test", (ctx) => note(ctx, "DoD.1 -> no test | src/a.ts | x", NO_TEST)],
    ["the file of a clause without a test did not change", "the file named for DoD.2 is not in the diff", (ctx) => note(ctx, "DoD.1 -> adds two numbers", "DoD.2 -> no test | src/b.ts | x")],
    ["one test of several is marked as written after the code", "nobody saw the test of DoD.2 fail", (ctx) => note(ctx, "DoD.1 -> adds two numbers", "DoD.2 -> rejects a blank", "DoD.2 after -> rejects a blank")],
    ["a test name is only part of a longer one in the test file", "the test of DoD.2 is in no file of the diff", (ctx) => ctx.fs.writeText(`/r/${TEST}`, 'it("adds two numbers")\nit("rejects a blanket")')],
    ["the test file does not differ from HEAD", "the test of DoD.1 is in no file of the diff", (ctx) => void (ctx.git.dirtyPaths = ["src/a.ts"])],
    ["a second test of a clause is not in the red log", "the red log does not show the test of DoD.2 failing", (ctx) => {
      ctx.fs.writeText(`/r/${TEST}`, 'it("adds two numbers")\nit("rejects a blank")\nit("rejects a tab")');
      ctx.fs.writeText(file(ctx, "notes/T1.md"), "DoD.1 -> adds two numbers\nDoD.2 -> rejects a blank\nDoD.2 -> rejects a tab\n");
    }],
    ["a test passed in the red run", "the red log does not show the test of DoD.2 failing", (ctx) => ctx.fs.writeText(file(ctx, "blocked/T1.md.red.log"), RED.replace("✖ rejects", "✔ rejects"))],
    ["there is no red log", "no red log", (ctx) => ctx.fs.remove(file(ctx, "blocked/T1.md.red.log"))],
    ["the red run passed", "the red run did not fail", (ctx) => ctx.fs.writeText(file(ctx, "blocked/T1.md.red.log"), RED.replace("exit=1", "exit=0"))],
    ["the red log has no exit line", "the red log has no exit code", (ctx) => ctx.fs.writeText(file(ctx, "blocked/T1.md.red.log"), RED.replace("exit=1\n", ""))],
    ["there is no Verify log", "no Verify log", (ctx) => ctx.fs.remove(file(ctx, "blocked/T1.md.1.log"))],
    ["the last of several Verify logs failed", "the last Verify run did not pass", (ctx) => verify(ctx, 3, 1)],
  ];
  for (const [name, why, spoil] of missing) {
    it(`is reviewed when ${name}`, () => {
      const ctx = sent({ tdd: "optional" });
      prove(ctx);
      spoil(ctx);
      done(ctx);
      assertSent(ctx, why);
    });
  }

  const exceptions: Array<[Setup, string]> = [
    [{ lines: "UI: forms\n" }, "a UI: line"],
    [{ lines: "Hard: ordering\n" }, "a Hard: line"],
    [{ section: "\n## Mockup\n\n/r/p.html\n" }, "a ## Mockup section"],
    [{ section: "\n## Contracts\n\nx\n" }, "a ## Contracts section"],
    [{ tests: "integration" }, "Tests: integration"],
    [{ tdd: "none (refactor)" }, "TDD: none (refactor)"],
    [{ tdd: "none (shape)", lines: "UI: forms\n" }, "a UI: line"],
    [{ tdd: "none (shape)", tests: "integration" }, "Tests: integration"],
    [{ tdd: "none (integration)", tests: "integration" }, "TDD: none (integration)"],
    [{ tdd: "none (verify)", tests: "none" }, "TDD: none (verify)"],
  ];
  for (const [setup, why] of exceptions) {
    it(`is reviewed despite full proof with ${why}`, () => {
      const ctx = sent(setup);
      prove(ctx);
      done(ctx);
      assertSent(ctx, why);
    });
  }

  for (const verifies of ["grep -c old src/a.ts => 0", "true"]) {
    it(`is reviewed when its Verify is ${verifies}, a result no exit code proves`, () => {
      const ctx = sent({ verifies });
      prove(ctx);
      done(ctx);
      assertSent(ctx, "the Verify result is not `all tests pass`");
    });
  }

  it("is committed with no review and no line on TDD: none (no-runtime)", () => {
    const ctx = sent({ tdd: "none (no-runtime)" });
    done(ctx);
    assert.equal(runOf(ctx, 1).state, "done");
    assert.deepEqual(reviews(ctx), []);
    assert.deepEqual(decision(ctx), []);
  });

  it("is reviewed when only an earlier dispatch of its coder left a Verify log", () => {
    const ctx = sent();
    prove(ctx);
    verify(ctx, 3, 0);
    taskEvent(ctx, 1, "T1.coder.1", "BLOCKED", "");
    assert.ok(ctx.fs.exists(file(ctx, "blocked/T1.md.red.log")));
    done(ctx);
    assertSent(ctx, "no Verify log");
  });

  it("goes back to its reviewer after the fix of a Critical, also with full proof", () => {
    const ctx = sent();
    done(ctx);
    ctx.fs.writeText(file(ctx, "review/T1-2.md"), "- Critical | src/a.ts:3 | Bug | c | fix\n");
    taskEvent(ctx, 1, "T1.review.2", "FAIL", "");
    prove(ctx);
    ctx.out.length = 0;
    done(ctx);
    assertSent(ctx, "an earlier review found a Critical");
    assert.ok(reviews(ctx)[0].lines.includes(`previous: ${ctx.work}/fix/T1-1.md`));
  });

  describe("whose commit was refused after the skip", () => {
    function refused(): Run {
      const ctx = sent();
      prove(ctx);
      const commit = ctx.git.commit;
      ctx.git.commit = () => ({ kind: "refused", output: "hook says no" });
      done(ctx);
      ctx.git.commit = commit;
      assert.equal(runOf(ctx, 1).open, "T1.coder.2");
      return ctx;
    }

    it("is skipped again with one line when the proof still holds", () => {
      const ctx = refused();
      verify(ctx, 1, 0);
      done(ctx);
      assertSkipped(ctx);
    });

    it("gets a whole first review, no recheck, when it no longer holds", () => {
      const ctx = refused();
      done(ctx);
      assertSent(ctx, "no Verify log");
      assert.ok(!reviews(ctx)[0].lines.some((line) => line.startsWith("previous:")));
    });
  });
});

describe("lostLines", () => {
  const patch = (...lines: string[]): string => ["diff --git a/x b/x", "--- a/x", "+++ b/x", "@@ -1 +1 @@", ...lines].join("\n");

  it("names the lines taken out and put back nowhere, each as often as it is missing", () => {
    assert.deepEqual(lostLines(patch("-a", "-a", "+a", "+b", " c")), ["a"]);
    assert.deepEqual(lostLines(patch("--- sql comment")), ["-- sql comment"]);
  });

  it("counts no blank line, no separator added at the end, no moved line and no pure addition", () => {
    assert.deepEqual(lostLines(patch("-  b: 2", "+  b: 2,", "+  c: 3", "-", "-x;", "+  x;")), []);
    assert.deepEqual(lostLines(patch("+a")), []);
    assert.deepEqual(lostLines(""), []);
  });

  it("counts no line an entry was added in, but one whose value changed", () => {
    assert.deepEqual(lostLines(patch("-export { a, b };", "+export { a, b, c };")), []);
    assert.deepEqual(lostLines(patch("-export { a, c };", "+export { a, b, c };")), []);
    assert.deepEqual(lostLines(patch('-  title: "Save",', '+  title: "Save all",')), ['  title: "Save",']);
    assert.deepEqual(lostLines(patch("-export { a, b };", "+export { a, c, d };")), ["export { a, b };"]);
  });

  it("counts no last line without a newline that got a comma", () => {
    assert.deepEqual(lostLines(patch("-b: 2", "\\ No newline at end of file", "+b: 2,", "+c: 3", "\\ No newline at end of file")), []);
  });

  it("names a line whose text is added in another place only, in the same hunk too", () => {
    assert.deepEqual(lostLines(patch('-  title: "Save",', " },", '+  title: "Save",')), ['  title: "Save",']);
    assert.deepEqual(lostLines(patch('-  title: "Save",', " x", "@@ -40 +39,2 @@", '+  title: "Save",')), ['  title: "Save",']);
  });
});

describe("a file two tasks mark ~", () => {
  const PL = "web/pl.ts";
  /** T1 and T2 both mark `web/pl.ts`, T3 reports it unnamed. */
  function sharing() {
    const plan = parsePlan(`# T\n\n## Tasks\n\n${globTask(1, `src/a.ts, ~${PL}`)}\n${globTask(2, `src/b.ts, ~${PL}`)}\n${globTask(3, "src/c.ts").replace("none (no-runtime)", "none (shape)")}`);
    const all = ["src/a.ts", "src/b.ts", "src/c.ts", PL];
    const ctx = fakeCtx({ fs: fakeFs(Object.fromEntries(all.map((file) => [`/r/${file}`, file]))), git: fakeGit([...all]), files: all });
    ctx.tasks = plan.tasks;
    for (const each of plan.tasks) ctx.state.tasks[String(each.num)] = freshTask([], 0);
    dispatchReady(ctx);
    return ctx;
  }

  it("is named to each coder whose task holds it, to no other", () => {
    const lines = sharing().out.map((block) => block.lines.filter((line) => line.startsWith("shared:")));
    assert.deepEqual(lines, [[`shared: ${PL}`], [`shared: ${PL}`], []]);
  });

  it("reported by a task that does not name it is that task's too, and its reviewer is told it is shared", () => {
    const ctx = sharing();
    ctx.out.length = 0;
    taskEvent(ctx, 3, "T3.coder.1", "DONE", PL);
    assert.deepEqual(runOf(ctx, 3).extra, [PL]);
    assert.ok(!runOf(ctx, 3).notes.some((note) => note.startsWith("- conflict")));
    assert.equal(ctx.out[0].id, "T3.review.2");
    assert.ok(ctx.out[0].lines.includes(`shared: ${PL}`));
  });

  it("reported by a task that does not name it is left to an unfinished one that changes it otherwise", () => {
    const ctx = sharing();
    ctx.tasks[1].fields.get("Files")!.value = `src/b.ts, ${PL}`;
    taskEvent(ctx, 3, "T3.coder.1", "DONE", PL);
    assert.deepEqual(runOf(ctx, 3).extra, []);
    assert.ok(runOf(ctx, 3).notes.includes(`- conflict | ${PL} | in Files of T2, left out of the commit of T3`));
  });

  const LOST = "--- a/web/pl.ts\n+++ b/web/pl.ts\n@@ -1,2 +1,2 @@\n-  a: 1,\n-  b: 2\n+  b: 2,\n+  c: 3\n";

  it("that lost a line of the last commit is sent back once with that line, then noted", () => {
    const ctx = sharing();
    ctx.git.diff = () => LOST;
    ctx.out.length = 0;
    taskEvent(ctx, 1, "T1.coder.1", "DONE", "");
    assert.equal(ctx.out[0].id, "T1.coder.2");
    const fix = ctx.fs.readText(`${ctx.work}/${runOf(ctx, 1).fix}`)!;
    assert.ok(fix.includes("a: 1,") && !fix.includes("b: 2"), fix);
    taskEvent(ctx, 1, "T1.coder.2", "DONE", "");
    assert.equal(runOf(ctx, 1).state, "done");
    assert.ok(runOf(ctx, 1).notes.some((note) => note.startsWith(`- lines gone | ${PL} | 1 `)));
  });

  it("is asked for alone only when the one diff of all shared files lost a line", () => {
    const OTHER = "web/de.ts";
    const section = (path: string, lines: string): string => `diff --git a/${path} b/${path}\n--- a/${path}\n+++ b/${path}\n@@ -1 +1 @@\n${lines}`;
    for (const [lines, asked] of [["+  c: 3\n", [[PL, OTHER]]], ["-  a: 1,\n", [[PL, OTHER], [PL], [OTHER]]]] as const) {
      const ctx = sharing();
      for (const task of ctx.tasks.slice(0, 2)) task.fields.get("Files")!.value += `, ~${OTHER}`;
      ctx.fs.writeText(`/r/${OTHER}`, "x\n");
      const diffs: string[][] = [];
      ctx.git.diff = (_root, paths) => (diffs.push(paths), paths.map((path) => section(path, path === OTHER ? lines : "+  z: 1\n")).join(""));
      taskEvent(ctx, 1, "T1.coder.1", "DONE", "");
      assert.deepEqual(diffs.slice(0, asked.length), asked);
      assert.deepEqual(runOf(ctx, 1).asked ?? [], asked.length === 1 ? [] : [OTHER]);
    }
  });

  it("that lost a line is asked for after a lost coder too, and holds no task", () => {
    const ctx = sharing();
    ctx.git.diff = () => LOST;
    taskEvent(ctx, 1, "T1.coder.1", "LOST", "");
    taskEvent(ctx, 1, "T1.coder.2", "DONE", "");
    assert.equal(runOf(ctx, 1).open, "T1.coder.3");
    taskEvent(ctx, 1, "T1.coder.3", "DONE", "");
    assert.equal(runOf(ctx, 1).state, "done");
    assert.ok(runOf(ctx, 1).notes.some((note) => note.startsWith(`- lines gone | ${PL} | 1 `)));
  });

  it("the user had changed before the build is held to the commit of a task that took it", () => {
    const ctx = sharing();
    ctx.state.before = [PL];
    taskEvent(ctx, 1, "T1.coder.1", "DONE", "");
    assert.notEqual(runOf(ctx, 1).sha, null);
    ctx.git.diff = () => LOST;
    taskEvent(ctx, 2, "T2.coder.1", "DONE", "");
    assert.equal(runOf(ctx, 2).open, "T2.coder.2");
  });

  it("the user had changed before the build is not held to the last commit", () => {
    const ctx = sharing();
    ctx.state.before = [PL];
    ctx.git.diff = () => LOST;
    taskEvent(ctx, 1, "T1.coder.1", "DONE", "");
    assert.equal(runOf(ctx, 1).state, "done");
  });

  it("sends the coder back when it is gone from the tree", () => {
    const ctx = sharing();
    ctx.fs.remove(`/r/${PL}`);
    ctx.out.length = 0;
    taskEvent(ctx, 1, "T1.coder.1", "DONE", "");
    assert.ok(ctx.out[0].lines.some((line) => line.startsWith("fix:")));
  });
});

describe("the reviewer of an integration task", () => {
  function review(tests: string, log: string | null): string[] {
    const ctx = fakeCtx({ fs: fakeFs({ "/r/src/a.ts": "a" }), git: fakeGit(["src/a.ts"]) });
    ctx.tasks = parsePlan(`# T\n\n## Tasks\n\n${task(1, "src/a.ts", "none").replace("Tests: none", `Tests: ${tests}`)}`).tasks;
    ctx.state.tasks["1"] = freshTask([], 0);
    dispatchReady(ctx);
    ctx.out.length = 0;
    ctx.fs.writeText(`${ctx.work}/blocked/T1.md.1.log`, "exit=1\n");
    if (log !== null) ctx.fs.writeText(`${ctx.work}/blocked/T1.md.2.log`, log);
    taskEvent(ctx, 1, "T1.coder.1", "DONE", "");
    return ctx.out[0].lines.filter((line) => line.startsWith("ran:"));
  }

  it("is handed the last log of the coder when that run passed", () => {
    assert.equal(review("integration", "ran\nexit=0\n").length, 1);
    assert.match(review("integration", "ran\nexit=0\n")[0], /\/blocked\/T1\.md\.2\.log$/);
  });

  it("runs the tests itself with no passing last run, and for any other layer", () => {
    assert.deepEqual(review("integration", null), []);
    assert.deepEqual(review("unit", "ran\nexit=0\n"), []);
  });
});

describe("readFiles", () => {
  it("takes an absolute path of the repository in any drive spelling, and refuses one of another drive", () => {
    const root = "C:/Projects/app";
    const ctx = { ...fakeCtx({ fs: fakeFs({ [`${root}/src/a.ts`]: "a" }) }), root };
    for (const path of ["C:/Projects/app/src/a.ts", "c:/Projects/app/src/a.ts", "/c/Projects/app/src/a.ts", "C:\\Projects\\app\\src\\a.ts", "./src/a.ts"]) {
      assert.deepEqual(readFiles(ctx, path), { paths: ["src/a.ts"], bad: [] }, path);
    }
    assert.deepEqual(readFiles(ctx, "D:/Projects/app/src/a.ts"), { paths: [], bad: ["D:/Projects/app/src/a.ts"] });
  });
});

describe("a file of another task a coder needs", () => {
  const FILE = "src/form.ts";
  /** T1 at work on src/type.ts, T2 owning src/form.ts: at work too, or waiting for T1. */
  function pair(together: boolean, recorded: string[] = []) {
    const all = ["src/type.ts", FILE];
    const ctx = fakeCtx({ fs: fakeFs(Object.fromEntries(all.map((file) => [`/r/${file}`, file]))), git: fakeGit([...all]), files: all, record: "rec1", entries: recorded });
    ctx.tasks = parsePlan(`# T\n\n## Tasks\n\n${globTask(1, "src/type.ts")}\n${globTask(2, FILE)}`).tasks;
    ctx.state.tasks["1"] = freshTask([], 0);
    ctx.state.tasks["2"] = freshTask(together ? [] : [1], 0);
    dispatchReady(ctx);
    return ctx;
  }
  const busy = (ctx: Ctx) => ctx.fs.readText(`/r/.temp/viber/${ctx.name}/busy.md`);
  const waiting = (ctx: Ctx, seq: number) => {
    ctx.fs.writeText(`${ctx.work}/blocked/T1.md`, `WAIT | ${FILE}\n`);
    taskEvent(ctx, 1, `T1.coder.${seq}`, "BLOCKED", "");
    dispatchReady(ctx);
  };

  it("is committed by the task that fixed it when its own is not at work, which then starts", () => {
    const ctx = pair(false);
    taskEvent(ctx, 1, "T1.coder.1", "DONE", FILE);
    dispatchReady(ctx);
    assert.ok(ctx.git.commits.find((commit) => commit.message === "T1 - task 1")?.paths.includes(FILE));
    assert.deepEqual(runOf(ctx, 1).notes, []);
    assert.equal(runOf(ctx, 2).state, "coder");
  });

  it("stands in the busy file only while its task is at work", () => {
    const ctx = pair(true);
    assert.ok(ctx.out[0].lines.includes(`busy: /r/.temp/viber/${ctx.name}/busy.md`));
    assert.equal(busy(ctx), `T1 | src/type.ts\nT2 | ${FILE}\n`);
    taskEvent(ctx, 2, "T2.coder.1", "DONE", "");
    dispatchReady(ctx);
    assert.equal(busy(ctx), "T1 | src/type.ts\n");
  });

  it("is waited for while its task is at work, at the cost of no attempt", () => {
    const ctx = pair(true);
    waiting(ctx, 1);
    assert.deepEqual([runOf(ctx, 1).state, runOf(ctx, 1).attempt], ["todo", 0]);
    taskEvent(ctx, 2, "T2.coder.1", "DONE", "");
    dispatchReady(ctx);
    assert.equal(runOf(ctx, 1).open, "T1.coder.2");
  });

  it("is waited for no longer when its task is held, and the waiting one is not skipped", () => {
    const ctx = pair(true);
    waiting(ctx, 1);
    taskEvent(ctx, 2, "T2.coder.1", "STOPPED", "");
    dispatchReady(ctx);
    assert.equal(runOf(ctx, 1).open, "T1.coder.2");
  });

  it("is waited for once: a second wait for it is a failed return", () => {
    const ctx = pair(true);
    waiting(ctx, 1);
    taskEvent(ctx, 2, "T2.coder.1", "DONE", "");
    dispatchReady(ctx);
    waiting(ctx, 2);
    assert.deepEqual([runOf(ctx, 1).open, runOf(ctx, 1).attempt], ["T1.coder.3", 1]);
  });

  it("no task holds is no wait: the return counts", () => {
    const ctx = pair(true);
    ctx.fs.writeText(`${ctx.work}/blocked/T1.md`, "WAIT | src/nobody.ts\n");
    taskEvent(ctx, 1, "T1.coder.1", "BLOCKED", "");
    assert.equal(runOf(ctx, 1).attempt, 1);
  });

  it("changed by a task at work holds back the start of its own", () => {
    const ctx = pair(false, [FILE]);
    runOf(ctx, 2).after = [];
    dispatchReady(ctx);
    assert.equal(runOf(ctx, 2).state, "todo");
    taskEvent(ctx, 1, "T1.coder.1", "DONE", FILE);
    dispatchReady(ctx);
    assert.equal(runOf(ctx, 2).state, "coder");
  });
});
