/*
 * Characterization of the close's steps and of its config reads, driven through
 * the exported closeEvent and closeStep with fake ports. Briefs, notes and
 * commit messages are pinned byte for byte.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { resultSentences } from "../../../../../viber/scripts/lib/final-test-run.ts";
import type { Candidate } from "../../../../../viber/scripts/lib/log-candidates.ts";
import { abandonRun, closeEvent, closeStep, notStartedOf, resumeClose } from "../../../../../viber/skills/full-implementor/scripts/lib/build-close.ts";
import { runBuild } from "../../../../../viber/skills/full-implementor/scripts/lib/build-run.ts";
import { freshClose, freshTask, phaseCount, phaseLeftLine, renderOutcome, type Step } from "../../../../../viber/skills/full-implementor/scripts/lib/build-state.ts";
import type { Task } from "../../../../../viber/skills/full-planner/scripts/lib/plan-parse.ts";
import { listOf } from "../../../../../viber/skills/full-implementor/scripts/lib/build-list.ts";
import { fakeCtx, fakeFs, fakeGh, fakeGit, fakeRunner, OWNED, PHASES, ROOT, SPEC_DIR, WORK } from "../../../../fake-ports.ts";

// Changed on purpose: the plan as started lies in the work directory of the phase directory P1 of the change.
const RUN_FILES = ["docs/specs/run1/P1/work/plan.md", "docs/specs/run1/P1/outcome.md", "docs/specs/run1/P1/work/state.json", "docs/specs/run1/P1/work/tasks"];
const V = ".claude/rules/viber";

/** The phase `P<n>` the end appends for these lines, no unbuilt one left. */
const left = (n: number, ...lines: string[]): string => `\n### P${n} - Fix what the builds left unresolved\n\n${lines.map((line) => `- ${line}\n`).join("")}`;
/** The line of END naming the phase whose start holds what the run left. */
const recorded = (phase: string): string => `Recorded at the start of the phase ${phase}: its plan fixes them first.`;
const RECORDED = recorded("P2 - Fix what the builds left unresolved");
/** The lines of END on one step the user stopped. */
const stoppedLines = (name: string): string[] => ["Left unresolved: 1 stopped.", `- stopped | ${name}`, RECORDED];
const LEFT_LINE = "Phase P1/P2 is built. Left to build: P2/P2 - Fix what the builds left unresolved. Run:";

/** A plan task with a `Tests` and a `Verify` field. */
function task(num: number, verify: string, tests: string): Task {
  const fields = new Map([
    ["Tests", { value: tests, line: 0 }],
    ["Verify", { value: verify, line: 0 }],
  ]);
  return { num, title: `t${num}`, line: 0, fields, repeated: [], dod: [], stray: [], block: [] };
}

/** A context in the step `writers` awaiting the dispatches `open`. */
function awaiting(open: string[], files: Record<string, string>, dirty: string[], step: Step = "writers") {
  const fs = fakeFs(Object.fromEntries(Object.entries(files).map(([path, text]) => [path.startsWith("/") ? path : `${ROOT}/${path}`, text])));
  const git = fakeGit(dirty);
  git.changesText = "M\tlib/x.ts";
  const ctx = fakeCtx({ fs, git, step });
  ctx.state.close.open = open;
  ctx.state.close.seq = 3;
  return ctx;
}

describe("the QA writer", () => {
  const DIR = "docs/specs/run1/P1";

  it("qa: notes the stop, restores qa.md and no other file of the run directory, commits and posts nothing", () => {
    const ctx = awaiting(["qa.2", "checks.1"], { [`${DIR}/qa.md`]: "q", [`${DIR}/other.md`]: "o" }, [`${DIR}/qa.md`, `${DIR}/other.md`]);
    ctx.issue = "7";
    // Changed on purpose: R14.4, a file is restored only when the record or the FILES: line names it, so the line names both.
    closeEvent(ctx, "qa.2", "STOPPED", `${DIR}/qa.md, ${DIR}/other.md`);
    assert.deepEqual(ctx.state.close.notes, ["- qa | stopped by the user"]);
    assert.deepEqual(ctx.git.restores, [[`${DIR}/qa.md`]]);
    assert.deepEqual(ctx.git.commits, []);
    assert.deepEqual(ctx.out, []);
  });

  it("qa: a written qa.md is committed, no other file of the run directory its writer reported", () => {
    const ctx = awaiting(["qa.2", "checks.1"], { [`${DIR}/qa.md`]: "q", [`${DIR}/other.md`]: "o" }, [`${DIR}/qa.md`, `${DIR}/other.md`]);
    closeEvent(ctx, "qa.2", "WRITTEN", `${DIR}/qa.md, ${DIR}/other.md`);
    assert.deepEqual(ctx.git.commits.map((commit) => [commit.message, commit.paths.filter((path) => /\/(qa|other)\.md$/.test(path))]), [["docs(viber): qa scenarios", [`${DIR}/qa.md`]]]);
    assert.deepEqual(ctx.state.close.notes, [`- qa | not committed, outside what this step may write | ${DIR}/other.md`]);
  });

  it("qa: committed by a resume, the call that began the commit killed, it is posted then", () => {
    const ctx = awaiting([], { [`${DIR}/qa.md`]: "q" }, []);
    ctx.state.close.commit = { label: "qa", message: "docs(viber): qa scenarios", paths: [`${DIR}/qa.md`], own: [] };
    ctx.issue = "7";
    resumeClose(ctx);
    assert.deepEqual(ctx.gh.calls.map((args) => args.slice(0, 3)), [["issue", "view", "7"], ["issue", "comment", "7"]]);
  });

  // Changed on purpose: a stopped writer is recorded in a phase added for it, on which END ends.
  it("every task done, tests PASS, a writer stopped: the phase is marked built, the intent command last", () => {
    // Changed on purpose: the phases live in the phases file of the change, which the close marks.
    const fs = fakeFs({ [`${SPEC_DIR}/outcome.md`]: "# Outcome: Run\n\n## Summary\n\nDone\n" });
    const ctx = fakeCtx({ fs, step: "writers", phases: "### P1 - One\n" });
    ctx.state.close.open = ["qa.1"];
    ctx.state.close.tests = "PASS";
    closeEvent(ctx, "qa.1", "STOPPED", "");
    ctx.state.close.open = ["finalize.1"];
    closeEvent(ctx, "finalize.1", "DONE", "");
    assert.equal(fs.files.get(PHASES), `### P1 - One (built)\n${left(2, "stopped | qa | from P1")}`);
    assert.deepEqual(ctx.state.close.end, ["Tasks: 0. With problems: 0.", ...stoppedLines("qa"), "Outcome: docs/specs/run1/P1/outcome.md", LEFT_LINE, "/viber:intent docs/specs/run1/P1/outcome.md"]);
  });
});

