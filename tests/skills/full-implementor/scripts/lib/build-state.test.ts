/*
 * Characterization of the `before` filter of leftOf: the files the run answers for.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildTimeLine, timeLines, decisionsOf, freshClose, freshTask, leftOf, markBuilt, phaseCount, phasesOf, endLeftLines, recoverState, renderOutcome, runKey, runLabel, runLeftOf, type TaskState } from "../../../../../viber/skills/full-implementor/scripts/lib/build-state.ts";
import type { Task } from "../../../../../viber/skills/full-planner/scripts/lib/plan-parse.ts";
import { fakeCtx, fakeFs, fakeGit, PHASES, pushCommit, ROOT, WORK } from "../../../../fake-ports.ts";

describe("buildTimeLine", () => {
  const at = (s: number) => new Date(Date.UTC(2026, 0, 1) + s * 1000);
  it("hours, minutes and seconds from started; none with no started", () => {
    const started = at(0).toISOString();
    assert.deepEqual(buildTimeLine(started, at(42)), ["Build time: 42 s."]);
    assert.deepEqual(buildTimeLine(started, at(60)), ["Build time: 1 min 0 s."]);
    assert.deepEqual(buildTimeLine(started, at(3605)), ["Build time: 1 h 0 min 5 s."]);
    assert.deepEqual(buildTimeLine(undefined, at(5)), []);
  });
});

describe("timeLines", () => {
  const at = (s: number) => new Date(Date.UTC(2026, 0, 1) + s * 1000).toISOString();

  it("a row a task with its time from start to end, `-` for one never sent, then the row of the build time", () => {
    const rows = [{ name: "T1 - One", started: at(0), ended: at(65) }, { name: "T2 - a | b", started: at(10), ended: at(3700) }, { name: "T3 - Three" }];
    assert.deepEqual(timeLines("Task", at(0), new Date(at(4000)), rows), ["| Task | Time |", "| --- | --- |", "| T1 - One | 1 min 5 s |", "| T2 - a \\| b | 1 h 1 min 30 s |", "| T3 - Three | - |", "| Total time | 1 h 6 min 40 s |"]);
  });

  it("a row started and not ended has no time", () => {
    assert.deepEqual(timeLines("Stage", undefined, new Date(at(9)), [{ name: "1. One", started: at(0), ended: at(4) }, { name: "2. Two", started: at(4) }]), ["| Stage | Time |", "| --- | --- |", "| 1. One | 4 s |", "| 2. Two | - |"]);
  });

  it("no row timed, a state saved before the times: the build time alone", () => {
    assert.deepEqual(timeLines("Task", at(0), new Date(at(5)), [{ name: "T1 - One" }]), ["Build time: 5 s."]);
  });
});

describe("leftOf", () => {
  const dirty = ["src/a.ts", "src/user.ts", "docs/specs/run1/P1/outcome.md", ".temp/x"];

  it("leaves out a path of before, the run directory and .temp/", () => {
    const ctx = fakeCtx({ git: fakeGit(dirty), before: ["src/user.ts"] });
    assert.deepEqual(leftOf(ctx), ["src/a.ts"]);
  });

  it("a state without before has no user files", () => {
    const ctx = fakeCtx({ git: fakeGit(dirty) });
    assert.equal(ctx.state.before, undefined);
    assert.deepEqual(leftOf(ctx), ["src/a.ts", "src/user.ts"]);
  });
});

/** A context with one task of the given state, Files and reported paths, over the dirty paths. */
function withTask(state: TaskState, files: string, dirty: string[], opts: { extra?: string[]; notes?: string[]; record?: string[]; before?: string[] } = {}) {
  const ctx = fakeCtx({ git: fakeGit(dirty), before: opts.before, record: opts.record === undefined ? undefined : "s1", entries: opts.record });
  const task: Task = { num: 1, title: "one", line: 0, fields: new Map([["Files", { value: files, line: 0 }]]), repeated: [], dod: [], stray: [], block: [] };
  ctx.tasks = [task];
  ctx.state.tasks["1"] = { ...freshTask([], 0), state, extra: opts.extra ?? [], notes: opts.notes ?? [] };
  return ctx;
}

