/*
 * Characterization of runBuild: the directory names in the refusal of a run
 * archived by a call that died in the archive commit, the plan argument, and the
 * record id `start` takes and the session record it opens.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { closeEvent } from "../../../../../viber/skills/full-implementor/scripts/lib/build-close.ts";
import { planArgument, runBuild } from "../../../../../viber/skills/full-implementor/scripts/lib/build-run.ts";
import { freshClose, freshTask, type Close } from "../../../../../viber/skills/full-implementor/scripts/lib/build-state.ts";
import { fakeCtx, fakeFs, fakeGh, fakeGit, fakeRunner, NAME, OWNED, PHASES, ROOT, SPEC_DIR, WORK } from "../../../../fake-ports.ts";

// Changed on purpose: a run is closed in its phase directory, no longer archived: the refusal of an unfinished archive commit is gone.
describe("runBuild", () => {
  it("a call on a phase directory holding outcome.md and no work/state.json: the run is closed, nothing is written", () => {
    const fs = fakeFs({ [`${ROOT}/plan.md`]: PLAN, [`${SPEC_DIR}/spec.md`]: "spec", [`${SPEC_DIR}/outcome.md`]: "# Outcome: Run\n" });
    const before = new Map(fs.files);
    for (const argv of [["plan.md", "start", "s1"], ["plan.md", "T1.coder.1", "DONE"]]) {
      const result = runBuild(argv, ROOT, { fs, git: fakeGit([]), gh: fakeGh(), runner: fakeRunner(fs), tree: { root: () => ROOT, files: () => [] } });
      assert.deepEqual(result, { stdout: "", stderr: "build.sh: the run is closed: docs/specs/run1/P1/outcome.md\n", exit: 2 });
    }
    assert.deepEqual(fs.files, before);
  });

  it("start copies the plan to work/plan.md and commits the phase directory with the phases file the spec names", () => {
    const fs = fakeFs({ [`${ROOT}/plan.md`]: PLAN, [`${SPEC_DIR}/spec.md`]: "# S\n\nPhases: docs/specs/run1/phases.md\n", [PHASES]: "### P1 - One\n" });
    const git = fakeGit([]);
    assert.equal(runBuild(["plan.md", "start", "s1"], ROOT, { fs, git, gh: fakeGh(), runner: fakeRunner(fs), tree: { root: () => ROOT, files: () => [] } }).exit, 0);
    assert.equal(fs.readText(`${WORK}/plan.md`), PLAN);
    assert.equal(fs.exists(`${SPEC_DIR}/plan.md`), false);
    assert.equal(git.commits[0].message, "chore(viber): start run1/P1");
    assert.deepEqual(git.commits[0].paths.slice(0, 2), ["docs/specs/run1/P1", "docs/specs/run1/phases.md"]);
  });

  // The skill is handed the landed plan's lines as its argument: the plan is the path of their `Plan:` line.
  it("reads the plan path from a 'Plan:' line of the argument", () => {
    const run = (plan: string) => {
      const fs = fakeFs({ [`${ROOT}/plan.md`]: "Spec: docs/specs/run1/P1/spec.md\n\n# Plan\n", [`${ROOT}/docs/specs/run1/spec.md`]: "spec" });
      return runBuild([plan, "start", "s1"], ROOT, { fs, git: fakeGit(["docs/specs/run1/P1/outcome.md"]), gh: fakeGh(), runner: fakeRunner(fs), tree: { root: () => ROOT, files: () => [] } }).stderr;
    };
    const read = run("plan.md");
    assert.equal(run("Spec: docs/specs/run1/P1/spec.md Plan: plan.md Issue: #7"), read);
    assert.equal(run("Spec: docs/specs/run1/P1/spec.md\nPlan: plan.md\nIssue: #7"), read);
  });

  // A session once passed the spec and plan paths bare, with no field: the plan is the word holding a `Spec:` line.
  it("reads the plan from bare paths with no 'Plan:' field", () => {
    const fs = fakeFs({ [`${ROOT}/plan.md`]: "Spec: docs/specs/run1/P1/spec.md\n\n# Plan\n", [`${ROOT}/docs/specs/run1/P1/spec.md`]: "spec" });
    const result = runBuild(["docs/specs/run1/P1/spec.md plan.md", "start", "s1"], ROOT, { fs, git: fakeGit([]), gh: fakeGh(), runner: fakeRunner(fs), tree: { root: () => ROOT, files: () => [] } });
    assert.doesNotMatch(result.stderr, /cannot read the plan|no landed plan/);
  });

  it("keeps the whole argument when it reads as a file, though it holds ' Plan:'", () => {
    const fs = fakeFs({ [`${ROOT}/My Plan: v2/plan.md`]: "Spec: docs/specs/run1/P1/spec.md\n\n# Plan\n" });
    const result = runBuild(["My Plan: v2/plan.md", "start", "s1"], ROOT, { fs, git: fakeGit([]), gh: fakeGh(), runner: fakeRunner(fs), tree: { root: () => ROOT, files: () => [] } });
    assert.doesNotMatch(result.stderr, /cannot read the plan/);
  });
});

const PLAN = "Spec: docs/specs/run1/P1/spec.md\n\n# Plan\n\n## Tasks\n\n### T1 - one\nDelivers: x\nCovers: R1\nFiles: src/a.ts\nBlocked-by: none\nTDD: none (shape)\nTests: none\nDoD:\n- it works (R1)\nVerify: true\n";
const STATE = `${WORK}/state.json`;
const KEPT = `${ROOT}/.temp/viber/${NAME}/record.json`;
const recordOf = (id: string): string => `${ROOT}/.temp/viber/records/${id}`;

function started(argv: string[], extra: Record<string, string> = {}) {
  const fs = fakeFs({ [`${ROOT}/plan.md`]: PLAN, [`${ROOT}/docs/specs/run1/P1/spec.md`]: "spec", ...extra });
  const result = runBuild(argv, ROOT, { fs, git: fakeGit([]), gh: fakeGh(), runner: fakeRunner(fs), tree: { root: () => ROOT, files: () => [] } });
  return { fs, result };
}

describe("a call killed in the commit of the end", () => {
  const PENDING = `${ROOT}/.temp/viber/${NAME}/close.json`;

  /** A run whose END died in its commit, and the ports of the next call. */
  function killed() {
    const fs = fakeFs({ [`${ROOT}/plan.md`]: PLAN, [`${SPEC_DIR}/spec.md`]: "spec", [`${SPEC_DIR}/outcome.md`]: "# Outcome: Run\n\n## Summary\n\nDone\n", [STATE]: "{}" });
    const ctx = fakeCtx({ fs, step: "finalize" });
    ctx.state.close.open = ["finalize.1"];
    ctx.state.close.tests = "PASS";
    ctx.git.commit = () => {
      throw new Error("killed");
    };
    assert.throws(() => closeEvent(ctx, "finalize.1", "DONE", ""), /killed/);
    assert.equal(fs.exists(WORK), false);
    const git = fakeGit([]);
    const call = (...argv: string[]) => runBuild(["plan.md", ...argv], ROOT, { fs, git, gh: fakeGh(), runner: fakeRunner(fs), tree: { root: () => ROOT, files: () => [] } });
    return { fs, git, call };
  }

  it("is finished by the next start: the commit and END, then the run is closed", () => {
    const { fs, git, call } = killed();
    assert.equal(call("start", "s1").stdout, "END\nTasks: 0. With problems: 0.\nOutcome: docs/specs/run1/P1/outcome.md\n");
    assert.deepEqual(git.commits, [{ message: "chore(viber): close run1/P1", paths: ["docs/specs/run1/P1"] }]);
    assert.equal(fs.exists(PENDING), false);
    assert.equal(call("start", "s1").stderr, "build.sh: the run is closed: docs/specs/run1/P1/outcome.md\n");
  });

  it("a refusal then is said in its place", () => {
    const { git, call } = killed();
    git.commit = () => ({ kind: "refused", output: "no" });
    assert.equal(call("start", "s1").stdout.split("\n")[2], "Git refused the commit: docs/specs/run1/P1 is left uncommitted.");
  });
});