describe("the record at END", () => {
  const kept = `${ROOT}/.temp/viber/run1-P1/record.json`;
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
  const YAML = "build:\n  extensions:\n    alpha:\n    beta:\n    gamma!:\n";
  const agents = Object.fromEntries(["alpha", "beta", "gamma"].map((name) => [`${ROOT}/.claude/agents/${name}.md`, "agent"]));

  /** A context at the first extension step, `a` and `b` sent together. */
  function sent(extra: Record<string, string> = {}, dirty: string[] = []) {
    const fs = fakeFs({ [`${ROOT}/.claude/viber.yml`]: YAML, ...agents, ...extra });
    const ctx = fakeCtx({ fs, git: fakeGit(dirty), step: "writers" });
    ctx.state.close.tests = "PASS";
    closeStep(ctx);
    assert.deepEqual(ctx.out.map((block) => block.id), ["ext.alpha.1", "ext.beta.2"]);
    ctx.out.length = 0;
    return ctx;
  }

  it("notes the stop, restores only its out directory, commits nothing, awaits the other extension of the step", () => {
    const ctx = sent();
    closeEvent(ctx, "ext.alpha.1", "STOPPED", "src/a.ts");
    assert.deepEqual(ctx.state.close.notes, ["- extension alpha | stopped by the user"]);
    assert.deepEqual(ctx.git.restores, [["docs/specs/run1/P1/work/ext/alpha"]]);
    assert.deepEqual(ctx.git.commits, []);
    assert.deepEqual(ctx.out, []);
    assert.deepEqual(ctx.state.close.open, ["ext.beta.2"]);
    assert.equal(ctx.state.close.ext, 0);
  });

  it("the other extension returns as today, then the next step is sent", () => {
    const ctx = sent({ [`${ROOT}/docs/specs/run1/P1/work/ext/beta/x.md`]: "x" }, ["docs/specs/run1/P1/work/ext/beta/x.md"]);
    closeEvent(ctx, "ext.alpha.1", "STOPPED", "");
    closeEvent(ctx, "ext.beta.2", "WRITTEN", "docs/specs/run1/P1/work/ext/beta/x.md");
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

  // Changed on purpose: a stopped extension is recorded in a phase added for it, on which END ends.
  it("every task done, tests PASS, an extension stopped: the phase is marked built, the intent command last", () => {
    // Changed on purpose: the phases live in the phases file of the change, which the close marks.
    const fs = fakeFs({ [`${SPEC_DIR}/outcome.md`]: "# Outcome: Run\n\n## Summary\n\nDone\n" });
    const ctx = fakeCtx({ fs, step: "extensions", phases: "### P1 - One\n" });
    ctx.state.close.open = ["ext.alpha.1"];
    ctx.state.close.tests = "PASS";
    closeEvent(ctx, "ext.alpha.1", "STOPPED", "");
    assert.equal(ctx.state.close.step, "finalize");
    ctx.state.close.open = ["finalize.2"];
    closeEvent(ctx, "finalize.2", "DONE", "");
    assert.equal(fs.files.get(PHASES), `### P1 - One (built)\n${left(2, "stopped | extension alpha | from P1")}`);
    assert.deepEqual(ctx.state.close.end, ["Tasks: 0. With problems: 0.", ...stoppedLines("extension alpha"), "Outcome: docs/specs/run1/P1/outcome.md", LEFT_LINE, "/viber:intent docs/specs/run1/P1/outcome.md"]);
  });
});

describe("a run an earlier version saved with its memory or rules writer at work", () => {
  const QA_ON = { [`${ROOT}/.claude/viber.yml`]: "build:\n  qa: true\n" };

  for (const [name, file] of [["memory", "lib/CLAUDE.md"], ["rules", `${V}/a.md`]] as const) {
    for (const word of ["UPDATED", "NONE", "STOPPED", "LOST"])
      it(`${name} returns ${word} with its file emptied: nothing is sent for it, committed, restored or removed, and the run goes on after the QA writer`, () => {
        const ctx = awaiting([`${name}.1`, "qa.2"], { [file]: "" }, [file]);
        ctx.state.close.overruns = { memory: 1, rules: 1 };
        closeEvent(ctx, `${name}.1`, word, file);
        assert.deepEqual([ctx.out, ctx.state.close.open, ctx.state.close.step], [[], ["qa.2"], "writers"]);
        closeEvent(ctx, "qa.2", "NONE", "");
        assert.deepEqual(ctx.out.map((block) => block.agent), ["viber:finalizer"]);
        assert.deepEqual([ctx.git.commits, ctx.git.restores, ctx.fs.removed], [[], [], []]);
        assert.deepEqual([ctx.state.close.notes, ctx.state.close.problems ?? []], [[], []]);
      });

    it(`${name} is the last to return: the extensions follow`, () => {
      const ctx = awaiting([`${name}.1`], { [`${ROOT}/.claude/viber.yml`]: "build:\n  extensions:\n    ext:\n", [`${ROOT}/.claude/agents/ext.md`]: "agent" }, []);
      closeEvent(ctx, `${name}.1`, "NONE", "");
      assert.deepEqual(ctx.out.map((block) => block.agent), ["ext"]);
    });

    it(`the return awaited in the step ${name} of its own, and that step resumed, go on from the start of the writers`, () => {
      const returned = awaiting([`${name}.1`], QA_ON, [], name);
      closeEvent(returned, `${name}.1`, "UPDATED", file);
      const resumed = awaiting([`${name}.1`], QA_ON, [], name);
      resumeClose(resumed);
      closeStep(resumed);
      for (const ctx of [returned, resumed]) {
        assert.deepEqual(ctx.out.map((block) => block.agent), ["viber:qa-writer"]);
        assert.equal(ctx.state.close.step, "writers");
      }
    });

    it(`resumed inside the commit of ${name}: the commit is not made, its file stays as it is and END names it as the run's`, () => {
      const ctx = awaiting([], { [file]: "" }, [file]);
      ctx.state.close.commit = { label: name, message: `docs(viber): project ${name}`, paths: [file], own: [] };
      ctx.state.close.half = { [name]: [file] };
      resumeClose(ctx);
      closeStep(ctx);
      assert.deepEqual(ctx.out.map((block) => block.agent), ["viber:finalizer"]);
      closeEvent(ctx, ctx.state.close.open[0], "DONE", "");
      assert.deepEqual(ctx.git.commits.map(({ message }) => message), ["chore(viber): close run1/P1"]);
      assert.ok(!ctx.git.commits[0].paths.includes(file));
      assert.deepEqual([ctx.git.restores, ctx.fs.readText(`${ROOT}/${file}`)], [[], ""]);
      assert.ok(ctx.state.close.end.includes(`Left uncommitted: ${file}`), ctx.state.close.end.join("\n"));
    });
  }
});

describe("config reads", () => {
  /** The agents sent as the writers step is entered, a file changed that a rule matches. */
  const writers = (yaml: string) => {
    const fs = fakeFs({ [`${ROOT}/.claude/rules/r.md`]: "---\npaths: src/a.ts\n---\nrule\n", [`${ROOT}/.claude/viber.yml`]: yaml });
    const git = fakeGit();
    git.changesText = "M\tsrc/a.ts";
    const ctx = fakeCtx({ fs, git, step: "writers", files: [".claude/rules/r.md"] });
    closeStep(ctx);
    return ctx.out.map((block) => block.agent);
  };

  for (const rules of ["", "  rules: true\n", "  rules: false\n"]) {
    const value = rules.trim() || "no build.rules";
    it(`${value}: a changed file a rule matches sends the QA writer alone, without build.qa the finalizer`, () => {
      assert.deepEqual(writers(`build:\n${rules}  qa: true\n`), ["viber:qa-writer"]);
      assert.deepEqual(writers(`build:\n${rules}`), ["viber:finalizer"]);
    });
  }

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
  // Changed on purpose: the phases live in the phases file of the change, the close marks them there; "" is a change never split.
  // `dir`: the phase directory of the run, P1 by default.
  const ending = (tests: string, phases: string, partial = false, dir = SPEC_DIR) => {
    const fs = fakeFs({ [`${dir}/outcome.md`]: OUTCOME });
    const ctx = { ...fakeCtx({ fs, step: "finalize", ...(phases === "" ? {} : { phases }) }), specDir: dir, work: `${dir}/work` };
    ctx.state.close.open = ["finalize.1"];
    ctx.state.close.tests = tests;
    ctx.state.close.partial = partial;
    closeEvent(ctx, "finalize.1", "DONE", "");
    return { end: ctx.state.close.end, outcome: fs.files.get(PHASES) };
  };

  it("a full close marks the current phase built and ends on the intent command while a phase remains", () => {
    // Changed on purpose: the run of phase 2 lies in the phase directory P2 of its change.
    const { end, outcome } = ending("PASS", "Shared\n\n### P1 - One (built)\n- a\n\n### P2 - Two\n- b\n\n### P3 - Three\n- c\n", false, `${ROOT}/docs/specs/run1/P2`);
    assert.match(outcome ?? "", /^### P1 - One \(built\)$\n- a\n\n### P2 - Two \(built\)$\n- b\n\n### P3 - Three$/m);
    // Changed on purpose: a line saying why stands before the intent command.
    // Changed on purpose: the phase line counts the phases (P<n>/P<t>).
    assert.deepEqual(end.slice(-3), ["Outcome: docs/specs/run1/P2/outcome.md", "Phase P2/P3 is built. Left to build: P3/P3 - Three. Run:", "/viber:intent docs/specs/run1/P2/outcome.md"]);
  });

  it("the table of the tasks' times, closed by the build time, stands after the outcome line, before the line of the next phase", () => {
    const fs = fakeFs({ [`${SPEC_DIR}/outcome.md`]: OUTCOME });
    const ctx = fakeCtx({ fs, step: "finalize", phases: "### P1 - One\n\n### P2 - Two\n" });
    ctx.tasks = [task(1, "", ""), task(2, "", "")];
    ctx.state.started = new Date(0).toISOString();
    ctx.state.tasks = { 1: { ...freshTask([], 0), state: "done", started: new Date(1000).toISOString(), ended: new Date(66000).toISOString() }, 2: { ...freshTask([1], 0), state: "done", started: new Date(66000).toISOString(), ended: new Date(70000).toISOString() } };
    ctx.state.close.open = ["finalize.1"];
    ctx.state.close.tests = "PASS";
    ctx.now = () => new Date(90000);
    closeEvent(ctx, "finalize.1", "DONE", "");
    const end = ctx.state.close.end;
    const names = ctx.tasks.map((each) => `T${each.num} - ${each.title}`);
    assert.deepEqual(end.slice(end.indexOf("Outcome: docs/specs/run1/P1/outcome.md")), [
      "Outcome: docs/specs/run1/P1/outcome.md",
      "| Task | Time |",
      "| --- | --- |",
      `| ${names[0]} | 1 min 5 s |`,
      `| ${names[1]} | 4 s |`,
      "| Total time | 1 min 30 s |",
      "Phase P1/P2 is built. Left to build: P2/P2 - Two. Run:",
      "/viber:intent docs/specs/run1/P1/outcome.md",
    ]);
  });

  it("the last phase built: no intent command", () => {
    // Changed on purpose: the run of phase 2 lies in the phase directory P2 of its change.
    const { end, outcome } = ending("SKIP", "### P1 - One (built)\n\n### P2 - Two\n", false, `${ROOT}/docs/specs/run1/P2`);
    assert.match(outcome ?? "", /^### P2 - Two \(built\)$/m);
    assert.equal(end.at(-1), "Outcome: docs/specs/run1/P2/outcome.md");
  });

  it("a retry directory P<n>-<k> marks phase n, the close commit takes the phase directory and the phases file", () => {
    const fs = fakeFs({ [`${ROOT}/docs/specs/run1/P2-2/outcome.md`]: OUTCOME });
    const git = fakeGit(["docs/specs/run1/P2-2/outcome.md"]);
    const base = fakeCtx({ fs, git, step: "finalize", phases: "### P1 - One (built)\n### P2 - Two\n### P3 - Three\n" });
    const ctx = { ...base, name: "run1-P2-2", specDir: `${ROOT}/docs/specs/run1/P2-2`, work: `${ROOT}/docs/specs/run1/P2-2/work` };
    fs.writeText(`${ctx.work}/state.json`, "{}");
    fs.writeText(`${ROOT}/.temp/viber/run1-P2-2/lock`, "");
    ctx.state.close.open = ["finalize.1"];
    ctx.state.close.tests = "PASS";
    // The phases file turns dirty once marked.
    const write = fs.writeText;
    fs.writeText = (path, text) => (path === PHASES && git.dirtyPaths.push("docs/specs/run1/phases.md"), write(path, text));
    closeEvent(ctx, "finalize.1", "DONE", "");
    assert.equal(fs.readText(PHASES), "### P1 - One (built)\n### P2 - Two (built)\n### P3 - Three\n");
    assert.deepEqual(git.commits, [{ message: "chore(viber): close run1/P2-2", paths: ["docs/specs/run1/P2-2", "docs/specs/run1/phases.md"] }]);
    assert.equal(fs.exists(ctx.work), false);
    assert.equal(fs.exists(`${ROOT}/.temp/viber/run1-P2-2`), false);
    assert.equal(fs.exists(`${ROOT}/docs/specs/run1/P2-2/outcome.md`), true);
  });

  for (const [name, spec, kept] of [["with its own requirements stays beside intent.md", `${WORK}/plan.md`, "# Plan\n"], ["with a `Spec:` line goes with the work files", `${SPEC_DIR}/spec.md`, null]] as const) {
    it(`the plan ${name}`, () => {
      const ctx = { ...fakeCtx({ fs: fakeFs({ [`${WORK}/plan.md`]: "# Plan\n" }), step: "finalize" }), spec };
      ctx.state.close.open = ["finalize.1"];
      closeEvent(ctx, "finalize.1", "DONE", "");
      assert.equal(ctx.fs.readText(`${SPEC_DIR}/plan.md`), kept);
      assert.equal(ctx.fs.exists(WORK), false);
    });
  }

  it("a refused close commit: one line names the phase directory left uncommitted", () => {
    const fs = fakeFs({ [`${SPEC_DIR}/outcome.md`]: OUTCOME });
    const ctx = fakeCtx({ fs, step: "finalize" });
    ctx.git.commit = () => ({ kind: "refused", output: "hook said no" });
    ctx.state.close.open = ["finalize.1"];
    ctx.state.close.tests = "PASS";
    closeEvent(ctx, "finalize.1", "DONE", "");
    assert.ok(ctx.state.close.end.includes("Git refused the commit: docs/specs/run1/P1 is left uncommitted."));
  });

  // Changed on purpose: a phase with all tasks done is built whatever its tests, what they leave goes to the start of the next phase.
  for (const [tests, sentence, line] of [
    ["FAIL", "The tests fail.", "test | the final test run fails, the outcome holds what it reported | from P1"],
    ["UNKNOWN", "The test result could not be read.", "test | the result of the final test run could not be read | from P1"],
  ]) {
    it(`tests ${tests} with nothing recorded: the sentence, the phase built, one line at the start of the next phase, which END names`, () => {
      const { end, outcome } = ending(tests, "### P1 - One\n\n### P2 - Two\n\n- b\n\n### P3 - Three\n");
      assert.equal(outcome, `### P1 - One (built)\n\n### P2 - Two\n\n- ${line}\n\n- b\n\n### P3 - Three\n`);
      assert.ok(end.includes(sentence));
      assert.deepEqual(end.slice(-4), [recorded("P2 - Two"), "Outcome: docs/specs/run1/P1/outcome.md", "Phase P1/P3 is built. Left to build: P2/P3 - Two. Run:", "/viber:intent docs/specs/run1/P1/outcome.md"]);
    });
  }

  // Changed on purpose: END now says the user stopped the tests, where it said nothing.
  // Changed on purpose: the stop is recorded in a phase added for it, on which END ends.
  it("tests STOPPED: the phase is marked built, one sentence saying the user stopped the tests, the added phase left", () => {
    const { end, outcome } = ending("STOPPED", "### P1 - One\n");
    assert.equal(outcome, `### P1 - One (built)\n${left(2, "stopped | tests | from P1")}`);
    assert.deepEqual(end, ["Tasks: 0. With problems: 0.", "The user stopped the tests.", ...stoppedLines("tests"), "Outcome: docs/specs/run1/P1/outcome.md", LEFT_LINE, "/viber:intent docs/specs/run1/P1/outcome.md"]);
  });

  it("tests STOPPED with a branching group in the configuration: the same sentence", () => {
    const yaml = "branching:\n  base: main\n  types:\n    feature: feature/{issue-number}\n";
    const fs = fakeFs({ [`${SPEC_DIR}/outcome.md`]: OUTCOME, [`${ROOT}/.claude/viber.yml`]: yaml });
    const ctx = fakeCtx({ fs, step: "finalize", phases: "### P1 - One\n" });
    ctx.state.close.open = ["finalize.1"];
    ctx.state.close.tests = "STOPPED";
    closeEvent(ctx, "finalize.1", "DONE", "");
    assert.equal(ctx.state.close.end.filter((line) => line === "The user stopped the tests.").length, 1);
  });

  // Such a run is interrupted now: only a state an earlier version saved in its finalizer still closes so.
  it("a held task under a state of an earlier version: closed, no mark, the intent command last", () => {
    const phases = "### P1 - One\n\n### P2 - Two\n";
    const { end, outcome } = ending("not run", phases, true);
    assert.equal(outcome, phases);
    assert.deepEqual(end.slice(-3), ["Outcome: docs/specs/run1/P1/outcome.md", "The build did not finish. To go on from its outcome, run:", "/viber:intent docs/specs/run1/P1/outcome.md"]);
  });

  // Changed on purpose: tests with no verdict leave the phase built, recorded in a phases file created for it.
  it("tests not run and no phases: the phases file is created with the phase built and the missing verdict", () => {
    const { end, outcome } = ending("not run", "");
    assert.equal(outcome, `### P1 - Outcome: Run (built)\n${left(2, "test | the final test run returned no verdict | from P1")}`);
    assert.deepEqual(end.slice(-2), [LEFT_LINE, "/viber:intent docs/specs/run1/P1/outcome.md"]);
  });
});

describe("the finished changes of before the year directories at the end", () => {
  const A = "docs/specs/2026-01-01-00-00-00_a";
  const NEW = "docs/specs/2026/2026-01-01-00-00-00_a";
  const LINE = "Moved to the directory of their year: 1 changes.";

  /** A run awaiting its finalizer in a repository with one finished change an ADR record names. */
  function closing(dirty: string[] = []) {
    const files = { [`${A}/P1/outcome.md`]: `Phases: ${A}/phases.md\n`, "docs/adr/1.md": `${A}\n` };
    const fs = fakeFs({ [`${SPEC_DIR}/outcome.md`]: "# Outcome: Run\n\n## Summary\n\nDone\n", ...Object.fromEntries(Object.entries(files).map(([path, text]) => [`${ROOT}/${path}`, text])) });
    const ctx = fakeCtx({ fs, git: fakeGit(dirty), step: "finalize", files: Object.keys(files) });
    ctx.state.close.open = ["finalize.1"];
    ctx.state.close.tests = "PASS";
    return ctx;
  }

  it("move into the close commit with the files that name them, one END line", () => {
    const ctx = closing();
    closeEvent(ctx, "finalize.1", "DONE", "");
    assert.deepEqual(ctx.git.commits, [{ message: "chore(viber): close run1/P1", paths: ["docs/specs/run1/P1", A, NEW, "docs/adr/1.md"] }]);
    assert.equal(ctx.fs.readText(`${ROOT}/${NEW}/P1/outcome.md`), `Phases: ${NEW}/phases.md\n`);
    assert.equal(ctx.fs.readText(`${ROOT}/docs/adr/1.md`), `${NEW}\n`);
    assert.deepEqual(ctx.state.close.end, ["Tasks: 0. With problems: 0.", LINE, "Outcome: docs/specs/run1/P1/outcome.md"]);
    assert.equal(ctx.fs.exists(WORK), false);
  });

  it("a refused commit names the moves too", () => {
    const ctx = closing();
    ctx.git.commit = () => ({ kind: "refused", output: "hook said no" });
    closeEvent(ctx, "finalize.1", "DONE", "");
    assert.ok(ctx.state.close.end.includes("Git refused the commit: docs/specs/run1/P1 is left uncommitted, with the changes moved to the directory of their year."));
  });

  it("one with a file the user changed stays, no line", () => {
    const ctx = closing([`${A}/P1/outcome.md`]);
    closeEvent(ctx, "finalize.1", "DONE", "");
    assert.deepEqual(ctx.git.commits[0].paths, ["docs/specs/run1/P1"]);
    assert.ok(!ctx.state.close.end.includes(LINE));
  });

  it("a call killed after the first move: the saved state ends the run again, all of it in the commit, none named as left uncommitted", () => {
    const killed = closing();
    const move = killed.fs.move;
    killed.fs.move = (from, to) => {
      move(from, to);
      throw new Error("killed");
    };
    assert.throws(() => closeEvent(killed, "finalize.1", "DONE", ""), /killed/);
    killed.fs.move = move;
    const ctx = { ...closing([`${A}/P1/outcome.md`, `${NEW}/P1/outcome.md`]), fs: killed.fs, state: JSON.parse(killed.fs.readText(`${WORK}/state.json`) ?? "null") };
    assert.deepEqual([ctx.state.close.step, ctx.state.close.open], ["finalize", []]);
    closeStep(ctx);
    closeEvent(ctx, ctx.state.close.open[0], "DONE", "");
    assert.deepEqual(ctx.git.commits.at(-1)?.paths, ["docs/specs/run1/P1", A, NEW, "docs/adr/1.md"]);
    assert.equal(ctx.fs.readText(`${ROOT}/${NEW}/P1/outcome.md`), `Phases: ${NEW}/phases.md\n`);
    assert.deepEqual(ctx.state.close.end, ["Tasks: 0. With problems: 0.", LINE, "Outcome: docs/specs/run1/P1/outcome.md"]);
  });
});

describe("what the build leaves unresolved at the end", () => {
  const OUTCOME = "# Outcome: Run\n\n## Summary\n\nDone\n\n## Tasks\n";

  /** A run awaiting its finalizer, entered through the step as a build does. */
  function finalizing(phases?: string, dir = SPEC_DIR) {
    const fs = fakeFs({ [`${dir}/outcome.md`]: OUTCOME });
    const ctx = { ...fakeCtx({ fs, step: "finalize", phases }), specDir: dir, work: `${dir}/work` };
    ctx.state.close.tests = "PASS";
    closeStep(ctx);
    return ctx;
  }
  const finish = (ctx: ReturnType<typeof finalizing>) => closeEvent(ctx, ctx.state.close.open[0], "DONE", "");

  it("tasks committed unreviewed and paths in conflict are recorded, a path once, each other note not", () => {
    const ctx = finalizing("### P1 - One\n");
    ctx.tasks = [task(1, "", ""), task(2, "", ""), task(3, "", "")];
    const done = { ...freshTask([], 0), state: "done" as const };
    ctx.state.tasks = {
      "1": { ...done, why: "no-change, unreviewed", notes: ["- conflict | a.ts | in Files of T3, left out of the commit of T1", "- decision | a | b"] },
      "2": { ...done, notes: ["- conflict | a.ts | in Files of T3, left out of the commit of T2"] },
      "3": done,
    };
    finish(ctx);
    assert.equal(ctx.fs.readText(PHASES), `### P1 - One (built)\n${left(2, "unreviewed | T1 - t1 | from P1", "conflict | a.ts | in Files of T3, left out of the commit of T1 | from P1")}`);
  });

  it("a held task under a state of an earlier version: the phase stays unbuilt, what is known is recorded all the same, no test entry", () => {
    const ctx = finalizing("### P1 - One\n");
    ctx.state.close.partial = true;
    ctx.state.close.tests = "not run";
    ctx.tasks = [task(1, "", ""), task(2, "", "")];
    ctx.state.tasks = { "1": { ...freshTask([], 0), state: "done", why: "unreviewed" }, "2": { ...freshTask([], 0), state: "held" } };
    finish(ctx);
    assert.equal(ctx.fs.readText(PHASES), "### P1 - One\n\n- unreviewed | T1 - t1 | from P1\n");
    assert.equal(ctx.state.close.end.at(-2), "The build did not finish. To go on from its outcome, run:");
  });

  it("no phases file and a held task under a state of an earlier version: created unbuilt, named in the outcome and left out of the uncommitted files", () => {
    const ctx = finalizing();
    ctx.state.close.partial = true;
    ctx.git.dirtyPaths = ["docs/specs/run1/phases.md"];
    finish(ctx);
    assert.equal(ctx.fs.readText(PHASES), "### P1 - Outcome: Run\n");
    assert.match(ctx.fs.readText(`${SPEC_DIR}/outcome.md`) ?? "", /^# Outcome: Run\n\nPhases: docs\/specs\/run1\/phases\.md\n/);
    assert.ok(!ctx.state.close.end.some((line) => line.startsWith("Left uncommitted")));
    assert.deepEqual(ctx.git.commits.at(-1)?.paths, ["docs/specs/run1/P1", "docs/specs/run1/phases.md"]);
  });

  it("no phases file and nothing left: none is created, the outcome names none", () => {
    const ctx = finalizing();
    finish(ctx);
    assert.equal(ctx.fs.readText(PHASES), null);
    assert.equal(ctx.fs.readText(`${SPEC_DIR}/outcome.md`), OUTCOME);
  });

  const OLD = `${ROOT}/docs/specs/2026-01-01-00-00-00_a`;
  for (const [name, phases, dir, file] of [
    ["a phase directory", "### P1 - One\n\n### P2 - Two\n", SPEC_DIR, PHASES],
    ["a run directory of the old layout", "### P1 - One\n\n### P2 - Two\n", OLD, PHASES],
    ["the old layout with no phases file", undefined, OLD, `${OLD}/phases.md`],
  ] as const) {
    it(`${name}: an end run again after an interruption writes nothing new and prints the same lines`, () => {
      const ctx = finalizing(phases, dir);
      ctx.state.close.problems = [{ kind: "stopped", detail: "memory" }];
      const saved = structuredClone(ctx.state);
      finish(ctx);
      const [text, end] = [ctx.fs.readText(file), ctx.state.close.end];
      assert.match(text ?? "", /^### P1 - .* \(built\)\n/);
      const again = { ...ctx, state: saved, phases: phases === undefined ? null : PHASES };
      finish(again);
      assert.equal(again.fs.readText(file), text);
      assert.deepEqual(again.state.close.end, end);
    });
  }

  const NITS = { task: "- Nit | a.ts:1 | unclear", close: ["- final review | Nit | b.ts:2 | needless line", "- code review | not fixed, pre_existing:", "  - pre_existing | c.ts:3 | old bug", "- code review | not fixed, nit:", "  - nit | d.ts:4 | typo", "    more"] };
  const NIT_LINES = ["- Nit | a.ts:1 | unclear", "- Nit | b.ts:2 | needless line", "- pre_existing | c.ts:3 | old bug", "- Nit | d.ts:4 | typo"];

  /** A run whose reviews left findings nobody fixes. */
  function withNits() {
    const ctx = finalizing("### P1 - One\n");
    ctx.tasks = [task(1, "", "")];
    ctx.state.tasks = { "1": { ...freshTask([], 0), state: "done", notes: [NITS.task] } };
    ctx.state.close.notes = [...NITS.close];
    return ctx;
  }

  /** The lines of the phases file for these lines of END, a `pre_existing` one never among them. */
  const listed = (lines: string[]): string[] => lines.filter((line) => !line.startsWith("- pre_existing")).map((line) => `${line.slice(2)} | from P1`);

  it("only nits and pre_existing findings: END lists them, nothing is recorded and no phase is opened", () => {
    const ctx = withNits();
    finish(ctx);
    assert.equal(ctx.fs.readText(PHASES), "### P1 - One (built)\n");
    assert.deepEqual(ctx.state.close.end.slice(1, 7), ["Left unresolved: 3 Nit, 1 pre_existing.", ...NIT_LINES, "None of these opens a phase."]);
    assert.ok(!ctx.state.close.end.some((line) => line.startsWith("/viber:intent")));
  });

  it("only pre_existing findings: END lists them, nothing is recorded and no phase is opened", () => {
    const ctx = finalizing("### P1 - One\n\n### P2 - Two\n");
    ctx.state.close.notes = NITS.close.slice(1, 3);
    finish(ctx);
    assert.equal(ctx.fs.readText(PHASES), "### P1 - One (built)\n\n### P2 - Two\n");
    assert.deepEqual(ctx.state.close.end.slice(1, 4), ["Left unresolved: 1 pre_existing.", NIT_LINES[2], "None of these opens a phase."]);
  });

  it("a fix phase with only nits and a Minor finding: END lists them, nothing is recorded and no further phase opened", () => {
    const phases = "### P1 - One (built)\n\n### P2 - Fix what the builds left unresolved\n\n- stopped | qa | from P1\n";
    const ctx = finalizing(phases, `${ROOT}/docs/specs/run1/P2`);
    ctx.tasks = [task(1, "", "")];
    ctx.state.tasks = { "1": { ...freshTask([], 0), state: "done", notes: [NITS.task] } };
    ctx.state.close.notes = [...NITS.close];
    ctx.state.minor = ["- Minor | e.ts:5 | Docs | untrue | fix"];
    finish(ctx);
    assert.equal(ctx.fs.readText(PHASES), phases.replace("unresolved\n", "unresolved (built)\n"));
    assert.deepEqual(ctx.state.close.end.slice(1, 8), ["Left unresolved: 1 Minor, 3 Nit, 1 pre_existing.", "- Minor | e.ts:5 | Docs | untrue | fix", ...NIT_LINES, "None of these opens a phase."]);
    assert.ok(!ctx.state.close.end.some((line) => line.startsWith("/viber:intent")));
  });

  it("a fix phase with a stopped step beside its nits: the stop alone opens a further phase", () => {
    const phases = "### P1 - One (built)\n\n### P2 - Fix what the builds left unresolved\n\n- stopped | qa | from P1\n";
    const ctx = finalizing(phases, `${ROOT}/docs/specs/run1/P2`);
    ctx.state.close.notes = [...NITS.close];
    ctx.state.close.problems = [{ kind: "stopped", detail: "qa" }];
    finish(ctx);
    assert.equal(ctx.fs.readText(PHASES), `${phases.replace("unresolved\n", "unresolved (built)\n")}${left(3, "stopped | qa | from P2")}`);
    assert.ok(ctx.state.close.end.includes(recorded("P3 - Fix what the builds left unresolved")));
  });

  it("a phase waiting: the list lands at its start, after the one an earlier build left, and END names the phase", () => {
    const ctx = withNits();
    ctx.fs.writeText(PHASES, "### P1 - One\n\n### P2 - Two\n\n- stopped | qa | from P0\n\n- b\n\n### P3 - Three\n");
    ctx.state.close.problems = [{ kind: "Minor", detail: "e.ts:5 | Docs | untrue | fix" }];
    finish(ctx);
    const lines = ["- Minor | e.ts:5 | Docs | untrue | fix", ...NIT_LINES];
    assert.equal(ctx.fs.readText(PHASES), `### P1 - One (built)\n\n### P2 - Two\n\n- stopped | qa | from P0\n${listed(lines).map((line) => `- ${line}\n`).join("")}\n- b\n\n### P3 - Three\n`);
    assert.deepEqual(ctx.state.close.end.slice(1), [
      "Left unresolved: 1 Minor, 3 Nit, 1 pre_existing.",
      ...lines,
      recorded("P2 - Two"),
      "Not recorded there, so no plan fixes them: 1 pre_existing.",
      "Outcome: docs/specs/run1/P1/outcome.md",
      "Phase P1/P3 is built. Left to build: P2/P3 - Two. Run:",
      "/viber:intent docs/specs/run1/P1/outcome.md",
    ]);
  });

  it("beside a Minor finding left the nits join the phase added, which END names", () => {
    const ctx = withNits();
    ctx.state.close.problems = [{ kind: "Minor", detail: "e.ts:5 | Docs | untrue | fix" }];
    finish(ctx);
    const lines = ["- Minor | e.ts:5 | Docs | untrue | fix", ...NIT_LINES];
    assert.equal(ctx.fs.readText(PHASES), `### P1 - One (built)\n${left(2, ...listed(lines))}`);
    assert.deepEqual(ctx.state.close.end.slice(1), [
      "Left unresolved: 1 Minor, 3 Nit, 1 pre_existing.",
      ...lines,
      RECORDED,
      "Not recorded there, so no plan fixes them: 1 pre_existing.",
      "Outcome: docs/specs/run1/P1/outcome.md",
      LEFT_LINE,
      "/viber:intent docs/specs/run1/P1/outcome.md",
    ]);
  });

  it("a held task under a state of an earlier version: the Minor findings no fix coder got are recorded", () => {
    const ctx = finalizing("### P1 - One\n");
    ctx.state.close.partial = true;
    ctx.state.minor = ["- Minor | e.ts:5 | Docs | untrue | fix"];
    finish(ctx);
    assert.equal(ctx.fs.readText(PHASES), "### P1 - One\n\n- Minor | e.ts:5 | Docs | untrue | fix | from P1\n");
  });

  it("a step the user stopped that runs again after a resume leaves no entry", () => {
    const ctx = fakeCtx({ fs: fakeFs({ [`${ROOT}/.claude/viber.yml`]: "build:\n  qa: true\n" }), step: "writers" });
    ctx.state.close.problems = [{ kind: "stopped", detail: "qa" }, { kind: "stopped", detail: "final review" }];
    closeStep(ctx);
    assert.deepEqual(ctx.state.close.problems, [{ kind: "stopped", detail: "final review" }]);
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
    // Changed on purpose: the phases live in the phases file of the change; "" is a change never split.
    const files: Record<string, string> = { [`${SPEC_DIR}/outcome.md`]: OUTCOME };
    if (yaml !== null) files[`${ROOT}/.claude/viber.yml`] = yaml;
    const git = fakeGit(dirty);
    git.branchName = branch;
    const fs = fakeFs(files);
    const ctx = fakeCtx({ fs, git, before, record: record === undefined ? undefined : "s1", entries: record, step: "finalize", ...(phases === "" ? {} : { phases }) });
    ctx.issue = issue;
    ctx.state.close.open = ["finalize.1"];
    ctx.state.close.tests = tests;
    ctx.state.close.partial = partial;
    ctx.state.close.notes = notes;
    if (judged !== undefined) ctx.state.close.judged = judged;
    closeEvent(ctx, "finalize.1", "DONE", "");
    return { end: ctx.state.close.end, gh: ctx.gh, outcome: () => fs.readText(PHASES) ?? "" };
  };

  it("a run closed in full on a branch of a type: the two lines last, after the Outcome line, the bare command with no issue", () => {
    const { end } = ending();
    assert.deepEqual(end.slice(-3), ["Outcome: docs/specs/run1/P1/outcome.md", SENTENCE("feature/12-thing"), "/viber:pr-create"]);
  });

  // Changed on purpose: tests STOPPED is recorded in a phase added for it, so it ends on the intent command instead of the hint.
  for (const tests of ["PASS", "SKIP"]) {
    it(`tests ${tests}: the hint`, () => {
      assert.equal(ending({ tests }).end.at(-1), "/viber:pr-create");
    });
  }

  // Changed on purpose: only a problem recorded in a phase holds the hint back; old failures and tests not started do not.
  it("tests STOPPED: no hint, the added phase left", () => {
    const { end } = ending({ tests: "STOPPED" });
    assert.ok(!end.some((line) => line.includes("pr-create")));
    assert.deepEqual(end.slice(-2), [LEFT_LINE, "/viber:intent docs/specs/run1/P1/outcome.md"]);
  });

  it("a failure judged old: the hint", () => {
    assert.equal(ending({ judged: ["A | old | base"] }).end.at(-1), "/viber:pr-create");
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
    // Changed on purpose: the run of P1 has no phase left after it; one left unbuilt is always named.
    const { end } = ending({ phases: "### P1 - One\n\n### P2 - Two (built)\n" });
    assert.deepEqual(end.slice(-3), ["Outcome: docs/specs/run1/P1/outcome.md", SENTENCE("feature/12-thing"), "/viber:pr-create"]);
  });

  for (const [label, opts] of [
    ["a held or skipped task under a state of an earlier version", { partial: true, tests: "not run" }],
    ["tests FAIL", { tests: "FAIL" }],
    ["tests UNKNOWN", { tests: "UNKNOWN" }],
  ] as Array<[string, Opts]>) {
    it(`${label}: no hint, the intent command last`, () => {
      const { end } = ending(opts);
      assert.ok(!end.some((line) => line.includes("pr-create")));
      assert.equal(end.at(-1), "/viber:intent docs/specs/run1/P1/outcome.md");
    });
  }

  it("a phase left: no hint, the intent command last", () => {
    const { end } = ending({ phases: "### P1 - One\n\n### P2 - Two\n" });
    assert.ok(!end.some((line) => line.includes("pr-create")));
    // Changed on purpose: the phase line counts the phases (P<n>/P<t>).
    assert.deepEqual(end.slice(-2), ["Phase P1/P2 is built. Left to build: P2/P2 - Two. Run:", "/viber:intent docs/specs/run1/P1/outcome.md"]);
  });

  it("no branching group, a detached HEAD, a branch of no type: no line of the hint", () => {
    for (const opts of [{ yaml: null }, { yaml: "build:\n  qa: true\n" }, { branch: null }, { branch: "main" }, { branch: "chore/x" }]) {
      const { end } = ending(opts);
      assert.deepEqual(end, ["Tasks: 0. With problems: 0.", "Outcome: docs/specs/run1/P1/outcome.md"]);
    }
  });

  it("the longest prefix wins and a type lacking a key is skipped", () => {
    const yaml = "branching:\n  types:\n    a:\n      base: main\n      name: feat/{slug}\n      target: main\n    b:\n      base: main\n      name: feat/x/{slug}\n";
    assert.equal(ending({ yaml, branch: "feat/x/y" }).end.at(-2), SENTENCE("feat/x/y"));
    assert.equal(ending({ yaml, branch: "feat/y" }).end.at(-2), SENTENCE("feat/y"));
    assert.equal(ending({ yaml: "branching:\n  types:\n    b:\n      base: main\n      name: feat/x/{slug}\n", branch: "feat/x/y" }).end.length, 2);
  });

  it("R16: a file no agent of the run wrote, left uncommitted: the phase is built and the hint still ends END, after the line of R15.3, and no gh call is made", () => {
    const phases = "### P1 - One\n";
    const { end, gh, outcome } = ending({ dirty: ["src/a.ts"], phases });
    // Changed on purpose: R15.3, a path nothing attributes is named in its own line, not in `Left uncommitted: <paths>`.
    assert.deepEqual(end.slice(-4), ["Left uncommitted, written by no agent of this run: src/a.ts", "Outcome: docs/specs/run1/P1/outcome.md", SENTENCE("feature/12-thing"), "/viber:pr-create"]);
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
  // Changed on purpose: a phases file is read whole, no `## Phases` section apart.
  it("counts the phase headings of a phases file, built or not, none in a code block", () => {
    const text = ["Shared", "### P1 - One (built)", "```", "### P9 - Fenced", "```", "### P2 - Two"].join("\n");
    assert.equal(phaseCount(text), 2);
    assert.equal(phaseCount("## Notes\n"), 0);
  });
});

describe("entering the close", () => {
  // Changed on purpose: R12, only a path of the run (R10) is committed before the final review; the record holds src/stray.ts here.
  it("R12: commits a dirty path of the run, none of before, of the run directory or of .temp/", () => {
    const ctx = fakeCtx({ git: fakeGit(["src/stray.ts", "mine.ts", "docs/specs/run1/P1/work/notes/T1.md", ".temp/x"]), before: ["mine.ts"], record: "s1", entries: ["src/stray.ts", "mine.ts", ".temp/x"] });
    closeStep(ctx);
    assert.deepEqual(ctx.git.commits, [{ message: "chore(viber): files the tasks left", paths: ["src/stray.ts", ...RUN_FILES] }]);
  });

  it("R12: a dirty path nothing attributes stays in the tree, and with no path of the run no commit is made", () => {
    const ctx = fakeCtx({ git: fakeGit(["src/parallel.ts", "docs/specs/run1/P1/work/notes/T1.md"]) });
    closeStep(ctx);
    assert.deepEqual(ctx.git.commits, []);
  });

  it("R12: the list kept in close.left still holds every file that differs from HEAD, whoever wrote it", () => {
    const ctx = fakeCtx({ git: fakeGit(["src/parallel.ts", "mine.ts", "docs/specs/run1/P1/outcome.md"]), before: ["mine.ts"], step: "final-fix" });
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

  it("the code review stopped by the user: nothing of its file is read, the stop is left, the tests entered", () => {
    const { ctx } = reviewing({ [`${WORK}/review/code-review.md`]: "- important | lib/x.ts:1 | half\n" });
    ctx.state.close.open = ["code-review.1"];
    closeEvent(ctx, "code-review.1", "STOPPED", "");
    assert.deepEqual(ctx.state.close.notes, ["- code-review | stopped by the user"]);
    assert.deepEqual(ctx.state.close.problems, [{ kind: "stopped", detail: "code-review" }]);
    assert.equal(ctx.state.close.step, "tests");
  });

  it("a word other than PASS and STOPPED with no report still notes no report", () => {
    const { ctx } = reviewing({});
    closeEvent(ctx, "final-review.1", "DONE", "");
    assert.deepEqual(ctx.state.close.notes, ["- final review | returned no report"]);
    assert.deepEqual(ctx.state.close.problems, [{ kind: "unreviewed", detail: "final review" }]);
    assert.equal(ctx.state.close.step, "tests");
  });

  it("its Critical findings are kept beside those of the tasks", () => {
    const { ctx } = reviewing({ [`${WORK}/review/final.md`]: `${REVIEW}\n` });
    ctx.state.findings = [{ review: "T1", text: "- Critical | x | y | z | w" }];
    closeEvent(ctx, "final-review.1", "FAIL", "");
    assert.deepEqual(ctx.state.findings.map((each) => each.review), ["T1", "final"]);
  });
});

describe("final review and code review together", () => {
  const FINAL = `${WORK}/review/final.md`;
  const CODE = `${WORK}/review/code-review.md`;
  const FIX = `${WORK}/fix/final-review.md`;
  const CRITICAL = "- Critical | x | Bug | z | w";
  const IMPORTANT = "- important | src/a.ts:3 | broken loop\n  the quoted line";
  const OLD = "- pre_existing | src/b.ts:7 | old leak";
  const NIT = "- nit | src/c.ts:1 | a name";
  const NIT_NOTE = ["- code review | not fixed, nit:", `  ${NIT}`];
  // Changed on purpose: only `important` findings of the code review are fixed, a `pre_existing` one is noted as a nit is.
  const KEPT_NOTE = ["- code review | not fixed, pre_existing:", `  ${OLD}`, ...NIT_NOTE];
  const CODE_REPORT = `${[IMPORTANT, OLD, NIT].join("\n")}\n`;

  /** The step entered with a change; its two reviews then return in the given order, each writing its file first. */
  function run(returns: Array<[review: "final-review" | "code-review", word: string, value?: string]>, files: Record<string, string> = {}) {
    const git = fakeGit();
    git.changesText = "M\tlib/x.ts";
    const ctx = fakeCtx({ fs: fakeFs({ [FINAL]: "- Critical | stale | Bug | s | t\n", [CODE]: "- important | stale | s\n" }), git });
    closeStep(ctx);
    const sent = ctx.out.splice(0);
    for (const [path, text] of Object.entries(files)) ctx.fs.writeText(path, text);
    const steps = returns.map(([review, word, value = ""]) => {
      closeEvent(ctx, sent.find((block) => block.id.startsWith(`${review}.`))?.id ?? "", word, value);
      return ctx.state.close.step;
    });
    return { ctx, sent, steps, agents: ctx.out.map((block) => block.agent) };
  }

  it("one entry starts both, the code review at level high over the diff since base, told of neither the spec nor the mockup", () => {
    const { sent } = run([]);
    assert.deepEqual(sent.map((block) => [block.kind, block.agent]), [[undefined, "viber:final-reviewer"], ["skill", "code-review"]]);
    assert.equal(sent[1].lines.length, 1);
    const [line] = sent[1].lines;
    assert.match(line, /^high --include-pre-existing --include-nits review .*git diff base000 HEAD /);
    assert.ok(line.includes(CODE) && line.includes("`- <severity> | <path>:<line> | <problem>`"));
    // The run directory holds the spec and the mockup, committed since base.
    assert.match(line, /leaving out docs\/specs\/run1\/P1\//);
    assert.doesNotMatch(line, /spec\.md|prototype\.html|mockup/);
  });

  it("the mockup of the change, committed beside the run directory, is left out of the review", () => {
    const git = fakeGit();
    git.changesText = "M\tsrc/a.ts\n";
    const ctx = fakeCtx({ fs: fakeFs({ [`${ROOT}/docs/specs/run1/prototype.html`]: "<p>" }), git });
    closeStep(ctx);
    assert.match(ctx.out.find((block) => block.agent === "code-review")?.lines[0] ?? "", /leaving out docs\/specs\/run1\/P1\/ and docs\/specs\/run1\/prototype\.html,/);
  });

  /** The body of the final reviewer's block after a run of these done tasks. */
  function briefOf(runs: Array<{ proven?: boolean; why?: string }>): string[] {
    const git = fakeGit();
    git.changesText = "M\tlib/x.ts";
    const ctx = fakeCtx({ git });
    ctx.tasks = runs.map((_, i) => task(i + 1, "true", "none"));
    ctx.state.tasks = Object.fromEntries(runs.map((run, i) => [String(i + 1), { ...freshTask([], 0), state: "done" as const, ...run }]));
    closeStep(ctx);
    return ctx.out.find((block) => block.agent === "viber:final-reviewer")?.lines ?? [];
  }

  it("the final reviewer is told the tasks skipped by the proof, not a reviewed, unreviewed or no-runtime one", () => {
    const lines = briefOf([{ proven: true }, {}, { why: "unreviewed" }, { proven: true }]);
    assert.deepEqual(lines.filter((line) => line.startsWith("proven:")), ["proven: T1, T4"]);
  });

  it("the final reviewer gets the notes pairing clauses with tests only beside a task skipped by the proof", () => {
    const notes = (runs: Parameters<typeof briefOf>[0]) => briefOf(runs).filter((line) => line.startsWith("notes:"));
    assert.deepEqual(notes([{ proven: true }, {}]), [`notes: ${WORK}/notes`]);
    assert.deepEqual(notes([{}]), []);
  });

  it("no task skipped by the proof: the final reviewer gets no such line", () => {
    const lines = briefOf([{}, { why: "unreviewed" }]);
    assert.ok(lines.some((line) => line.startsWith("report: ")));
    assert.ok(!lines.some((line) => line.startsWith("proven:")));
  });

  const BOTH = { [FINAL]: `${CRITICAL}\n`, [CODE]: CODE_REPORT };
  for (const order of [["final-review", "code-review"], ["code-review", "final-review"]] as const) {
    const word = (review: "final-review" | "code-review", final: string): ["final-review" | "code-review", string, string] => (review === "final-review" ? [review, final, ""] : [review, "FOUND", "3 1"]);

    it(`${order.join(" then ")}: the first return waits, the second sends one coder with the Critical and important findings`, () => {
      const { ctx, steps, agents } = run(order.map((review) => word(review, "FAIL")), BOTH);
      assert.deepEqual(steps, ["final-review", "final-fix"]);
      assert.deepEqual(agents, ["viber:task-coder"]);
      assert.equal(ctx.fs.readText(FIX), `${[CRITICAL, IMPORTANT].join("\n")}\n`);
      closeEvent(ctx, ctx.out[0].id, "DONE", "");
      assert.equal(ctx.state.close.step, "tests");
    });

    it(`${order.join(" then ")}, the final reviewer stopped: its report is ignored, the code review's findings are fixed`, () => {
      const { ctx, steps } = run(order.map((review) => word(review, "STOPPED")), BOTH);
      assert.deepEqual(steps, ["final-review", "final-fix"]);
      const stopped = "- final review | stopped by the user";
      assert.deepEqual(ctx.state.close.notes, order[0] === "final-review" ? [stopped, ...KEPT_NOTE] : [...KEPT_NOTE, stopped]);
      assert.equal(ctx.fs.readText(FIX), `${IMPORTANT}\n`);
    });
  }

  it("the fix coder of the close is handed the mockup of the change and, with a task carrying UI, the UI rules", () => {
    const look = (drawn: boolean): string[] => {
      const git = fakeGit();
      git.changesText = "M\tlib/x.ts";
      const ctx = fakeCtx({ fs: fakeFs(drawn ? { [`${ROOT}/docs/specs/run1/prototype.html`]: "<p>" } : {}), git });
      ctx.tasks = [task(1, "true", "none")];
      if (drawn) ctx.tasks[0].fields.set("UI", { value: "yes", line: 0 });
      ctx.state.tasks = { "1": { ...freshTask([], 0), state: "done" as const } };
      closeStep(ctx);
      const sent = ctx.out.splice(0);
      for (const [path, text] of Object.entries(BOTH)) ctx.fs.writeText(path, text);
      closeEvent(ctx, sent.find((block) => block.id.startsWith("final-review."))?.id ?? "", "FAIL", "");
      closeEvent(ctx, sent.find((block) => block.id.startsWith("code-review."))?.id ?? "", "FOUND", "3 1");
      return ctx.out[0].lines.filter((line) => /^(mockup|ui):/.test(line));
    };
    assert.deepEqual(look(true), ["mockup: docs/specs/run1/prototype.html", "ui: yes"]);
    assert.deepEqual(look(false), []);
  });

  it("a final reviewer with no report is noted, not sent again, and the code review's findings are fixed", () => {
    const { ctx, agents } = run([["final-review", "FAIL"], ["code-review", "FOUND", "3 1"]], { [CODE]: CODE_REPORT });
    assert.deepEqual(ctx.state.close.notes, ["- final review | returned no report", ...KEPT_NOTE]);
    assert.deepEqual(agents, ["viber:task-coder"]);
    assert.equal(ctx.fs.readText(FIX), `${IMPORTANT}\n`);
  });

  for (const [label, word, value] of [["giving no numbers", "FOUND", ""], ["naming findings its file does not hold", "FOUND", "2 1"]] as const) {
    it(`a code review ${label} is noted, not started again, and the final reviewer's findings are fixed`, () => {
      const { ctx, agents } = run([["code-review", word, value], ["final-review", "FAIL"]], { [FINAL]: `${CRITICAL}\n` });
      assert.deepEqual(ctx.state.close.notes, ["- code review | returned no result"]);
      assert.ok(ctx.state.close.problems?.some(({ kind, detail }) => kind === "unreviewed" && detail === "code-review"));
      assert.deepEqual(agents, ["viber:task-coder"]);
      assert.equal(ctx.fs.readText(FIX), `${CRITICAL}\n`);
    });
  }

  for (const [label, value, files, notes] of [["no finding at all, no note", "0 0", { [FINAL]: "" }, []], ["only a nit, noted as not fixed", "1 0", { [FINAL]: "", [CODE]: `${NIT}\n` }, NIT_NOTE]] as const) {
    it(`${label}: on to the tests with no fix coder`, () => {
      const { ctx, steps, agents } = run([["final-review", "PASS"], ["code-review", "FOUND", value]], { ...files });
      assert.deepEqual(steps, ["final-review", "tests"]);
      assert.deepEqual(agents, ["viber:final-tester"]);
      assert.deepEqual(ctx.state.close.notes, notes);
    });
  }

  for (const [word, result] of [["DONE", "fixed, not reviewed again"], ["STOPPED", "not fixed, stopped by the user"], ["BLOCKED", "not fixed, the coder returned BLOCKED"]]) {
    it(`the fix coder returns ${word}: the findings of each review stand under its own line as ${result}, the pre_existing and the nit as not fixed`, () => {
      const { ctx } = run([["final-review", "FAIL"], ["code-review", "FOUND", "3 1"]], BOTH);
      closeEvent(ctx, ctx.out[0].id, word, "");
      assert.deepEqual(ctx.state.close.notes, [
        ...KEPT_NOTE,
        `- final review | ${result}:`,
        `  ${CRITICAL}`,
        `- code review | ${result}:`,
        "  - important | src/a.ts:3 | broken loop",
        "    the quoted line",
      ]);
      const problems = [{ kind: "Critical", detail: "x | Bug | z | w" }, { kind: "important", detail: "src/a.ts:3 | broken loop\n  the quoted line" }];
      assert.deepEqual(ctx.state.close.problems ?? [], word === "DONE" ? [] : problems);
    });
  }

  it("a finding the fix coder disputes is noted as not fixed with the proof, and leaves the kept findings", () => {
    const { ctx } = run([["final-review", "FAIL"], ["code-review", "FOUND", "3 1"]], BOTH);
    ctx.fs.writeText(`${WORK}/notes/final-fix.md`, "- DISPUTE | `src/a.ts:3` | the loop ends at 5\n");
    closeEvent(ctx, ctx.out[0].id, "DONE", "");
    assert.deepEqual(ctx.state.close.notes, [
      ...KEPT_NOTE,
      "- final review | fixed, not reviewed again:",
      `  ${CRITICAL}`,
      "- code review | not fixed, disputed by the coder:",
      "  - important | src/a.ts:3 | broken loop",
      "    the quoted line",
      "- dispute | `src/a.ts:3` | the loop ends at 5",
    ]);
    assert.deepEqual(ctx.state.findings?.map(({ text }) => text), [CRITICAL, OLD]);
    assert.equal(ctx.state.close.problems, undefined);
  });

  it("a finding the fix coder reports unfixed is noted with the reason and left for the next phase, a dispute of the same place or not", () => {
    const { ctx } = run([["final-review", "FAIL"], ["code-review", "FOUND", "3 1"]], BOTH);
    ctx.fs.writeText(`${WORK}/notes/final-fix.md`, "- UNFIXED | `src/a.ts:3` | needs a new API\nDISPUTE | src/a.ts:3 | the loop ends at 5\n");
    closeEvent(ctx, ctx.out[0].id, "DONE", "");
    assert.deepEqual(ctx.state.close.notes.slice(KEPT_NOTE.length), [
      "- final review | fixed, not reviewed again:",
      `  ${CRITICAL}`,
      "- code review | not fixed, left by the coder:",
      "  - important | src/a.ts:3 | broken loop",
      "    the quoted line",
      "- unfixed | `src/a.ts:3` | needs a new API",
      "- dispute | src/a.ts:3 | the loop ends at 5",
    ]);
    assert.deepEqual(ctx.state.close.problems, [{ kind: "important", detail: "src/a.ts:3 | broken loop\n  the quoted line" }]);
    assert.deepEqual(ctx.state.findings?.map(({ text }) => text), [CRITICAL, IMPORTANT, OLD]);
  });

  it("findings off the format are noted, with the numbers that do not match", () => {
    const { ctx } = run([["code-review", "FOUND", "2 2"]], { [CODE]: `${OLD}\n- **important** | src/a.ts:4 | lost\n` });
    assert.deepEqual(ctx.state.close.notes, [
      "- code review | not fixed, pre_existing:",
      `  ${OLD}`,
      "- code review | returned 2 findings, 2 important; its file holds 1 readable, 0 important",
      "- code review | malformed | **important** | src/a.ts:4 | lost",
    ]);
  });

  it("findings but no important one told and none readable: noted", () => {
    const { ctx } = run([["code-review", "FOUND", "5 0"]], { [CODE]: "" });
    assert.deepEqual(ctx.state.close.notes, ["- code review | returned 5 findings, 0 important; its file holds 0 readable, 0 important"]);
  });

  it("Minor findings of the task reviews and the final reviewer alone send the fix coder; unfixed they stay out of the kept findings and go to the next phase", () => {
    const [ofTask, ofFinal] = ["- Minor | src/a.ts:1 | Docs | says 200 | say 256", "- Minor | src/b.ts:2 | Docs | lists 3 codes | add the fourth"];
    const { ctx, sent } = run([]);
    ctx.state.minor = [ofTask];
    ctx.fs.writeText(FINAL, `${ofFinal}\n`);
    ctx.fs.writeText(CODE, "");
    closeEvent(ctx, sent[0].id, "PASS", "");
    closeEvent(ctx, sent[1].id, "FOUND", "0 0");
    assert.equal(ctx.state.close.step, "final-fix");
    assert.equal(ctx.fs.readText(FIX), `${ofFinal}\n${ofTask}\n`);
    closeEvent(ctx, ctx.out[0].id, "BLOCKED", "");
    assert.deepEqual(ctx.state.close.notes, ["- final review | not fixed, the coder returned BLOCKED:", `  ${ofFinal}`, `  ${ofTask}`]);
    assert.equal(ctx.state.minor, undefined);
    assert.equal(ctx.state.findings, undefined);
    assert.deepEqual(ctx.state.close.problems, [{ kind: "Minor", detail: "src/b.ts:2 | Docs | lists 3 codes | add the fourth" }, { kind: "Minor", detail: "src/a.ts:1 | Docs | says 200 | say 256" }]);
  });

  it("the kept findings hold those of the code review but nit beside the Critical ones", () => {
    const { ctx } = run([["final-review", "FAIL"], ["code-review", "FOUND", "3 1"]], BOTH);
    assert.deepEqual(ctx.state.findings?.map(({ text }) => text), [CRITICAL, IMPORTANT, OLD]);
  });

  const statesOf = (ctx: ReturnType<typeof fakeCtx>) => (ctx.state.candidates ?? []).map((each) => ("state" in each ? [each.kind, each.text, each.state] : [each.kind]));
  const FINAL_NIT = "- Nit | src/d.ts:1 | a needless line";

  it("each finding of both reviews is a log candidate, open until the repair", () => {
    const { ctx } = run([["final-review", "FAIL"], ["code-review", "FOUND", "3 1"]], { [FINAL]: `${CRITICAL}\n${FINAL_NIT}\n`, [CODE]: CODE_REPORT });
    assert.deepEqual(statesOf(ctx), [["critical", CRITICAL, "open"], ["nit", FINAL_NIT, "open"], ["critical", IMPORTANT, "open"], ["pre-existing", OLD, "open"], ["nit", NIT, "open"]]);
  });

  it("the repair leaves each log candidate it was handed fixed, open or refuted as its coder says, a Minor of a task too", () => {
    const [left, minor] = ["- Critical | y | Bug | z | w", "- Minor | src/a.ts:1 | Docs | says 200 | say 256"];
    const { ctx, sent } = run([]);
    ctx.state.minor = [minor];
    ctx.state.candidates = [{ kind: "minor", review: "T1", text: minor, state: "open" }];
    ctx.fs.writeText(FINAL, `${CRITICAL}\n${left}\n`);
    ctx.fs.writeText(CODE, CODE_REPORT);
    closeEvent(ctx, sent[0].id, "FAIL", "");
    closeEvent(ctx, sent[1].id, "FOUND", "3 1");
    ctx.fs.writeText(`${WORK}/notes/final-fix.md`, "DISPUTE | src/a.ts:3 | the loop ends at 5\nUNFIXED | y | needs a new API\n");
    closeEvent(ctx, ctx.out[0].id, "DONE", "");
    assert.deepEqual(statesOf(ctx).map((each) => each[2]), ["fixed", "fixed", "open", "refuted", "open", "open"]);
  });

  for (const word of ["STOPPED", "BLOCKED"])
    it(`the repair returning ${word} leaves every log candidate open, its notes disputing one or not`, () => {
      const { ctx } = run([["final-review", "FAIL"], ["code-review", "FOUND", "3 1"]], BOTH);
      ctx.fs.writeText(`${WORK}/notes/final-fix.md`, "DISPUTE | src/a.ts:3 | the loop ends at 5\n");
      closeEvent(ctx, ctx.out[0].id, word, "");
      assert.deepEqual(statesOf(ctx).map((each) => each[2]), ["open", "open", "open", "open"]);
    });

  for (const state of ["held", "skipped"] as const) {
    // Changed on purpose: no finalizer either, the run is interrupted.
    it(`a ${state} task: no step of the close starts`, () => {
      const git = fakeGit();
      git.changesText = "M\tlib/x.ts";
      const ctx = fakeCtx({ git });
      ctx.tasks = [task(1, "true", "none")];
      ctx.state.tasks = { "1": { ...freshTask([], 0), state } };
      closeStep(ctx);
      assert.deepEqual([ctx.out, ctx.state.close.step], [[], "tasks"]);
    });
  }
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
  const kept = `${ROOT}/.temp/viber/run1-P1/record.json`;
  const record = `${ROOT}/.temp/viber/records/s1`;
  const line = (path: string): string => `${ROOT}/${path}\n`;
  const RUN = ["docs/specs/run1/P1/work/plan.md", "docs/specs/run1/P1/outcome.md", "docs/specs/run1/P1/work/state.json", "docs/specs/run1/P1/work/tasks"];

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

  for (const [step, message] of [["final-fix", "fix(viber): final review"], ["test-fix", "fix(viber): post-test repair"], ["extensions", "chore(viber): extension docs"]] as const) {
    it(`${step}: a reported file of before is noted and left, one a task committed is taken`, () => {
      const fs = fakeFs({ [`${ROOT}/src/a.ts`]: "x", [`${ROOT}/src/mine.ts`]: "x", [`${ROOT}/src/done.ts`]: "x" });
      const git = fakeGit(["src/a.ts", "src/mine.ts", "src/done.ts"]);
      git.changesText = "M\tlib/x.ts";
      const ctx = fakeCtx({ fs, git, step, before: ["src/mine.ts", "src/done.ts"] });
      const committed = task(1, "", "");
      committed.fields.set("Files", { value: "src/done.ts", line: 0 });
      ctx.tasks = [committed];
      ctx.state.tasks = { "1": { ...freshTask([], 1), state: "done", sha: "abc1234" } };
      const id = step === "extensions" ? "ext.docs.1" : `${step}.1`;
      ctx.state.close.open = [id];
      closeEvent(ctx, id, step === "extensions" ? "WRITTEN" : "DONE", "src/a.ts, src/mine.ts, src/done.ts");
      const commit = git.commits.find((each) => each.message === message);
      assert.deepEqual(commit?.paths.filter((path) => path.startsWith("src/")), ["src/a.ts", "src/done.ts"]);
      assert.ok(ctx.state.close.notes.some((line) => line.endsWith("| not committed, the user's file before the run | src/mine.ts")));
    });
  }

  for (const step of ["final-fix", "test-fix", "extensions"] as const) {
    it(`${step}: a reported project document is noted and left`, () => {
      const git = fakeGit(["src/a.ts", "PROJECT.PRODUCT.md"]);
      git.changesText = "M\tlib/x.ts";
      const ctx = fakeCtx({ fs: fakeFs({ [`${ROOT}/src/a.ts`]: "x", [`${ROOT}/PROJECT.PRODUCT.md`]: "x" }), git, step });
      const id = step === "extensions" ? "ext.docs.1" : `${step}.1`;
      ctx.state.close.open = [id];
      closeEvent(ctx, id, step === "extensions" ? "WRITTEN" : "DONE", "src/a.ts, PROJECT.PRODUCT.md");
      const paths = git.commits.flatMap((commit) => commit.paths);
      assert.ok(paths.includes("src/a.ts") && !paths.includes("PROJECT.PRODUCT.md"));
      assert.ok(ctx.state.close.notes.some((line) => line.endsWith("| not committed, outside what this step may write | PROJECT.PRODUCT.md")));
    });
  }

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

  it("with a gate listed in viber.yml the brief names that file on a gates: line, with none it has no such line", () => {
    const ctx = fakeCtx({ step: "tests" });
    ctx.fs.writeText(`${ROOT}/.claude/viber.yml`, "build:\n  gates:\n    - npx knip\n");
    closeStep(ctx);
    assert.equal(ctx.out[0].lines.at(-1), `gates: ${ROOT}/.claude/viber.yml`);
    const empty = fakeCtx({ step: "tests" });
    empty.fs.writeText(`${ROOT}/.claude/viber.yml`, "build:\n  gates:\n");
    closeStep(empty);
    assert.ok(!empty.out[0].lines.some((line) => line.startsWith("gates:")));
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

  describe("the checks of the project", () => {
    const RUNNER_FILE = `${ROOT}/.claude/checks/run.test.mts`;
    const VIOLATION = "- Critical | lib/x.ts | Test | check no-foo in lib/x.ts: line 3 foo is banned | node --test .claude/checks/run.test.mts\n";
    const commands = (fs: ReturnType<typeof fakeFs>) => fs.readText(`${WORK}/verify-commands.md`);

    for (const { name, files, verify, expected } of [
      {
        name: "with the runner their command follows the Verify commands, also with build.checks: false",
        files: { [RUNNER_FILE]: "", [`${ROOT}/.claude/viber.yml`]: "build:\n  checks: false\n" },
        verify: "tsc --noEmit => exit 0",
        expected: "run: tsc --noEmit\nexpect: exit 0\nrun: node --test .claude/checks/run.test.mts\n",
      },
      {
        name: "a task that names the command itself does not make it run twice",
        files: { [RUNNER_FILE]: "" },
        verify: "node --test .claude/checks/run.test.mts => all pass",
        expected: "run: node --test .claude/checks/run.test.mts\nexpect: all pass\n",
      },
      {
        name: "checks without the runner add no command",
        files: { [`${ROOT}/.claude/checks/defs/no-foo.mts`]: "" },
        verify: "tsc --noEmit => exit 0",
        expected: "run: tsc --noEmit\nexpect: exit 0\n",
      },
    ]) {
      it(name, () => {
        const fs = fakeFs(files);
        const ctx = fakeCtx({ fs, step: "tests" });
        ctx.tasks = [task(1, verify, "unit")];
        closeStep(ctx);
        assert.equal(commands(fs), expected);
      });
    }

    it("a violation goes to the repair coder, the checks run again after each round, and none opens after the second", () => {
      const fs = fakeFs({ [RUNNER_FILE]: "" });
      const ctx = fakeCtx({ fs, step: "tests" });
      closeStep(ctx);
      for (const round of [1, 2]) {
        fs.writeText(`${WORK}/review/tests.md`, VIOLATION);
        closeEvent(ctx, ctx.out[ctx.out.length - 1].id, "FAIL", "");
        assert.equal(ctx.state.close.step, "test-fix");
        assert.equal(fs.readText(`${WORK}/fix/tests-${round}.md`), VIOLATION);
        fs.remove(`${WORK}/verify-commands.md`);
        closeEvent(ctx, ctx.out[ctx.out.length - 1].id, "DONE", "");
        assert.equal(commands(fs), "run: node --test .claude/checks/run.test.mts\n");
      }
      fs.writeText(`${WORK}/review/tests.md`, VIOLATION);
      closeEvent(ctx, ctx.out[ctx.out.length - 1].id, "FAIL", "");
      assert.equal(ctx.state.close.tests, "FAIL");
      assert.equal(ctx.out.filter((block) => block.agent === "viber:task-coder").length, 2);
    });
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

  it("the word UNKNOWN: tests UNKNOWN, the reason noted, no repair round, the finalizer sent", () => {
    const fs = fakeFs({ [`${WORK}/review/tests.md`]: "- Critical | x | y | z | w\n\nThe run never ended.\nTwo commands unread.\n" });
    const git = fakeGit();
    git.changesText = "M\tlib/x.ts";
    const ctx = fakeCtx({ fs, git, step: "tests" });
    ctx.state.close.open = ["tests.1"];
    closeEvent(ctx, "tests.1", "UNKNOWN", "");
    assert.equal(ctx.state.close.tests, "UNKNOWN");
    assert.equal(ctx.state.close.round, 0);
    assert.equal(ctx.state.close.step, "finalize");
    assert.deepEqual(ctx.state.close.notes, [
      "- tests | the tester could not read the result:",
      "  - Critical | x | y | z | w",
      "  The run never ended.",
      "  Two commands unread.",
    ]);
    assert.equal(fs.readText(`${WORK}/fix/tests-1.md`), null);
    assert.deepEqual(
      ctx.out.map((block) => block.agent),
      ["viber:finalizer"],
    );
  });

  it("the word STOPPED: tests STOPPED, the user's stop noted, no repair coder, the finalizer sent", () => {
    const git = fakeGit();
    git.changesText = "M\tlib/x.ts";
    const ctx = fakeCtx({ git, step: "tests" });
    ctx.state.close.open = ["tests.1"];
    closeEvent(ctx, "tests.1", "STOPPED", "");
    assert.equal(ctx.state.close.tests, "STOPPED");
    assert.equal(ctx.state.close.round, 0);
    assert.equal(ctx.state.close.step, "finalize");
    assert.deepEqual(ctx.state.close.notes, ["- tests | stopped by the user"]);
    assert.deepEqual(
      ctx.out.map((block) => block.agent),
      ["viber:finalizer"],
    );
  });

  it("a stopped repair coder: the failures noted under the user's stop, tests stay FAIL, nothing committed, the finalizer sent", () => {
    const fs = fakeFs({ [`${WORK}/fix/tests-1.md`]: "- Critical | x | y | z | w\n" });
    const git = fakeGit();
    git.changesText = "M\tlib/x.ts";
    const ctx = fakeCtx({ fs, git, step: "test-fix" });
    ctx.state.close.open = ["test-fix.2"];
    ctx.state.close.tests = "FAIL";
    ctx.state.close.round = 1;
    closeEvent(ctx, "test-fix.2", "STOPPED", "");
    assert.equal(ctx.state.close.tests, "FAIL");
    assert.equal(ctx.state.close.step, "finalize");
    assert.deepEqual(ctx.state.close.notes, ["- tests | failing, the repair coder was stopped by the user:", "  - Critical | x | y | z | w"]);
    assert.deepEqual(ctx.state.close.problems, [{ kind: "test", detail: "x | y | z | w" }]);
    assert.deepEqual(ctx.git.commits, []);
    assert.deepEqual(
      ctx.out.map((block) => block.agent),
      ["viber:finalizer"],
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

  // Changed on purpose: the tester runs only the tasks' Verify commands again, so no Missing line is read.
  it("a report's Missing lines are ignored: no field, no sentence, the tester's PASS decides", () => {
    const fs = fakeFs({ [`${WORK}/review/tests.md`]: "- Missing | unit | none named\n" });
    const git = fakeGit();
    git.changesText = "M\tlib/x.ts";
    const ctx = fakeCtx({ fs, git, step: "tests" });
    ctx.state.close.open = ["tests.1"];
    closeEvent(ctx, "tests.1", "PASS", "");
    assert.equal(ctx.state.close.tests, "PASS");
    assert.equal(ctx.state.close.step, "finalize");
    assert.ok(!("missing" in ctx.state.close));
    assert.deepEqual(ctx.state.close.notes, []);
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
      assert.equal(ctx.state.close.step, "finalize");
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
      // Changed on purpose: the phases live in the phases file of the change, which the close marks.
      const fs = fakeFs({ [`${SPEC_DIR}/outcome.md`]: "# Outcome: Run\n\n## Summary\n\nDone\n\n## Tasks\n", [`${ROOT}/.claude/viber.yml`]: yaml });
      const git = fakeGit();
      git.branchName = "feature/12-thing";
      const ctx = fakeCtx({ fs, git, step: "finalize", phases: "### P1 - One\n" });
      ctx.state.close.open = ["finalize.1"];
      ctx.state.close.tests = tests;
      if (notStarted !== undefined) ctx.state.close.notStarted = notStarted;
      closeEvent(ctx, "finalize.1", "DONE", "");
      return { end: ctx.state.close.end, outcome: fs.files.get(PHASES) ?? "" };
    };
    const said = (end: string[]) => end.filter((line) => line.startsWith("Integration tests") && line.includes("Docker is off"));

    it("END names each module or command with its reason in one line, before the Outcome line", () => {
      const { end } = ending(["tests/Api.IntegrationTests | Docker is off", "npm run it | the start command fails"]);
      assert.deepEqual(said(end), ["Integration tests did not run: tests/Api.IntegrationTests (Docker is off); npm run it (the start command fails)."]);
      assert.ok(end.indexOf(said(end)[0]) < end.indexOf("Outcome: docs/specs/run1/P1/outcome.md"));
    });

    // Changed on purpose: integration tests that did not run are left for the next phase.
    it("with PASS the phase is built and they open a phase", () => {
      const { end, outcome } = ending(["tests/Api.IntegrationTests | Docker is off"]);
      assert.equal(outcome, `### P1 - One (built)\n${left(2, "test | integration tests did not run | tests/Api.IntegrationTests | Docker is off | from P1")}`);
      assert.equal(end.at(-1), "/viber:intent docs/specs/run1/P1/outcome.md");
    });

    it("with FAIL the line is still said", () => {
      const { end } = ending(["tests/Api.IntegrationTests | Docker is off"], "FAIL");
      assert.equal(said(end).length, 1);
      assert.equal(end.at(-1), "/viber:intent docs/specs/run1/P1/outcome.md");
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

  // Changed on purpose: a state saved by v1.14 keeps its missing field, which no longer reaches END or the outcome.
  it("a state saved with missing: no line in the outcome", () => {
    const ctx = fakeCtx();
    ctx.state.close.missing = ["unit"];
    assert.ok(!renderOutcome(ctx).includes("## Notes"));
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
      const { model, effort } = ctx.out[ctx.out.length - 1];
      assert.deepEqual([model, effort], ["opus", "high"]);
      closeEvent(ctx, last(ctx), "DONE", "");
      return { ctx, fs };
    };

    it("the next run failing on judged failures only: no further round, tests PASS, the findings log begun, the failure kept", () => {
      const { ctx, fs } = repaired(JUDGED_A);
      assert.equal(ctx.state.close.step, "tests");
      fs.writeText(`${WORK}/review/tests.md`, A);
      closeEvent(ctx, last(ctx), "FAIL", "");
      assert.equal(coders(ctx), 1);
      assert.equal(ctx.state.close.round, 1);
      assert.equal(ctx.state.close.tests, "PASS");
      // Changed on purpose: the judged test is a candidate, so the findings log comes before the finalizer.
      assert.equal(ctx.state.close.step, "log");
      assert.deepEqual(ctx.state.close.judged, ["A old | old | fails the same at base"]);
    });

    it("those judged old or unstable are log candidates, a parallel one is not", () => {
      const { ctx } = repaired(`${JUDGED_A}JUDGED | B new | parallel | another session\n`);
      assert.deepEqual(ctx.state.candidates, [{ kind: "test", path: "-", text: "A old | old | fails the same at base" }]);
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
      // Changed on purpose: the judged test is a candidate, so the findings log comes before the finalizer.
      assert.equal(ctx.state.close.step, "log");
      assert.deepEqual(ctx.state.close.notes, ["- tests | failing after 2 repair rounds:", `  ${B.trim()}`]);
      assert.deepEqual(ctx.state.close.problems, [{ kind: "test", detail: "tests/b.test.ts | Test | B new: boom | node --test b" }]);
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
      // Changed on purpose: the phases live in the phases file of the change, which the close marks.
      const fs = fakeFs({ [`${SPEC_DIR}/outcome.md`]: "# Outcome: Run\n\n## Summary\n\nDone\n\n## Tasks\n", [`${ROOT}/.claude/viber.yml`]: yaml });
      const git = fakeGit();
      git.branchName = "feature/12-thing";
      const ctx = fakeCtx({ fs, git, step: "finalize", phases: "### P1 - One\n" });
      ctx.state.close.open = ["finalize.1"];
      ctx.state.close.tests = tests;
      if (judged !== undefined) ctx.state.close.judged = judged;
      closeEvent(ctx, "finalize.1", "DONE", "");
      return { end: ctx.state.close.end, outcome: fs.files.get(PHASES) ?? "" };
    };
    const JUDGED = ["A old | old | fails the same at base", "B new | unstable | passes alone"];
    const said = (end: string[]) => end.filter((line) => line.includes("A old"));

    // Changed on purpose: failures judged leave no phase, so the hint ends END.
    it("a clean run: END lists each judged failure with its kind and reason, no `The tests fail.`, the phase built, the hint last", () => {
      const { end, outcome } = ending(JUDGED);
      assert.deepEqual(said(end), ["Failures not repaired: A old (old: fails the same at base); B new (unstable: passes alone)."]);
      assert.ok(end.indexOf(said(end)[0]) < end.indexOf("Outcome: docs/specs/run1/P1/outcome.md"));
      assert.ok(!end.includes("The tests fail."));
      assert.equal(outcome, "### P1 - One (built)\n");
      assert.equal(end.at(-1), "/viber:pr-create");
    });

    it("a run with a failure left: `The tests fail.` and the intent line as today, the judged ones listed", () => {
      const { end, outcome } = ending(JUDGED, "FAIL");
      assert.ok(end.includes("The tests fail."));
      assert.equal(said(end).length, 1);
      assert.equal(end.at(-1), "/viber:intent docs/specs/run1/P1/outcome.md");
      // Changed on purpose: the phase is built all the same.
      assert.match(outcome, /^### P1 - One \(built\)$/m);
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
      // Changed on purpose: the judged test is a candidate, so the findings log comes before the finalizer.
      assert.equal(ctx.state.close.step, "log");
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

    it("every failure judged: the run is clean, the failure kept, the findings log follows, no tester, no repair round, no commit", () => {
      const { ctx, fs } = reached(A, C, B);
      const { commits, sent } = judge(ctx, fs, "DONE", "JUDGED | B new | unstable | passes alone\n");
      assert.equal(ctx.state.close.tests, "PASS");
      assert.equal(ctx.state.close.round, 2);
      assert.deepEqual(ctx.state.close.judged, ["B new | unstable | passes alone"]);
      assert.deepEqual(ctx.state.candidates, [{ kind: "test", path: "-", text: "B new | unstable | passes alone" }]);
      // Changed on purpose: the judged test is a candidate, so the findings log comes before the finalizer.
      assert.equal(ctx.state.close.step, "log");
      assert.deepEqual(sent.map((block) => block.agent), ["viber:memory-writer"]);
      assert.equal(commits, 0);
    });

    it("a failure it does not judge: tests FAIL, the failure named in the notes, the finalizer follows", () => {
      const { ctx, fs } = reached(A, C, B);
      judge(ctx, fs, "DONE", "");
      assert.equal(ctx.state.close.tests, "FAIL");
      assert.equal(ctx.state.close.step, "finalize");
      assert.ok(ctx.state.close.notes.includes(`  ${B.trim()}`));
    });

    it("a return other than DONE: tests FAIL, what it would have judged ignored, the failure named", () => {
      const { ctx, fs } = reached(A, C, B);
      const { commits } = judge(ctx, fs, "BLOCKED", "JUDGED | B new | unstable | passes alone\n");
      assert.equal(ctx.state.close.tests, "FAIL");
      assert.ok(!("judged" in ctx.state.close));
      assert.deepEqual(ctx.state.close.problems, [{ kind: "test", detail: "tests/b.test.ts | Test | B new: boom | node --test b" }]);
      assert.equal(ctx.state.close.step, "finalize");
      assert.ok(ctx.state.close.notes.includes(`  ${B.trim()}`));
      assert.equal(commits, 0);
    });

    it("another unjudged failure left beside the judged one: tests FAIL, only that one named", () => {
      const { ctx, fs } = reached(A, A, `${A}${B}`);
      judge(ctx, fs, "DONE", "JUDGED | B new | unstable | passes alone\n");
      assert.equal(ctx.state.close.tests, "FAIL");
      assert.ok(ctx.state.close.notes.includes(`  ${A.trim()}`));
      assert.ok(!ctx.state.close.notes.includes(`  ${B.trim()}`));
      assert.deepEqual(ctx.state.close.problems, [{ kind: "test", detail: "tests/a.test.ts | Test | A old: boom | node --test a" }]);
    });

    it("every failure reported by an earlier run: the coder is not sent, the run closes by the failures left", () => {
      const { ctx } = reached(A, A, A);
      assert.equal(coders(ctx), 2);
      assert.equal(ctx.state.close.tests, "FAIL");
      assert.equal(ctx.state.close.step, "finalize");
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
      assert.equal(ctx.state.close.step, "finalize");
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

// Changed on purpose: the missing commands are gone of the three lists.
describe("the END sentences of the final test run's lists", () => {
  it("are worded word for word, in this order, from the two lists", () => {
    assert.deepEqual(
      resultSentences({
        notStarted: ["tests/Api.IntegrationTests | Docker is off", "npm run it | the start command fails"],
        judged: ["A old | old | fails the same at base", "B new | unstable | passes alone"],
      }),
      [
        "Integration tests did not run: tests/Api.IntegrationTests (Docker is off); npm run it (the start command fails).",
        "Failures not repaired: A old (old: fails the same at base); B new (unstable: passes alone).",
      ],
    );
  });

  it("are read from a tester's report by notStartedOf, each line once", () => {
    assert.deepEqual(notStartedOf("- Not started | tests/Api | Docker is off\n- Not started | tests/Api | Docker is off\n"), ["tests/Api | Docker is off"]);
  });

  it("prints nothing for an empty or absent list", () => {
    assert.deepEqual(resultSentences({ judged: [] }), []);
    assert.deepEqual(resultSentences({}), []);
  });
});

describe("the file a stopped QA writer has restored (R14)", () => {
  const kept = `${ROOT}/.temp/viber/run1-P1/record.json`;
  const record = `${ROOT}/.temp/viber/records/s1`;
  const line = (path: string): string => `${ROOT}/${path}\n`;
  const DIR = "docs/specs/run1/P1";

  /** A context awaiting the QA writer, qa.md written: the record held `early` when the step `writers` was entered and holds `late` since. */
  function recorded(early: string[], late: string[], withRecord = true) {
    const fs = fakeFs({
      [`${ROOT}/${DIR}/qa.md`]: "q",
      ...(withRecord ? { [kept]: JSON.stringify({ record: "s1", marks: { writers: early.length } }), [record]: OWNED + [...early, ...late].map(line).join("") } : {}),
    });
    const ctx = fakeCtx({ fs, git: fakeGit([`${DIR}/qa.md`]), step: "writers" });
    ctx.state.close.open = ["qa.2"];
    ctx.state.close.seq = 2;
    return ctx;
  }

  it("R14.4: a stopped QA writer restores qa.md when an entry since the entry of the step names it", () => {
    const ctx = recorded([], [`${DIR}/qa.md`]);
    closeEvent(ctx, "qa.2", "STOPPED", "");
    assert.deepEqual(ctx.git.restores, [[`${DIR}/qa.md`]]);
  });

  it("R14.4: with no entry since the entry of the step naming it, a stopped QA writer restores nothing", () => {
    const ctx = recorded([`${DIR}/qa.md`], []);
    closeEvent(ctx, "qa.2", "STOPPED", "");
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
    // Changed on purpose: entering `finalize` keeps the number of the run's phase.
    assert.deepEqual(Object.keys(ctx.state.close).filter((key) => key !== "phase").sort(), keys);
  });

  it("DoD.6 (R7): with no readable record.json only a file the writer's FILES: line named counts, and nothing is kept", () => {
    const ctx = recorded([], [], false);
    closeEvent(ctx, "qa.2", "STOPPED", `${DIR}/qa.md`);
    assert.deepEqual(ctx.git.restores, [[`${DIR}/qa.md`]]);
    assert.equal(ctx.fs.exists(kept), false);
  });
});

describe("the changes of a coder of the close to checks", () => {
  const EDITED = ".claude/checks/defs/edited.mts";
  const USER = ".claude/checks/defs/user.mts";
  const REFUSED = `- checks | git could not restore it to HEAD, the change is left in the tree | ${EDITED}`;

  /** The coder of `step` awaited; it changed src/a.ts and a check, the record holding both since its dispatch. */
  function sent(step: "final-fix" | "test-fix", restores: boolean) {
    const fs = fakeFs({
      [`${ROOT}/src/a.ts`]: "x",
      [`${ROOT}/${EDITED}`]: "x",
      [`${ROOT}/.temp/viber/run1-P1/record.json`]: JSON.stringify({ record: "s1", marks: { [step]: 0 } }),
    });
    const git = fakeGit(["src/a.ts", EDITED, USER], { [EDITED]: 1 });
    git.restore = (_root, paths) => {
      if (restores) git.dirtyPaths = git.dirtyPaths.filter((path) => !paths.includes(path));
      return restores;
    };
    git.changesText = "M\tlib/x.ts";
    const ctx = fakeCtx({ fs, git, step, before: [USER], record: "s1", entries: ["src/a.ts", EDITED] });
    ctx.state.close.open = [`${step}.1`];
    ctx.state.close.seq = 1;
    return ctx;
  }

  for (const step of ["final-fix", "test-fix"] as const) {
    for (const word of ["DONE", "BLOCKED"]) {
      it(`${step} returning ${word}: at HEAD and noted before the tests go on, a file of before left`, () => {
        const ctx = sent(step, true);
        closeEvent(ctx, `${step}.1`, word, `src/a.ts, ${EDITED}`);
        assert.deepEqual(ctx.git.dirtyPaths, ["src/a.ts", USER]);
        assert.ok(ctx.state.close.notes.includes(`- checks | restored to HEAD | ${EDITED}`));
      });
    }

    it(`${step}: one git refuses to restore is noted, stays out of the commit, and the tests follow`, () => {
      const ctx = sent(step, false);
      closeEvent(ctx, `${step}.1`, "DONE", `src/a.ts, ${EDITED}`);
      assert.ok(ctx.state.close.notes.includes(REFUSED));
      const paths = ctx.git.commits.flatMap((commit) => commit.paths);
      assert.ok(paths.includes("src/a.ts") && !paths.includes(EDITED));
      assert.equal(ctx.state.close.step, "tests");
    });
  }

  it("a check git refused to restore stays out of the commit of the files the tasks left", () => {
    const ctx = fakeCtx({ git: fakeGit(["src/a.ts", EDITED]), record: "s1", entries: ["src/a.ts", EDITED] });
    closeStep(ctx);
    assert.equal(ctx.git.commits[0].message, "chore(viber): files the tasks left");
    assert.ok(ctx.git.commits[0].paths.includes("src/a.ts") && !ctx.git.commits[0].paths.includes(EDITED));
  });

  it("END names the restored files of the tasks and of the close", () => {
    const ctx = fakeCtx({ step: "finalize" });
    ctx.tasks = [task(1, "true", "none")];
    ctx.state.tasks["1"] = { ...freshTask([], 1), state: "done", notes: [`- checks | restored to HEAD | ${USER}`] };
    ctx.state.close.notes = [`- checks | restored to HEAD | ${EDITED}`];
    ctx.state.close.open = ["finalize.1"];
    closeEvent(ctx, "finalize.1", "DONE", "");
    assert.ok(ctx.state.close.end.includes(`Changes of a coder to checks restored to HEAD: ${USER}, ${EDITED}.`));
  });
});

describe("a check reported as outdated", () => {
  const FOO = "- Critical | lib/x.ts | Test | check no-foo in lib/x.ts: line 3 foo is banned | node --test .claude/checks/run.test.mts\n";
  const BAR = "- Critical | lib/x.ts | Test | check no-bar in lib/x.ts: line 4 bar is banned | node --test .claude/checks/run.test.mts\n";
  const LINE = "OUTDATED | no-foo | R1 orders foo\n";
  const KEPT = [{ check: "no-foo", reason: "R1 orders foo" }];
  const SAID = 'The check no-foo is outdated and was left as it is (R1 orders foo). To settle it, run: /viber:memory check "The check no-foo is outdated, correct or remove it: R1 orders foo"';

  /** The close at `step`, its one agent awaited as `<step>.1`. */
  function at(step: "tests" | "final-fix" | "test-fix" | "test-judge" | "finalize", files: Record<string, string> = {}) {
    const git = fakeGit();
    git.changesText = "M\tlib/x.ts";
    const ctx = fakeCtx({ fs: fakeFs(files), git, step, phases: "### P1 - One\n" });
    ctx.state.close.open = [`${step}.1`];
    ctx.state.close.seq = 1;
    return ctx;
  }

  it("its violation alone opens no repair round and leaves the tests PASS", () => {
    const ctx = at("tests", { [`${WORK}/review/tests.md`]: FOO });
    ctx.state.outdated = KEPT;
    closeEvent(ctx, "tests.1", "FAIL", "");
    assert.equal(ctx.state.close.tests, "PASS");
    assert.equal(ctx.state.close.round, 0);
    assert.equal(ctx.state.close.step, "finalize");
  });

  it("another failure beside it is repaired, without it in the fix file", () => {
    const ctx = at("tests", { [`${WORK}/review/tests.md`]: FOO + BAR });
    ctx.state.outdated = KEPT;
    closeEvent(ctx, "tests.1", "FAIL", "");
    assert.equal(ctx.state.close.step, "test-fix");
    const fix = ctx.fs.readText(`${WORK}/fix/tests-1.md`) ?? "";
    assert.ok(fix.includes("no-bar") && !fix.includes("no-foo"));
  });

  for (const step of ["final-fix", "test-fix"] as const) {
    it(`reported by the coder of ${step}: kept, and the tests that follow pass over it`, () => {
      const ctx = at(step, { [`${WORK}/notes/${step}.md`]: LINE });
      closeEvent(ctx, `${step}.1`, "DONE", "");
      assert.deepEqual(ctx.state.outdated, KEPT);
      ctx.fs.writeText(`${WORK}/review/tests.md`, FOO);
      closeEvent(ctx, ctx.state.close.open[0], "FAIL", "");
      assert.equal(ctx.state.close.tests, "PASS");
    });
  }

  for (const step of ["final-fix", "test-fix", "test-judge"] as const)
    for (const word of ["DONE", "BLOCKED", "STOPPED", "LOST"])
      it(`a trap in the notes of the coder of ${step} is a log candidate when it returns ${word}`, () => {
        const ctx = at(step, { [`${WORK}/notes/${step}.md`]: "TRAP | - | the API caps pages\n" });
        closeEvent(ctx, `${step}.1`, word, "");
        assert.deepEqual(ctx.state.candidates, [{ kind: "trap", path: "-", text: "the API caps pages" }]);
      });

  it("reported by the judging coder: the last run is clean", () => {
    const ctx = at("test-judge", { [`${WORK}/notes/test-judge.md`]: LINE });
    ctx.state.close.tests = "FAIL";
    ctx.state.close.judging = { unseen: [FOO.trim()], failing: [FOO.trim()] };
    closeEvent(ctx, "test-judge.1", "DONE", "");
    assert.deepEqual(ctx.state.outdated, KEPT);
    assert.equal(ctx.state.close.tests, "PASS");
  });

  it("with build.checks: false: END and the outcome give its name, the reason and the command, the check is untouched and the phase built", () => {
    const CHECK = `${ROOT}/.claude/checks/defs/no-foo.mts`;
    const ctx = at("finalize", { [`${ROOT}/.claude/viber.yml`]: "build:\n  checks: false\n", [CHECK]: "check" });
    ctx.state.close.tests = "PASS";
    ctx.state.outdated = KEPT;
    assert.ok(renderOutcome(ctx).includes('- checks | outdated, left as it is | no-foo | R1 orders foo | /viber:memory check "The check no-foo is outdated, correct or remove it: R1 orders foo"'));
    closeEvent(ctx, "finalize.1", "DONE", "");
    assert.ok(ctx.state.close.end.includes(SAID));
    assert.equal(ctx.fs.readText(CHECK), "check");
    assert.match(ctx.fs.readText(PHASES) ?? "", /\(built\)/);
    assert.ok(!ctx.state.close.end.some((line) => line.startsWith("/viber:intent")));
  });
});

describe("the check-writer on the checks reported as outdated", () => {
  const RUNNER = ".claude/checks/run.test.mts";
  const FOO = ".claude/checks/defs/no-foo.mts";
  const BAR = ".claude/checks/defs/no-bar.mts";
  const NOTE = `${WORK}/checks.md`;
  const YAML = `${ROOT}/.claude/viber.yml`;
  const at = (path: string): string => `${ROOT}/${path}`;
  /** What an earlier version wrote beside the check no-foo. */
  const FOO_RULE = ".claude/rules/viber/check-no-foo.md";

  /** A close whose final test run is awaited, no-foo violated and reported. */
  function atTests(files: Record<string, string> = {}, before?: string[]) {
    const fs = fakeFs({ [at(RUNNER)]: "runner", [at(FOO)]: "violated", ...files });
    // Every file of a check that differs from its text of now counts as dirty, as git has it.
    const head = new Map(fs.files);
    const git = fakeGit([], { [FOO]: 1, [BAR]: 1 });
    git.dirty = (_root, paths) =>
      [...new Set([...head.keys(), ...fs.files.keys()])]
        .filter((path) => (path.startsWith(at(".claude/checks/")) || path.startsWith(at(".claude/rules/viber/"))) && head.get(path) !== fs.files.get(path))
        .map((path) => path.slice(ROOT.length + 1))
        .filter((path) => paths.some((each) => each === "." || path === each || path.startsWith(`${each.replace(/\/$/, "")}/`)));
    const ctx = fakeCtx({ fs, git, step: "tests", before, phases: "### P1 - One\n" });
    ctx.state.outdated = [{ check: "no-foo", reason: "R1 orders foo" }];
    ctx.state.close.open = ["tests.1"];
    ctx.state.close.seq = 1;
    return ctx;
  }

  /** The same close with the check-writer awaited. */
  function sent(files: Record<string, string> = {}, before?: string[]) {
    const ctx = atTests(files, before);
    closeEvent(ctx, "tests.1", "PASS", "");
    assert.equal(ctx.state.close.step, "checks");
    return ctx;
  }

  /** One return of the writer, which left `text` in no-foo (null: removed) and `note` in its note. */
  function back(ctx: ReturnType<typeof sent>, text: string | null, note: string, word = "DONE", files = "") {
    if (text === null) ctx.fs.files.delete(at(FOO));
    else ctx.fs.writeText(at(FOO), text);
    ctx.fs.writeText(NOTE, note);
    ctx.out = [];
    closeEvent(ctx, ctx.state.close.open[0], word, files);
  }

  const checksCommits = (ctx: ReturnType<typeof sent>) => ctx.git.commits.filter((commit) => commit.message === "chore(viber): project checks");
  const closed = (ctx: ReturnType<typeof sent>): string[] => {
    closeEvent(ctx, ctx.state.close.open[0], "DONE", "");
    return ctx.state.close.end;
  };

  it("is sent as the tests are over, with each report in its brief", () => {
    const ctx = atTests();
    ctx.git.changesText = "M\tlib/x.ts";
    closeEvent(ctx, "tests.1", "PASS", "");
    assert.deepEqual(ctx.out.map((block) => block.agent), ["viber:check-writer"]);
    assert.deepEqual(ctx.out, [{ agent: "viber:check-writer", id: "checks.2", model: "", lines: [`brief: ${WORK}/checks-brief.md`] }]);
    assert.equal(
      ctx.fs.readText(`${WORK}/checks-brief.md`),
      [`root: ${ROOT}`, `runner: ${at(RUNNER)}`, `spec: ${SPEC_DIR}/spec.md`, `changes: ${WORK}/checks-changes.md`, "outdated: no-foo | R1 orders foo", `note: ${NOTE}`, ""].join("\n"),
    );
  });

  const unsent: Array<[string, (ctx: ReturnType<typeof atTests>) => void]> = [
    ["build.checks: false", (ctx) => void ctx.fs.writeText(YAML, "build:\n  checks: false\n")],
    ["no runner", (ctx) => void ctx.fs.files.delete(at(RUNNER))],
    ["no report", (ctx) => void delete ctx.state.outdated],
    ["a report naming no check", (ctx) => void ctx.fs.files.delete(at(FOO))],
  ];
  for (const [name, change] of unsent) {
    it(`${name}: not sent, the finalizer follows`, () => {
      const ctx = atTests();
      change(ctx);
      closeEvent(ctx, "tests.1", "PASS", "");
      assert.deepEqual(ctx.out.map((block) => block.agent), ["viber:finalizer"]);
    });
  }

  it("corrected: the ruling with its old violations in the outcome, one commit of its own, no command in END", () => {
    const ctx = sent();
    back(ctx, "allows foo", "ruled: no-foo | corrected | known: 2 | R1 allows foo in lib\n");
    assert.ok(renderOutcome(ctx).includes("- checks | corrected | no-foo | old violations: 2 | R1 allows foo in lib"));
    assert.deepEqual(checksCommits(ctx).map((commit) => commit.paths), [[FOO, ...RUN_FILES]]);
    assert.equal(ctx.state.close.step, "finalize");
    assert.ok(!closed(ctx).some((line) => line.startsWith("The check no-foo")));
  });

  it("removed: the ruling in the outcome, the removal committed", () => {
    const ctx = sent();
    back(ctx, null, "- ruled: no-foo | removed | R1 ends the ban\n");
    assert.ok(renderOutcome(ctx).includes("- checks | removed | no-foo | R1 ends the ban"));
    assert.deepEqual(checksCommits(ctx).map((commit) => commit.paths), [[FOO, ...RUN_FILES]]);
    assert.ok(!ctx.state.close.notes.some((line) => line.includes("outside what this step may write")));
  });

  it("kept although violated: not red, named in END, nothing committed, the phase built", () => {
    const ctx = sent();
    ctx.state.close.tests = "PASS";
    back(ctx, "violated", "ruled: no-foo | kept | foo still breaks the release\n");
    assert.equal(ctx.state.close.step, "finalize");
    assert.ok(renderOutcome(ctx).includes("- checks | kept although violated | no-foo | foo still breaks the release"));
    assert.deepEqual(checksCommits(ctx), []);
    const end = closed(ctx);
    assert.ok(end.includes("The check no-foo was kept although the code violates it (foo still breaks the release)."));
    assert.match(ctx.fs.readText(PHASES) ?? "", /\(built\)/);
  });

  it("a red run: sent back once with its log, a green one after it stands", () => {
    const ctx = sent();
    back(ctx, "violated still", "ruled: no-foo | corrected | known: 0 | a\n");
    assert.equal(ctx.state.close.step, "checks");
    const [, red] = ctx.out[0].lines;
    assert.match(red, /^red: /);
    assert.match(ctx.fs.readText(red.slice("red: ".length)) ?? "", /check no-foo fails/);
    back(ctx, "allows foo", "ruled: no-foo | corrected | known: 0 | b\n");
    assert.equal(ctx.state.close.step, "finalize");
    assert.equal(ctx.state.outdated?.[0].ruling?.reason, "b");
  });

  it("red twice: its files are as before its work, the user's own change of the file included, noted in the outcome and in END, the report left to the user", () => {
    const ctx = sent({ [at(FOO)]: "violated, the user's version" }, [FOO]);
    const added = ".claude/checks/data.json";
    ctx.fs.writeText(at(added), "{}");
    back(ctx, "violated a", "ruled: no-foo | corrected | known: 0 | a\n", "DONE", added);
    // A file that is no check goes back before the run, whatever its extension.
    assert.equal(ctx.fs.readText(at(added)), null);
    back(ctx, "violated b", "ruled: no-foo | corrected | known: 0 | a\n");
    assert.equal(ctx.fs.readText(at(FOO)), "violated, the user's version");
    assert.equal(ctx.fs.readText(at(added)), null);
    assert.deepEqual(checksCommits(ctx), []);
    assert.ok(renderOutcome(ctx).includes(`the changes of the check-writer undone | ${FOO} | failing: no-foo`));
    const end = closed(ctx);
    assert.ok(end.includes(`The checks failed after the correction of the check-writer too, so its changes were undone: ${FOO}.`));
    assert.ok(end.some((line) => line.startsWith("The check no-foo is outdated and was left as it is")));
  });

  describe("beside the QA writer", () => {
    const CORRECTED = "ruled: no-foo | corrected | known: 0 | a\n";

    /** Both writers awaited. */
    function beside() {
      const ctx = atTests({ [YAML]: "build:\n  qa: true\n" });
      ctx.git.changesText = "M\tlib/x.ts";
      closeEvent(ctx, "tests.1", "PASS", "");
      assert.deepEqual(ctx.out.map((block) => block.id), ["qa.2", "checks.3"]);
      ctx.out = [];
      return ctx;
    }

    const entry = (ctx: ReturnType<typeof beside>): string | undefined => listOf(ctx).find((line) => line.endsWith("| Settle outdated checks"));

    it("is sent in the same call, in progress in the task list from then on", () => {
      const ctx = beside();
      assert.equal(ctx.state.close.step, "writers");
      assert.equal(entry(ctx), "in_progress | Settle outdated checks");
    });

    it("back before the QA writer: nothing runs the checks until that one is back, then its work is committed", () => {
      const ctx = beside();
      let runs = 0;
      const { run } = ctx.runner;
      ctx.runner.run = (root) => (runs++, run(root));
      ctx.fs.writeText(at(FOO), "allows foo");
      ctx.fs.writeText(NOTE, CORRECTED);
      closeEvent(ctx, "checks.3", "DONE", "");
      assert.equal(entry(ctx), "in_progress | Settle outdated checks");
      assert.equal(runs, 0);
      assert.deepEqual(checksCommits(ctx), []);
      ctx.out = [];
      closeEvent(ctx, "qa.2", "NONE", "");
      assert.deepEqual(ctx.out.map((block) => block.agent), ["viber:finalizer"]);
      assert.equal(checksCommits(ctx).length, 1);
      assert.equal(ctx.state.close.checks?.back, undefined);
    });

    it("back after the QA writer: awaited alone, not sent twice", () => {
      const ctx = beside();
      closeEvent(ctx, "qa.2", "NONE", "");
      assert.equal(ctx.out.length, 0);
      assert.equal(ctx.state.close.step, "checks");
      back(ctx, "allows foo", CORRECTED);
      assert.deepEqual(ctx.out.map((block) => block.agent), ["viber:finalizer"]);
    });

    it("stopped by the user before the QA writer is back: its files go back after that one", () => {
      const ctx = beside();
      ctx.fs.writeText(at(FOO), "allows foo");
      closeEvent(ctx, "checks.3", "STOPPED", "");
      closeEvent(ctx, "qa.2", "NONE", "");
      assert.equal(ctx.fs.readText(at(FOO)), "violated");
      assert.ok(ctx.state.close.notes.includes("- checks | stopped by the user"));
      assert.equal(ctx.state.close.step, "finalize");
    });

    it("the writers all sent afresh with its return kept: sent again on the same copy, the kept return not judged", () => {
      const ctx = beside();
      ctx.fs.writeText(at(FOO), "allows foo");
      closeEvent(ctx, "checks.3", "DONE", "");
      ctx.state.close.open = [];
      ctx.out = [];
      closeStep(ctx);
      assert.deepEqual(ctx.out.map((block) => block.id), ["qa.4", "checks.5"]);
      assert.equal(ctx.state.close.checks?.back, undefined);
      closeEvent(ctx, "checks.5", "STOPPED", "");
      closeEvent(ctx, "qa.4", "NONE", "");
      assert.equal(ctx.fs.readText(at(FOO)), "violated");
    });

    it("a check broken meanwhile is not its fault", () => {
      const ctx = beside();
      ctx.fs.writeText(at(FOO), "allows foo");
      ctx.fs.writeText(NOTE, CORRECTED);
      closeEvent(ctx, "checks.3", "DONE", "");
      ctx.fs.writeText(at(BAR), "violated");
      closeEvent(ctx, "qa.2", "NONE", "");
      assert.equal(ctx.state.close.step, "finalize");
      assert.equal(ctx.fs.readText(at(FOO)), "allows foo");
    });
  });

  // Changed on purpose: what is red without its work is asked after it, so the check it breaks is one that needs its own.
  it("another check red without its work is not its fault; one it broke is", () => {
    const old = sent({ [at(BAR)]: "violated" });
    back(old, "allows foo", "ruled: no-foo | corrected | known: 0 | a\n");
    assert.equal(old.state.close.step, "finalize");
    assert.equal(old.fs.readText(at(FOO)), "allows foo");
    const broke = sent({ [at(BAR)]: "needs no-foo" });
    back(broke, null, "ruled: no-foo | removed | a\n");
    assert.equal(broke.state.close.step, "checks");
    assert.equal(broke.fs.readText(at(FOO)), null);
  });

  it("a red run that names no check is red whatever was kept", () => {
    const ctx = sent({ [at(RUNNER)]: "broken" });
    back(ctx, "violated", "ruled: no-foo | kept | a\n");
    assert.equal(ctx.state.close.step, "checks");
  });

  it("what it changed without ruling so goes back before the run, the runner too", () => {
    const ctx = sent({ [at(BAR)]: "fine" });
    ctx.fs.writeText(at(RUNNER), "always green");
    ctx.fs.writeText(at(BAR), "weaker");
    back(ctx, "allows foo", "ruled: no-foo | kept | a\n", "DONE", BAR);
    assert.deepEqual([RUNNER, BAR, FOO].map((path) => ctx.fs.readText(at(path))), ["runner", "fine", "violated"]);
    assert.equal(ctx.state.outdated?.[0].ruling?.violated, true);
  });

  it("a file of the user from before the build and one changed beside the writer stay out of the commit", () => {
    const ctx = sent({ [at(BAR)]: "fine" }, [FOO]);
    ctx.fs.writeText(at(BAR), "the user's parallel edit");
    back(ctx, "allows foo", "ruled: no-foo | corrected | known: 0 | a\n");
    assert.deepEqual(checksCommits(ctx), []);
    assert.equal(ctx.fs.readText(at(BAR)), "the user's parallel edit");
    assert.ok(ctx.state.close.notes.includes(`- checks | not committed, the user's file before the run | ${FOO}`));
  });

  describe("a rule file an earlier version wrote beside the check", () => {
    const CORRECTED = "ruled: no-foo | corrected | known: 0 | a\n";
    const copied = (ctx: ReturnType<typeof sent>): string[] => [...ctx.fs.files.keys()].filter((path) => path.includes("/checks-before") && path.endsWith(".md"));

    it("is not copied and reddens nothing, whatever it holds: the corrected check is committed alone", () => {
      const ctx = sent({ [at(FOO_RULE)]: "no frontmatter\nand two lines\n" });
      assert.deepEqual(copied(ctx), []);
      back(ctx, "allows foo", CORRECTED);
      assert.equal(ctx.state.close.step, "finalize");
      assert.equal(ctx.fs.readText(at(FOO_RULE)), "no frontmatter\nand two lines\n");
      assert.deepEqual(checksCommits(ctx).map((commit) => commit.paths), [[FOO, ...RUN_FILES]]);
    });

    it("changed and named by the writer: not committed, noted as outside its step", () => {
      const ctx = sent({ [at(FOO_RULE)]: "old" });
      ctx.fs.writeText(at(FOO_RULE), "new");
      back(ctx, "allows foo", CORRECTED, "DONE", `${FOO}, ${FOO_RULE}`);
      assert.equal(ctx.fs.readText(at(FOO_RULE)), "new");
      assert.deepEqual(checksCommits(ctx).map((commit) => commit.paths), [[FOO, ...RUN_FILES]]);
      assert.ok(ctx.state.close.notes.includes(`- checks | not committed, outside what this step may write | ${FOO_RULE}`));
    });

    it("the user's from before the build: the check is committed all the same", () => {
      const ctx = sent({ [at(FOO_RULE)]: "the user's" }, [FOO_RULE]);
      back(ctx, "allows foo", CORRECTED);
      assert.deepEqual(checksCommits(ctx).map((commit) => commit.paths), [[FOO, ...RUN_FILES]]);
    });

    it("removed by a writer whose run is red twice: the check goes back alone, the rule file is not restored", () => {
      const ctx = sent({ [at(FOO_RULE)]: "old" });
      ctx.fs.files.delete(at(FOO_RULE));
      back(ctx, "violated a", CORRECTED, "DONE", FOO_RULE);
      back(ctx, "violated b", CORRECTED);
      assert.deepEqual([FOO, FOO_RULE].map((path) => ctx.fs.readText(at(path))), ["violated", null]);
      assert.ok(renderOutcome(ctx).includes(`the changes of the check-writer undone | ${FOO} | failing: no-foo`));
    });
  });

  it("stopped by the user: its files as before, the report left to the user", () => {
    const ctx = sent();
    back(ctx, "allows foo", "ruled: no-foo | corrected | known: 0 | a\n", "STOPPED");
    assert.equal(ctx.fs.readText(at(FOO)), "violated");
    assert.ok(ctx.state.close.notes.includes("- checks | stopped by the user"));
    assert.equal(ctx.state.outdated?.[0].ruling, undefined);
    assert.equal(ctx.state.close.step, "finalize");
  });

  it("resumed after it removed the check: sent again, and a second red run still puts the check back", () => {
    const ctx = sent({ [at(BAR)]: "needs no-foo" });
    ctx.fs.files.delete(at(FOO));
    ctx.state.close.open = [];
    ctx.out = [];
    closeStep(ctx);
    assert.deepEqual(ctx.out.map((block) => block.agent), ["viber:check-writer"]);
    back(ctx, null, "ruled: no-foo | removed | a\n");
    back(ctx, null, "ruled: no-foo | removed | a\n");
    assert.equal(ctx.fs.readText(at(FOO)), "violated");
  });

  it("resumed on another machine, with no copy of the checks: begun anew", () => {
    const ctx = sent();
    back(ctx, "violated a", "ruled: no-foo | corrected | known: 0 | a\n");
    ctx.fs.remove(`${ROOT}/.temp`);
    ctx.fs.writeText(at(FOO), "violated");
    ctx.state.close.open = [];
    ctx.out = [];
    closeStep(ctx);
    assert.equal(ctx.out[0].lines.length, 1);
    assert.equal(ctx.state.close.checks?.red, false);
  });

  it("resumed after a call that died in the commit: the commit is made, the writer not sent again", () => {
    const ctx = sent();
    ctx.fs.writeText(at(FOO), "allows foo");
    ctx.state.outdated = [{ check: "no-foo", reason: "R1 orders foo", ruling: { kind: "corrected", known: 0, reason: "a" } }];
    ctx.state.close.checks = { red: false, failing: [], files: [], accepted: [FOO] };
    ctx.state.close.open = [];
    ctx.out = [];
    closeStep(ctx);
    assert.equal(checksCommits(ctx).length, 1);
    assert.deepEqual(ctx.out.map((block) => block.agent), ["viber:finalizer"]);
  });

  describe("with findings of the reviews", () => {
    const NEW = ".claude/checks/defs/no-a.mts";

    /** atTests with a finding kept. */
    function found(files: Record<string, string> = {}) {
      const ctx = atTests(files);
      ctx.state.findings = [{ review: "T1", text: "- Critical | lib/x.ts:3 | Bug | foo is not awaited | await it" }];
      return ctx;
    }

    /** As an earlier version left it: the check-writer sent with no report, a new check and a changed one written. */
    function sentForFindings() {
      const ctx = found({ [at(BAR)]: "fine" });
      delete ctx.state.outdated;
      ctx.runner.save(ROOT, `${ROOT}/.temp/viber/run1-P1/checks-before`);
      Object.assign(ctx.state.close, { step: "checks", open: ["checks.2"], seq: 2, checks: { red: false, files: [] } });
      for (const [path, text] of [[NEW, "fine"], [BAR, "wider"]]) ctx.fs.writeText(at(path), text);
      return ctx;
    }
    function assertUndone(ctx: ReturnType<typeof found>) {
      assert.deepEqual([NEW, BAR].map((path) => ctx.fs.readText(at(path))), [null, "fine"]);
      assert.deepEqual(checksCommits(ctx), []);
      assert.deepEqual(ctx.out.map((block) => block.agent), ["viber:finalizer"]);
      closed(ctx);
      assert.equal(ctx.state.close.step, "end");
    }

    it("no report: no check-writer and no entry in the task list", () => {
      const ctx = found();
      delete ctx.state.outdated;
      closeEvent(ctx, "tests.1", "PASS", "");
      assert.deepEqual(ctx.out.map((block) => block.agent), ["viber:finalizer"]);
      assert.ok(!listOf(ctx).some((line) => line.endsWith("| Settle outdated checks")));
    });

    it("a report: the brief holds the report and nothing of the findings", () => {
      const ctx = found();
      closeEvent(ctx, "tests.1", "PASS", "");
      const labels = (ctx.fs.readText(`${WORK}/checks-brief.md`) ?? "").trimEnd().split("\n").map((line) => line.split(":")[0]);
      assert.deepEqual(labels, ["root", "runner", "spec", "changes", "outdated", "note"]);
    });

    it("a check added beside a corrected one goes back, the corrected one is committed", () => {
      const ctx = sent();
      ctx.fs.writeText(at(NEW), "fine");
      back(ctx, "allows foo", "ruled: no-foo | corrected | known: 0 | a\nrecurring: a | written | no-a | known: 0\n", "DONE", `${FOO}, ${NEW}`);
      assert.equal(ctx.fs.readText(at(NEW)), null);
      assert.deepEqual(checksCommits(ctx).map((commit) => commit.paths), [[FOO, ...RUN_FILES]]);
    });

    it("build.checks: false: a reported check is as it was and listed in END", () => {
      const ctx = found();
      ctx.fs.writeText(YAML, "build:\n  checks: false\n");
      closeEvent(ctx, "tests.1", "PASS", "");
      assert.equal(ctx.fs.readText(at(FOO)), "violated");
      assert.ok(closed(ctx).some((line) => line.startsWith("The check no-foo is outdated and was left as it is")));
    });

    it("a check-writer an earlier version sent for them, awaited: its new check and its change go back, the run ends", () => {
      const ctx = sentForFindings();
      ctx.out = [];
      closeEvent(ctx, "checks.2", "DONE", `${NEW}, ${BAR}`);
      assertUndone(ctx);
    });

    it("its return kept by an earlier version: the same", () => {
      const ctx = sentForFindings();
      ctx.state.close.open = [];
      ctx.state.close.checks = { red: false, files: [], back: { word: "DONE", files: `${NEW}, ${BAR}` } };
      closeStep(ctx);
      assertUndone(ctx);
    });

    it("broken off under an earlier version: what it wrote goes back, no writer is sent", () => {
      const ctx = sentForFindings();
      ctx.state.close.open = [];
      ctx.state.close.checks = { red: true, files: [NEW, BAR] };
      closeStep(ctx);
      assertUndone(ctx);
    });
  });

  it("a state saved past the step by an earlier version closes with the command", () => {
    const ctx = atTests();
    ctx.state.close.step = "finalize";
    ctx.state.close.open = ["finalize.1"];
    assert.ok(closed(ctx).some((line) => line.startsWith("The check no-foo is outdated and was left as it is")));
  });
});

describe("a lost agent of a final step", () => {
  const reason = (step: string): string => `The step "${step}" was not completed: its agent was lost twice in a row.`;

  /** A close at `step` awaiting `open`. */
  function at(step: Step, open: string[], files: Record<string, string> = {}, dirty: string[] = []) {
    const git = fakeGit(dirty);
    git.changesText = "M\tlib/x.ts";
    const ctx = fakeCtx({ fs: fakeFs(files), git, step });
    ctx.state.close.open = open;
    ctx.state.close.seq = open.length;
    return ctx;
  }

  for (const [step, name, agent, told] of [
    ["final-review", "final-review", "viber:final-reviewer", "final review"],
    ["final-review", "code-review", "code-review", "code-review"],
    ["final-fix", "final-fix", "viber:task-coder", "final-fix"],
    ["tests", "tests", "viber:final-tester", "tests"],
    ["test-fix", "test-fix", "viber:task-coder", "test-fix"],
    ["test-judge", "test-judge", "viber:task-coder", "test-judge"],
    ["writers", "qa", "viber:qa-writer", "qa"],
    ["writers", "checks", "viber:check-writer", "checks"],
    ["checks", "checks", "viber:check-writer", "checks"],
    ["extensions", "ext.docs", "docs", "extension docs"],
    ["finalize", "finalize", "viber:finalizer", "finalize"],
  ] as const) {
    it(`${name} in the step ${step} is sent again alone after its first loss, its second in a row interrupts the run there`, () => {
      const ctx = at(step, [`${name}.1`]);
      closeEvent(ctx, `${name}.1`, "LOST", "");
      assert.deepEqual(ctx.out.map((block) => [block.agent, block.id]), [[agent, `${name}.2`]]);
      assert.equal(ctx.state.interrupted, undefined);
      ctx.out.length = 0;
      closeEvent(ctx, `${name}.2`, "LOST", "");
      closeStep(ctx);
      assert.deepEqual(ctx.state.interrupted, [reason(told)]);
      assert.deepEqual([ctx.state.close.step, ctx.state.close.open, ctx.out], [step, [], []]);
    });
  }

  it("the file a lost final reviewer left is not read as the report of the next one", () => {
    const ctx = at("final-review", ["final-review.1"], { [`${WORK}/review/final.md`]: "- Critical | x | y | z | w\n" });
    closeEvent(ctx, "final-review.1", "LOST", "");
    closeEvent(ctx, "final-review.2", "PASS", "");
    assert.equal(ctx.state.close.step, "tests");
  });

  for (const [step, message] of [["final-fix", "fix(viber): final review"], ["test-fix", "fix(viber): post-test repair"]] as const) {
    it(`${step}: what the lost coder wrote is in the commit of the next one`, () => {
      const record = `${ROOT}/.temp/viber/records/s1`;
      const ctx = at(step, [`${step}.1`], { [`${ROOT}/.temp/viber/run1-P1/record.json`]: JSON.stringify({ record: "s1", marks: { [step]: 0 } }), [record]: `${OWNED}${ROOT}/src/half.ts\n` }, ["src/half.ts"]);
      closeEvent(ctx, `${step}.1`, "LOST", "");
      closeEvent(ctx, `${step}.2`, "DONE", "");
      assert.ok(ctx.git.commits.find((commit) => commit.message === message)?.paths.includes("src/half.ts"));
    });
  }

  it("another return between two losses starts the count anew", () => {
    const ctx = at("tests", ["tests.1"]);
    closeEvent(ctx, "tests.1", "LOST", "");
    ctx.fs.writeText(`${WORK}/review/tests.md`, "- Critical | a.ts:1 | Test | a: x | cmd\n");
    closeEvent(ctx, "tests.2", "FAIL", "");
    closeEvent(ctx, "test-fix.3", "DONE", "");
    closeEvent(ctx, "tests.4", "LOST", "");
    assert.equal(ctx.state.interrupted, undefined);
    assert.deepEqual(ctx.state.close.open, ["tests.5"]);
  });

  it("a repair coder lost twice in a row leaves the resumed run its repair round", () => {
    const ctx = at("test-fix", ["test-fix.1"]);
    ctx.state.close.round = 1;
    closeEvent(ctx, "test-fix.1", "LOST", "");
    closeEvent(ctx, "test-fix.2", "LOST", "");
    assert.equal(ctx.state.close.round, 0);
  });

  it("lost twice beside another agent: that one is stopped, the run ends with the loss as its reason, and a resumed one counts anew", () => {
    const plan = "Spec: docs/specs/run1/P1/spec.md\n\n# Plan\n\n## Tasks\n\n### T1 - one\nDelivers: x\nCovers: R1\nFiles: src/a.ts\nBlocked-by: none\nTDD: none (shape)\nTests: none\nDoD:\n- it works (R1)\nVerify: true\n";
    const state = { base: "base000", before: [], tasks: { "1": { ...freshTask([], 2), state: "done", sha: "abc1234" } }, close: { ...freshClose(2), step: "final-review", open: ["final-review.1", "code-review.2"] } };
    const fs = fakeFs({ [`${ROOT}/plan.md`]: plan, [`${SPEC_DIR}/spec.md`]: "spec", [`${WORK}/state.json`]: JSON.stringify(state) });
    const git = fakeGit();
    git.changesText = "M\tlib/x.ts";
    const call = (...args: string[]) => runBuild(["plan.md", ...args], ROOT, { fs, git, gh: fakeGh(), runner: fakeRunner(fs), tree: { root: () => ROOT, files: () => [] } }).stdout;
    assert.match(call("final-review.1", "LOST"), /^DISPATCH: viber:final-reviewer \| id: final-review\.3\n/);
    assert.equal(call("final-review.3", "LOST"), "STOP\ncode-review.2\n");
    assert.ok(call("code-review.2", "STOPPED").startsWith(`END\nThe run is interrupted and stays open.\n${reason("final review")}\n`));
    assert.match(call("start", "s2"), /id: final-review\.4\n[^]*id: code-review\.5\n/);
    assert.match(call("final-review.4", "LOST"), /id: final-review\.6\n/);
  });
});

describe("the findings log", () => {
  const LOG = ".claude/memory/log/run1-P1.md";
  const FIRST = "LOG | 1 | stale-cache-entry | cause | - | fixed | The cache outlived the session.";
  const entry = "- stale-cache-entry | cause | - | fixed | The cache outlived the session. | run1-P1 | 1970-01-01\n";

  /** A close at its last extension, with two candidates for the log. */
  function atExtensions(yaml = "") {
    const fs = fakeFs({ [`${ROOT}/.claude/viber.yml`]: `build:\n  extensions:\n    docs:\n${yaml}`, [`${ROOT}/.claude/agents/docs.md`]: "x", [`${SPEC_DIR}/outcome.md`]: "# Outcome: Run\n\n## Summary\n\nDone\n" });
    const ctx = fakeCtx({ fs, step: "extensions" });
    Object.assign(ctx.state.close, { open: ["ext.docs.1"], seq: 1, tests: "PASS" });
    ctx.state.candidates = [{ kind: "cause", path: "-", text: "The cache outlives the session." }, { kind: "trap", path: "src/a.ts", text: "pages are capped" }];
    /** The return of the one agent awaited, and the ids it dispatches. */
    const back = (word: string): string[] => {
      ctx.out.length = 0;
      closeEvent(ctx, ctx.state.close.open[0], word, "");
      closeStep(ctx);
      return ctx.out.map(({ id }) => id);
    };
    const answer = (...lines: string[]): void => void fs.writeText(/^out: (.*)$/m.exec(ctx.out[0].lines.join("\n"))?.[1] ?? "", lines.join("\n"));
    return { ctx, fs, back, answer };
  }

  /** The same with the first return judged: one entry saved, the other sent back as memory.3. */
  function corrected() {
    const run = atExtensions();
    run.back("NONE");
    run.answer(FIRST);
    assert.deepEqual(run.back("WRITTEN"), ["memory.3"]);
    return run;
  }

  it("its writer is sent after the last extension, the finalizer once every candidate is answered", () => {
    const { ctx, fs, back, answer } = atExtensions();
    assert.deepEqual(back("NONE"), ["memory.2"]);
    assert.equal(ctx.out[0].agent, "viber:memory-writer");
    answer(FIRST, "SKIP | 2 | a comment tells it");
    assert.deepEqual(back("WRITTEN"), ["finalize.3"]);
    assert.equal(fs.readText(`${ROOT}/${LOG}`), entry);
  });

  it("no writer is sent and no log written with no candidate left or build.memory off", () => {
    const none = atExtensions();
    delete none.ctx.state.candidates;
    const refuted = atExtensions();
    refuted.ctx.state.candidates = [{ kind: "nit", review: "T1", text: "- Nit | a | b", state: "refuted" }];
    for (const { back, fs } of [none, refuted, atExtensions("  memory: false\n")]) {
      assert.deepEqual(back("NONE"), ["finalize.2"]);
      assert.equal(fs.exists(`${ROOT}/${LOG}`), false);
    }
  });

  it("the entries sent back go to the writer once more under a new id, then the finalizer follows whatever it answers", () => {
    const { ctx, fs, back } = corrected();
    const sentBack = fs.readText(/^candidates: (.*)$/m.exec(ctx.out[0].lines.join("\n"))?.[1] ?? "") ?? "";
    assert.match(sentBack, /^## 2 \| trap$/m);
    assert.doesNotMatch(sentBack, /^## 1 /m);
    assert.deepEqual(back("WRITTEN"), ["finalize.4"]);
    assert.equal(fs.readText(`${ROOT}/${LOG}`), entry);
  });

  for (const [name, words] of [["an error of the writer", ["ERROR"]], ["the user's stop of the writer", ["STOPPED"]], ["a second loss of the writer in a row", ["LOST", "LOST"]]] as const) {
    it(`${name} leads to the finalizer without a log, nothing recorded as unresolved`, () => {
      const { ctx, fs, back } = atExtensions();
      back("NONE");
      if (words.length > 1) assert.deepEqual(back("LOST"), ["memory.3"]);
      assert.deepEqual(back(words[0]), [`finalize.${words.length + 2}`]);
      assert.deepEqual([ctx.state.interrupted, ctx.state.close.problems ?? [], ctx.state.close.log], [undefined, [], undefined]);
      assert.equal(fs.exists(`${ROOT}/${LOG}`), false);
    });

    it(`${name} in the correction round keeps the entries saved and leads to the finalizer`, () => {
      const { ctx, fs, back } = corrected();
      if (words.length > 1) assert.deepEqual(back("LOST"), ["memory.4"]);
      assert.deepEqual(back(words[0]), [`finalize.${words.length + 3}`]);
      assert.equal(fs.readText(`${ROOT}/${LOG}`), entry);
      assert.deepEqual(ctx.state.close.log?.pending, [2]);
      assert.equal(ctx.state.interrupted, undefined);
    });
  }

  it("what a lost writer answered is not read, the next one is asked for the same entries", () => {
    const { ctx, fs, back, answer } = corrected();
    answer("LOG | 2 | capped-page-size | trap | src/a.ts | open | A half-written answer.");
    back("LOST");
    assert.match(fs.readText(/^candidates: (.*)$/m.exec(ctx.out[0].lines.join("\n"))?.[1] ?? "") ?? "", /^## 2 \| trap$/m);
    assert.deepEqual(back("WRITTEN"), ["finalize.5"]);
    assert.equal(fs.readText(`${ROOT}/${LOG}`), entry);
  });

  /** The END of a run whose log is written, `dirty` what git tells of it. */
  function ended(dirty: string[]) {
    const { ctx, back } = corrected();
    back("WRITTEN");
    ctx.git.dirtyPaths = dirty;
    back("DONE");
    return ctx;
  }

  it("the closing commit holds the log of the build, which END does not name", () => {
    const ctx = ended([LOG]);
    assert.deepEqual(ctx.git.commits.map(({ message, paths }) => [message, paths.includes(LOG)]), [["chore(viber): close run1/P1", true]]);
    assert.ok(!ctx.state.close.end.join("\n").includes(LOG));
  });

  it("a log git ignores stays on disk out of the closing commit, and END says so", () => {
    const ctx = ended([]);
    assert.deepEqual(ctx.git.commits.map(({ paths }) => paths), [["docs/specs/run1/P1"]]);
    assert.equal(ctx.fs.readText(`${ROOT}/${LOG}`), entry);
    assert.ok(ctx.state.close.end.includes(`The findings log did not get into the commit, git ignores it: ${LOG}`));
  });

  const STALE: Candidate = { kind: "instruction", path: "CLAUDE.md", quote: "Run npm test | always", actual: "the script is gone" };
  const UNTRUE: Candidate = { kind: "instruction", path: "docs/a.md", quote: "Use tabs", actual: "spaces are used" };
  const REFUTED: Candidate = { kind: "nit", review: "T1", text: "- Nit | a | b", state: "refuted" };
  const MISSED = "Findings that did not get into the findings log: ";
  const trap = (at: number): Candidate => ({ kind: "trap", path: `src/${at}.ts`, text: `trap ${at}` });
  const logged = (number: number, path: string): string => `LOG | ${number} | capped-page-size | trap | ${path} | open | The pages are capped.`;

  /** A run with these candidates, its writer's returns each as its word and answers: the outcome as the finalizer gets it, and END. */
  function reported(candidates: Candidate[], returns: Array<[string, ...string[]]>, yaml = "") {
    const { ctx, back, answer } = atExtensions(yaml);
    ctx.state.candidates = candidates;
    back("NONE");
    for (const [word, ...answers] of returns) {
      if (answers.length > 0) answer(...answers);
      back(word);
    }
    assert.equal(ctx.state.close.step, "finalize");
    const outcome = renderOutcome(ctx);
    back("DONE");
    return { notes: outcome.slice(outcome.indexOf("## Notes")).split("\n"), end: ctx.state.close.end };
  }

  it("an instruction the writer confirmed is in END and the notes of the outcome with its correction, one found untrue in neither", () => {
    const answers = ["LOG | 1 | dead-test-script | instruction | CLAUDE.md | open | The named script is gone.", "CORRECTION | 1 | Run node --test", "SKIP | 2 | untrue"];
    const { notes, end } = reported([STALE, UNTRUE], [["WRITTEN", ...answers]]);
    assert.ok(end.includes('The instruction "Run npm test | always" in CLAUDE.md no longer holds. Proposed correction: Run node --test'));
    assert.deepEqual(notes.filter((line) => line.startsWith("- instruction")), ["- instruction | CLAUDE.md | Run npm test | always | correction: Run node --test"]);
    assert.ok(!end.some((line) => line.includes("Use tabs") || line.startsWith(MISSED)));
  });

  for (const [name, returns, yaml] of [["turned off", [], "  memory: false\n"], ["stopped", [["STOPPED"]], ""], ["lost twice", [["LOST"], ["LOST"]], ""], ["in error", [["ERROR"]], ""]] as Array<[string, Array<[string]>, string]>) {
    it(`with the writer ${name} END and the notes of the outcome list the instructions as unverified reports`, () => {
      const { notes, end } = reported([STALE], returns, yaml);
      assert.ok(end.includes('Reported by a coder, not verified: the instruction "Run npm test | always" in CLAUDE.md no longer holds. Actual state: the script is gone'));
      assert.deepEqual(notes.filter((line) => line.startsWith("- instruction")), ["- instruction | not verified, reported by a coder | CLAUDE.md | Run npm test | always | actual state: the script is gone"]);
    });
  }

  const twelve = Array.from({ length: 12 }, (_, at) => trap(at + 1));
  for (const [name, candidates, returns, missed] of [
    ["the limit kept out", twelve, [["WRITTEN", ...twelve.map((_, at) => logged(at + 1, `src/${at + 1}.ts`))]], 2],
    ["rejected twice, none skipped, repeated or refuted", [trap(1), trap(2), trap(3), trap(4), REFUTED], [["WRITTEN", logged(1, "src/1.ts"), logged(2, "src/1.ts"), "SKIP | 3 | a comment tells it", "LOG | 4 | bad"], ["WRITTEN", "LOG | 4 | bad"]], 1],
    ["no writer logged, none refuted", [trap(1), trap(2), REFUTED], [["STOPPED"]], 2],
  ] as Array<[string, Candidate[], Array<[string, ...string[]]>, number]>) {
    it(`END gives the number of the findings ${name}`, () => {
      assert.deepEqual(reported(candidates, returns).end.filter((line) => line.startsWith(MISSED)), [`${MISSED}${missed}.`]);
    });
  }

  it("END counts the findings reported after the writer, by the repair of a final test run a resume repeats", () => {
    const { ctx, fs, back, answer } = atExtensions();
    back("NONE");
    answer(FIRST, "SKIP | 2 | a comment tells it");
    back("WRITTEN");
    ctx.state.close.tested = { head: "base000", dirty: { "src/a.ts": "changed since" } };
    resumeClose(ctx);
    closeStep(ctx);
    fs.writeText(`${WORK}/review/tests.md`, "- Critical | tests/a.test.ts:1 | Test | a works: 1 is not 2 | repair it\n");
    assert.deepEqual(back("FAIL"), ["test-fix.5"]);
    fs.writeText(`${WORK}/notes/test-fix.md`, "TRAP | src/b.ts | ids start at 1\nTRAP | src/c.ts | dates are local\n");
    back("DONE");
    assert.deepEqual(back("PASS"), ["finalize.7"]);
    back("DONE");
    assert.deepEqual(ctx.state.close.end.filter((line) => line.startsWith(MISSED)), [`${MISSED}2.`]);
  });

  it("with build.memory off END lists the instructions without a number of missed findings", () => {
    const { end } = reported([STALE, trap(1)], [], "  memory: false\n");
    assert.deepEqual([end.filter((line) => line.includes("Run npm test")).length, end.filter((line) => line.startsWith(MISSED))], [1, []]);
  });

  it("the outcome of an abandoned run keeps the correction of an instruction confirmed before", () => {
    const { ctx, fs, back, answer } = atExtensions();
    ctx.state.candidates = [STALE, trap(1)];
    back("NONE");
    answer("LOG | 1 | dead-test-script | instruction | CLAUDE.md | open | The named script is gone.", "CORRECTION | 1 | Run node --test");
    back("WRITTEN");
    abandonRun(ctx, []);
    assert.match(fs.readText(`${SPEC_DIR}/outcome.md`) ?? "", /^- instruction \| CLAUDE\.md \| .* \| correction: Run node --test$/m);
  });

  it("an abandoned run leaves no log, one written before it included", () => {
    const { ctx, fs } = corrected();
    abandonRun(ctx, []);
    assert.equal(fs.exists(`${ROOT}/${LOG}`), false);
  });
});

describe("an abandoned run whose end was cut off", () => {
  it("has its phase unbuilt again and keeps what the run left unresolved at its start in the phases file", () => {
    const ctx = fakeCtx({ step: "finalize", phases: "### P1 - One (built)\n\n### P2 - Two\n" });
    ctx.state.close.phase = 1;
    ctx.state.close.problems = [{ kind: "test", detail: "x fails" }];
    abandonRun(ctx, []);
    assert.equal(ctx.fs.readText(PHASES), "### P1 - One\n\n- test | x fails | from P1\n\n### P2 - Two\n");
  });
});

describe("the root cause of the plan", () => {
  const causes = (spec: string) => {
    const git = fakeGit();
    git.changesText = "M\tlib/x.ts";
    const ctx = fakeCtx({ fs: fakeFs({ [`${SPEC_DIR}/spec.md`]: spec }), git });
    closeStep(ctx);
    return ctx.state.candidates;
  };

  it("is one log candidate, its lines joined", () => {
    assert.deepEqual(causes("# P\n\n## Root cause\n\nThe cache outlives\nthe session.\n\n## Assumed\n\n- x\n"), [{ kind: "cause", path: "-", text: "The cache outlives the session." }]);
  });

  it("is none in a plan without the section", () => {
    assert.equal(causes("# P\n\n```\n## Root cause\n\nquoted\n```\n"), undefined);
  });
});