describe("runLeftOf", () => {
  it("R10.1: a dirty path the record holds is the run's, with no task naming it", () => {
    const ctx = withTask("done", "src/a.ts", ["src/rec.ts", "src/other.ts"], { record: ["src/rec.ts"] });
    assert.deepEqual(runLeftOf(ctx), ["src/rec.ts"]);
  });

  it("a dirty decision record the plan names is the run's with no task, record or report naming it, and END lists it as left by the run", () => {
    const ctx = withTask("done", "src/a.ts", ["docs/adr/0001-x.md", "docs/adr/other.md"]);
    ctx.adr = ["docs/adr/0001-x.md"];
    assert.deepEqual(runLeftOf(ctx), ["docs/adr/0001-x.md"]);
    assert.deepEqual(endLeftLines(ctx), ["Left uncommitted: docs/adr/0001-x.md", "Left uncommitted, written by no agent of this run: docs/adr/other.md"]);
  });

  it("R10.2: a dirty path a task reported outside its Files is the run's with an empty record", () => {
    const ctx = withTask("done", "src/a.ts", ["src/rep.ts", "src/other.ts"], { extra: ["src/rep.ts"] });
    assert.deepEqual(runLeftOf(ctx), ["src/rep.ts"]);
  });

  it("R10.2: a dirty path noted as a conflict is the run's with an empty record", () => {
    const ctx = withTask("held", "src/a.ts", ["src/clash.ts", "src/other.ts"], { notes: ["- conflict | src/clash.ts | in Files of T2, left out of the commit of T1"] });
    assert.deepEqual(runLeftOf(ctx), ["src/clash.ts"]);
  });

  it("R10.3: a dirty literal Files path of a task done or held is the run's with an empty record, a glob match is not", () => {
    for (const state of ["done", "held"] as const) {
      const ctx = withTask(state, "src/a.ts, +src/new.ts, -src/gone.ts, lib/*.ts", ["src/a.ts", "src/new.ts", "src/gone.ts", "lib/x.ts", "src/other.ts"]);
      assert.deepEqual(runLeftOf(ctx), ["src/a.ts", "src/new.ts", "src/gone.ts"]);
    }
  });

  it("R11: a dirty literal Files path of a skipped task is the run's only when the record holds it or a FILES: line named it", () => {
    const dirty = ["src/a.ts", "src/b.ts", "src/c.ts"];
    assert.deepEqual(runLeftOf(withTask("skipped", "src/a.ts, src/b.ts, src/c.ts", dirty)), []);
    assert.deepEqual(runLeftOf(withTask("skipped", "src/a.ts, src/b.ts, src/c.ts", dirty, { record: ["src/b.ts"], extra: ["src/c.ts"] })), ["src/b.ts", "src/c.ts"]);
  });

  it("a dirty literal Files path of a task no coder was sent for is not the run's, once one was sent it is", () => {
    const ctx = withTask("todo", "src/a.ts", ["src/a.ts"]);
    assert.deepEqual(runLeftOf(ctx), []);
    ctx.state.tasks["1"].started = new Date(0).toISOString();
    assert.deepEqual(runLeftOf(ctx), ["src/a.ts"]);
  });

  it("a dirty literal Files path of a task a resume starts over is the run's", () => {
    const ctx = withTask("todo", "src/a.ts", ["src/a.ts"]);
    ctx.state.tasks["1"].seq = 1;
    assert.deepEqual(runLeftOf(ctx), ["src/a.ts"]);
  });

  it("R10: a path of before, of the run directory or under .temp/ is never the run's, though the record holds it", () => {
    const held = ["src/user.ts", "docs/specs/run1/P1/outcome.md", ".temp/x", "src/ok.ts"];
    const ctx = withTask("done", "src/user.ts, src/ok.ts", held, { before: ["src/user.ts"], record: held, extra: held });
    assert.deepEqual(runLeftOf(ctx), ["src/ok.ts"]);
  });
});