describe("a decision record whose commit on start was refused", () => {
  it("is taken by the close commit of the files the tasks left: the plan names it, no agent wrote it", () => {
    const plan = `${PLAN.replace("TDD: none (shape)", "TDD: none (no-runtime)")}`.replace("# Plan\n", "# Plan\n\nADR: .temp/viber/run1/adr/0001-x.md\n");
    const fs = fakeFs({ [`${ROOT}/plan.md`]: plan, [`${ROOT}/docs/specs/run1/P1/spec.md`]: "spec", [`${ROOT}/.temp/viber/run1/adr/0001-x.md`]: "# X\n", [`${ROOT}/src/a.ts`]: "a" });
    // Clean at the start, so `before` is empty: the start itself moves the record in.
    const git = fakeGit([]);
    fs.move = ((move) => (from: string, to: string) => (git.dirtyPaths.push("docs/adr/0001-x.md", "docs/adr/stray.md"), move(from, to)))(fs.move);
    const commit = git.commit;
    git.commit = (root, message, paths) => (message === "docs(viber): decision records" ? { kind: "refused", output: "hook said no" } : commit(root, message, paths));
    const ports = { fs, git, gh: fakeGh(), runner: fakeRunner(fs), tree: { root: () => ROOT, files: () => ["src/a.ts"] } };
    assert.equal(runBuild(["plan.md", "start", "s1"], ROOT, ports).exit, 0);
    assert.equal(fs.readText(`${ROOT}/docs/adr/0001-x.md`), "# X\n");
    assert.equal(runBuild(["plan.md", "T1.coder.1", "DONE"], ROOT, ports).exit, 0);
    const left = git.commits.find((each) => each.message === "chore(viber): files the tasks left");
    assert.ok(left?.paths.includes("docs/adr/0001-x.md"));
    assert.ok(!left?.paths.includes("docs/adr/stray.md"));
  });
});

