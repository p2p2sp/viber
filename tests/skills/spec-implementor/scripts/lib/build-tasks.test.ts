/*
 * Characterization of the task loop at its seam: what a stopped task coder leads to.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parsePlan } from "../../../../../viber/skills/planner/scripts/lib/plan-parse.ts";
import { freshTask, runOf, type Ctx } from "../../../../../viber/skills/spec-implementor/scripts/lib/build-state.ts";
import { dispatchReady, taskEvent, tasksInFlight } from "../../../../../viber/skills/spec-implementor/scripts/lib/build-tasks.ts";
import { fakeCtx, fakeFs, fakeGit } from "../../../../fake-ports.ts";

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
    ctx.fs.writeText(`${ctx.work}/review/T1-2.md`, `${bug}\n- Minor | src/a.ts:4 | m\n`);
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
  `### T${num} - task ${num}\nDelivers: x\nCovers: R1\nFiles: ${files}\nBlocked-by: none\nTDD: none (no-runtime)\nTests: none\nSeam: none\nDoD:\n- it works (R1)\nVerify: true\n`;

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
    `- Critical | ${path} | Files | a glob of Files matches it, it differs from HEAD and neither the session record nor FILES names it | name it in FILES when this task changed it, by a command too; leave it out when it did not`;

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

describe("a task coder's changes to checks", () => {
  const C = ".claude/checks";
  const CHANGED = ["src/lit.ts", `${C}/edited.mts`, `${C}/new.mts`, `${C}/theirs.mts`, `${C}/user.mts`];
  const restoredNotes = [`- checks | restored to HEAD | ${C}/edited.mts`, `- checks | restored to HEAD | ${C}/new.mts`];

  /** T1 owns `src/lit.ts` and globs matching two checks, T2, in flight too, names one check literally; the user changed another before the build. */
  function checksRun(tdd = "none (no-runtime)") {
    const plan = parsePlan(`# T\n\n## Tasks\n\n${globTask(1, `src/lit.ts, ${C}/e*.mts, ${C}/n*.mts`).replace("none (no-runtime)", tdd)}\n${globTask(2, `${C}/theirs.mts`)}`);
    const fs = fakeFs(Object.fromEntries(CHANGED.map((file) => [`/r/${file}`, "changed"])));
    const git = fakeGit([...CHANGED], { [`${C}/edited.mts`]: 1, [`${C}/theirs.mts`]: 1, [`${C}/user.mts`]: 1 });
    // As git does: a file HEAD holds is no longer dirty, one it lacks is gone.
    git.restore = (_root, paths) => {
      if (!git.restoreOk) return false;
      git.dirtyPaths = git.dirtyPaths.filter((path) => !paths.includes(path));
      for (const path of paths) if (git.sizeAtHead("/r", path) === null) fs.remove(`/r/${path}`);
      return true;
    };
    const ctx = fakeCtx({ fs, git, files: CHANGED, before: [`${C}/user.mts`], record: "rec1", entries: [`${C}/edited.mts`, `${C}/new.mts`] });
    ctx.tasks = plan.tasks;
    for (const each of plan.tasks) ctx.state.tasks[String(each.num)] = freshTask([], 0);
    dispatchReady(ctx);
    return ctx;
  }

  it("are at HEAD before the diff of its review, but for the file another task names and the one the user changed before", () => {
    const ctx = checksRun("none (shape)");
    let atDiff: string[] = [];
    ctx.git.diff = () => ((atDiff = [...ctx.git.dirtyPaths]), "");
    taskEvent(ctx, 1, "T1.coder.1", "DONE", `src/lit.ts, ${C}/edited.mts, ./${C}/new.mts`);
    assert.equal(runOf(ctx, 1).state, "review");
    assert.deepEqual(atDiff, ["src/lit.ts", `${C}/theirs.mts`, `${C}/user.mts`]);
    assert.equal(ctx.fs.exists(`/r/${C}/new.mts`), false);
    assert.deepEqual(runOf(ctx, 1).notes, restoredNotes);
  });

  for (const word of ["BLOCKED", "LOST", "STOPPED"]) {
    it(`are at HEAD after a return ${word} too`, () => {
      const ctx = checksRun();
      taskEvent(ctx, 1, "T1.coder.1", word, "");
      assert.deepEqual(ctx.git.dirtyPaths, ["src/lit.ts", `${C}/theirs.mts`, `${C}/user.mts`]);
      assert.deepEqual(runOf(ctx, 1).notes.filter((note) => note.startsWith("- checks |")), restoredNotes);
    });
  }

  it("that git refuses to restore are noted and reach no commit, the task is done", () => {
    const ctx = checksRun();
    ctx.git.restoreOk = false;
    taskEvent(ctx, 1, "T1.coder.1", "DONE", `src/lit.ts, ${C}/edited.mts`);
    assert.equal(runOf(ctx, 1).state, "done");
    assert.ok(runOf(ctx, 1).notes.includes(`- checks | git could not restore it to HEAD, the change is left in the tree | ${C}/edited.mts`));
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