describe("endLeftLines", () => {
  const STRAY = "Left uncommitted, written by no agent of this run: ";

  it("R15.1: a dirty path of the run (R10) is named in the line `Left uncommitted:`", () => {
    const ctx = withTask("done", "src/a.ts", ["src/rec.ts", "src/rep.ts", "src/a.ts"], { record: ["src/rec.ts"], extra: ["src/rep.ts"] });
    assert.deepEqual(endLeftLines(ctx), ["Left uncommitted: src/rec.ts, src/rep.ts, src/a.ts"]);
  });

  it("R15.2: a dirty file of before the record holds or a FILES: line named is named in its own line, one nothing attributes in none", () => {
    const dirty = ["src/rec.ts", "src/rep.ts", "src/user.ts"];
    const ctx = withTask("done", "src/a.ts", dirty, { before: dirty, record: ["src/rec.ts"], extra: ["src/rep.ts"] });
    assert.deepEqual(endLeftLines(ctx), ["Left uncommitted, changed before the run too: src/rec.ts, src/rep.ts"]);
  });

  it("R15.3: every other dirty file, none of before, is named in the line of the files no agent wrote", () => {
    const ctx = withTask("done", "src/a.ts", ["src/rec.ts", "src/other.ts", "src/user.ts"], { before: ["src/user.ts"], record: ["src/rec.ts"] });
    assert.deepEqual(endLeftLines(ctx), ["Left uncommitted: src/rec.ts", `${STRAY}src/other.ts`]);
  });

  it("R15: no line names a file of the run directory or of .temp/, and a group with no path prints no line", () => {
    const ctx = withTask("done", "src/a.ts", ["docs/specs/run1/P1/outcome.md", ".temp/x", "src/other.ts"], { record: [".temp/x", "docs/specs/run1/P1/outcome.md"] });
    assert.deepEqual(endLeftLines(ctx), [`${STRAY}src/other.ts`]);
    assert.deepEqual(endLeftLines(withTask("done", "src/a.ts", [".temp/x"])), []);
  });

  it("R17: with an empty record a dirty path only a glob of Files matches is named in the line of the files no agent wrote", () => {
    const ctx = withTask("done", "lib/*.ts", ["lib/x.ts"]);
    assert.deepEqual(endLeftLines(ctx), [`${STRAY}lib/x.ts`]);
  });
});