describe("start and the record id", () => {
  it("R1: the call that starts a build is `<plan> start <record-id>`, the usage and the refusals show it", () => {
    assert.equal(started(["plan.md"]).result.stderr, "usage: build.sh <plan> start <record-id>\n       build.sh <plan> <id> <WORD> [<FILES>]\n       build.sh <plan> stop <names>\n");
    assert.equal(started(["plan.md", "T1.coder.1", "DONE"]).result.stderr, "build.sh: no run of this plan: call 'build.sh <plan> start <record-id>' first\n");
    assert.equal(started(["plan.md", "start", "s1"]).result.exit, 0);
  });

  it("R2: a start opens the record file of its id, record.json keeps the id and state.json gains no field", () => {
    const { fs, result } = started(["plan.md", "start", "sess-1"]);
    assert.equal(result.exit, 0);
    // Changed on purpose: an opened record names its run on the first line, which is no entry.
    assert.equal(fs.readText(recordOf("sess-1")), OWNED);
    assert.deepEqual(JSON.parse(fs.readText(KEPT) ?? "null"), { record: "sess-1" });
    assert.deepEqual(Object.keys(JSON.parse(fs.readText(STATE) ?? "null")).sort(), ["base", "before", "close", "started", "tasks"]);
  });

  it("a resumed start with an open task begins the close anew and keeps the moves an interrupted end saved", () => {
    const tidy = { moves: [{ from: "docs/specs/2026-01-01-00-00-00_a", to: "docs/specs/2026/2026-01-01-00-00-00_a" }], files: [] };
    const state = { base: "base000", before: [], tasks: {}, close: { step: "finalize", open: [], seq: 7, round: 0, overruns: { memory: 0, rules: 0 }, ext: 0, tests: "not run", partial: true, found: [], left: [], notes: [], tidy, end: [] } };
    const { fs } = started(["plan.md", "start", "s1"], { [STATE]: JSON.stringify(state) });
    const { close } = JSON.parse(fs.readText(STATE) ?? "null");
    assert.deepEqual([close.step, close.seq, close.partial, close.tidy], ["tasks", 7, false, tidy]);
  });

  it("R4: a resumed start in another session removes the record of the kept id and counts only the new one", () => {
    const { fs, result } = started(["plan.md", "start", "s2"], { [KEPT]: JSON.stringify({ record: "s1" }), [recordOf("s1")]: `${OWNED}/r/a.ts\n` });
    assert.equal(result.exit, 0);
    assert.equal(fs.exists(recordOf("s1")), false);
    // Changed on purpose: the owner line.
    assert.equal(fs.readText(recordOf("s2")), OWNED);
    assert.deepEqual(JSON.parse(fs.readText(KEPT) ?? "null"), { record: "s2" });
  });

  it("R5: a resumed start in the same session keeps what its record holds", () => {
    const { fs, result } = started(["plan.md", "start", "s1"], { [KEPT]: JSON.stringify({ record: "s1" }), [recordOf("s1")]: `${OWNED}/r/a.ts\n` });
    assert.equal(result.exit, 0);
    assert.equal(fs.readText(recordOf("s1")), `${OWNED}/r/a.ts\n`);
    assert.deepEqual(JSON.parse(fs.readText(KEPT) ?? "null"), { record: "s1" });
  });

  it("R3.1: a start with no record id exits 2 with one stderr line and leaves no state.json", () => {
    const { fs, result } = started(["plan.md", "start"]);
    assert.deepEqual(result, { stdout: "", stderr: "build.sh: start takes the record id: build.sh <plan> start <record-id>\n", exit: 2 });
    assert.equal(fs.exists(STATE), false);
  });

  it("R3.2: a start whose record id names no file exits 2 with one stderr line and leaves no state.json", () => {
    for (const id of ["a/b", "..", "a b"]) {
      const { fs, result } = started(["plan.md", "start", id]);
      assert.deepEqual(result, { stdout: "", stderr: `build.sh: ${id} is no record id\n`, exit: 2 });
      assert.equal(fs.exists(STATE), false);
    }
  });

  it("R3.3: a start whose record cannot be written exits 2 with one stderr line and leaves no state.json", () => {
    const fs = fakeFs({ [`${ROOT}/plan.md`]: PLAN, [`${ROOT}/docs/specs/run1/P1/spec.md`]: "spec" });
    const write = fs.writeText;
    fs.writeText = (path, text) => !path.startsWith(`${ROOT}/.temp/viber/records/`) && write(path, text);
    const result = runBuild(["plan.md", "start", "s1"], ROOT, { fs, git: fakeGit([]), gh: fakeGh(), runner: fakeRunner(fs), tree: { root: () => ROOT, files: () => [] } });
    assert.deepEqual(result, { stdout: "", stderr: `build.sh: cannot write ${recordOf("s1")}\n`, exit: 2 });
    assert.equal(fs.exists(STATE), false);
  });
});

