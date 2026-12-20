/*
 * Characterization of the close's memory and rules writers (the `before`
 * filter and the limit protocol) and of its config reads, driven through the
 * exported closeEvent and closeStep with fake ports. Briefs, notes and commit
 * messages are pinned byte for byte.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { resultSentences } from "../../../../../viber/scripts/lib/final-test-run.ts";
import { closeEvent, closeStep, missingOf, notStartedOf } from "../../../../../viber/skills/spec-implementor/scripts/lib/build-close.ts";
import { freshClose, freshTask, GAPS_LINE, phaseCount, phaseLeftLine, renderOutcome } from "../../../../../viber/skills/spec-implementor/scripts/lib/build-state.ts";
import type { Task } from "../../../../../viber/skills/planner/scripts/lib/plan-parse.ts";
import { fakeCtx, fakeFs, fakeGit, OWNED, ROOT, SPEC_DIR, WORK } from "../../../../fake-ports.ts";

const RUN_FILES = ["docs/_specs/run1/plan.md", "docs/_specs/run1/outcome.md", "docs/_specs/run1/work/state.json", "docs/_specs/run1/work/tasks"];
const V = ".claude/rules/viber";

/** A plan task with a `Tests` and a `Verify` field. */
function task(num: number, verify: string, tests: string): Task {
  const fields = new Map([
    ["Tests", { value: tests, line: 0 }],
    ["Verify", { value: verify, line: 0 }],
  ]);
  return { num, title: `t${num}`, line: 0, fields, repeated: [], dod: [], stray: [], block: [] };
}

/** A context awaiting the writer `id` of the joint step, with a QA writer still open so the step does not move on. */
function awaiting(id: string, files: Record<string, string>, dirty: string[], heads: Record<string, number>, before?: string[]) {
  const fs = fakeFs(Object.fromEntries(Object.entries(files).map(([path, text]) => [path.startsWith("/") ? path : `${ROOT}/${path}`, text])));
  const git = fakeGit(dirty, heads);
  git.changesText = "M\tlib/x.ts";
  const ctx = fakeCtx({ fs, git, before, step: "writers" });
  ctx.state.close.open = [id, "qa.2"];
  ctx.state.close.seq = 2;
  return ctx;
}

describe("memory writer", () => {
  it("under the limit: commits the nodes, never a file of before, notes it", () => {
    const ctx = awaiting("memory.1", { "lib/CLAUDE.md": "a".repeat(100), "src/CLAUDE.md": "b".repeat(5000), "README.md": "x" }, ["lib/CLAUDE.md", "src/CLAUDE.md", "README.md"], {}, ["src/CLAUDE.md"]);
    closeEvent(ctx, "memory.1", "UPDATED", "lib/CLAUDE.md, src/CLAUDE.md, README.md");
    assert.deepEqual(ctx.state.close.notes, [
      "- memory | not committed, the user's file before the run | src/CLAUDE.md",
      "- memory | not committed, outside what this step may write | README.md",
    ]);
    assert.deepEqual(ctx.git.commits, [{ message: "docs(viber): project memory", paths: ["lib/CLAUDE.md", ...RUN_FILES] }]);
    assert.deepEqual(ctx.git.restores, []);
    assert.deepEqual(ctx.out, []);
    assert.deepEqual(ctx.state.close.open, ["qa.2"]);
  });

  it("a reported <dir>/CLAUDE.local.md: notes it, never measures, commits or restores it", () => {
    const ctx = awaiting("memory.1", { "lib/CLAUDE.md": "a".repeat(100), "src/CLAUDE.local.md": "b".repeat(5000) }, ["lib/CLAUDE.md", "src/CLAUDE.local.md"], {});
    ctx.state.close.overruns.memory = 1;
    closeEvent(ctx, "memory.1", "UPDATED", "lib/CLAUDE.md, src/CLAUDE.local.md");
    assert.deepEqual(ctx.state.close.notes, ["- memory | not committed, outside what this step may write | src/CLAUDE.local.md"]);
    assert.deepEqual(ctx.git.commits, [{ message: "docs(viber): project memory", paths: ["lib/CLAUDE.md", ...RUN_FILES] }]);
    assert.deepEqual(ctx.git.restores, []);
    assert.deepEqual(ctx.out, []);
  });

  it("a state without before has no user files", () => {
    const ctx = awaiting("memory.1", { "src/CLAUDE.md": "b".repeat(10) }, ["src/CLAUDE.md"], {});
    assert.equal(ctx.state.before, undefined);
    closeEvent(ctx, "memory.1", "UPDATED", "src/CLAUDE.md");
    assert.deepEqual(ctx.state.close.notes, []);
    assert.deepEqual(ctx.git.commits, [{ message: "docs(viber): project memory", paths: ["src/CLAUDE.md", ...RUN_FILES] }]);
  });

  it("first overrun: counts it, notes it and sends the writer back with take off", () => {
    const ctx = awaiting(
      "memory.1",
      { "lib/CLAUDE.md": "a".repeat(700), "src/CLAUDE.md": "b".repeat(5000), [`${WORK}/suggest.md`]: "- add X\n" },
      ["lib/CLAUDE.md", "src/CLAUDE.md"],
      {},
      ["src/CLAUDE.md"],
    );
    closeEvent(ctx, "memory.1", "UPDATED", "lib/CLAUDE.md");
    assert.deepEqual(ctx.state.close.overruns, { memory: 1, rules: 0 });
    // Changed on purpose: the memory limit is 300 bytes, so 700 bytes of growth is 400 over.
    assert.deepEqual(ctx.state.close.notes, ["- memory | suggested for the root CLAUDE.md:", "  - add X", "- memory | 400 bytes over the limit, the writer dispatched once more"]);
    assert.deepEqual(ctx.out, [
      {
        agent: "viber:memory-writer",
        id: "memory.3",
        model: "",
        lines: [`spec: ${SPEC_DIR}/spec.md`, `notes: ${WORK}/notes`, `changes: ${WORK}/memory-changes.md`, `suggest: ${WORK}/suggest.md`, "take off: 400 bytes"],
      },
    ]);
    // The retry lists its earlier writes as W, none of before.
    assert.equal(ctx.fs.readText(`${WORK}/memory-changes.md`), "M\tlib/x.ts\nW\tlib/CLAUDE.md\n");
    assert.equal(ctx.fs.readText(`${WORK}/suggest.md`), null);
    assert.deepEqual(ctx.state.close.open, ["qa.2", "memory.3"]);
    assert.deepEqual(ctx.git.commits, []);
    assert.deepEqual(ctx.git.restores, []);
  });

  it("second overrun: restores the nodes to HEAD, none of before", () => {
    const ctx = awaiting("memory.1", { "lib/CLAUDE.md": "a".repeat(700), "src/CLAUDE.md": "b".repeat(5000) }, ["lib/CLAUDE.md", "src/CLAUDE.md"], {}, ["src/CLAUDE.md"]);
    ctx.state.close.overruns.memory = 1;
    closeEvent(ctx, "memory.1", "UPDATED", "lib/CLAUDE.md");
    // Changed on purpose: 700 bytes against the limit of 300 is 400 over.
    assert.deepEqual(ctx.state.close.notes, ["- memory | 400 bytes over the limit after the retry, the nodes are restored to HEAD, any the user changed before the run left as they are"]);
    assert.deepEqual(ctx.git.restores, [["lib/CLAUDE.md"]]);
    assert.deepEqual(ctx.git.commits, []);
    assert.deepEqual(ctx.out, []);
  });

  it("second overrun with a failed restore: notes it", () => {
    const ctx = awaiting("memory.1", { "lib/CLAUDE.md": "a".repeat(700) }, ["lib/CLAUDE.md"], {});
    ctx.state.close.overruns.memory = 1;
    ctx.git.restoreOk = false;
    closeEvent(ctx, "memory.1", "UPDATED", "lib/CLAUDE.md");
    // Changed on purpose: 700 bytes against the limit of 300 is 400 over.
    assert.deepEqual(ctx.state.close.notes, [
      "- memory | 400 bytes over the limit after the retry, the nodes are restored to HEAD, any the user changed before the run left as they are",
      "- memory | restore to HEAD failed, the nodes are left in the tree",
    ]);
  });
});

describe("rules writer", () => {
  it("under the limit: removes the emptied rules and commits those HEAD holds, never a file of before", () => {
    const ctx = awaiting(
      "rules.1",
      { [`${V}/a.md`]: "a".repeat(50), [`${V}/gone.md`]: "", [`${V}/user.md`]: "", [`${V}/new.md`]: "n" },
      [`${V}/a.md`, `${V}/gone.md`, `${V}/user.md`, `${V}/new.md`],
      { [`${V}/a.md`]: 40, [`${V}/gone.md`]: 30 },
      [`${V}/user.md`],
    );
    closeEvent(ctx, "rules.1", "UPDATED", `${V}/a.md, ${V}/gone.md, ${V}/user.md, ${V}/new.md`);
    assert.deepEqual(ctx.fs.removed, [`${ROOT}/${V}/gone.md`]);
    assert.equal(ctx.fs.readText(`${ROOT}/${V}/user.md`), "");
    assert.deepEqual(ctx.state.close.notes, [
      `- rules | not committed, the user's file before the run | ${V}/user.md`,
      `- rules | not committed, outside what this step may write | ${V}/new.md`,
    ]);
    assert.deepEqual(ctx.git.commits, [{ message: "docs(viber): project rules", paths: [`${V}/a.md`, `${V}/gone.md`, ...RUN_FILES] }]);
    assert.deepEqual(ctx.git.restores, []);
  });

  it("first overrun: counts it, notes it and sends the writer back with take off", () => {
    const ctx = awaiting(
      "rules.1",
      { [`${V}/a.md`]: "a".repeat(300), [`${V}/user.md`]: "u".repeat(5000), [`${WORK}/rules.md`]: "check X\n" },
      [`${V}/a.md`, `${V}/user.md`],
      {},
      [`${V}/user.md`],
    );
    closeEvent(ctx, "rules.1", "UPDATED", `${V}/a.md`);
    assert.deepEqual(ctx.state.close.overruns, { memory: 0, rules: 1 });
    assert.deepEqual(ctx.state.close.notes, ["- rules | notes:", "  check X", "- rules | 100 bytes over the limit, the writer dispatched once more"]);
    assert.deepEqual(ctx.out, [
      {
        agent: "viber:rules-writer",
        id: "rules.3",
        model: "",
        lines: [`spec: ${SPEC_DIR}/spec.md`, `changes: ${WORK}/rules-changes.md`, `rules notes: ${WORK}/rules.md`, "take off: 100 bytes"],
      },
    ]);
    assert.equal(ctx.fs.readText(`${WORK}/rules-changes.md`), `M\tlib/x.ts\nW\t${V}/a.md\n`);
    assert.equal(ctx.fs.readText(`${WORK}/rules.md`), null);
    assert.deepEqual(ctx.git.commits, []);
  });

  it("second overrun: restores the rules to HEAD, none of before", () => {
    const ctx = awaiting("rules.1", { [`${V}/a.md`]: "a".repeat(300), [`${V}/user.md`]: "u".repeat(5000) }, [`${V}/a.md`, `${V}/user.md`], {}, [`${V}/user.md`]);
    ctx.state.close.overruns.rules = 1;
    closeEvent(ctx, "rules.1", "UPDATED", `${V}/a.md`);
    assert.deepEqual(ctx.state.close.notes, ["- rules | 100 bytes over the limit after the retry, the rules are restored to HEAD, any the user changed before the run left as they are"]);
    assert.deepEqual(ctx.git.restores, [[`${V}/a.md`]]);
    assert.deepEqual(ctx.git.commits, []);
    assert.deepEqual(ctx.out, []);
  });

  it("second overrun with a failed restore: notes it", () => {
    const ctx = awaiting("rules.1", { [`${V}/a.md`]: "a".repeat(300) }, [`${V}/a.md`], {});
    ctx.state.close.overruns.rules = 1;
    ctx.git.restoreOk = false;
    closeEvent(ctx, "rules.1", "UPDATED", `${V}/a.md`);
    assert.deepEqual(ctx.state.close.notes, [
      "- rules | 100 bytes over the limit after the retry, the rules are restored to HEAD, any the user changed before the run left as they are",
      "- rules | restore to HEAD failed, the rules are left in the tree",
    ]);
  });
});