describe("renderOutcome", () => {
  it("an issue: the Issue line under the title, a number as #<n>", () => {
    assert.equal(renderOutcome({ ...fakeCtx(), issue: "42" }), "# Outcome: Run\n\nIssue: #42\n\n## Tasks\n\n");
    assert.match(renderOutcome({ ...fakeCtx(), issue: "https://github.com/o/r/issues/4" }), /^Issue: https:\/\/github\.com\/o\/r\/issues\/4$/m);
  });

  it("Minor findings no fix coder got: listed as not fixed", () => {
    const ctx = fakeCtx();
    ctx.state.minor = ["- Minor | a.ts:1 | Docs | says 200 | say 256"];
    assert.match(renderOutcome(ctx), /### Close\n\n- task reviews \| not fixed:\n {2}- Minor \| a\.ts:1 \|/);
  });

  it("no issue: no Issue line", () => {
    assert.equal(renderOutcome(fakeCtx()), "# Outcome: Run\n\n## Tasks\n\n");
  });
});

describe("renderOutcome phases", () => {
  // Changed on purpose: the outcome names the phases file of the run, whichever file named it, and copies no `## Phases` section.
  it("names the phases file under the title and the Issue line, relative to the root", () => {
    const ctx = fakeCtx({ phases: "### P1 - One\n" });
    assert.equal(renderOutcome(ctx), "# Outcome: Run\n\nPhases: docs/specs/run1/phases.md\n\n## Tasks\n\n");
    ctx.issue = "7";
    assert.equal(renderOutcome(ctx), "# Outcome: Run\n\nIssue: #7\nPhases: docs/specs/run1/phases.md\n\n## Tasks\n\n");
  });
});

describe("the run key and label", () => {
  it("a phase directory of a change: `<change>-<P dir>` and `<change>/<P dir>`; any other directory: its own name", () => {
    assert.equal(runKey("/r/docs/specs/c1/P2-3"), "c1-P2-3");
    assert.equal(runLabel("/r/docs/specs/c1/P2-3"), "c1/P2-3");
    assert.equal(runKey("/r/docs/specs/c1"), "c1");
    assert.equal(runLabel("/r/docs/specs/c1"), "c1");
  });
});

describe("recoverState", () => {
  it("the commit that carries the state is made: none is left to make", () => {
    const git = fakeGit();
    const commit = { label: "tests", message: "fix(viber): post-test repair", paths: ["src/a.ts"], own: [] };
    pushCommit(git, commit.message, { "docs/specs/run1/P1/work/state.json": JSON.stringify({ base: "base000", tasks: {}, close: { ...freshClose(3), step: "test-fix", commit } }) });
    const state = recoverState({ root: ROOT, work: WORK, tasks: [], git }, 9);
    assert.deepEqual([state?.close.step, state?.close.commit], ["test-fix", undefined]);
  });
});

describe("leftOf, the phases file and the mockup", () => {
  it("the phases file and the mockup of the change are the build's own, never a file the run answers for", () => {
    const ctx = fakeCtx({ git: fakeGit(["docs/specs/run1/phases.md", "docs/specs/run1/prototype.html", "src/a.ts"]), phases: "### P1 - One\n" });
    assert.equal(ctx.phases, PHASES);
    assert.deepEqual(leftOf(ctx), ["src/a.ts"]);
  });
});

describe("markBuilt", () => {
  it("skips a heading in a block that holds a shorter fence", () => {
    const text = "### P1 - A (built)\n````md\n```\n### P2 - fenced\n````\n### P2 - B\n";
    assert.deepEqual(markBuilt(text), { text: text.replace("P2 - B", "P2 - B (built)"), phase: "P2", next: false });
    assert.equal(phaseCount(text), 2);
  });

  // Changed on purpose: a text with no `## Phases` section is a phases file, its headings read in the whole text.
  it("every phase built, or no phase heading: null", () => {
    assert.equal(markBuilt("# O\n\nShared\n"), null);
    assert.equal(markBuilt("### P1 - One (built)\n"), null);
  });

  it("a phases file: marks the first unbuilt heading of the whole text", () => {
    assert.deepEqual(markBuilt("Shared\n\n### P1 - A (built)\n- a\n\n### P2 - B\n\n### P3 - C\n"), { text: "Shared\n\n### P1 - A (built)\n- a\n\n### P2 - B (built)\n\n### P3 - C\n", phase: "P2", next: true });
  });

  it("a phase number given (a retry directory P<n>-<k>): marks that phase's heading, whichever is first unbuilt", () => {
    assert.deepEqual(markBuilt("### P1 - A\n### P2 - B\n", 2), { text: "### P1 - A\n### P2 - B (built)\n", phase: "P2", next: true });
    assert.deepEqual(markBuilt("### P1 - A (built)\n### P2 - B\n", 2), { text: "### P1 - A (built)\n### P2 - B (built)\n", phase: "P2", next: false });
    assert.equal(markBuilt("### P1 - A\n### P2 - B (built)\n", 2), null);
  });

  // Changed on purpose: a `## Phases` section is no longer read apart, an outcome holds none; a phases file is read whole.
  it("a phase heading inside a code block is no phase", () => {
    const text = "### P1 - A\n```\n### P2 - B\n```\n### P3 - C\n";
    assert.deepEqual(markBuilt(text), { text: text.replace("P1 - A", "P1 - A (built)"), phase: "P1", next: true });
  });
});

describe("phaseCount", () => {
  it("a phases file: counts every phase heading of the whole text, none in a code block", () => {
    assert.equal(phaseCount("Shared\n### P1 - A (built)\n```\n### P9 - F\n```\n### P2 - B\n"), 2);
  });
});

describe("phasesOf", () => {
  it("skips a Phases heading inside a code block and runs past a fenced `## ` line", () => {
    assert.equal(phasesOf("## Contracts\n```\n## Phases\n### P1 - A\n```\n"), null);
    assert.deepEqual(phasesOf("```\n## Phases\n```\n## Phases\n### P1 - A\n```\n## X\n```\n## Next\n"), ["## Phases", "### P1 - A", "```", "## X", "```"]);
  });
});

describe("decisionsOf", () => {
  it("takes each DECISION line of the notes file once, as a decision note, and leaves out a known one", () => {
    const fs = fakeFs({ [`${WORK}/notes/T1.md`]: "tried x\nDECISION | the sort key | name, then id\r\n- DECISION | the cache | none \nDECISION | the sort key | name, then id\nDECISION | old | kept\n" });
    assert.deepEqual(decisionsOf(fakeCtx({ fs }), "notes/T1.md", ["- decision | old | kept"]), ["- decision | the sort key | name, then id", "- decision | the cache | none"]);
  });

  it("no notes file: none", () => {
    assert.deepEqual(decisionsOf(fakeCtx(), "notes/T1.md", []), []);
  });
});