describe("a call after the start works on the record it can read", () => {
  const later = (damage: (fs: ReturnType<typeof fakeFs>) => void) => {
    const fs = fakeFs({ [`${ROOT}/plan.md`]: PLAN, [`${ROOT}/docs/specs/run1/P1/spec.md`]: "spec" });
    const ports = { fs, git: fakeGit([]), gh: fakeGh(), runner: fakeRunner(fs), tree: { root: () => ROOT, files: () => [] } };
    assert.equal(runBuild(["plan.md", "start", "s1"], ROOT, ports).exit, 0);
    damage(fs);
    return runBuild(["plan.md", "T1.coder.1", "DONE", "src/a.ts"], ROOT, ports);
  };

  it("R7: a call other than start that finds no record.json prints its blocks with exit 0", () => {
    const result = later((fs) => fs.files.delete(KEPT));
    assert.equal(result.exit, 0);
    assert.equal(result.stderr, "");
    assert.match(result.stdout, /^DISPATCH: viber:task-coder \| id: T1\.coder\.2 /);
  });

  it("R7: a call whose record.json cannot be parsed prints its blocks with exit 0", () => {
    const result = later((fs) => fs.files.set(KEPT, "{ not json"));
    assert.equal(result.exit, 0);
    assert.equal(result.stderr, "");
    assert.match(result.stdout, /^DISPATCH: viber:task-coder \| id: T1\.coder\.2 /);
  });
});

describe("planArgument", () => {
  it("an argument with no 'Plan:' field is the path itself", () => {
    assert.equal(planArgument("docs/specs/run1/P1/work/plan.md"), "docs/specs/run1/P1/work/plan.md");
  });

  it("a Windows path in the field is kept whole, its drive colon is no field", () => {
    assert.equal(planArgument("Spec: docs/s.md Plan: C:\\Users\\me\\plan.md Issue: #7"), "C:\\Users\\me\\plan.md");
    assert.equal(planArgument("Spec: docs/s.md\r\nPlan: C:/plans/my plan.md\r\nIssue: #7"), "C:/plans/my plan.md");
  });

  it("a title holding 'Plan:' yields to the field below it", () => {
    assert.equal(planArgument("# Release Plan: add the exporter\n\nSpec: docs/s.md\nPlan: C:/plans/p.md\nIssue: #7"), "C:/plans/p.md");
    assert.equal(planArgument("# Plan: add the exporter Spec: docs/s.md Plan: C:/plans/p.md Issue: #7"), "C:/plans/p.md");
  });
});