describe("a stopped writer of the trio", () => {
  const DIR = "docs/_specs/run1";

  it("memory: notes the stop, restores the nodes to HEAD but a file of before, commits nothing, no extension while another writer is awaited", () => {
    const ctx = awaiting("memory.1", { "lib/CLAUDE.md": "a".repeat(100), "src/CLAUDE.md": "b".repeat(100) }, ["lib/CLAUDE.md", "src/CLAUDE.md"], {}, ["src/CLAUDE.md"]);
    closeEvent(ctx, "memory.1", "STOPPED", "lib/CLAUDE.md");
    assert.deepEqual(ctx.state.close.notes, ["- memory | stopped by the user"]);
    assert.deepEqual(ctx.git.restores, [["lib/CLAUDE.md"]]);
    assert.deepEqual(ctx.git.commits, []);
    assert.deepEqual(ctx.out, []);
    assert.equal(ctx.state.close.step, "writers");
    assert.deepEqual(ctx.state.close.open, ["qa.2"]);
  });

  it("rules: notes the stop, restores the rules to HEAD but a file of before, commits nothing", () => {
    const ctx = awaiting("rules.1", { [`${V}/a.md`]: "a".repeat(50), [`${V}/user.md`]: "u" }, [`${V}/a.md`, `${V}/user.md`], {}, [`${V}/user.md`]);
    closeEvent(ctx, "rules.1", "STOPPED", `${V}/a.md`);
    assert.deepEqual(ctx.state.close.notes, ["- rules | stopped by the user"]);
    assert.deepEqual(ctx.git.restores, [[`${V}/a.md`]]);
    assert.deepEqual(ctx.git.commits, []);
    assert.deepEqual(ctx.out, []);
  });

  it("qa: notes the stop, restores qa.md and qa.e2e.md, commits and posts nothing", () => {
    const ctx = awaiting("qa.2", { [`${DIR}/qa.md`]: "q", [`${DIR}/qa.e2e.md`]: "e" }, [`${DIR}/qa.md`, `${DIR}/qa.e2e.md`], {});
    ctx.state.close.open = ["qa.2", "memory.1"];
    ctx.issue = "7";
    // Changed on purpose: R14.4, a file is restored only when the record or the FILES: line names it, so the line names both.
    closeEvent(ctx, "qa.2", "STOPPED", `${DIR}/qa.md, ${DIR}/qa.e2e.md`);
    assert.deepEqual(ctx.state.close.notes, ["- qa | stopped by the user"]);
    assert.deepEqual(ctx.git.restores, [[`${DIR}/qa.md`, `${DIR}/qa.e2e.md`]]);
    assert.deepEqual(ctx.git.commits, []);
    assert.deepEqual(ctx.out, []);
  });

  it("the other writer returns as today, then the extensions step is entered once", () => {
    const ctx = awaiting("memory.1", { "lib/CLAUDE.md": "a".repeat(100), [`${ROOT}/.claude/agents/ext.md`]: "agent", [`${ROOT}/.claude/viber.yml`]: "build:\n  extensions:\n    ext:\n" }, ["lib/CLAUDE.md"], {});
    closeEvent(ctx, "qa.2", "STOPPED", "");
    assert.deepEqual(ctx.out, []);
    closeEvent(ctx, "memory.1", "UPDATED", "lib/CLAUDE.md");
    assert.deepEqual(ctx.git.commits, [{ message: "docs(viber): project memory", paths: ["lib/CLAUDE.md", ...RUN_FILES] }]);
    assert.equal(ctx.state.close.step, "extensions");
    assert.deepEqual(ctx.out.map((block) => block.id), ["ext.ext.3"]);
  });

  it("every writer stopped: the extensions step is entered at the last return", () => {
    const ctx = awaiting("memory.1", {}, [], {});
    closeEvent(ctx, "memory.1", "STOPPED", "");
    closeEvent(ctx, "qa.2", "STOPPED", "");
    assert.equal(ctx.state.close.step, "finalize");
    assert.deepEqual(ctx.state.close.notes, ["- memory | stopped by the user", "- qa | stopped by the user"]);
  });

  // Changed on purpose: a stopped writer is a gap the outcome notes, so END ends on the gaps line and the intent command.
  it("every task done, tests PASS, a writer stopped: the phase is marked built, the intent command last", () => {
    const fs = fakeFs({ [`${SPEC_DIR}/outcome.md`]: "# Outcome: Run\n\n## Summary\n\nDone\n\n## Phases\n\n### P1 - One\n" });
    const ctx = fakeCtx({ fs, step: "writers" });
    ctx.state.close.open = ["memory.1"];
    ctx.state.close.tests = "PASS";
    closeEvent(ctx, "memory.1", "STOPPED", "");
    ctx.state.close.open = ["finalize.1"];
    closeEvent(ctx, "finalize.1", "DONE", "");
    assert.match(fs.files.get(`${ROOT}/docs/specs/run1/outcome.md`) ?? "", /^### P1 - One \(built\)$/m);
    assert.deepEqual(ctx.state.close.end, ["Tasks: 0. With problems: 0.", "Outcome: docs/specs/run1/outcome.md", GAPS_LINE, "/viber:intent docs/specs/run1/outcome.md"]);
  });
});

describe("the record at END", () => {
  const kept = `${ROOT}/.temp/viber/run1/record.json`;
  const record = `${ROOT}/.temp/viber/records/s1`;

  it("R2: the call that prints END leaves no record file of the kept id, read from record.json before .temp/viber/<name> is removed", () => {
    const fs = fakeFs({ [kept]: JSON.stringify({ record: "s1" }), [record]: `${OWNED}${ROOT}/src/a.ts\n`, [`${ROOT}/.temp/viber/records/s2`]: "" });
    const ctx = fakeCtx({ fs, step: "finalize" });
    ctx.state.close.open = ["finalize.1"];
    closeEvent(ctx, "finalize.1", "DONE", "");
    assert.equal(ctx.state.close.step, "end");
    assert.equal(fs.exists(record), false);
    assert.equal(fs.exists(kept), false);
    assert.equal(fs.exists(`${ROOT}/.temp/viber/records/s2`), true);
  });
});

describe("a stopped extension", () => {
  const YAML = "build:\n  extensions:\n    alpha:\n      parallel: true\n    beta:\n      parallel: true\n    gamma:\n";
  const agents = Object.fromEntries(["alpha", "beta", "gamma"].map((name) => [`${ROOT}/.claude/agents/${name}.md`, "agent"]));

  /** A context at the first extension step, `a` and `b` sent together. */
  function sent(extra: Record<string, string> = {}, dirty: string[] = []) {
    const fs = fakeFs({ [`${ROOT}/.claude/viber.yml`]: YAML, ...agents, ...extra });
    const ctx = fakeCtx({ fs, git: fakeGit(dirty), step: "writers" });
    ctx.state.close.tests = "PASS";
    ctx.state.close.open = ["memory.1"];
    closeEvent(ctx, "memory.1", "NONE", "");
    assert.deepEqual(ctx.out.map((block) => block.id), ["ext.alpha.1", "ext.beta.2"]);
    ctx.out.length = 0;
    return ctx;
  }

  it("notes the stop, restores only its out directory, commits nothing, awaits the other extension of the step", () => {
    const ctx = sent();
    closeEvent(ctx, "ext.alpha.1", "STOPPED", "src/a.ts");
    assert.deepEqual(ctx.state.close.notes, ["- extension alpha | stopped by the user"]);
    assert.deepEqual(ctx.git.restores, [["docs/_specs/run1/work/ext/alpha"]]);
    assert.deepEqual(ctx.git.commits, []);
    assert.deepEqual(ctx.out, []);
    assert.deepEqual(ctx.state.close.open, ["ext.beta.2"]);
    assert.equal(ctx.state.close.ext, 0);
  });

  it("the other extension returns as today, then the next step is sent", () => {
    const ctx = sent({ [`${ROOT}/docs/_specs/run1/work/ext/beta/x.md`]: "x" }, ["docs/_specs/run1/work/ext/beta/x.md"]);
    closeEvent(ctx, "ext.alpha.1", "STOPPED", "");
    closeEvent(ctx, "ext.beta.2", "WRITTEN", "docs/_specs/run1/work/ext/beta/x.md");
    assert.equal(ctx.git.commits.length, 1);
    assert.equal(ctx.git.commits[0].message, "chore(viber): extension beta");
    assert.equal(ctx.state.close.ext, 1);
    assert.deepEqual(ctx.out.map((block) => block.id), ["ext.gamma.3"]);
  });

  it("the last stopped extension of the last step enters the finalizer", () => {
    const ctx = sent();
    closeEvent(ctx, "ext.alpha.1", "NONE", "");
    closeEvent(ctx, "ext.beta.2", "STOPPED", "");
    assert.deepEqual(ctx.out.map((block) => block.id), ["ext.gamma.3"]);
    ctx.out.length = 0;
    closeEvent(ctx, "ext.gamma.3", "STOPPED", "");
    assert.deepEqual(ctx.out.map((block) => block.id), ["finalize.4"]);
    assert.deepEqual(ctx.state.close.notes, ["- extension beta | stopped by the user", "- extension gamma | stopped by the user"]);
    assert.equal(ctx.state.close.step, "finalize");
  });

  it("a path it changed outside its out directory stays in the tree and END lists it", () => {
    const ctx = sent({}, ["src/a.ts"]);
    closeEvent(ctx, "ext.alpha.1", "STOPPED", "src/a.ts");
    assert.ok(!ctx.git.restores.flat().includes("src/a.ts"));
    ctx.state.close.step = "finalize";
    ctx.state.close.open = ["finalize.9"];
    closeEvent(ctx, "finalize.9", "DONE", "");
    // Changed on purpose: R15.3, no record holds src/a.ts and no task names it, so END words it as written by no agent of this run.
    assert.ok(ctx.state.close.end.includes("Left uncommitted, written by no agent of this run: src/a.ts"));
  });

  // Changed on purpose: a stopped extension is a gap the outcome notes, so END ends on the gaps line and the intent command.
  it("every task done, tests PASS, an extension stopped: the phase is marked built, the intent command last", () => {
    const fs = fakeFs({ [`${SPEC_DIR}/outcome.md`]: "# Outcome: Run\n\n## Summary\n\nDone\n\n## Phases\n\n### P1 - One\n" });
    const ctx = fakeCtx({ fs, step: "extensions" });
    ctx.state.close.open = ["ext.alpha.1"];
    ctx.state.close.tests = "PASS";
    closeEvent(ctx, "ext.alpha.1", "STOPPED", "");
    assert.equal(ctx.state.close.step, "finalize");
    ctx.state.close.open = ["finalize.2"];
    closeEvent(ctx, "finalize.2", "DONE", "");
    assert.match(fs.files.get(`${ROOT}/docs/specs/run1/outcome.md`) ?? "", /^### P1 - One \(built\)$/m);
    assert.deepEqual(ctx.state.close.end, ["Tasks: 0. With problems: 0.", "Outcome: docs/specs/run1/outcome.md", GAPS_LINE, "/viber:intent docs/specs/run1/outcome.md"]);
  });
});

describe("a state written before close.overruns", () => {
  for (const [id, file, size, agent] of [
    ["memory.1", "lib/CLAUDE.md", 700, "viber:memory-writer"],
    ["rules.1", `${V}/a.md`, 300, "viber:rules-writer"],
  ] as const) {
    it(`${id}: counts from { memory: 0, rules: 0 }`, () => {
      const ctx = awaiting(id, { [file]: "a".repeat(size) }, [file], {});
      delete (ctx.state.close as { overruns?: unknown }).overruns;
      closeEvent(ctx, id, "UPDATED", file);
      assert.deepEqual(ctx.state.close.overruns, id.startsWith("memory") ? { memory: 1, rules: 0 } : { memory: 0, rules: 1 });
      assert.equal(ctx.out.length, 1);
      assert.equal(ctx.out[0].agent, agent);
      // Changed on purpose: the memory case is 700 bytes against the limit of 300 (400 over); the rules case stays 300 against 200 (100 over).
      assert.equal(ctx.out[0].lines.at(-1), id.startsWith("memory") ? "take off: 400 bytes" : "take off: 100 bytes");
    });
  }
});

describe("config reads", () => {
  const writers = (yaml: string | null) => {
    const fs = fakeFs({ [`${ROOT}/.claude/rules/r.md`]: "---\npaths: src/a.ts\n---\nrule\n" });
    if (yaml !== null) fs.writeText(`${ROOT}/.claude/viber.yml`, yaml);
    const git = fakeGit();
    git.changesText = "M\tsrc/a.ts";
    const ctx = fakeCtx({ fs, git, step: "writers", files: [".claude/rules/r.md"] });
    closeStep(ctx);
    return ctx.out.map((block) => block.agent);
  };

  it("the writers step reads build.rules and build.qa from .claude/viber.yml", () => {
    assert.deepEqual(writers(null), ["viber:memory-writer", "viber:rules-writer"]);
    assert.deepEqual(writers("build:\n  rules: false\n  qa: true\n"), ["viber:memory-writer", "viber:qa-writer"]);
  });

  it("the extensions step notes a quoted key as no agent name", () => {
    const fs = fakeFs({
      [`${ROOT}/.claude/viber.yml`]: 'build:\n  extensions:\n    "my-agent":\n    good-agent:\n',
      [`${ROOT}/.claude/agents/good-agent.md`]: "agent",
    });
    const ctx = fakeCtx({ fs, step: "extensions" });
    closeStep(ctx);
    assert.deepEqual(ctx.state.close.notes, ['- extensions | no agent name, not run | "my-agent"']);
    assert.deepEqual(
      ctx.out.map((block) => block.id),
      ["ext.good-agent.1"],
    );
  });
});

describe("phases at the end", () => {
  const OUTCOME = "# Outcome: Run\n\n## Summary\n\nDone\n\n## Tasks\n\n";
  const ARCHIVE = `${ROOT}/docs/specs/run1/outcome.md`;
  const ending = (tests: string, phases: string, partial = false) => {
    const fs = fakeFs({ [`${SPEC_DIR}/outcome.md`]: `${OUTCOME}${phases}` });
    const ctx = fakeCtx({ fs, step: "finalize" });
    ctx.state.close.open = ["finalize.1"];
    ctx.state.close.tests = tests;
    ctx.state.close.partial = partial;
    closeEvent(ctx, "finalize.1", "DONE", "");
    return { end: ctx.state.close.end, outcome: fs.files.get(ARCHIVE) };
  };

  it("a full close marks the current phase built and ends on the intent command while a phase remains", () => {
    const { end, outcome } = ending("PASS", "## Phases\n\nShared\n\n### P1 - One (built)\n- a\n\n### P2 - Two\n- b\n\n### P3 - Three\n- c\n");
    assert.match(outcome ?? "", /^### P1 - One \(built\)$\n- a\n\n### P2 - Two \(built\)$\n- b\n\n### P3 - Three$/m);
    // Changed on purpose: a line saying why stands before the intent command.
    // Changed on purpose: the phase line counts the phases (P<n>/P<t>).
    assert.deepEqual(end.slice(-3), ["Outcome: docs/specs/run1/outcome.md", "Phase P2/P3 is built. Left to build: P3/P3 - Three. Run:", "/viber:intent docs/specs/run1/outcome.md"]);
  });

  it("the last phase built: no intent command", () => {
    const { end, outcome } = ending("SKIP", "## Phases\n\n### P1 - One (built)\n\n### P2 - Two\n");
    assert.match(outcome ?? "", /^### P2 - Two \(built\)$/m);
    assert.equal(end.at(-1), "Outcome: docs/specs/run1/outcome.md");
  });

  // Changed on purpose: red tests leave the phase unmarked and hand the outcome to the next intent run, no step to the user.
  it("failing tests: no mark, the intent command last", () => {
    const phases = "## Phases\n\n### P1 - One\n\n### P2 - Two\n";
    const { end, outcome } = ending("FAIL", phases);
    assert.equal(outcome, `${OUTCOME}${phases}`);
    assert.deepEqual(end.slice(-3), ["Outcome: docs/specs/run1/outcome.md", "The build did not finish. To go on from its outcome, run:", "/viber:intent docs/specs/run1/outcome.md"]);
  });

  it("tests UNKNOWN: the sentence, no mark, the intent command last", () => {
    const phases = "## Phases\n\n### P1 - One\n\n### P2 - Two\n";
    const { end, outcome } = ending("UNKNOWN", phases);
    assert.equal(outcome, `${OUTCOME}${phases}`);
    assert.ok(end.includes("The test result could not be read."));
    assert.ok(!end.includes("The tests fail."));
    assert.deepEqual(end.slice(-3), ["Outcome: docs/specs/run1/outcome.md", "The build did not finish. To go on from its outcome, run:", "/viber:intent docs/specs/run1/outcome.md"]);
  });

  // Changed on purpose: END now says the user stopped the tests, where it said nothing.
  // Changed on purpose: a gap the outcome notes ends on the gaps line and the intent command.
  it("tests STOPPED: the phase is marked built, one sentence saying the user stopped the tests, the gaps line and the intent command", () => {
    const { end, outcome } = ending("STOPPED", "## Phases\n\n### P1 - One\n");
    assert.match(outcome ?? "", /^### P1 - One \(built\)$/m);
    assert.deepEqual(end, ["Tasks: 0. With problems: 0.", "The user stopped the tests.", "Outcome: docs/specs/run1/outcome.md", GAPS_LINE, "/viber:intent docs/specs/run1/outcome.md"]);
  });

  it("tests STOPPED with a branching group in the configuration: the same sentence", () => {
    const yaml = "branching:\n  base: main\n  types:\n    feature: feature/{issue-number}\n";
    const fs = fakeFs({ [`${SPEC_DIR}/outcome.md`]: `${OUTCOME}## Phases\n\n### P1 - One\n`, [`${ROOT}/.claude/viber.yml`]: yaml });
    const ctx = fakeCtx({ fs, step: "finalize" });
    ctx.state.close.open = ["finalize.1"];
    ctx.state.close.tests = "STOPPED";
    closeEvent(ctx, "finalize.1", "DONE", "");
    assert.equal(ctx.state.close.end.filter((line) => line === "The user stopped the tests.").length, 1);
  });

  // Changed on purpose: a run with a held or skipped task is archived like any other, so docs/_specs is left clean.
  it("a held task: archived, no mark, the intent command last", () => {
    const phases = "## Phases\n\n### P1 - One\n\n### P2 - Two\n";
    const { end, outcome } = ending("not run", phases, true);
    assert.equal(outcome, `${OUTCOME}${phases}`);
    assert.deepEqual(end.slice(-3), ["Outcome: docs/specs/run1/outcome.md", "The build did not finish. To go on from its outcome, run:", "/viber:intent docs/specs/run1/outcome.md"]);
  });

  // Changed on purpose: a run that is not clean ends on the intent command, with phases or without.
  it("tests not run and no phases: ends on the intent command", () => {
    assert.deepEqual(ending("not run", "").end.slice(-3), ["Outcome: docs/specs/run1/outcome.md", "The build did not finish. To go on from its outcome, run:", "/viber:intent docs/specs/run1/outcome.md"]);
  });
});

describe("the pull request hint at the end", () => {
  const OUTCOME = "# Outcome: Run\n\n## Summary\n\nDone\n\n## Tasks\n\n";
  const YAML = "branching:\n  types:\n    feature:\n      base: main\n      name: feature/{issue}-{slug}\n      target: main\n    fix:\n      base: main\n      name: fix/{issue}-{slug}\n      target: main\n";
  const SENTENCE = (branch: string) => `The branch ${branch} is ready for a pull request. Run:`;

  interface Opts {
    yaml?: string | null;
    branch?: string | null;
    tests?: string;
    partial?: boolean;
    phases?: string;
    issue?: string | null;
    dirty?: string[];
    before?: string[];
    record?: string[];
    notes?: string[];
    judged?: string[];
  }

  const ending = ({ yaml = YAML, branch = "feature/12-thing", tests = "PASS", partial = false, phases = "", issue = null, dirty = [], before, record, notes = [], judged }: Opts = {}) => {
    const files: Record<string, string> = { [`${SPEC_DIR}/outcome.md`]: `${OUTCOME}${phases}` };
    if (yaml !== null) files[`${ROOT}/.claude/viber.yml`] = yaml;
    const git = fakeGit(dirty);
    git.branchName = branch;
    const fs = fakeFs(files);
    const ctx = fakeCtx({ fs, git, before, record: record === undefined ? undefined : "s1", entries: record, step: "finalize" });
    ctx.issue = issue;
    ctx.state.close.open = ["finalize.1"];
    ctx.state.close.tests = tests;
    ctx.state.close.partial = partial;
    ctx.state.close.notes = notes;
    if (judged !== undefined) ctx.state.close.judged = judged;
    closeEvent(ctx, "finalize.1", "DONE", "");
    return { end: ctx.state.close.end, gh: ctx.gh, outcome: () => fs.readText(`${ROOT}/docs/specs/run1/outcome.md`) ?? "" };
  };

  it("a run closed in full on a branch of a type: the two lines last, after the Outcome line, the bare command with no issue", () => {
    const { end } = ending();
    assert.deepEqual(end.slice(-3), ["Outcome: docs/specs/run1/outcome.md", SENTENCE("feature/12-thing"), "/viber:pr-create"]);
  });

  // Changed on purpose: tests STOPPED is a gap, so it ends on the intent command instead of the hint.
  for (const tests of ["PASS", "SKIP"]) {
    it(`tests ${tests}: the hint`, () => {
      assert.equal(ending({ tests }).end.at(-1), "/viber:pr-create");
    });
  }

  it("a gap the outcome notes (tests STOPPED, a step stopped, a tests line): no hint, the gaps line and the intent command last", () => {
    for (const opts of [{ tests: "STOPPED" }, { notes: ["- extension x | stopped by the user"] }, { notes: ["- final review | not fixed, stopped by the user:", "  - Critical | a"] }, { judged: ["A | old | base"] }]) {
      const { end } = ending(opts);
      assert.ok(!end.some((line) => line.includes("pr-create")));
      assert.deepEqual(end.slice(-2), [GAPS_LINE, "/viber:intent docs/specs/run1/outcome.md"]);
    }
  });

  it("a note that is no stop: the hint", () => {
    assert.equal(ending({ notes: ["- final review | fixed, not reviewed again:", "- decision | a | b"] }).end.at(-1), "/viber:pr-create");
  });

  it("an issue number reads as #<n>", () => {
    assert.equal(ending({ issue: "12" }).end.at(-1), "/viber:pr-create #12");
  });

  it("an issue link stays as it is, one to another repository too", () => {
    assert.equal(ending({ issue: "https://github.com/other/repo/issues/7" }).end.at(-1), "/viber:pr-create https://github.com/other/repo/issues/7");
  });

  it("the last phase built: the hint", () => {
    const { end } = ending({ phases: "## Phases\n\n### P1 - One (built)\n\n### P2 - Two\n" });
    assert.deepEqual(end.slice(-3), ["Outcome: docs/specs/run1/outcome.md", SENTENCE("feature/12-thing"), "/viber:pr-create"]);
  });

  for (const [label, opts] of [
    ["a held or skipped task", { partial: true, tests: "not run" }],
    ["tests FAIL", { tests: "FAIL" }],
    ["tests UNKNOWN", { tests: "UNKNOWN" }],
  ] as Array<[string, Opts]>) {
    it(`${label}: no hint, the intent command last`, () => {
      const { end } = ending(opts);
      assert.ok(!end.some((line) => line.includes("pr-create")));
      assert.equal(end.at(-1), "/viber:intent docs/specs/run1/outcome.md");
    });
  }

  it("a phase left: no hint, the intent command last", () => {
    const { end } = ending({ phases: "## Phases\n\n### P1 - One\n\n### P2 - Two\n" });
    assert.ok(!end.some((line) => line.includes("pr-create")));
    // Changed on purpose: the phase line counts the phases (P<n>/P<t>).
    assert.deepEqual(end.slice(-2), ["Phase P1/P2 is built. Left to build: P2/P2 - Two. Run:", "/viber:intent docs/specs/run1/outcome.md"]);
  });

  it("no branching group, a detached HEAD, a branch of no type: no line of the hint", () => {
    for (const opts of [{ yaml: null }, { yaml: "build:\n  qa: true\n" }, { branch: null }, { branch: "main" }, { branch: "chore/x" }]) {
      const { end } = ending(opts);
      assert.deepEqual(end, ["Tasks: 0. With problems: 0.", "Outcome: docs/specs/run1/outcome.md"]);
    }
  });

  it("the longest prefix wins and a type lacking a key is skipped", () => {
    const yaml = "branching:\n  types:\n    a:\n      base: main\n      name: feat/{slug}\n      target: main\n    b:\n      base: main\n      name: feat/x/{slug}\n";
    assert.equal(ending({ yaml, branch: "feat/x/y" }).end.at(-2), SENTENCE("feat/x/y"));
    assert.equal(ending({ yaml, branch: "feat/y" }).end.at(-2), SENTENCE("feat/y"));
    assert.equal(ending({ yaml: "branching:\n  types:\n    b:\n      base: main\n      name: feat/x/{slug}\n", branch: "feat/x/y" }).end.length, 2);
  });

  it("R16: a file no agent of the run wrote, left uncommitted: the phase is built and the hint still ends END, after the line of R15.3, and no gh call is made", () => {
    const phases = "## Phases\n\n### P1 - One\n";
    const { end, gh, outcome } = ending({ dirty: ["src/a.ts"], phases });
    // Changed on purpose: R15.3, a path nothing attributes is named in its own line, not in `Left uncommitted: <paths>`.
    assert.deepEqual(end.slice(-4), ["Left uncommitted, written by no agent of this run: src/a.ts", "Outcome: docs/specs/run1/outcome.md", SENTENCE("feature/12-thing"), "/viber:pr-create"]);
    assert.match(outcome(), /^### P1 - One \(built\)$/m);
    assert.deepEqual(gh.calls, []);
  });

  it("R15: END names the run's path, the file of before the record holds and the file no agent wrote, each in its own line, in that order", () => {
    const { end } = ending({ dirty: ["src/other.ts", "src/mixed.ts", "src/rec.ts", "src/user.ts"], before: ["src/mixed.ts", "src/user.ts"], record: ["src/rec.ts", "src/mixed.ts"] });
    assert.deepEqual(end.slice(0, 4), [
      "Tasks: 0. With problems: 0.",
      "Left uncommitted: src/rec.ts",
      "Left uncommitted, changed before the run too: src/mixed.ts",
      "Left uncommitted, written by no agent of this run: src/other.ts",
    ]);
  });

  it("R17: a path only a glob of a task's Files matches, named by no FILES: line, with the empty record of a new session: in no commit, named in the line of R15.3", () => {
    const git = fakeGit(["lib/x.ts"]);
    const ctx = fakeCtx({ fs: fakeFs({ [`${SPEC_DIR}/outcome.md`]: OUTCOME }), git, record: "s2", entries: [] });
    ctx.tasks = [{ ...task(1, "v", "none"), fields: new Map([["Files", { value: "lib/*.ts", line: 0 }]]) }];
    ctx.state.tasks["1"] = { ...freshTask([], 0), state: "done" };
    closeStep(ctx);
    assert.deepEqual(ctx.git.commits, []);
    ctx.state.close.step = "finalize";
    ctx.state.close.tests = "PASS";
    ctx.state.close.open = ["finalize.1"];
    closeEvent(ctx, "finalize.1", "DONE", "");
    assert.ok(ctx.state.close.end.includes("Left uncommitted, written by no agent of this run: lib/x.ts"));
  });
});

describe("phaseLeftLine", () => {
  it("names neither phase when a heading is off `### P<n> - <title>`", () => {
    assert.equal(phaseLeftLine("", "P3 - Three", 3), "A phase is left to build. Run:");
    assert.equal(phaseLeftLine("P2", "P3 -", 3), "A phase is left to build. Run:");
  });
  it("counts both phases against the total, and leaves the counts out below 1", () => {
    assert.equal(phaseLeftLine("P14", "P15 - Fifteen", 26), "Phase P14/P26 is built. Left to build: P15/P26 - Fifteen. Run:");
    assert.equal(phaseLeftLine("P14", "P15 - Fifteen", 0), "Phase P14 is built. Left to build: P15 - Fifteen. Run:");
  });
});

describe("phaseCount", () => {
  it("counts the phase headings of ## Phases, built or not, none in a code block or another section", () => {
    const text = ["## Phases", "### P1 - One (built)", "```", "### P9 - Fenced", "```", "### P2 - Two", "## Notes", "### P3 - Out"].join("\n");
    assert.equal(phaseCount(text), 2);
    assert.equal(phaseCount("## Notes\n"), 0);
  });
});

describe("entering the close", () => {
  // Changed on purpose: R12, only a path of the run (R10) is committed before the final review; the record holds src/stray.ts here.
  it("R12: commits a dirty path of the run, none of before, of the run directory or of .temp/", () => {
    const ctx = fakeCtx({ git: fakeGit(["src/stray.ts", "mine.ts", "docs/_specs/run1/work/notes/T1.md", ".temp/x"]), before: ["mine.ts"], record: "s1", entries: ["src/stray.ts", "mine.ts", ".temp/x"] });
    closeStep(ctx);
    assert.deepEqual(ctx.git.commits, [{ message: "chore(viber): files the tasks left", paths: ["src/stray.ts", ...RUN_FILES] }]);
  });

  it("R12: a dirty path nothing attributes stays in the tree, and with no path of the run no commit is made", () => {
    const ctx = fakeCtx({ git: fakeGit(["src/parallel.ts", "docs/_specs/run1/work/notes/T1.md"]) });
    closeStep(ctx);
    assert.deepEqual(ctx.git.commits, []);
  });

  it("R12: the list kept in close.left still holds every file that differs from HEAD, whoever wrote it", () => {
    const ctx = fakeCtx({ git: fakeGit(["src/parallel.ts", "mine.ts", "docs/_specs/run1/outcome.md"]), before: ["mine.ts"], step: "final-fix" });
    closeStep(ctx);
    assert.deepEqual(ctx.state.close.left, ["src/parallel.ts"]);
  });

  it("a clean tree: no commit", () => {
    const ctx = fakeCtx({ git: fakeGit(["mine.ts"]), before: ["mine.ts"] });
    closeStep(ctx);
    assert.deepEqual(ctx.git.commits, []);
  });
});

describe("final review", () => {
  const REVIEW = ["- Critical | x | y | z | w", "- Minor | a | b | c | d"].join("\n");

  function reviewing(report: Record<string, string>) {
    const fs = fakeFs(report);
    const git = fakeGit();
    git.changesText = "M\tlib/x.ts";
    const ctx = fakeCtx({ fs, git, step: "final-review" });
    ctx.state.close.open = ["final-review.1"];
    return { ctx, fs };
  }

  for (const [label, report] of [
    ["no report file", {}],
    ["an empty report", { [`${WORK}/review/final.md`]: "" }],
    ["a report with a Critical and a Minor finding", { [`${WORK}/review/final.md`]: `${REVIEW}\n` }],
  ] as const) {
    it(`the word STOPPED with ${label}: the user's stop noted, no fix coder, the tests entered`, () => {
      const { ctx, fs } = reviewing({ ...report });
      closeEvent(ctx, "final-review.1", "STOPPED", "");
      assert.deepEqual(ctx.state.close.notes, ["- final review | stopped by the user"]);
      assert.equal(ctx.state.close.step, "tests");
      assert.deepEqual(ctx.state.close.found, []);
      assert.equal(fs.readText(`${WORK}/fix/final-review.md`), null);
      assert.deepEqual(
        ctx.out.map((block) => block.agent),
        ["viber:final-tester"],
      );
    });
  }

  it("a word other than PASS and STOPPED with no report still notes no report", () => {
    const { ctx } = reviewing({});
    closeEvent(ctx, "final-review.1", "DONE", "");
    assert.deepEqual(ctx.state.close.notes, ["- final review | returned no report"]);
    assert.equal(ctx.state.close.step, "tests");
  });
});

describe("final fix", () => {
  const FOUND = ["- Critical | x | y | z | w", "- Critical | a | b | c | d"];

  function fixing() {
    const fs = fakeFs({});
    const git = fakeGit(["src/half.ts"]);
    git.changesText = "M\tlib/x.ts";
    const ctx = fakeCtx({ fs, git, step: "final-fix" });
    ctx.state.close.open = ["final-fix.1"];
    ctx.state.close.found = [...FOUND];
    return ctx;
  }

  it("the word STOPPED: notes the user's stop and the findings, commits nothing even with files in the tree, enters the tests", () => {
    const ctx = fixing();
    closeEvent(ctx, "final-fix.1", "STOPPED", "src/half.ts");
    assert.deepEqual(ctx.state.close.notes, ["- final review | not fixed, stopped by the user:", ...FOUND.map((line) => `  ${line}`)]);
    assert.deepEqual(ctx.git.commits, []);
    assert.deepEqual(ctx.git.restores, []);
    assert.deepEqual(ctx.state.close.found, []);
    assert.equal(ctx.state.close.step, "tests");
    assert.deepEqual(
      ctx.out.map((block) => block.agent),
      ["viber:final-tester"],
    );
  });

  it("the word BLOCKED keeps its own note", () => {
    const ctx = fixing();
    closeEvent(ctx, "final-fix.1", "BLOCKED", "");
    assert.deepEqual(ctx.state.close.notes, ["- final review | not fixed, the coder returned BLOCKED:", ...FOUND.map((line) => `  ${line}`)]);
    assert.equal(ctx.state.close.step, "tests");
  });
});

/** The fields of a close a fix coder's dispatch leaves as they are. */
const freshStateClose = () => ({ ...freshClose(0), found: ["x"], seq: 1, open: ["final-fix.1"], step: "final-fix", left: [] });

describe("the commits of the fix coders (R13)", () => {
  const kept = `${ROOT}/.temp/viber/run1/record.json`;
  const record = `${ROOT}/.temp/viber/records/s1`;
  const line = (path: string): string => `${ROOT}/${path}\n`;
  const RUN = ["docs/_specs/run1/plan.md", "docs/_specs/run1/outcome.md", "docs/_specs/run1/work/state.json", "docs/_specs/run1/work/tasks"];

  /** A context whose final review found one Critical: closing it sends the fix coder, the record holding `entries` at that moment. */
  function reviewed(entries: string[], dirty: string[], withRecord = true) {
    const fs = fakeFs({
      [`${WORK}/review/final.md`]: "- Critical | x | y | z | w\n",
      [`${ROOT}/src/reported.ts`]: "x",
      ...(withRecord ? { [kept]: JSON.stringify({ record: "s1" }), [record]: OWNED + entries.map(line).join("") } : {}),
    });
    const git = fakeGit(dirty);
    git.changesText = "M\tlib/x.ts";
    const ctx = fakeCtx({ fs, git, step: "final-review" });
    ctx.state.close.open = ["final-review.1"];
    closeEvent(ctx, "final-review.1", "DONE", "");
    assert.equal(ctx.state.close.step, "final-fix");
    return { ctx, fs, git };
  }

  it("R13.1: the final fix commit takes the reported files and a file dirty after the return that the record holds since the dispatch, clean when sent", () => {
    const { ctx, fs, git } = reviewed(["src/old.ts"], ["src/held.ts"]);
    fs.writeText(record, `${OWNED}${line("src/old.ts")}${line("src/new.ts")}${line("src/held.ts")}`);
    git.dirtyPaths = ["src/held.ts", "src/reported.ts", "src/new.ts"];
    closeEvent(ctx, "final-fix.1", "DONE", "src/reported.ts");
    assert.deepEqual(git.commits, [{ message: "fix(viber): final review", paths: ["src/reported.ts", "src/new.ts", ...RUN] }]);
  });

  it("R13.1: a file dirty after the return that no entry since the dispatch names stays in the tree", () => {
    const { ctx, fs, git } = reviewed([], []);
    fs.writeText(record, OWNED + line("src/new.ts"));
    git.dirtyPaths = ["src/new.ts", "src/parallel.ts"];
    closeEvent(ctx, "final-fix.1", "DONE", "src/reported.ts");
    assert.deepEqual(git.commits[0].paths, ["src/reported.ts", "src/new.ts", ...RUN]);
    assert.equal(git.commits[0].paths.includes("src/parallel.ts"), false);
  });

  it("R13.1 (D8): a file the record held before the dispatch that turns dirty after it with no new entry stays out of the commit", () => {
    const { ctx, git } = reviewed(["src/early.ts"], []);
    git.dirtyPaths = ["src/early.ts", "src/reported.ts"];
    closeEvent(ctx, "final-fix.1", "DONE", "src/reported.ts");
    assert.deepEqual(git.commits, [{ message: "fix(viber): final review", paths: ["src/reported.ts", ...RUN] }]);
  });

  it("R13.2: the post-test repair takes its files by the same rule, each round counting from its own dispatch", () => {
    const fs = fakeFs({
      [kept]: JSON.stringify({ record: "s1" }),
      [record]: OWNED,
      [`${ROOT}/src/reported.ts`]: "x",
      [`${WORK}/review/tests.md`]: "- Critical | x | Test | t: e | c\n",
    });
    const git = fakeGit();
    git.changesText = "M\tlib/x.ts";
    const ctx = fakeCtx({ fs, git, step: "tests" });
    ctx.state.close.open = ["tests.1"];
    ctx.state.close.seq = 1;
    closeEvent(ctx, "tests.1", "FAIL", "");
    assert.equal(ctx.state.close.step, "test-fix");
    // Round 1: src/first.ts is recorded and committed; src/parallel.ts is dirty with no entry.
    fs.writeText(record, OWNED + line("src/first.ts"));
    git.dirtyPaths = ["src/first.ts", "src/parallel.ts"];
    closeEvent(ctx, "test-fix.2", "DONE", "");
    assert.deepEqual(git.commits, [{ message: "fix(viber): post-test repair", paths: ["src/first.ts", ...RUN] }]);
    // Round 2: src/first.ts was clean at its dispatch and is recorded from round 1 only, so it stays out.
    git.dirtyPaths = ["src/parallel.ts"];
    fs.writeText(`${WORK}/review/tests.md`, "- Critical | x | Test | t: e | c\n");
    closeEvent(ctx, "tests.3", "FAIL", "");
    assert.equal(ctx.state.close.step, "test-fix");
    fs.writeText(record, `${OWNED}${line("src/first.ts")}${line("src/second.ts")}`);
    git.dirtyPaths = ["src/parallel.ts", "src/first.ts", "src/second.ts", "src/reported.ts"];
    closeEvent(ctx, "test-fix.4", "DONE", "src/reported.ts");
    assert.deepEqual(git.commits[1], { message: "fix(viber): post-test repair", paths: ["src/reported.ts", "src/second.ts", ...RUN] });
  });

  it("D8: sending a fix coder keeps the record length in record.json and adds no field to the state", () => {
    const keys = Object.keys(freshStateClose()).sort();
    const { ctx, fs } = reviewed(["a.ts", "b.ts"], []);
    assert.deepEqual(JSON.parse(fs.readText(kept) ?? "null"), { record: "s1", marks: { "final-fix": 2 } });
    assert.deepEqual(Object.keys(ctx.state.close).sort(), keys);
  });

  it("R7: with no readable record.json the commit takes the reported files only", () => {
    const { ctx, fs, git } = reviewed([], [], false);
    assert.equal(fs.exists(kept), false);
    git.dirtyPaths = ["src/new.ts", "src/reported.ts"];
    closeEvent(ctx, "final-fix.1", "DONE", "src/reported.ts");
    assert.deepEqual(git.commits, [{ message: "fix(viber): final review", paths: ["src/reported.ts", ...RUN] }]);
  });
});

describe("final tester", () => {
  // Changed on purpose: the brief gains the `commands:` line, the file of the tasks' Verify commands, and the `changes:` line, the changed paths.
  it("the step tests sends the tester a brief with the report and its commands: line", () => {
    const ctx = fakeCtx({ step: "tests" });
    closeStep(ctx);
    assert.equal(ctx.out.length, 1);
    assert.equal(ctx.out[0].agent, "viber:final-tester");
    assert.deepEqual(ctx.out[0].lines, [`report: ${WORK}/review/tests.md`, `commands: ${WORK}/verify-commands.md`, `changes: ${WORK}/changes.md`]);
  });

  it("the commands file holds the Verify command of every task, once each, with each different declared result, whatever its Tests", () => {
    const fs = fakeFs();
    const ctx = fakeCtx({ fs, step: "tests" });
    ctx.tasks = [
      task(1, "node --test a.test.ts => passes", "unit"),
      task(2, "node --test b.test.ts => passes", "composite"),
      task(3, "node --test a.test.ts => every test passes", "unit"),
      task(4, "grep -c \"x\" file => 0", "none"),
      task(5, "node --test a.test.ts => passes", "unit"),
      task(6, "tsc --noEmit", "none"),
    ];
    closeStep(ctx);
    // Changed on purpose: the tester judges each command by its declared results, not by the exit code alone.
    assert.equal(
      fs.readText(`${WORK}/verify-commands.md`),
      "run: node --test a.test.ts\nexpect: passes\nexpect: every test passes\nrun: node --test b.test.ts\nexpect: passes\nrun: grep -c \"x\" file\nexpect: 0\nrun: tsc --noEmit\n",
    );
  });

  it("a repair round: the brief names the file again, holding the same list, no new field in the state", () => {
    const fs = fakeFs();
    const ctx = fakeCtx({ fs, step: "tests" });
    ctx.tasks = [task(1, "node --test a.test.ts => passes", "unit"), task(2, "tsc --noEmit => exit 0", "none")];
    closeStep(ctx);
    const first = fs.readText(`${WORK}/verify-commands.md`);
    const keys = Object.keys(ctx.state.close).sort();
    fs.writeText(`${WORK}/review/tests.md`, "- Critical | x | Test | t: e | c\n");
    closeEvent(ctx, "tests.1", "FAIL", "");
    assert.equal(ctx.state.close.step, "test-fix");
    closeEvent(ctx, "test-fix.2", "DONE", "");
    assert.equal(ctx.state.close.step, "tests");
    assert.deepEqual(ctx.out[ctx.out.length - 1].lines, [`report: ${WORK}/review/tests.md`, `commands: ${WORK}/verify-commands.md`, `changes: ${WORK}/changes.md`]);
    assert.equal(fs.readText(`${WORK}/verify-commands.md`), first);
    // Changed on purpose: the tests a run reported are kept in `seen`, so a failure first shown after the last round is told.
    assert.deepEqual(Object.keys(ctx.state.close).filter((key) => key !== "seen").sort(), keys);
  });

  it("each repair round: the tester is sent again with every Verify command and a change list written afresh, holding the repair's files", () => {
    const fs = fakeFs();
    const git = fakeGit();
    git.changesText = "M\tlib/x.ts";
    const ctx = fakeCtx({ fs, git, step: "tests" });
    ctx.tasks = [task(1, "node --test a.test.ts => passes", "unit"), task(2, "tsc --noEmit => exit 0", "none")];
    closeStep(ctx);
    assert.equal(fs.readText(`${WORK}/changes.md`), "M\tlib/x.ts\n");
    fs.writeText(`${WORK}/review/tests.md`, "- Critical | x | Test | t: e | c\n");
    closeEvent(ctx, "tests.1", "FAIL", "");
    assert.equal(ctx.state.close.step, "test-fix");
    // The repair coder changes a file of its own: the next list of changes holds it.
    git.changesText = "M\tlib/x.ts\nM\tlib/fix.ts";
    closeEvent(ctx, "test-fix.2", "DONE", "");
    assert.equal(ctx.state.close.step, "tests");
    assert.equal(fs.readText(`${WORK}/changes.md`), "M\tlib/x.ts\nM\tlib/fix.ts\n");
    assert.equal(fs.readText(`${WORK}/verify-commands.md`), "run: node --test a.test.ts\nexpect: passes\nrun: tsc --noEmit\nexpect: exit 0\n");
    assert.deepEqual(ctx.out[ctx.out.length - 1], {
      agent: "viber:final-tester",
      id: "tests.3",
      model: "",
      lines: [`report: ${WORK}/review/tests.md`, `commands: ${WORK}/verify-commands.md`, `changes: ${WORK}/changes.md`],
    });
  });

  it("the word UNKNOWN: tests UNKNOWN, the reason noted, no repair round, the writers entered", () => {
    const fs = fakeFs({ [`${WORK}/review/tests.md`]: "- Critical | x | y | z | w\n\nThe run never ended.\nTwo commands unread.\n" });
    const git = fakeGit();
    git.changesText = "M\tlib/x.ts";
    const ctx = fakeCtx({ fs, git, step: "tests" });
    ctx.state.close.open = ["tests.1"];
    closeEvent(ctx, "tests.1", "UNKNOWN", "");
    assert.equal(ctx.state.close.tests, "UNKNOWN");
    assert.equal(ctx.state.close.round, 0);
    assert.equal(ctx.state.close.step, "writers");
    assert.deepEqual(ctx.state.close.notes, [
      "- tests | the tester could not read the result:",
      "  - Critical | x | y | z | w",
      "  The run never ended.",
      "  Two commands unread.",
    ]);
    assert.equal(fs.readText(`${WORK}/fix/tests-1.md`), null);
    assert.deepEqual(
      ctx.out.map((block) => block.agent),
      ["viber:memory-writer"],
    );
  });

  it("the word STOPPED: tests STOPPED, the user's stop noted, no repair coder, the writers entered", () => {
    const git = fakeGit();
    git.changesText = "M\tlib/x.ts";
    const ctx = fakeCtx({ git, step: "tests" });
    ctx.state.close.open = ["tests.1"];
    closeEvent(ctx, "tests.1", "STOPPED", "");
    assert.equal(ctx.state.close.tests, "STOPPED");
    assert.equal(ctx.state.close.round, 0);
    assert.equal(ctx.state.close.step, "writers");
    assert.deepEqual(ctx.state.close.notes, ["- tests | stopped by the user"]);
    assert.deepEqual(
      ctx.out.map((block) => block.agent),
      ["viber:memory-writer"],
    );
  });

  it("a stopped repair coder: the failures noted under the user's stop, tests stay FAIL, nothing committed, the writers entered", () => {
    const fs = fakeFs({ [`${WORK}/fix/tests-1.md`]: "- Critical | x | y | z | w\n" });
    const git = fakeGit();
    git.changesText = "M\tlib/x.ts";
    const ctx = fakeCtx({ fs, git, step: "test-fix" });
    ctx.state.close.open = ["test-fix.2"];
    ctx.state.close.tests = "FAIL";
    ctx.state.close.round = 1;
    closeEvent(ctx, "test-fix.2", "STOPPED", "");
    assert.equal(ctx.state.close.tests, "FAIL");
    assert.equal(ctx.state.close.step, "writers");
    assert.deepEqual(ctx.state.close.notes, ["- tests | failing, the repair coder was stopped by the user:", "  - Critical | x | y | z | w"]);
    assert.deepEqual(ctx.git.commits, []);
    assert.deepEqual(
      ctx.out.map((block) => block.agent),
      ["viber:memory-writer"],
    );
  });

  it("facts.md at finalize shows tests: STOPPED", () => {
    const fs = fakeFs();
    const ctx = fakeCtx({ fs, step: "finalize" });
    ctx.state.close.tests = "STOPPED";
    closeStep(ctx);
    assert.match(fs.readText(`${WORK}/facts.md`) ?? "", /^tests: STOPPED$/m);
  });

  it("a word the script does not know still notes no verdict and leaves tests not run", () => {
    const ctx = fakeCtx({ step: "tests" });
    ctx.state.close.open = ["tests.1"];
    closeEvent(ctx, "tests.1", "MAYBE", "");
    assert.equal(ctx.state.close.tests, "not run");
    assert.deepEqual(ctx.state.close.notes, ["- tests | the tester returned no verdict"]);
  });

  describe("a command CLAUDE.md lacks", () => {
    const UNIT = "all unit and component tests";
    const INTEGRATION = "one package's integration tests";
    const returned = (word: string, report: string, round = 0) => {
      const fs = fakeFs({ [`${WORK}/review/tests.md`]: report });
      const git = fakeGit();
      git.changesText = "M\tlib/x.ts";
      const ctx = fakeCtx({ fs, git, step: "tests" });
      ctx.state.close.open = ["tests.1"];
      ctx.state.close.round = round;
      closeEvent(ctx, "tests.1", word, "");
      return { ctx, fs };
    };

    it("the report line for the unit command is read, the tester's PASS decides as before", () => {
      const { ctx } = returned("PASS", "- Missing | unit | CLAUDE.md names no command\n");
      assert.deepEqual(ctx.state.close.missing, ["unit"]);
      assert.equal(ctx.state.close.tests, "PASS");
      assert.equal(ctx.state.close.round, 0);
      assert.equal(ctx.state.close.step, "writers");
      assert.deepEqual(ctx.state.close.notes, []);
    });

    it("both lines, an integration line per module counted once, in the order unit then integration", () => {
      const { ctx } = returned("PASS", "- Missing | integration | a\n- Missing | integration | b\n- Missing | unit | c\n");
      assert.deepEqual(ctx.state.close.missing, ["unit", "integration"]);
    });

    it("a missing command opens no repair round of its own: a report with it and no failure on FAIL still ends as before", () => {
      const { ctx } = returned("PASS", "- Missing | integration | x\n");
      assert.equal(ctx.state.close.round, 0);
      assert.ok(ctx.out.every((block) => block.agent !== "viber:task-coder"));
    });

    it("a failure beside it opens the repair round as today", () => {
      const { ctx } = returned("FAIL", "- Missing | unit | x\n- Critical | x | Test | t: e | c\n");
      assert.equal(ctx.state.close.round, 1);
      assert.equal(ctx.state.close.step, "test-fix");
      assert.deepEqual(ctx.state.close.missing, ["unit"]);
    });

    it("after a repair round only the last run's report counts", () => {
      const first = returned("FAIL", "- Missing | unit | x\n- Critical | x | Test | t: e | c\n");
      assert.deepEqual(first.ctx.state.close.missing, ["unit"]);
      first.fs.writeText(`${WORK}/review/tests.md`, "");
      closeEvent(first.ctx, first.ctx.out[first.ctx.out.length - 1].id, "DONE", "");
      assert.equal(first.ctx.state.close.step, "tests");
      closeEvent(first.ctx, first.ctx.out[first.ctx.out.length - 1].id, "PASS", "");
      assert.ok(!("missing" in first.ctx.state.close));
    });

    it("a report with no such line leaves the state without the field", () => {
      const { ctx } = returned("PASS", "");
      assert.ok(!("missing" in ctx.state.close));
    });

    const ending = (missing: string[] | undefined, tests = "PASS", phases = "") => {
      const yaml = "branching:\n  types:\n    feature:\n      base: main\n      name: feature/{issue}-{slug}\n      target: main\n";
      const fs = fakeFs({ [`${SPEC_DIR}/outcome.md`]: `# Outcome: Run\n\n## Summary\n\nDone\n\n## Tasks\n\n${phases}`, [`${ROOT}/.claude/viber.yml`]: yaml });
      const git = fakeGit();
      git.branchName = "feature/12-thing";
      const ctx = fakeCtx({ fs, git, step: "finalize" });
      ctx.state.close.open = ["finalize.1"];
      ctx.state.close.tests = tests;
      if (missing !== undefined) ctx.state.close.missing = missing;
      closeEvent(ctx, "finalize.1", "DONE", "");
      return { end: ctx.state.close.end, outcome: fs.files.get(`${ROOT}/docs/specs/run1/outcome.md`) ?? "" };
    };
    const sentences = (end: string[]) => end.filter((line) => line.includes("CLAUDE.md"));

    it("END names the unit command in one sentence", () => {
      const lines = sentences(ending(["unit"]).end);
      assert.equal(lines.length, 1);
      assert.ok(lines[0].includes(UNIT) && !lines[0].includes(INTEGRATION));
    });

    it("END names the integration command in one sentence", () => {
      const lines = sentences(ending(["integration"]).end);
      assert.equal(lines.length, 1);
      assert.ok(lines[0].includes(INTEGRATION) && !lines[0].includes(UNIT));
    });

    it("both missing: still one sentence, naming both", () => {
      const lines = sentences(ending(["unit", "integration"]).end);
      assert.equal(lines.length, 1);
      assert.ok(lines[0].includes(UNIT) && lines[0].includes(INTEGRATION));
    });

    // Changed on purpose: a missing command is a gap the outcome notes, so the intent command ends END instead of the hint.
    it("with PASS the phase is built and the intent command is last, the sentence before the Outcome line", () => {
      const { end, outcome } = ending(["unit"], "PASS", "## Phases\n\n### P1 - One\n");
      assert.match(outcome, /^### P1 - One \(built\)$/m);
      assert.deepEqual(end.slice(-2), [GAPS_LINE, "/viber:intent docs/specs/run1/outcome.md"]);
      assert.ok(end.indexOf(sentences(end)[0]) < end.indexOf("Outcome: docs/specs/run1/outcome.md"));
    });

    // Changed on purpose: the Full flow's outcome now notes a missing command under Close, as the Simple flow's does.
    it("the outcome notes each one under Close", () => {
      const ctx = fakeCtx();
      ctx.state.close.missing = ["unit"];
      assert.match(renderOutcome(ctx), /### Close\n\n- tests \| no command in the root CLAUDE\.md \| /);
    });

    it("a state saved without the field: no sentence", () => {
      assert.deepEqual(sentences(ending(undefined).end), []);
      assert.deepEqual(sentences(ending([]).end), []);
    });
  });

  describe("integration tests that did not start", () => {
    const LINE = "- Not started | tests/Api.IntegrationTests | Docker is off\n";
    const OTHER = "- Not started | npm run it | the start command fails\n";
    const returned = (word: string, report: string) => {
      const fs = fakeFs({ [`${WORK}/review/tests.md`]: report });
      const git = fakeGit();
      git.changesText = "M\tlib/x.ts";
      const ctx = fakeCtx({ fs, git, step: "tests" });
      ctx.state.close.open = ["tests.1"];
      closeEvent(ctx, "tests.1", word, "");
      return { ctx, fs };
    };

    it("the report line is read and the tester's PASS decides: no round, no failure, no note of its own", () => {
      const { ctx } = returned("PASS", `${LINE}${OTHER}`);
      assert.deepEqual(ctx.state.close.notStarted, ["tests/Api.IntegrationTests | Docker is off", "npm run it | the start command fails"]);
      assert.equal(ctx.state.close.tests, "PASS");
      assert.equal(ctx.state.close.round, 0);
      assert.equal(ctx.state.close.step, "writers");
      assert.deepEqual(ctx.state.close.notes, []);
    });

    it("beside a failure only the failure goes to the repair coder", () => {
      const { ctx, fs } = returned("FAIL", `${LINE}- Critical | x | Test | t: e | c\n`);
      assert.equal(ctx.state.close.round, 1);
      assert.equal(ctx.state.close.step, "test-fix");
      assert.equal(fs.readText(`${WORK}/fix/tests-1.md`), "- Critical | x | Test | t: e | c\n");
    });

    it("after a repair round only the last run's report counts, and it is said once", () => {
      const { ctx, fs } = returned("FAIL", `${LINE}- Critical | x | Test | t: e | c\n`);
      closeEvent(ctx, ctx.out[ctx.out.length - 1].id, "DONE", "");
      fs.writeText(`${WORK}/review/tests.md`, `${LINE}${OTHER}`);
      closeEvent(ctx, ctx.out[ctx.out.length - 1].id, "PASS", "");
      assert.deepEqual(ctx.state.close.notStarted, ["tests/Api.IntegrationTests | Docker is off", "npm run it | the start command fails"]);
      const lines = renderOutcome(ctx).split("\n").filter((line) => line.includes("Docker is off"));
      assert.equal(lines.length, 1);
    });

    it("a last report with no such line leaves the state without the field", () => {
      const { ctx, fs } = returned("FAIL", `${LINE}- Critical | x | Test | t: e | c\n`);
      closeEvent(ctx, ctx.out[ctx.out.length - 1].id, "DONE", "");
      fs.writeText(`${WORK}/review/tests.md`, "");
      closeEvent(ctx, ctx.out[ctx.out.length - 1].id, "PASS", "");
      assert.ok(!("notStarted" in ctx.state.close));
      assert.ok(!renderOutcome(ctx).includes("Docker is off"));
    });

    const ending = (notStarted: string[] | undefined, tests = "PASS") => {
      const yaml = "branching:\n  types:\n    feature:\n      base: main\n      name: feature/{issue}-{slug}\n      target: main\n";
      const fs = fakeFs({ [`${SPEC_DIR}/outcome.md`]: "# Outcome: Run\n\n## Summary\n\nDone\n\n## Tasks\n\n## Phases\n\n### P1 - One\n", [`${ROOT}/.claude/viber.yml`]: yaml });
      const git = fakeGit();
      git.branchName = "feature/12-thing";
      const ctx = fakeCtx({ fs, git, step: "finalize" });
      ctx.state.close.open = ["finalize.1"];
      ctx.state.close.tests = tests;
      if (notStarted !== undefined) ctx.state.close.notStarted = notStarted;
      closeEvent(ctx, "finalize.1", "DONE", "");
      return { end: ctx.state.close.end, outcome: fs.files.get(`${ROOT}/docs/specs/run1/outcome.md`) ?? "" };
    };
    const said = (end: string[]) => end.filter((line) => line.includes("Docker is off"));

    it("END names each module or command with its reason in one line, before the Outcome line", () => {
      const { end } = ending(["tests/Api.IntegrationTests | Docker is off", "npm run it | the start command fails"]);
      assert.deepEqual(said(end), ["Integration tests did not run: tests/Api.IntegrationTests (Docker is off); npm run it (the start command fails)."]);
      assert.ok(end.indexOf(said(end)[0]) < end.indexOf("Outcome: docs/specs/run1/outcome.md"));
    });

    // Changed on purpose: integration tests that did not run are a gap the outcome notes, so the intent command ends END.
    it("with PASS the run stays clean: the phase is built and the intent command is last", () => {
      const { end, outcome } = ending(["tests/Api.IntegrationTests | Docker is off"]);
      assert.match(outcome, /^### P1 - One \(built\)$/m);
      assert.deepEqual(end.slice(-2), [GAPS_LINE, "/viber:intent docs/specs/run1/outcome.md"]);
    });

    it("with FAIL the run is not clean, and the line is still said", () => {
      const { end } = ending(["tests/Api.IntegrationTests | Docker is off"], "FAIL");
      assert.equal(said(end).length, 1);
      assert.equal(end.at(-1), "/viber:intent docs/specs/run1/outcome.md");
    });

    it("the outcome notes each one under Close, with its reason", () => {
      const ctx = fakeCtx();
      ctx.state.close.notStarted = ["tests/Api.IntegrationTests | Docker is off"];
      assert.match(renderOutcome(ctx), /## Notes\n\n### Close\n\n- tests \| integration tests did not run \| tests\/Api.IntegrationTests \| Docker is off\n/);
    });

    it("a state saved without the field: no line in END or in the outcome", () => {
      assert.deepEqual(said(ending(undefined).end), []);
      assert.deepEqual(said(ending([]).end), []);
      assert.ok(!renderOutcome(fakeCtx()).includes("## Notes"));
    });
  });

  describe("failures judged old, parallel or unstable", () => {
    const A = "- Critical | tests/a.test.ts | Test | A old: boom | node --test a\n";
    const B = "- Critical | tests/b.test.ts | Test | B new: boom | node --test b\n";
    const JUDGED_A = "JUDGED | A old | old | fails the same at base\n";
    const coders = (ctx: ReturnType<typeof fakeCtx>) => ctx.out.filter((block) => block.agent === "viber:task-coder").length;
    const last = (ctx: ReturnType<typeof fakeCtx>) => ctx.out[ctx.out.length - 1].id;
    // Round 1 on the failure A, its coder judged by `notes`, the tester sent again.
    const repaired = (notes: string, report = A) => {
      const fs = fakeFs({ [`${WORK}/review/tests.md`]: report, [`${WORK}/notes/test-fix.md`]: notes });
      const git = fakeGit();
      git.changesText = "M\tlib/x.ts";
      const ctx = fakeCtx({ fs, git, step: "tests" });
      ctx.state.close.open = ["tests.1"];
      closeEvent(ctx, "tests.1", "FAIL", "");
      closeEvent(ctx, last(ctx), "DONE", "");
      return { ctx, fs };
    };

    it("the next run failing on judged failures only: no further round, tests PASS, the writers entered, the failure kept", () => {
      const { ctx, fs } = repaired(JUDGED_A);
      assert.equal(ctx.state.close.step, "tests");
      fs.writeText(`${WORK}/review/tests.md`, A);
      closeEvent(ctx, last(ctx), "FAIL", "");
      assert.equal(coders(ctx), 1);
      assert.equal(ctx.state.close.round, 1);
      assert.equal(ctx.state.close.tests, "PASS");
      assert.equal(ctx.state.close.step, "writers");
      assert.deepEqual(ctx.state.close.judged, ["A old | old | fails the same at base"]);
    });

    it("the judged failures stay listed when the next run returns PASS", () => {
      const { ctx, fs } = repaired(JUDGED_A);
      fs.writeText(`${WORK}/review/tests.md`, "");
      closeEvent(ctx, last(ctx), "PASS", "");
      assert.equal(ctx.state.close.tests, "PASS");
      assert.deepEqual(ctx.state.close.judged, ["A old | old | fails the same at base"]);
    });

    it("a failure not judged opens the next round, its fix file without the judged ones", () => {
      const { ctx, fs } = repaired(JUDGED_A);
      fs.writeText(`${WORK}/review/tests.md`, `${A}${B}`);
      closeEvent(ctx, last(ctx), "FAIL", "");
      assert.equal(ctx.state.close.round, 2);
      assert.equal(ctx.state.close.step, "test-fix");
      assert.equal(fs.readText(`${WORK}/fix/tests-2.md`), B);
      assert.equal(coders(ctx), 2);
    });

    // Changed on purpose: the first run reports B too, so the run after the last round is closed by it; a failure first shown there is judged (test-judge).
    it("a failure not judged left after the last round: tests FAIL, the judged ones still listed, the failure noted alone", () => {
      const { ctx, fs } = repaired(JUDGED_A, `${A}${B}`);
      ctx.state.close.round = 2;
      fs.writeText(`${WORK}/review/tests.md`, `${A}${B}`);
      closeEvent(ctx, last(ctx), "FAIL", "");
      assert.equal(ctx.state.close.tests, "FAIL");
      assert.equal(ctx.state.close.step, "writers");
      assert.deepEqual(ctx.state.close.notes, ["- tests | failing after 2 repair rounds:", `  ${B.trim()}`]);
      assert.deepEqual(ctx.state.close.judged, ["A old | old | fails the same at base"]);
    });

    it("each judged failure once whatever the rounds that reported it, each kind read, a line with another kind ignored", () => {
      const notes = `${JUDGED_A}- JUDGED | B new | unstable | passes alone\nJUDGED | A old | old | fails the same at base\nJUDGED | C | odd | no kind\n`;
      const { ctx, fs } = repaired(notes);
      assert.deepEqual(ctx.state.close.judged, ["A old | old | fails the same at base", "B new | unstable | passes alone"]);
      fs.writeText(`${WORK}/review/tests.md`, `${A}${B}`);
      closeEvent(ctx, last(ctx), "FAIL", "");
      const lines = renderOutcome(ctx).split("\n");
      assert.deepEqual(lines.filter((line) => line.includes("A old")), ["- tests | not repaired | A old | old | fails the same at base"]);
      assert.deepEqual(lines.filter((line) => line.includes("B new")), ["- tests | not repaired | B new | unstable | passes alone"]);
    });

    it("a repair coder that did not return DONE judges nothing", () => {
      const fs = fakeFs({ [`${WORK}/review/tests.md`]: A, [`${WORK}/notes/test-fix.md`]: JUDGED_A });
      const ctx = fakeCtx({ fs, step: "tests" });
      ctx.state.close.open = ["tests.1"];
      closeEvent(ctx, "tests.1", "FAIL", "");
      closeEvent(ctx, last(ctx), "BLOCKED", "");
      assert.ok(!("judged" in ctx.state.close));
    });

    const ending = (judged: string[] | undefined, tests = "PASS") => {
      const yaml = "branching:\n  types:\n    feature:\n      base: main\n      name: feature/{issue}-{slug}\n      target: main\n";
      const fs = fakeFs({ [`${SPEC_DIR}/outcome.md`]: "# Outcome: Run\n\n## Summary\n\nDone\n\n## Tasks\n\n## Phases\n\n### P1 - One\n", [`${ROOT}/.claude/viber.yml`]: yaml });
      const git = fakeGit();
      git.branchName = "feature/12-thing";
      const ctx = fakeCtx({ fs, git, step: "finalize" });
      ctx.state.close.open = ["finalize.1"];
      ctx.state.close.tests = tests;
      if (judged !== undefined) ctx.state.close.judged = judged;
      closeEvent(ctx, "finalize.1", "DONE", "");
      return { end: ctx.state.close.end, outcome: fs.files.get(`${ROOT}/docs/specs/run1/outcome.md`) ?? "" };
    };
    const JUDGED = ["A old | old | fails the same at base", "B new | unstable | passes alone"];
    const said = (end: string[]) => end.filter((line) => line.includes("A old"));

    // Changed on purpose: failures not repaired are a gap the outcome notes, so the intent command ends END instead of the hint.
    it("a clean run: END lists each judged failure with its kind and reason, no `The tests fail.`, the phase built, the intent command last", () => {
      const { end, outcome } = ending(JUDGED);
      assert.deepEqual(said(end), ["Failures not repaired: A old (old: fails the same at base); B new (unstable: passes alone)."]);
      assert.ok(end.indexOf(said(end)[0]) < end.indexOf("Outcome: docs/specs/run1/outcome.md"));
      assert.ok(!end.includes("The tests fail."));
      assert.match(outcome, /^### P1 - One \(built\)$/m);
      assert.deepEqual(end.slice(-2), [GAPS_LINE, "/viber:intent docs/specs/run1/outcome.md"]);
    });

    it("a run with a failure left: `The tests fail.` and the intent line as today, the judged ones listed", () => {
      const { end, outcome } = ending(JUDGED, "FAIL");
      assert.ok(end.includes("The tests fail."));
      assert.equal(said(end).length, 1);
      assert.equal(end.at(-1), "/viber:intent docs/specs/run1/outcome.md");
      assert.doesNotMatch(outcome, /\(built\)/);
    });

    it("the outcome notes each one under Close", () => {
      const ctx = fakeCtx();
      ctx.state.close.judged = JUDGED;
      assert.match(renderOutcome(ctx), /### Close\n\n- tests \| not repaired \| A old \| old \| fails the same at base\n- tests \| not repaired \| B new \| unstable \| passes alone\n/);
    });

    it("a state saved without the field: no line, and a repair resumes and closes", () => {
      assert.deepEqual(said(ending(undefined).end), []);
      assert.deepEqual(said(ending([]).end), []);
      assert.ok(!renderOutcome(fakeCtx()).includes("not repaired"));
      const fs = fakeFs({ [`${WORK}/review/tests.md`]: A, [`${WORK}/notes/test-fix.md`]: JUDGED_A });
      const git = fakeGit();
      git.changesText = "M\tlib/x.ts";
      const ctx = fakeCtx({ fs, git, step: "test-fix" });
      ctx.state.close.open = ["test-fix.2"];
      ctx.state.close.round = 1;
      ctx.state.close.tests = "FAIL";
      closeEvent(ctx, "test-fix.2", "DONE", "");
      fs.writeText(`${WORK}/review/tests.md`, A);
      closeEvent(ctx, last(ctx), "FAIL", "");
      assert.equal(ctx.state.close.tests, "PASS");
      assert.equal(ctx.state.close.step, "writers");
    });

    it("a state saved at the step tests without the field: a failure not judged opens the round as before", () => {
      const fs = fakeFs({ [`${WORK}/review/tests.md`]: A });
      const ctx = fakeCtx({ fs, step: "tests" });
      ctx.state.close.open = ["tests.1"];
      closeEvent(ctx, "tests.1", "FAIL", "");
      assert.equal(ctx.state.close.round, 1);
      assert.equal(ctx.state.close.step, "test-fix");
    });
  });

  describe("a failure that first shows after the last repair round", () => {
    const A = "- Critical | tests/a.test.ts | Test | A old: boom | node --test a\n";
    const B = "- Critical | tests/b.test.ts | Test | B new: boom | node --test b\n";
    const C = "- Critical | tests/c.test.ts | Test | C other: boom | node --test c\n";
    const last = (ctx: ReturnType<typeof fakeCtx>) => ctx.out[ctx.out.length - 1];
    const coders = (ctx: ReturnType<typeof fakeCtx>) => ctx.out.filter((block) => block.agent === "viber:task-coder").length;
    // Each report but the last is a final test run followed by a repair round; the last is the run after the last round.
    const reached = (...reports: string[]) => {
      const fs = fakeFs();
      const git = fakeGit();
      git.changesText = "M\tlib/x.ts";
      const ctx = fakeCtx({ fs, git, step: "tests" });
      ctx.state.close.open = ["tests.1"];
      reports.forEach((report, index) => {
        fs.writeText(`${WORK}/review/tests.md`, report);
        closeEvent(ctx, last(ctx)?.id ?? "tests.1", "FAIL", "");
        if (index < reports.length - 1) closeEvent(ctx, last(ctx).id, "DONE", "");
      });
      return { ctx, fs, git };
    };
    const judge = (ctx: ReturnType<typeof fakeCtx>, fs: ReturnType<typeof fakeFs>, word: string, notes = "") => {
      fs.writeText(`${WORK}/notes/test-judge.md`, notes);
      const before = ctx.git.commits.length;
      const sent = ctx.out.length;
      closeEvent(ctx, last(ctx).id, word, "");
      return { commits: ctx.git.commits.length - before, sent: ctx.out.slice(sent) };
    };

    it("a failure no earlier run reported: the coder is sent once more with that failure only, judging and changing no code", () => {
      const { ctx, fs } = reached(A, C, B);
      assert.equal(ctx.state.close.round, 2);
      assert.equal(ctx.state.close.step, "test-judge");
      assert.equal(coders(ctx), 3);
      const block = last(ctx);
      assert.equal(block.agent, "viber:task-coder");
      assert.match(block.id, /^test-judge\./);
      assert.equal(fs.readText(`${WORK}/fix/tests-judge.md`), B);
      assert.ok(block.lines.includes(`fix: ${WORK}/fix/tests-judge.md`));
      assert.ok(block.lines.some((line) => line.startsWith("base: ")));
      assert.ok(block.lines.includes("judge: only"));
    });

    it("every failure judged: the run is clean, the failure kept, the writers follow, no tester, no repair round, no commit", () => {
      const { ctx, fs } = reached(A, C, B);
      const { commits, sent } = judge(ctx, fs, "DONE", "JUDGED | B new | unstable | passes alone\n");
      assert.equal(ctx.state.close.tests, "PASS");
      assert.equal(ctx.state.close.round, 2);
      assert.deepEqual(ctx.state.close.judged, ["B new | unstable | passes alone"]);
      assert.equal(ctx.state.close.step, "writers");
      assert.deepEqual(sent.map((block) => block.agent), ["viber:memory-writer"]);
      assert.equal(commits, 0);
    });

    it("a failure it does not judge: tests FAIL, the failure named in the notes, the writers follow", () => {
      const { ctx, fs } = reached(A, C, B);
      judge(ctx, fs, "DONE", "");
      assert.equal(ctx.state.close.tests, "FAIL");
      assert.equal(ctx.state.close.step, "writers");
      assert.ok(ctx.state.close.notes.includes(`  ${B.trim()}`));
    });

    it("a return other than DONE: tests FAIL, what it would have judged ignored, the failure named", () => {
      const { ctx, fs } = reached(A, C, B);
      const { commits } = judge(ctx, fs, "BLOCKED", "JUDGED | B new | unstable | passes alone\n");
      assert.equal(ctx.state.close.tests, "FAIL");
      assert.ok(!("judged" in ctx.state.close));
      assert.equal(ctx.state.close.step, "writers");
      assert.ok(ctx.state.close.notes.includes(`  ${B.trim()}`));
      assert.equal(commits, 0);
    });

    it("another unjudged failure left beside the judged one: tests FAIL, only that one named", () => {
      const { ctx, fs } = reached(A, A, `${A}${B}`);
      judge(ctx, fs, "DONE", "JUDGED | B new | unstable | passes alone\n");
      assert.equal(ctx.state.close.tests, "FAIL");
      assert.ok(ctx.state.close.notes.includes(`  ${A.trim()}`));
      assert.ok(!ctx.state.close.notes.includes(`  ${B.trim()}`));
    });

    it("every failure reported by an earlier run: the coder is not sent, the run closes by the failures left", () => {
      const { ctx } = reached(A, A, A);
      assert.equal(coders(ctx), 2);
      assert.equal(ctx.state.close.tests, "FAIL");
      assert.equal(ctx.state.close.step, "writers");
      assert.deepEqual(ctx.state.close.notes, ["- tests | failing after 2 repair rounds:", `  ${A.trim()}`]);
    });

    it("a state saved while the judgement is awaited resumes by sending it again, not the tester", () => {
      const ctx = fakeCtx({ step: "test-judge" });
      closeStep(ctx);
      assert.deepEqual(ctx.out.map((block) => block.agent), ["viber:task-coder"]);
      assert.match(ctx.out[0].id, /^test-judge\./);
    });

    it("a resumed state at test-judge with no work files: the fix file holds the failure again, a DONE judging nothing leaves tests FAIL", () => {
      const { ctx: first } = reached(A, C, B);
      // The start of a resume removes the review, fix and blocked files: only the state is left.
      const fs = fakeFs();
      const git = fakeGit();
      git.changesText = "M\tlib/x.ts";
      const ctx = fakeCtx({ fs, git, step: "test-judge" });
      ctx.state.close = { ...structuredClone(first.state.close), open: [] };
      closeStep(ctx);
      const block = last(ctx);
      assert.match(block.id, /^test-judge\./);
      assert.ok(block.lines.includes(`fix: ${WORK}/fix/tests-judge.md`));
      assert.equal(fs.readText(`${WORK}/fix/tests-judge.md`), B);
      judge(ctx, fs, "DONE", "");
      assert.equal(ctx.state.close.tests, "FAIL");
      assert.equal(ctx.state.close.step, "writers");
      assert.ok(ctx.state.close.notes.includes(`  ${B.trim()}`));
    });
  });

  it("a second return of an id already taken changes nothing: the state, the sends and the commits stay as the first call left them", () => {
    const fs = fakeFs();
    const ctx = fakeCtx({ fs, step: "tests" });
    closeStep(ctx);
    closeEvent(ctx, "tests.1", "PASS", "");
    const after = structuredClone(ctx.state);
    const sent = ctx.out.length;
    const commits = ctx.git.commits.length;
    // A Critical line would open a repair round if the second return were read.
    fs.writeText(`${WORK}/review/tests.md`, "- Critical | x | y | z | w\n");
    closeEvent(ctx, "tests.1", "FAIL", "");
    assert.deepEqual(ctx.state, after);
    assert.equal(ctx.state.close.tests, "PASS");
    assert.equal(ctx.out.length, sent);
    assert.equal(ctx.git.commits.length, commits);
    assert.equal(fs.readText(`${WORK}/fix/tests-1.md`), null);
  });
});

describe("the three END sentences of the final test run's lists", () => {
  it("are worded word for word, in this order, from the three lists", () => {
    assert.deepEqual(
      resultSentences({
        missing: ["unit", "integration"],
        notStarted: ["tests/Api.IntegrationTests | Docker is off", "npm run it | the start command fails"],
        judged: ["A old | old | fails the same at base", "B new | unstable | passes alone"],
      }),
      [
        "The root CLAUDE.md names no command for all unit and component tests and one package's integration tests.",
        "Integration tests did not run: tests/Api.IntegrationTests (Docker is off); npm run it (the start command fails).",
        "Failures not repaired: A old (old: fails the same at base); B new (unstable: passes alone).",
      ],
    );
  });

  it("name one missing kind alone and print nothing for an empty or absent list", () => {
    assert.deepEqual(resultSentences({ missing: ["integration"] }), ["The root CLAUDE.md names no command for one package's integration tests."]);
    assert.deepEqual(resultSentences({ missing: [], notStarted: [], judged: [] }), []);
    assert.deepEqual(resultSentences({}), []);
  });

  it("are read from a tester's report by missingOf and notStartedOf", () => {
    const report = "- Missing | unit | none named\n- Not started | tests/Api | Docker is off\n- Not started | tests/Api | Docker is off\n";
    assert.deepEqual(missingOf(report), ["unit"]);
    assert.deepEqual(notStartedOf(report), ["tests/Api | Docker is off"]);
  });
});

describe("the files a writer's step takes (R14)", () => {
  const kept = `${ROOT}/.temp/viber/run1/record.json`;
  const record = `${ROOT}/.temp/viber/records/s1`;
  const line = (path: string): string => `${ROOT}/${path}\n`;
  const DIR = "docs/_specs/run1";

  /** A context awaiting `id`: the record held `early` when the step `writers` was entered and holds `late` since. */
  function recorded(id: string, files: Record<string, string>, dirty: string[], early: string[], late: string[], withRecord = true) {
    const fs = fakeFs({
      ...Object.fromEntries(Object.entries(files).map(([path, text]) => [path.startsWith("/") ? path : `${ROOT}/${path}`, text])),
      ...(withRecord ? { [kept]: JSON.stringify({ record: "s1", marks: { writers: early.length } }), [record]: OWNED + [...early, ...late].map(line).join("") } : {}),
    });
    const git = fakeGit(dirty);
    git.changesText = "M\tlib/x.ts";
    const ctx = fakeCtx({ fs, git, step: "writers" });
    ctx.state.close.open = [id, "qa.2"];
    ctx.state.close.seq = 2;
    return ctx;
  }

  it("R14.1: the growth measure counts no byte of a memory file neither recorded since the entry nor named", () => {
    const ctx = recorded("memory.1", { "lib/CLAUDE.md": "a".repeat(100), "user/CLAUDE.md": "u".repeat(5000) }, ["lib/CLAUDE.md", "user/CLAUDE.md"], [], ["lib/CLAUDE.md"]);
    closeEvent(ctx, "memory.1", "UPDATED", "lib/CLAUDE.md");
    assert.deepEqual(ctx.state.close.overruns, { memory: 0, rules: 0 });
    assert.deepEqual(ctx.out, []);
    assert.deepEqual(ctx.git.commits, [{ message: "docs(viber): project memory", paths: ["lib/CLAUDE.md", ...RUN_FILES] }]);
  });

  it("R14.1: the same for the rules", () => {
    const ctx = recorded("rules.1", { [`${V}/a.md`]: "a".repeat(100), [`${V}/user.md`]: "u".repeat(5000) }, [`${V}/a.md`, `${V}/user.md`], [], [`${V}/a.md`]);
    closeEvent(ctx, "rules.1", "UPDATED", `${V}/a.md`);
    assert.deepEqual(ctx.state.close.overruns, { memory: 0, rules: 0 });
    assert.deepEqual(ctx.out, []);
  });

  it("R14.2: the W lines of a retry name the files recorded since the entry or named, none the user edited", () => {
    const ctx = recorded(
      "memory.1",
      { "lib/CLAUDE.md": "a".repeat(700), "src/CLAUDE.md": "b".repeat(50), "user/CLAUDE.md": "u".repeat(5000) },
      ["lib/CLAUDE.md", "src/CLAUDE.md", "user/CLAUDE.md"],
      [],
      ["lib/CLAUDE.md"],
    );
    closeEvent(ctx, "memory.1", "UPDATED", "src/CLAUDE.md");
    assert.deepEqual(ctx.state.close.overruns, { memory: 1, rules: 0 });
    assert.equal(ctx.fs.readText(`${WORK}/memory-changes.md`), "M\tlib/x.ts\nW\tlib/CLAUDE.md\nW\tsrc/CLAUDE.md\n");
  });

  it("R14.2: the retry counts from the entry of the step, not from its own dispatch", () => {
    const ctx = recorded("memory.1", { "lib/CLAUDE.md": "a".repeat(700) }, ["lib/CLAUDE.md"], [], ["lib/CLAUDE.md"]);
    closeEvent(ctx, "memory.1", "UPDATED", "lib/CLAUDE.md");
    // The retry is dispatched with the record unchanged: the file stays the run's, whatever its return names.
    closeEvent(ctx, "memory.3", "UPDATED", "");
    assert.deepEqual(ctx.git.restores, [["lib/CLAUDE.md"]]);
  });

  it("R14.3: the restore after a second overrun leaves a dirty file neither recorded since the entry nor named as it is", () => {
    const ctx = recorded("memory.1", { "lib/CLAUDE.md": "a".repeat(700), "user/CLAUDE.md": "u".repeat(5000) }, ["lib/CLAUDE.md", "user/CLAUDE.md"], [], ["lib/CLAUDE.md"]);
    ctx.state.close.overruns.memory = 1;
    closeEvent(ctx, "memory.1", "UPDATED", "lib/CLAUDE.md");
    assert.deepEqual(ctx.git.restores, [["lib/CLAUDE.md"]]);
  });

  it("R14.3: the same for the rules, a path named by FILES: counting with no record", () => {
    const ctx = recorded("rules.1", { [`${V}/a.md`]: "a".repeat(300), [`${V}/user.md`]: "u".repeat(5000) }, [`${V}/a.md`, `${V}/user.md`], [], [], false);
    ctx.state.close.overruns.rules = 1;
    closeEvent(ctx, "rules.1", "UPDATED", `${V}/a.md`);
    assert.deepEqual(ctx.git.restores, [[`${V}/a.md`]]);
  });

  it("R14.4: a stopped memory writer leaves a file neither recorded since the entry nor named as it is", () => {
    const ctx = recorded("memory.1", { "lib/CLAUDE.md": "a", "user/CLAUDE.md": "u" }, ["lib/CLAUDE.md", "user/CLAUDE.md"], [], ["lib/CLAUDE.md"]);
    closeEvent(ctx, "memory.1", "STOPPED", "");
    assert.deepEqual(ctx.git.restores, [["lib/CLAUDE.md"]]);
    assert.deepEqual(ctx.git.commits, []);
  });

  it("R14.4: a stopped rules writer takes the files its FILES: line names too", () => {
    const ctx = recorded("rules.1", { [`${V}/a.md`]: "a", [`${V}/b.md`]: "b", [`${V}/user.md`]: "u" }, [`${V}/a.md`, `${V}/b.md`, `${V}/user.md`], [], [`${V}/a.md`]);
    closeEvent(ctx, "rules.1", "STOPPED", `${V}/b.md`);
    assert.deepEqual(ctx.git.restores, [[`${V}/a.md`, `${V}/b.md`]]);
  });

  it("R14.4: a stopped QA writer restores qa.md and qa.e2e.md only when an entry since the entry of the step names them", () => {
    const ctx = recorded("qa.2", { [`${DIR}/qa.md`]: "q", [`${DIR}/qa.e2e.md`]: "e" }, [`${DIR}/qa.md`, `${DIR}/qa.e2e.md`], [`${DIR}/qa.e2e.md`], [`${DIR}/qa.md`]);
    ctx.state.close.open = ["qa.2", "memory.1"];
    closeEvent(ctx, "qa.2", "STOPPED", "");
    assert.deepEqual(ctx.git.restores, [[`${DIR}/qa.md`]]);
  });

  it("R14.4: with no entry since the entry of the step naming them, a stopped QA writer restores neither", () => {
    const ctx = recorded("qa.2", { [`${DIR}/qa.md`]: "q", [`${DIR}/qa.e2e.md`]: "e" }, [`${DIR}/qa.md`, `${DIR}/qa.e2e.md`], [], []);
    ctx.state.close.open = ["qa.2", "memory.1"];
    closeEvent(ctx, "qa.2", "STOPPED", "");
    assert.deepEqual(ctx.git.restores.flat(), []);
  });

  it("DoD.5: a file the record held before the entry that changes after it with no new entry is taken by none of the four", () => {
    const ctx = recorded("memory.1", { "lib/CLAUDE.md": "a".repeat(5000) }, ["lib/CLAUDE.md"], ["lib/CLAUDE.md"], []);
    closeEvent(ctx, "memory.1", "STOPPED", "");
    assert.deepEqual(ctx.git.restores.flat(), []);
    // A second return, now over the limit on that file: nothing to measure, so no retry and no restore.
    ctx.state.close.open = ["memory.3"];
    ctx.state.close.overruns.memory = 1;
    closeEvent(ctx, "memory.3", "NONE", "");
    assert.deepEqual(ctx.state.close.notes, ["- memory | stopped by the user"]);
    assert.deepEqual(ctx.git.restores.flat(), []);
  });

  it("DoD.6: entering the step writers keeps the record length of that moment in record.json and adds no field to the state", () => {
    const keys = Object.keys(freshClose(0)).sort();
    const fs = fakeFs({ [kept]: JSON.stringify({ record: "s1" }), [record]: `${OWNED}${line("a.ts")}${line("b.ts")}`, [`${WORK}/review/tests.md`]: "" });
    const ctx = fakeCtx({ fs, step: "tests" });
    ctx.state.close.open = ["tests.1"];
    closeEvent(ctx, "tests.1", "PASS", "");
    assert.equal(ctx.state.close.step, "finalize");
    assert.deepEqual(JSON.parse(fs.readText(kept) ?? "null"), { record: "s1", marks: { writers: 2 } });
    assert.deepEqual(Object.keys(ctx.state.close).sort(), keys);
  });

  it("DoD.6 (R7): with no readable record.json only the files the writer's FILES: line named count, and nothing is kept", () => {
    const ctx = recorded("memory.1", { "lib/CLAUDE.md": "a", "user/CLAUDE.md": "u" }, ["lib/CLAUDE.md", "user/CLAUDE.md"], [], [], false);
    assert.equal(ctx.fs.exists(kept), false);
    closeEvent(ctx, "memory.1", "STOPPED", "lib/CLAUDE.md");
    assert.deepEqual(ctx.git.restores, [["lib/CLAUDE.md"]]);
    assert.equal(ctx.fs.exists(kept), false);
  });
});