describe("a report of an outdated check over a resume", () => {
  it("stays in the state when start begins its task and the close anew; a state with no such field gets one on a report", () => {
    const { fs } = started(["plan.md", "start", "s1"]);
    assert.ok(!("outdated" in JSON.parse(fs.readText(STATE) ?? "")));
    const ports = { fs, git: fakeGit([]), gh: fakeGh(), runner: fakeRunner(fs), tree: { root: () => ROOT, files: () => [] } };
    fs.writeText(`${WORK}/notes/T1.md`, "OUTDATED | no-foo | R1 orders foo\n");
    assert.equal(runBuild(["plan.md", "T1.coder.1", "LOST"], ROOT, ports).exit, 0);
    fs.remove(`${WORK}/notes`);
    assert.equal(runBuild(["plan.md", "start", "s2"], ROOT, ports).exit, 0);
    assert.deepEqual(JSON.parse(fs.readText(STATE) ?? "").outdated, [{ check: "no-foo", reason: "R1 orders foo" }]);
  });
});

describe("the findings kept for the register over a resume", () => {
  it("stay in the state when start begins its task and the close anew; a state with no such field is read", () => {
    const { fs } = started(["plan.md", "start", "s1"]);
    const ports = { fs, git: fakeGit([]), gh: fakeGh(), runner: fakeRunner(fs), tree: { root: () => ROOT, files: () => [] } };
    const state = JSON.parse(fs.readText(STATE) ?? "");
    assert.ok(!("findings" in state));
    const finding = { review: "T1", text: "- Critical | src/a.ts:3 | Bug | c | fix" };
    fs.writeText(STATE, JSON.stringify({ ...state, tasks: { "1": { ...state.tasks["1"], state: "review", open: "T1.review.2", report: "review/T1-2.md" } } }));
    fs.writeText(`${WORK}/review/T1-2.md`, `${finding.text}\n`);
    assert.equal(runBuild(["plan.md", "T1.review.2", "FAIL"], ROOT, ports).exit, 0);
    assert.equal(runBuild(["plan.md", "start", "s2"], ROOT, ports).exit, 0);
    assert.deepEqual(JSON.parse(fs.readText(STATE) ?? "").findings, [finding]);
  });
});

describe("the final review step over calls and resumes", () => {
  const FIX = `${WORK}/fix/final-review.md`;

  /** A run whose one task is done, its saved close as given. */
  function saved(close: Partial<Close>) {
    const state = { base: "base000", before: [], tasks: { "1": { ...freshTask([], 2), state: "done", sha: "abc1234" } }, close: { ...freshClose(7), ...close } };
    const fs = fakeFs({ [`${ROOT}/plan.md`]: PLAN, [`${SPEC_DIR}/spec.md`]: "spec", [STATE]: JSON.stringify(state) });
    const git = fakeGit([]);
    git.changesText = "M\tsrc/a.ts";
    const call = (...args: string[]) => runBuild(["plan.md", ...args], ROOT, { fs, git, gh: fakeGh(), runner: fakeRunner(fs), tree: { root: () => ROOT, files: () => ["src/a.ts"] } });
    const closeOf = (): Close => JSON.parse(fs.readText(STATE) ?? "null").close;
    return { fs, call, closeOf };
  }

  for (const step of ["final-review", "final-fix"] as const) {
    it(`a start resumed in ${step} prints both blocks, waits for both and holds nothing of the earlier try`, () => {
      const kept = "- run directory | git refused the commit, x is left uncommitted";
      const { fs, call, closeOf } = saved({
        step,
        open: ["code-review.7"],
        found: ["- important | src/old.ts:1 | earlier"],
        notes: [kept, "  hook said no", "- final review | stopped by the user", "- code review | returned no result"],
      });
      const out = call("start", "s1").stdout;
      assert.match(out, /\n\nDISPATCH: viber:final-reviewer \| id: final-review\.8\n[^]*\n\nSKILL: code-review \| id: code-review\.9\nhigh [^\n]*\n$/);
      assert.deepEqual(closeOf().found, []);
      assert.deepEqual(closeOf().notes, [kept, "  hook said no"]);
      // A late return of the earlier try is awaited by nothing.
      assert.equal(call("code-review.7", "FOUND", "1 1").stdout, "WAIT\n");
      fs.writeText(`${WORK}/review/code-review.md`, "- important | src/a.ts:1 | now\n");
      assert.equal(call("code-review.9", "FOUND", "1 1").stdout, "WAIT\n");
      fs.writeText(`${WORK}/review/final.md`, "");
      assert.match(call("final-review.8", "PASS").stdout, /^DISPATCH: viber:task-coder \| id: final-fix\.10 /);
      assert.equal(fs.readText(FIX), "- important | src/a.ts:1 | now\n");
    });
  }

  it("a state of an older version awaiting the final reviewer alone goes on after that one return", () => {
    const { fs, call } = saved({ step: "final-review", open: ["final-review.7"] });
    fs.writeText(`${WORK}/review/final.md`, "- Critical | x | Bug | z | w\n");
    assert.match(call("final-review.7", "FAIL").stdout, /^DISPATCH: viber:task-coder \| id: final-fix\.8 /);
  });
});

describe("a plan with an `Intent:` line", () => {
  const LANDED = PLAN.replace("Spec: docs/specs/run1/P1/spec.md\n\n# Plan\n", [
    "# Plan", "", "Intent: docs/specs/run1/P1/intent.md", "Plan: plan.md", "Phases: docs/specs/run1/phases.md", "",
    "## Requirements", "", "- R1: It works.", "",
    // Lines a contract quotes name neither the run nor its records.
    "## Contracts", "", "The plan's head:", "", "```", "Spec: docs/specs/other/P1/spec.md", "ADR: docs/other.md", "Issue: #9", "```", "",
  ].join("\n"));
  const begin = (extra: Record<string, string> = {}) => {
    const fs = fakeFs({ [`${ROOT}/plan.md`]: LANDED, [`${SPEC_DIR}/intent.md`]: "It should work.\n", [PHASES]: "### P1 - One\n", ...extra });
    const git = fakeGit([]);
    const call = (...argv: string[]) => runBuild(argv, ROOT, { fs, git, gh: fakeGh(), runner: fakeRunner(fs), tree: { root: () => ROOT, files: () => [] } });
    return { fs, git, call };
  };

  it("starts in the directory of its intent.md, the task file cut from the plan alone", () => {
    const { fs, git, call } = begin();
    assert.equal(call("plan.md", "start", "s1").exit, 0);
    assert.match(fs.readText(`${WORK}/tasks/T1.md`) ?? "", /\n- R1: It works\.\n[^]*\n## Contracts\n\nThe plan's head:\n/);
    assert.deepEqual(git.commits[0].paths.slice(0, 2), ["docs/specs/run1/P1", "docs/specs/run1/phases.md"]);
    const outcome = fs.readText(`${SPEC_DIR}/outcome.md`) ?? "";
    assert.match(outcome, /^# Outcome: Plan\n\nPhases: docs\/specs\/run1\/phases\.md\n\n## Tasks\n/);
    assert.doesNotMatch(outcome, /decision record/);
  });

  it("hands the tasks the one mockup of the change and commits it on start; an older run its own copy", () => {
    const drawn = LANDED.replace("R1: It works.", "R1: As prototype.html shows.");
    const cut = (mockup: string) => {
      const { fs, git, call } = begin({ [`${ROOT}/plan.md`]: drawn, [mockup]: "<p>" });
      call("plan.md", "start", "s1");
      return { task: fs.readText(`${WORK}/tasks/T1.md`) ?? "", paths: git.commits[0].paths };
    };
    const shared = cut(`${ROOT}/docs/specs/run1/prototype.html`);
    assert.ok(shared.task.includes("## Mockup\n\ndocs/specs/run1/prototype.html\n"), shared.task);
    assert.deepEqual(shared.paths.slice(0, 3), ["docs/specs/run1/P1", "docs/specs/run1/phases.md", "docs/specs/run1/prototype.html"]);
    assert.ok(cut(`${SPEC_DIR}/prototype.html`).task.includes("## Mockup\n\ndocs/specs/run1/P1/prototype.html\n"));
  });

  it("resumes from the copy in its work directory", () => {
    const { fs, call } = begin();
    call("plan.md", "start", "s1");
    fs.remove(`${ROOT}/plan.md`);
    assert.match(call(`${WORK}/plan.md`, "start", "s2").stdout, /DISPATCH: viber:task-coder \| id: T1\.coder\.2 /);
  });

  it("hands the close agents the plan as their `spec:`", () => {
    const { call } = begin();
    call("plan.md", "start", "s1");
    call("plan.md", "T1.coder.1", "BLOCKED");
    assert.match(call("plan.md", "T1.coder.2", "BLOCKED").stdout, new RegExp(`DISPATCH: viber:finalizer .*\\nspec: ${WORK}/plan\\.md\\n`));
  });

  it("is found among bare paths by that line", () => {
    assert.equal(begin().call("docs/specs/run1/P1/intent.md plan.md", "start", "s1").exit, 0);
  });
});

describe("a plan with a `Spec:` line", () => {
  it("has its task files cut from its spec, on a resume too", () => {
    const spec = "# S\n\n## Requirements\n\n- R1: Old way.\n- R2: More.\n\n## Contracts\n\n- `GET /b` (R2)\n";
    const { fs, result } = started(["plan.md", "start", "s1"], { [`${SPEC_DIR}/spec.md`]: spec });
    assert.equal(result.exit, 0);
    const cut = fs.readText(`${WORK}/tasks/T1.md`) ?? "";
    assert.match(cut, /\n- R1: Old way\.\n[^]*\n## Contracts\n\n- `GET \/b` \(R2\)\n/);
    fs.remove(`${WORK}/tasks`);
    assert.equal(runBuild([`${WORK}/plan.md`, "start", "s2"], ROOT, { fs, git: fakeGit([]), gh: fakeGh(), runner: fakeRunner(fs), tree: { root: () => ROOT, files: () => [] } }).exit, 0);
    assert.equal(fs.readText(`${WORK}/tasks/T1.md`), cut);
  });

  it("hands the close agents its spec", () => {
    const { fs } = started(["plan.md", "start", "s1"]);
    const call = (...argv: string[]) => runBuild(["plan.md", ...argv], ROOT, { fs, git: fakeGit([]), gh: fakeGh(), runner: fakeRunner(fs), tree: { root: () => ROOT, files: () => [] } });
    call("T1.coder.1", "BLOCKED");
    assert.match(call("T1.coder.2", "BLOCKED").stdout, new RegExp(`DISPATCH: viber:finalizer .*\\nspec: ${SPEC_DIR}/spec\\.md\\n`));
  });
});

describe("a stop that names no step", () => {
  const block = (num: number, title: string, file: string): string => `### T${num} - ${title}\nDelivers: x\nCovers: R1\nFiles: ${file}\nBlocked-by: none\nTDD: optional\nTests: unit\nDoD:\n- it works (R1)\nVerify: true => all tests pass\n`;
  const THREE = `Spec: docs/specs/run1/P1/spec.md\n\n# Plan\n\n## Tasks\n\n${[block(1, "one", "src/a.ts"), block(2, "two", "src/b.ts"), block(3, "three", "src/c.ts")].join("\n")}`;
  const UNBUILT = "### P1 - One\n";

  function run(files: Record<string, string>) {
    const fs = fakeFs({ [`${ROOT}/plan.md`]: THREE, [`${SPEC_DIR}/spec.md`]: "Phases: docs/specs/run1/phases.md\n", [PHASES]: UNBUILT, [`${ROOT}/src/a.ts`]: "a", [`${ROOT}/src/b.ts`]: "b", [`${ROOT}/src/c.ts`]: "c", ...files });
    const git = fakeGit([]);
    git.changesText = "M\tsrc/a.ts";
    const call = (...args: string[]) => runBuild(["plan.md", ...args], ROOT, { fs, git, gh: fakeGh(), runner: fakeRunner(fs), tree: { root: () => ROOT, files: () => ["src/a.ts", "src/b.ts", "src/c.ts"] } }).stdout;
    const stateOf = () => JSON.parse(fs.readText(STATE) ?? "null");
    return { fs, git, call, stateOf };
  }

  /** The first task in review, the second with its coder, the third waiting for a free place. */
  function building() {
    const all = run({ [`${ROOT}/.claude/viber.yml`]: "build:\n  parallel: 1\n" });
    all.call("start", "s1");
    all.git.dirtyPaths.push("src/a.ts", "src/b.ts");
    assert.match(all.call("T1.coder.1", "DONE"), /id: T1\.review\.2[^]*id: T2\.coder\.1/);
    return all;
  }

  /** Every task done, the close at the step as given. */
  function closing(close: Partial<Close>) {
    const done = { ...freshTask([], 2), state: "done", sha: "abc1234" };
    return run({ [STATE]: JSON.stringify({ base: "base000", before: [], tasks: { "1": done, "2": done, "3": done }, close: { ...freshClose(7), ...close } }) });
  }

  it("stops every coder and reviewer, starts no independent task and ends the run once each came back", () => {
    const { call } = building();
    assert.equal(call("stop", ""), "STOP\nT1.review.2\nT2.coder.1\n");
    assert.equal(call("T1.review.2", "STOPPED"), "WAIT\n");
    assert.match(call("T2.coder.1", "STOPPED"), /^END\n/);
  });

  it("ends on the reason, the state of each task and the commands that resume and abandon the run", () => {
    const { call } = building();
    call("stop", "");
    call("T1.review.2", "STOPPED");
    assert.equal(
      call("T2.coder.1", "STOPPED"),
      [
        "END",
        "The run is interrupted and stays open.",
        "The user stopped the run.",
        "T1 - one: held (review stopped by the user)",
        "T2 - two: held (stopped by the user)",
        "T3 - three: todo",
        "To resume the run:",
        '/viber:full-implementor "docs/specs/run1/P1/work/plan.md"',
        "To abandon the run:",
        '/viber:full-implementor abandon "docs/specs/run1/P1/work/plan.md"',
        "",
      ].join("\n"),
    );
  });

  it("leaves what a stopped coder changed in the tree and in no commit, the work directory in place", () => {
    const { fs, git, call } = building();
    call("stop", "");
    call("T1.review.2", "STOPPED");
    assert.match(call("T2.coder.1", "STOPPED", "src/b.ts"), /^END\n/);
    assert.deepEqual(git.commits.map(({ message }) => message), ["chore(viber): start run1/P1"]);
    assert.ok(!git.restores.flat().includes("src/b.ts"));
    assert.ok(fs.exists(STATE));
    assert.equal(fs.readText(PHASES), UNBUILT);
  });

  it("takes a result that comes in after it as that of a stopped agent", () => {
    const { git, call } = building();
    call("stop", "");
    assert.equal(call("T1.review.2", "PASS"), "WAIT\n");
    assert.match(call("T2.coder.1", "DONE"), /^END\n/);
    assert.equal(git.commits.length, 1);
  });

  for (const [step, open] of [
    ["final-review", ["final-review.6", "code-review.7"]],
    ["test-fix", ["test-fix.7"]],
    ["writers", ["memory.5", "rules.6", "checks.7"]],
    ["finalize", ["finalize.7"]],
  ] as const)
    it(`in the step ${step} stops ${open.join(", ")}, runs no further step and leaves the run open`, () => {
      const { fs, git, call, stateOf } = closing({ step, open: [...open] });
      assert.equal(call("stop", ""), `${["STOP", ...open].join("\n")}\n`);
      const answers = open.map((id) => call(id, "STOPPED"));
      assert.deepEqual(answers.slice(0, -1), open.slice(1).map(() => "WAIT\n"));
      assert.match(answers[answers.length - 1], /^END\nThe run is interrupted and stays open\./);
      assert.deepEqual(git.commits, []);
      assert.deepEqual([stateOf().close.step, stateOf().close.open], [step, []]);
      assert.equal(fs.readText(PHASES), UNBUILT);
    });

  it("ends at once with no agent awaited", () => {
    assert.match(closing({ step: "writers" }).call("stop", ""), /^END\nThe run is interrupted/);
  });

  it("lets a later start go on with the run", () => {
    const { call, stateOf } = building();
    call("stop", "");
    call("T1.review.2", "STOPPED");
    call("T2.coder.1", "STOPPED");
    assert.deepEqual(stateOf().interrupted, ["The user stopped the run."]);
    assert.match(call("start", "s2"), /DISPATCH: viber:task-coder \| id: T1\.coder\.3 /);
    assert.equal("interrupted" in stateOf(), false);
  });

  it("a stop naming tests, then one naming qa, skips each alone and the run closes in full", () => {
    const { fs, git, call } = closing({ step: "tests", open: ["tests.7"] });
    fs.writeText(`${ROOT}/.claude/viber.yml`, "build:\n  qa: true\n");
    assert.equal(call("stop", "tests"), "STOP\ntests.7\n");
    assert.match(call("tests.7", "STOPPED"), /id: memory\.8\n[^]*id: qa\.9\n/);
    assert.equal(call("stop", "qa"), "STOP\nqa.9\n");
    call("qa.9", "STOPPED");
    assert.match(call("memory.8", "NONE"), /DISPATCH: viber:finalizer \| id: finalize\.10/);
    assert.match(call("finalize.10", "DONE"), /^END\nTasks: 3\. With problems: 0\./);
    assert.equal(git.commits.at(-1)?.message, "chore(viber): close run1/P1");
    assert.match(fs.readText(PHASES) ?? "", /^### P1 - One \(built\)\n/);
  });
});
