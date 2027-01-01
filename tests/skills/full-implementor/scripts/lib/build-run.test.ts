/*
 * Characterization of runBuild: the directory names in the refusal of a run
 * archived by a call that died in the archive commit, the plan argument, and the
 * record id `start` takes and the session record it opens.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { closeEvent } from "../../../../../viber/skills/full-implementor/scripts/lib/build-close.ts";
import { planArgument, runBuild } from "../../../../../viber/skills/full-implementor/scripts/lib/build-run.ts";
import { freshClose, freshTask, readState, type Close } from "../../../../../viber/skills/full-implementor/scripts/lib/build-state.ts";
import { fakeCtx, fakeFs, fakeGh, fakeGit, fakeRunner, keepTrail, NAME, OWNED, PHASES, pushCommit, ROOT, SPEC_DIR, WORK } from "../../../../fake-ports.ts";

// Changed on purpose: a run is closed in its phase directory, no longer archived: the refusal of an unfinished archive commit is gone.
describe("runBuild", () => {
  it("a call on a phase directory holding outcome.md and no work directory: the run is closed, nothing is written", () => {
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

  it("is finished too when the call died removing the work directory, the copy of the plan still there", () => {
    const { fs, call } = killed();
    fs.writeText(`${WORK}/plan.md`, PLAN);
    assert.match(call("start", "s1").stdout, /^END\nTasks: 0\./);
    assert.equal(fs.exists(WORK), false);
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
    assert.equal(started(["plan.md"]).result.stderr, "usage: build.sh <plan> start <record-id>\n       build.sh <plan> <id> <WORD> [<FILES>]\n       build.sh <plan> stop <names>\n       build.sh <plan> abandon\n");
    assert.equal(started(["plan.md", "T1.coder.1", "DONE"]).result.stderr, "build.sh: no run of this plan: call 'build.sh <plan> start <record-id>' first\n");
    assert.equal(started(["plan.md", "start", "s1"]).result.exit, 0);
  });

  it("R2: a start opens the record file of its id, record.json keeps the id and state.json gains no field", () => {
    const { fs, result } = started(["plan.md", "start", "sess-1"]);
    assert.equal(result.exit, 0);
    // Changed on purpose: an opened record names its run on the first line, which is no entry.
    assert.equal(fs.readText(recordOf("sess-1")), OWNED);
    assert.equal(JSON.parse(fs.readText(KEPT) ?? "null").record, "sess-1");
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
    assert.equal(JSON.parse(fs.readText(KEPT) ?? "null").record, "s2");
  });

  it("R5: a resumed start in the same session keeps what its record holds", () => {
    const { fs, result } = started(["plan.md", "start", "s1"], { [KEPT]: JSON.stringify({ record: "s1" }), [recordOf("s1")]: `${OWNED}/r/a.ts\n` });
    assert.equal(result.exit, 0);
    assert.equal(fs.readText(recordOf("s1")), `${OWNED}/r/a.ts\n`);
    assert.equal(JSON.parse(fs.readText(KEPT) ?? "null").record, "s1");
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

describe("the kept findings over a resume", () => {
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

describe("the log candidates over a resume", () => {
  const BUG = "- Critical | src/a.ts:3 | Bug | c | fix";
  const ports = (fs: ReturnType<typeof fakeFs>) => ({ fs, git: fakeGit([]), gh: fakeGh(), runner: fakeRunner(fs), tree: { root: () => ROOT, files: () => [] } });
  const candidates = (fs: ReturnType<typeof fakeFs>) => JSON.parse(fs.readText(STATE) ?? "").candidates;

  it("are the same after an interruption and a start, and after the same lines and findings are read again", () => {
    const { fs } = started(["plan.md", "start", "s1"]);
    const call = (...args: string[]) => assert.equal(runBuild(["plan.md", ...args], ROOT, ports(fs)).exit, 0);
    const reviewed = (seq: number): void => {
      const state = JSON.parse(fs.readText(STATE) ?? "");
      fs.writeText(STATE, JSON.stringify({ ...state, tasks: { "1": { ...state.tasks["1"], state: "review", seq, open: `T1.review.${seq}`, report: `review/T1-${seq}.md` } } }));
      fs.writeText(`${WORK}/review/T1-${seq}.md`, `${BUG}\n`);
      call(`T1.review.${seq}`, "FAIL");
    };
    fs.writeText(`${WORK}/notes/T1.md`, "TRAP | - | the API caps pages\n");
    call("T1.coder.1", "LOST");
    reviewed(3);
    const kept = [{ kind: "trap", path: "-", text: "the API caps pages" }, { kind: "critical", review: "T1", text: BUG, state: "open" }];
    assert.deepEqual(candidates(fs), kept);
    call("stop", "");
    call("T1.coder.4", "STOPPED");
    call("start", "s2");
    assert.deepEqual(candidates(fs), kept);
    reviewed(6);
    assert.deepEqual(candidates(fs), kept);
  });

  /** A run whose coder disputed BUG in `round`, the next review repeating it, resumed by a `start`. */
  function rejected(round: number) {
    const { fs } = started(["plan.md", "start", "s1"]);
    const call = (...args: string[]) => assert.equal(runBuild(["plan.md", ...args], ROOT, ports(fs)).exit, 0);
    const review = (seq: number, report: string, word: string, run: object = {}): void => {
      const state = JSON.parse(fs.readText(STATE) ?? "");
      fs.writeText(STATE, JSON.stringify({ ...state, tasks: { "1": { ...state.tasks["1"], ...run, state: "review", seq, open: `T1.review.${seq}`, report: `review/T1-${seq}.md` } } }));
      fs.writeText(`${WORK}/review/T1-${seq}.md`, report);
      call(`T1.review.${seq}`, word);
    };
    review(3, `${BUG}\n`, "FAIL");
    fs.writeText(`${WORK}/notes/T1.md`, "DISPUTE | src/a.ts:3 | c is awaited\n");
    review(5, `${BUG}\n`, "FAIL", { round });
    call("start", "s2");
    return { fs, review };
  }

  for (const [left, round] of [["at work", 1], ["held", 2]] as const)
    it(`a dispute a review rejected refutes nothing after the start of a task left ${left}`, () => {
      const { fs, review } = rejected(round);
      review(9, "", "PASS");
      assert.deepEqual(candidates(fs), [{ kind: "critical", review: "T1", text: BUG, state: "fixed" }]);
    });

  it("a dispute after a start that found no notes of the task, as on another machine, refutes the finding", () => {
    const { fs, review } = rejected(1);
    fs.remove(`${WORK}/notes`);
    assert.equal(runBuild(["plan.md", "start", "s3"], ROOT, ports(fs)).exit, 0);
    fs.writeText(`${WORK}/notes/T1.md`, "DISPUTE | src/a.ts:3 | c is awaited\n");
    review(9, "", "PASS");
    assert.deepEqual(candidates(fs), [{ kind: "critical", review: "T1", text: BUG, state: "refuted" }]);
  });

  it("a state saved before them gives the findings its notes hold, their further lines too, in the state the notes tell", () => {
    const close = {
      ...freshClose(7),
      step: "finalize",
      tests: "PASS",
      notes: [
        "- final review | Nit | b.ts:4 | n\n  quoted",
        "- code review | not fixed, nit:",
        "  - nit | c.ts:2 | a name",
        "    quoted",
        "- final review | fixed, not reviewed again:",
        "  - Minor | c.ts:1 | Docs | says 200 | say 256",
        "    quoted",
        "- final review | not fixed, left by the coder:",
        "  - Minor | d.ts:1 | Docs | says 1 | say 2",
        "- final review | not fixed, disputed by the coder:",
        "  - Critical | e.ts:1 | Bug | x | y",
        "- dispute | e.ts:1 | x holds",
      ],
    };
    const held = ["- Nit | a.ts:4 | m\n  quoted", "- held | review", "- Critical | f.ts:1 | Bug | x | y", "- Minor | f.ts:2 | Docs | x | y", "  quoted"];
    const state = readState(JSON.stringify({ base: "base000", tasks: { "1": { ...freshTask([], 2), state: "held", why: "review", notes: held } }, close }));
    assert.deepEqual(state?.candidates, [
      { kind: "nit", review: "T1", text: "- Nit | a.ts:4 | m\n  quoted", state: "open" },
      { kind: "minor", review: "T1", text: "- Minor | f.ts:2 | Docs | x | y\n  quoted", state: "open" },
      { kind: "nit", review: "final", text: "- Nit | b.ts:4 | n\n  quoted", state: "open" },
      { kind: "nit", review: "final", text: "- nit | c.ts:2 | a name\n  quoted", state: "open" },
      { kind: "minor", review: "final", text: "- Minor | c.ts:1 | Docs | says 200 | say 256\n  quoted", state: "fixed" },
      { kind: "minor", review: "final", text: "- Minor | d.ts:1 | Docs | says 1 | say 2", state: "open" },
      { kind: "critical", review: "final", text: "- Critical | e.ts:1 | Bug | x | y", state: "refuted" },
    ]);
  });

  it("a state saved before them gives the findings and the judged tests it holds", () => {
    const MINOR = "- Minor | src/b.ts:1 | Docs | says 200 | say 256";
    const OLD = "- pre_existing | src/b.ts:7 | old leak";
    const [fixed, left] = ["- Critical | x | Bug | z | w", "- important | src/a.ts:9 | loop"];
    const state = {
      base: "base000",
      before: [],
      tasks: { "1": { ...freshTask([], 2), state: "done", sha: "abc1234", notes: ["- Nit | src/a.ts:4 | m"] } },
      findings: [{ review: "T1", text: BUG }, { review: "final", text: fixed }, { review: "final", text: left }, { review: "final", text: OLD }],
      minor: [MINOR],
      close: { ...freshClose(7), step: "finalize", tests: "PASS", judged: ["A | old | at base", "B | parallel | other"], problems: [{ kind: "important", detail: "src/a.ts:9 | loop" }], notes: ["- code review | not fixed, nit:", "  - nit | src/c.ts:1 | a name"] },
    };
    const { fs, result } = started(["plan.md", "start", "s1"], { [STATE]: JSON.stringify(state) });
    assert.equal(result.exit, 0);
    assert.deepEqual(candidates(fs), [
      { kind: "critical", review: "T1", text: BUG, state: "fixed" },
      { kind: "critical", review: "final", text: fixed, state: "fixed" },
      { kind: "critical", review: "final", text: left, state: "open" },
      { kind: "pre-existing", review: "final", text: OLD, state: "open" },
      { kind: "minor", review: "tasks", text: MINOR, state: "open" },
      { kind: "nit", review: "T1", text: "- Nit | src/a.ts:4 | m", state: "open" },
      { kind: "nit", review: "final", text: "- nit | src/c.ts:1 | a name", state: "open" },
      { kind: "test", path: "-", text: "A | old | at base" },
    ]);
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

  it("a start with both reviews awaited prints both blocks, waits for both and keeps the notes of the other steps", () => {
    const kept = "- run directory | git refused the commit, x is left uncommitted";
    const { fs, call, closeOf } = saved({ step: "final-review", open: ["final-review.6", "code-review.7"], notes: [kept, "  hook said no"] });
    const out = call("start", "s1").stdout;
    assert.match(out, /\n\nDISPATCH: viber:final-reviewer \| id: final-review\.8\n[^]*\n\nSKILL: code-review \| id: code-review\.9\nhigh [^\n]*\n$/);
    assert.deepEqual(closeOf().notes, [kept, "  hook said no"]);
    // A late return of the earlier try is awaited by nothing.
    assert.equal(call("code-review.7", "FOUND", "1 1").stdout, "WAIT\n");
    fs.writeText(`${WORK}/review/code-review.md`, "- important | src/a.ts:1 | now\n");
    // Changed on purpose: the first candidate lists the findings log.
    assert.equal(call("code-review.9", "FOUND", "1 1").stdout, "TASKS\npending | Write findings log\n\nWAIT\n");
    fs.writeText(`${WORK}/review/final.md`, "");
    assert.match(call("final-review.8", "PASS").stdout, /^DISPATCH: viber:task-coder \| id: final-fix\.10 /);
    assert.equal(fs.readText(FIX), "- important | src/a.ts:1 | now\n");
  });

  it("a state of an older version awaiting the final reviewer alone goes on after that one return", () => {
    const { fs, call } = saved({ step: "final-review", open: ["final-review.7"] });
    fs.writeText(`${WORK}/review/final.md`, "- Critical | x | Bug | z | w\n");
    assert.match(call("final-review.7", "FAIL").stdout, /^TASKS\npending \| Write findings log\n\nDISPATCH: viber:task-coder \| id: final-fix\.8 /);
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
    const { git, call } = begin({ [`${ROOT}/src/a.ts`]: "a" });
    git.changesText = "M\tsrc/a.ts";
    call("plan.md", "start", "s1");
    call("plan.md", "T1.coder.1", "DONE");
    // Changed on purpose: a blocked task interrupts the run, no close agent is sent then.
    assert.match(call("plan.md", "T1.review.2", "PASS").stdout, new RegExp(`DISPATCH: viber:final-reviewer .*\\nspec: ${WORK}/plan\\.md\\n`));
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
    const { fs } = started(["plan.md", "start", "s1"], { [`${ROOT}/src/a.ts`]: "a" });
    const git = fakeGit([]);
    git.changesText = "M\tsrc/a.ts";
    const call = (...argv: string[]) => runBuild(["plan.md", ...argv], ROOT, { fs, git, gh: fakeGh(), runner: fakeRunner(fs), tree: { root: () => ROOT, files: () => [] } });
    call("T1.coder.1", "DONE");
    assert.match(call("T1.review.2", "PASS").stdout, new RegExp(`DISPATCH: viber:final-reviewer .*\\nspec: ${SPEC_DIR}/spec\\.md\\n`));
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
    assert.match(call("tests.7", "STOPPED"), /id: qa\.8\n/);
    assert.equal(call("stop", "qa"), "STOP\nqa.8\n");
    assert.match(call("qa.8", "STOPPED"), /DISPATCH: viber:finalizer \| id: finalize\.9/);
    assert.match(call("finalize.9", "DONE"), /^END\nTasks: 3\. With problems: 0\./);
    assert.equal(git.commits.at(-1)?.message, "chore(viber): close run1/P1");
    assert.match(fs.readText(PHASES) ?? "", /^### P1 - One \(built\)\n/);
  });
});

describe("a task that was not completed", () => {
  const block = (num: number, files: string, after = "none"): string => `### T${num} - task ${num}\nDelivers: x\nCovers: R1\nFiles: ${files}\nBlocked-by: ${after}\nTDD: none (no-runtime)\nTests: none\nDoD:\n- it works (R1)\nVerify: true => all tests pass\n`;
  const LEFT = "chore(viber): files the tasks left";
  const START = "chore(viber): start run1/P1";

  /** A run of these tasks whose commits clean the paths they take; `edit` makes files differ from HEAD, a new one created, `record` notes them as written by an agent. */
  function run(blocks: string[], parallel: number) {
    const paths = ["src/a.ts", "src/b.ts", "src/c.ts", "src/d.ts", "src/stray.ts", "src/half.ts", "src/x/c.ts", "src/x/half.ts"];
    const fs = fakeFs({
      [`${ROOT}/plan.md`]: `Spec: docs/specs/run1/P1/spec.md\n\n# Plan\n\n## Tasks\n\n${blocks.join("\n")}`,
      [`${SPEC_DIR}/spec.md`]: "Phases: docs/specs/run1/phases.md\n",
      [PHASES]: "### P1 - One\n",
      [`${ROOT}/.claude/viber.yml`]: `build:\n  parallel: ${parallel}\n`,
      ...Object.fromEntries(paths.map((path) => [`${ROOT}/${path}`, "x"])),
    });
    const git = fakeGit([]);
    git.changesText = "M\tsrc/b.ts";
    const commit = git.commit;
    git.commit = (root, message, taken) => {
      git.dirtyPaths = git.dirtyPaths.filter((path) => !taken.includes(path));
      return commit(root, message, taken);
    };
    const call = (...args: string[]) => runBuild(["plan.md", ...args], ROOT, { fs, git, gh: fakeGh(), runner: fakeRunner(fs), tree: { root: () => ROOT, files: () => paths } }).stdout;
    const edit = (...files: string[]) => {
      git.dirtyPaths.push(...files);
      for (const path of files.filter((each) => !paths.includes(each))) {
        paths.push(path);
        fs.writeText(`${ROOT}/${path}`, "x");
      }
    };
    const record = (...files: string[]) => {
      edit(...files);
      fs.writeText(recordOf("s1"), `${fs.readText(recordOf("s1"))}${files.map((path) => `${ROOT}/${path}\n`).join("")}`);
    };
    /** Each commit but that of the start, as its subject and the source files it took. */
    const commits = () => git.commits.filter(({ message }) => message !== START).map(({ message, paths: taken }) => [message, ...taken.filter((path) => path.startsWith("src/"))]);
    call("start", "s1");
    return { fs, git, call, edit, record, commits };
  }

  const FOUR = [block(1, "src/a.ts"), block(2, "src/b.ts"), block(3, "src/c.ts"), block(4, "src/d.ts", "T1")];

  const uncompleted: Array<[string, string, (call: (...args: string[]) => string) => string]> = [
    ["stopped by its name", "stopped by the user", (call) => (call("stop", "T1"), call("T1.coder.1", "STOPPED"))],
    ["failed twice", "coder blocked", (call) => (call("T1.coder.1", "BLOCKED"), call("T1.coder.2", "BLOCKED"))],
  ];
  for (const [name, why, fail] of uncompleted)
    it(`${name}: the independent tasks are built, one not started yet too, then the run is interrupted`, () => {
      const { fs, git, call, edit, commits } = run(FOUR, 1);
      edit("src/a.ts");
      assert.match(fail(call), /DISPATCH: viber:task-coder \| id: T2\.coder\.1 /);
      edit("src/b.ts");
      assert.match(call("T2.coder.1", "DONE"), /DISPATCH: viber:task-coder \| id: T3\.coder\.1 /);
      edit("src/c.ts");
      assert.equal(
        call("T3.coder.1", "DONE"),
        [
          "END",
          "The run is interrupted and stays open.",
          `T1 - task 1 was not completed: ${why}.`,
          `T1 - task 1: held (${why})`,
          "T2 - task 2: done abc1234",
          "T3 - task 3: done abc1234",
          "T4 - task 4: skipped (after T1)",
          "To resume the run:",
          '/viber:full-implementor "docs/specs/run1/P1/work/plan.md"',
          "To abandon the run:",
          '/viber:full-implementor abandon "docs/specs/run1/P1/work/plan.md"',
          "",
        ].join("\n"),
      );
      assert.deepEqual(commits(), [["T2 - task 2", "src/b.ts"], ["T3 - task 3", "src/c.ts"]]);
      assert.deepEqual(git.dirtyPaths, ["src/a.ts"]);
      assert.ok(fs.exists(STATE));
      assert.equal(fs.readText(PHASES), "### P1 - One\n");
    });

  const TWO = [block(1, "src/a.ts, src/d.ts"), block(2, "src/b.ts")];

  for (const words of ["T1", ""])
    it(`a path in conflict a completed task changed is committed before END, the files of the other are not (stop "${words}")`, () => {
      const { git, call, edit, commits } = run(TWO, 2);
      edit("src/a.ts", "src/b.ts", "src/d.ts");
      call("T2.coder.1", "DONE", "src/b.ts, src/a.ts");
      call("stop", words);
      assert.match(call("T1.coder.1", "STOPPED"), /^END\n/);
      assert.deepEqual(commits(), [["T2 - task 2", "src/b.ts"], [LEFT, "src/a.ts"]]);
      assert.deepEqual(git.dirtyPaths, ["src/d.ts"]);
    });

  it("a path in conflict the other task's commit took is not committed again with a third one's half-done change", () => {
    const { git, call, edit, commits } = run([...TWO, block(3, "src/a.ts", "T1")], 2);
    edit("src/a.ts", "src/b.ts");
    call("T2.coder.1", "DONE", "src/b.ts, src/a.ts");
    assert.match(call("T1.coder.1", "DONE"), /id: T3\.coder\.1 /);
    edit("src/a.ts");
    assert.match(call("T3.coder.1", "STOPPED"), /^END\n/);
    assert.deepEqual(commits(), [["T2 - task 2", "src/b.ts"], ["T1 - task 1", "src/a.ts", "src/d.ts"]]);
    assert.deepEqual(git.dirtyPaths, ["src/a.ts"]);
  });

  it("a file a completed task did not report is committed, one a stopped coder wrote outside its Files is not", () => {
    const { git, call, record, commits } = run([block(1, "src/a.ts"), block(2, "src/b.ts", "T1")], 1);
    record("src/a.ts", "src/stray.ts");
    call("T1.coder.1", "DONE");
    record("src/b.ts", "src/half.ts");
    assert.match(call("T2.coder.1", "STOPPED"), /^END\n/);
    assert.deepEqual(commits(), [["T1 - task 1", "src/a.ts"], [LEFT, "src/stray.ts"]]);
    assert.deepEqual(git.dirtyPaths, ["src/b.ts", "src/half.ts"]);
  });

  it("a file a completed task did not report is committed too when another coder started before its review ended", () => {
    const { git, call, record, commits } = run([block(1, "src/a.ts").replace("none (no-runtime)", "optional"), block(2, "src/b.ts")], 1);
    record("src/a.ts", "src/stray.ts");
    assert.match(call("T1.coder.1", "DONE", "src/a.ts"), /id: T2\.coder\.1 /);
    record("src/b.ts");
    call("T1.review.2", "PASS");
    assert.match(call("T2.coder.1", "STOPPED"), /^END\n/);
    assert.deepEqual(commits(), [["T1 - task 1", "src/a.ts"], [LEFT, "src/stray.ts"]]);
    assert.deepEqual(git.dirtyPaths, ["src/b.ts"]);
  });

  const asked: Array<[string, string, string[], string[]]> = [
    ["names it: it is in its commit", "src/stray.ts", ["src/a.ts", "src/stray.ts"], ["src/b.ts"]],
    ["leaves it out: it stays in the tree with the uncompleted task", "", ["src/a.ts"], ["src/stray.ts", "src/b.ts"]],
  ];
  for (const [name, files, taken, left] of asked) {
    it(`an unreported file written with two coders at work is asked for, the completed one ${name}`, () => {
      const { fs, git, call, record, commits } = run([block(1, "src/a.ts"), block(2, "src/b.ts")], 2);
      record("src/a.ts", "src/stray.ts", "src/b.ts");
      assert.match(call("T1.coder.1", "DONE", "src/a.ts"), /id: T1\.coder\.2 /);
      assert.match(fs.readText(`${WORK}/fix/T1-check.md`) ?? "", /^- Critical \| src\/stray\.ts \| Files \| .*\n$/);
      call("T1.coder.2", "DONE", files);
      assert.match(call("T2.coder.1", "STOPPED"), /^END\n/);
      assert.deepEqual(commits(), [["T1 - task 1", ...taken]]);
      assert.deepEqual(git.dirtyPaths, left);
    });

    it(`an unreported file is asked for after the other coder was stopped too, the completed one ${name}`, () => {
      const { git, call, record, commits } = run([block(1, "src/a.ts"), block(2, "src/b.ts")], 2);
      record("src/a.ts", "src/stray.ts", "src/b.ts");
      call("T2.coder.1", "STOPPED");
      assert.match(call("T1.coder.1", "DONE", "src/a.ts"), /id: T1\.coder\.2 /);
      assert.match(call("T1.coder.2", "DONE", files), /^END\n/);
      assert.deepEqual(commits(), [["T1 - task 1", ...taken]]);
      assert.deepEqual(git.dirtyPaths, left);
    });
  }

  it("a file its blocked coder left and the next one did not report is committed with what the completed tasks left", () => {
    const { git, call, record, commits } = run([block(1, "src/a.ts"), block(2, "src/b.ts")], 1);
    record("src/a.ts", "src/stray.ts");
    call("T1.coder.1", "BLOCKED");
    call("T1.coder.2", "DONE");
    record("src/b.ts");
    assert.match(call("T2.coder.1", "STOPPED"), /^END\n/);
    assert.deepEqual(commits(), [["T1 - task 1", "src/a.ts"], [LEFT, "src/stray.ts"]]);
    assert.deepEqual(git.dirtyPaths, ["src/b.ts"]);
  });

  it("a file only a stopped coder wrote stays out of the commit of a task whose glob matches it", () => {
    const { git, call, record, commits } = run([block(1, "src/a.ts"), block(2, "src/x/*.ts")], 1);
    record("src/a.ts", "src/x/half.ts");
    call("T1.coder.1", "STOPPED");
    record("src/x/c.ts");
    assert.match(call("T2.coder.1", "DONE", "src/x/c.ts"), /^END\n/);
    assert.deepEqual(commits(), [["T2 - task 2", "src/x/c.ts"]]);
    assert.deepEqual(git.dirtyPaths, ["src/a.ts", "src/x/half.ts"]);
  });

  const later: Array<[string, string, string, string]> = [
    ["a literal path", "src/a.ts, src/d.ts", "src/a.ts", "src/d.ts"],
    ["a glob", "src/x/*.ts", "src/x/half.ts", "src/x/c.ts"],
  ];
  for (const [name, files, half, written] of later)
    it(`a file ${name} of a stopped task's Files holds is committed when only a later coder wrote it, unreported`, () => {
      const { git, call, record, commits } = run([block(1, files), block(2, "src/b.ts")], 1);
      record(half);
      call("T1.coder.1", "STOPPED");
      record("src/b.ts", written);
      assert.match(call("T2.coder.1", "DONE", "src/b.ts"), /^END\n/);
      assert.deepEqual(commits(), [["T2 - task 2", "src/b.ts"], [LEFT, written]]);
      assert.deepEqual(git.dirtyPaths, [half]);
    });

  it("a file of a stopped task's Files is committed when a blocked coder of a later task wrote it and its next one did not report it", () => {
    const { git, call, record, commits } = run(TWO, 1);
    record("src/a.ts");
    call("T1.coder.1", "STOPPED");
    record("src/b.ts", "src/d.ts");
    call("T2.coder.1", "BLOCKED");
    assert.match(call("T2.coder.2", "DONE"), /^END\n/);
    assert.deepEqual(commits(), [["T2 - task 2", "src/b.ts"], [LEFT, "src/d.ts"]]);
    assert.deepEqual(git.dirtyPaths, ["src/a.ts"]);
  });

  const both: Array<[string, string, string[], string[]]> = [
    ["names it: it is in its commit", "src/b.ts, src/d.ts", ["src/b.ts", "src/d.ts"], ["src/a.ts"]],
    ["leaves it out: it stays in the tree", "src/b.ts", ["src/b.ts"], ["src/a.ts", "src/d.ts"]],
  ];
  for (const [name, files, taken, left] of both)
    it(`a file of a stopped task's Files that its coder and a later one wrote is asked for, the later one ${name}`, () => {
      const { fs, git, call, record, commits } = run(TWO, 1);
      record("src/a.ts", "src/d.ts");
      call("T1.coder.1", "STOPPED");
      fs.writeText(recordOf("s1"), `${fs.readText(recordOf("s1"))}${ROOT}/src/d.ts\n`);
      record("src/b.ts");
      assert.match(call("T2.coder.1", "DONE", "src/b.ts"), /id: T2\.coder\.2 /);
      assert.match(fs.readText(`${WORK}/fix/T2-check.md`) ?? "", /^- Critical \| src\/d\.ts \| Files \| .*\n$/);
      assert.match(call("T2.coder.2", "DONE", files), /^END\n/);
      assert.deepEqual(commits(), [["T2 - task 2", ...taken]]);
      assert.deepEqual(git.dirtyPaths, left);
    });

  const CROSSED = [block(1, "src/x/*.ts"), block(2, "src/b.ts, src/*/new-*.ts")];

  it("a file only a stopped coder wrote stays out of the commit of a task when a glob of both matches it", () => {
    const { git, call, record, commits } = run(CROSSED, 1);
    record("src/x/new-half.ts");
    call("T1.coder.1", "STOPPED");
    record("src/b.ts");
    assert.match(call("T2.coder.1", "DONE", "src/b.ts"), /^END\n/);
    assert.deepEqual(commits(), [["T2 - task 2", "src/b.ts"]]);
    assert.deepEqual(git.dirtyPaths, ["src/x/new-half.ts"]);
  });

  it("a file a glob of two tasks at work matches is asked for, one the completed task leaves out stays in the tree with the uncompleted one", () => {
    const { git, call, record, commits } = run(CROSSED, 2);
    record("src/b.ts", "src/x/new-half.ts");
    assert.match(call("T2.coder.1", "DONE", "src/b.ts"), /id: T2\.coder\.2 /);
    call("T2.coder.2", "DONE", "src/b.ts");
    assert.match(call("T1.coder.1", "STOPPED"), /^END\n/);
    assert.deepEqual(commits(), [["T2 - task 2", "src/b.ts"]]);
    assert.deepEqual(git.dirtyPaths, ["src/x/new-half.ts"]);
  });

  it("a glob match of a task in review is in its commit when a coder of a task whose glob matches it too was sent again meanwhile", () => {
    const reviewed = (files: string, num: number) => block(num, files).replace("none (no-runtime)", "optional");
    const { fs, git, call, record, commits } = run([reviewed("src/x/*.ts", 1), reviewed("src/*/new-*.ts", 2)], 1);
    record("src/x/c.ts");
    assert.match(call("T1.coder.1", "DONE"), /id: T2\.coder\.1 /);
    record("src/x/new-half.ts");
    call("T2.coder.1", "DONE");
    fs.writeText(`${WORK}/review/T1-2.md`, "- Critical | src/x/c.ts:1 | DoD.1 | wrong | fix\n");
    assert.match(call("T1.review.2", "FAIL"), /id: T1\.coder\.3 /);
    call("T2.review.2", "PASS");
    assert.match(call("T1.coder.3", "STOPPED"), /^END\n/);
    assert.deepEqual(commits(), [["T2 - task 2", "src/x/new-half.ts"]]);
    assert.deepEqual(git.dirtyPaths, ["src/x/c.ts"]);
  });

  it("the files of a task held after its review stay in the tree when a coder at work meanwhile does not name them", () => {
    const { fs, git, call, record, commits } = run([block(1, "src/a.ts").replace("none (no-runtime)", "optional"), block(2, "src/b.ts")], 2);
    record("src/a.ts", "src/b.ts");
    for (const seq of [1, 3, 5]) {
      call(`T1.coder.${seq}`, "DONE");
      fs.writeText(`${WORK}/review/T1-${seq + 1}.md`, "- Critical | src/a.ts:1 | DoD.1 | wrong | fix\n");
      call(`T1.review.${seq + 1}`, "FAIL");
    }
    assert.match(call("T2.coder.1", "DONE"), /id: T2\.coder\.2 /);
    assert.match(call("T2.coder.2", "DONE"), /^END\n/);
    assert.deepEqual(commits(), [["T2 - task 2", "src/b.ts"]]);
    assert.deepEqual(git.dirtyPaths, ["src/a.ts"]);
  });

  it("a file two uncompleted returns may have left stays in the tree when the coder sent again does not name it", () => {
    const { git, call, record, commits } = run([block(1, "src/a.ts"), block(2, "src/b.ts")], 2);
    record("src/a.ts", "src/b.ts", "src/stray.ts");
    call("T2.coder.1", "BLOCKED");
    call("T1.coder.1", "STOPPED");
    call("T2.coder.2", "DONE");
    assert.match(call("T2.coder.3", "DONE"), /^END\n/);
    assert.deepEqual(commits(), [["T2 - task 2", "src/b.ts"]]);
    assert.deepEqual(git.dirtyPaths, ["src/a.ts", "src/stray.ts"]);
  });

  it("a refused commit of what the completed tasks left is noted and tried again at the next interruption", () => {
    const { fs, git, call, edit, commits } = run(TWO, 2);
    edit("src/a.ts", "src/b.ts");
    call("T2.coder.1", "DONE", "src/b.ts, src/a.ts");
    const { commit } = git;
    git.commit = () => ({ kind: "refused", output: "no" });
    assert.match(call("T1.coder.1", "STOPPED"), /^END\n/);
    assert.match(JSON.parse(fs.readText(STATE) ?? "null").close.notes.join("\n"), /git refused the commit of the files the tasks left \| src\/a\.ts/);
    git.commit = commit;
    assert.match(call("start", "s2"), /id: T1\.coder\.2 /);
    assert.match(call("T1.coder.2", "STOPPED"), /^END\n/);
    assert.deepEqual(commits().at(-1), [LEFT, "src/a.ts"]);
  });

  describe("in a resumed run", () => {
    const dispatched = (out: string): string[] => [...out.matchAll(/^DISPATCH: .*? \| id: (\S+)/gm)].map(([, id]) => id);
    /** The `half-done:` line of the dispatch `id`; undefined with none. */
    const halfOf = (out: string, id: string): string | undefined => /^half-done: .*$/m.exec(out.split(/\n\n(?=DISPATCH: )/).find((block) => block.includes(`| id: ${id} `)) ?? "")?.[0];

    it("sends the coder of each uncompleted task whose turn has come and no agent for a completed one", () => {
      const { call, edit } = run([...FOUR, block(5, "src/x/c.ts")], 3);
      edit("src/a.ts", "src/b.ts", "src/c.ts");
      call("T1.coder.1", "STOPPED");
      call("T2.coder.1", "DONE");
      call("T3.coder.1", "STOPPED");
      assert.match(call("T5.coder.1", "DONE"), /^END\n/);
      assert.deepEqual(dispatched(call("start", "s2")), ["T1.coder.2", "T3.coder.2"]);
    });

    it("the new coder is told the files the stopped one left, one only the closed session record held included", () => {
      const { call, record } = run([block(1, "src/a.ts"), block(2, "src/b.ts")], 1);
      record("src/a.ts", "src/half.ts");
      call("T1.coder.1", "STOPPED");
      assert.match(call("T2.coder.1", "STOPPED"), /^END\n/);
      const resumed = call("start", "s2");
      assert.equal(halfOf(resumed, "T1.coder.2"), "half-done: src/a.ts, src/half.ts");
      assert.equal(halfOf(call("T1.coder.2", "STOPPED"), "T2.coder.2"), undefined);
    });

    it("each new coder is told only its own task's files when two were at work and the higher task stopped first", () => {
      const { call, record } = run([block(1, "src/a.ts"), block(2, "src/b.ts, src/y/*.ts")], 2);
      record("src/a.ts", "src/b.ts", "src/y/c.ts");
      call("T2.coder.1", "STOPPED");
      assert.match(call("T1.coder.1", "STOPPED"), /^END\n/);
      const resumed = call("start", "s2");
      assert.equal(halfOf(resumed, "T1.coder.2"), "half-done: src/a.ts");
      assert.equal(halfOf(resumed, "T2.coder.2"), "half-done: src/b.ts, src/y/c.ts");
    });

    it("the new coder is told the files of one whose session died with no END", () => {
      const { call, record } = run([block(1, "src/a.ts")], 1);
      record("src/a.ts", "src/half.ts");
      assert.equal(halfOf(call("start", "s2"), "T1.coder.2"), "half-done: src/a.ts, src/half.ts");
    });

    it("a file changed before the build that the stopped coder wrote is told only when the plan names it", () => {
      const { fs, git, call } = run([block(1, "src/a.ts")], 1);
      const state = JSON.parse(fs.readText(STATE) ?? "null");
      fs.writeText(STATE, JSON.stringify({ ...state, before: ["src/a.ts", "src/half.ts"] }));
      git.dirtyPaths.push("src/a.ts", "src/half.ts");
      fs.writeText(recordOf("s1"), `${fs.readText(recordOf("s1"))}${ROOT}/src/a.ts\n${ROOT}/src/half.ts\n`);
      call("T1.coder.1", "STOPPED", "src/half.ts");
      assert.equal(halfOf(call("start", "s2"), "T1.coder.2"), "half-done: src/a.ts");
    });

    it("the files are told again over a second interruption, one put back to HEAD meanwhile is not", () => {
      const { git, call, record } = run([block(1, "src/a.ts")], 1);
      record("src/a.ts", "src/half.ts", "src/stray.ts");
      call("T1.coder.1", "STOPPED");
      call("start", "s2");
      call("T1.coder.2", "STOPPED");
      git.dirtyPaths = git.dirtyPaths.filter((path) => path !== "src/stray.ts");
      assert.equal(halfOf(call("start", "s3"), "T1.coder.3"), "half-done: src/a.ts, src/half.ts");
    });

    it("a task that had failed twice is held again only after two more failed attempts", () => {
      const { call } = run([block(1, "src/a.ts")], 1);
      call("T1.coder.1", "BLOCKED");
      assert.match(call("T1.coder.2", "BLOCKED"), /^END\n/);
      assert.deepEqual(dispatched(call("start", "s2")), ["T1.coder.3"]);
      assert.deepEqual(dispatched(call("T1.coder.3", "BLOCKED")), ["T1.coder.4"]);
      assert.match(call("T1.coder.4", "BLOCKED"), /^END\n[^]*T1 - task 1: held \(coder blocked\)/);
    });

    it("the commit of the task takes its half-done files, unreported and changed by the user since, and no file of the user", () => {
      const { fs, git, call, edit, record, commits } = run([block(1, "src/a.ts")], 1);
      record("src/a.ts", "src/half.ts");
      edit("src/mine-before.ts");
      call("T1.coder.1", "STOPPED");
      fs.writeText(`${ROOT}/src/half.ts`, "the user's fix");
      edit("src/mine-after.ts");
      call("start", "s2");
      // It is asked once for the files nothing names, and leaves them out.
      assert.deepEqual(dispatched(call("T1.coder.2", "DONE")), ["T1.coder.3"]);
      call("T1.coder.3", "DONE");
      assert.deepEqual(commits(), [["T1 - task 1", "src/a.ts", "src/half.ts"]]);
      assert.equal(fs.readText(`${ROOT}/src/half.ts`), "the user's fix");
      assert.deepEqual(git.dirtyPaths, ["src/mine-before.ts", "src/mine-after.ts"]);
    });

    it("two tasks that may have left the same file go one after the other, the first commit takes it", () => {
      const { call, record, commits } = run([block(1, "src/a.ts"), block(2, "src/b.ts")], 2);
      record("src/a.ts", "src/b.ts", "src/half.ts");
      call("start", "s2");
      const first = call("start", "s3");
      assert.deepEqual(dispatched(first), ["T1.coder.3"]);
      assert.equal(halfOf(first, "T1.coder.3"), "half-done: src/a.ts, src/half.ts");
      const second = call("T1.coder.3", "DONE");
      assert.equal(halfOf(second, "T2.coder.2"), "half-done: src/b.ts");
      assert.deepEqual(commits(), [["T1 - task 1", "src/a.ts", "src/half.ts"]]);
    });

    it("the half-done file of a task not sent again yet stays out of the commit of another one that wrote it and leaves it out", () => {
      const { fs, call, record, commits } = run([block(1, "src/x/*.ts"), block(2, "src/b.ts")], 1);
      call("T1.coder.1", "STOPPED");
      record("src/b.ts", "src/x/half.ts");
      call("T2.coder.1", "STOPPED", "src/b.ts, src/x/half.ts");
      call("start", "s2");
      fs.writeText(recordOf("s2"), `${fs.readText(recordOf("s2"))}${ROOT}/src/x/half.ts\n`);
      assert.deepEqual(dispatched(call("T1.coder.2", "DONE")), ["T1.coder.3"]);
      const next = call("T1.coder.3", "DONE");
      assert.deepEqual(commits(), []);
      assert.equal(halfOf(next, "T2.coder.2"), "half-done: src/b.ts, src/x/half.ts");
    });
  });
});

describe("a run resumed in a final step", () => {
  const CRITICAL = "- Critical | src/a.ts:1 | Bug | x | y\n";
  const FAILURE = "- Critical | src/a.ts:1 | Test | adds: 1 is not 2 | npm test\n";
  const TWO_EXTENSIONS = "build:\n  extensions:\n    - docs\n    - lint\n";
  const agents = { [`${ROOT}/.claude/agents/docs.md`]: "x", [`${ROOT}/.claude/agents/lint.md`]: "x" };

  /** A run whose one task is done, resumed at `step`, over a git that knows the text of each file at each commit. */
  function resumed(step: Close["step"], yaml = "build:\n  qa: true\n", files: Record<string, string> = {}, extra: object = {}) {
    const state = { base: "c0", before: [], tasks: { "1": { ...freshTask([], 2), state: "done", sha: "abc1234" } }, close: { ...freshClose(0), step }, ...extra };
    const fs = fakeFs({ [`${ROOT}/plan.md`]: PLAN, [`${SPEC_DIR}/spec.md`]: "spec", [STATE]: JSON.stringify(state), [`${ROOT}/.claude/viber.yml`]: yaml, [`${ROOT}/src/a.ts`]: "a", ...files });
    const tree = (): Map<string, string> => new Map([...fs.files].filter(([path]) => !path.startsWith(`${ROOT}/.temp/`)).map(([path, text]) => [path.slice(ROOT.length + 1), text]));
    // The task's commit c1 changed src/a.ts since the base c0.
    const history = [new Map([...tree(), ["src/a.ts", "old"]]), tree()];
    const differing = (one: Map<string, string>, other: Map<string, string>): string[] => [...new Set([...one.keys(), ...other.keys()])].filter((path) => one.get(path) !== other.get(path));
    const under = (path: string, paths: string[]): boolean => paths.some((each) => each === "." || path === each || path.startsWith(`${each.replace(/\/$/, "")}/`));
    const git = fakeGit();
    git.head = () => `c${history.length - 1}`;
    git.dirty = (_root, paths) => differing(history[history.length - 1], tree()).filter((path) => under(path, paths));
    git.changes = (_root, base) => differing(history[Number(base.slice(1))], history[history.length - 1]).map((path) => `M\t${path}`).join("\n");
    git.sizeAtHead = (_root, path) => history[history.length - 1].get(path)?.length ?? null;
    git.commit = (_root, message, paths) => {
      const next = new Map(history[history.length - 1]);
      for (const path of git.dirty(ROOT, paths)) {
        const text = tree().get(path);
        if (text === undefined) next.delete(path);
        else next.set(path, text);
      }
      history.push(next);
      git.commits.push({ message, paths });
      return { kind: "done", sha: `c${history.length - 1}` };
    };
    let session = 1;
    const call = (...args: string[]): string => {
      const { stdout, stderr } = runBuild(["plan.md", ...args], ROOT, { fs, git, gh: fakeGh(), runner: fakeRunner(fs), tree: { root: () => ROOT, files: () => ["src/a.ts"] } });
      assert.equal(stderr, "");
      return stdout;
    };
    const write = (path: string, text: string): void => void fs.writeText(`${ROOT}/${path}`, text);
    /** An agent's write, which the hook records. */
    const record = (path: string, text: string): void => {
      write(path, text);
      fs.writeText(recordOf(`s${session}`), `${fs.readText(recordOf(`s${session}`))}${ROOT}/${path}\n`);
    };
    const open = (): string[] => JSON.parse(fs.readText(STATE) ?? "null").close.open;
    /** The return of the awaited agent `name`. */
    const back = (name: string, word: string, value = ""): string => call(open().find((id) => id.startsWith(`${name}.`)) ?? name, word, value);
    const start = (): string => call("start", `s${++session}`);
    /** The user stops the whole run, every agent comes back and the run ends. */
    const interrupt = (): void => {
      let out = call("stop", "");
      for (const id of open()) out = call(id, "STOPPED");
      assert.match(out, /^END\nThe run is interrupted/);
    };
    call("start", "s1");
    return { fs, git, call, write, record, back, start, interrupt };
  }

  /** The names of the agents a printout dispatches. */
  const sent = (out: string): string[] => [...out.matchAll(/^(?:DISPATCH|SKILL): \S+ \| id: (\S+)\.\d+/gm)].map((match) => match[1]);

  const CHECK = ".claude/checks/defs/no-foo.mts";
  const REPORTED = { outdated: [{ check: "no-foo", reason: "R1 orders foo" }] };
  const CHECKED = { [`${ROOT}/.claude/checks/run.test.mts`]: "runner", [`${ROOT}/${CHECK}`]: "violated", [`${ROOT}/.claude/rules/viber/check-no-foo.md`]: "---\npaths: **\n---\nNever foo.\n" };

  /** At the writers, the final test run passed on the tree as it stands: qa and checks awaited. */
  function atWriters(files: Record<string, string> = {}, before: (run: ReturnType<typeof resumed>) => void = () => {}) {
    const run = resumed("final-review", undefined, { ...CHECKED, ...files }, REPORTED);
    before(run);
    run.back("final-review", "PASS");
    run.back("code-review", "FOUND", "0 0");
    assert.deepEqual(sent(run.back("tests", "PASS")), ["qa", "checks"]);
    return run;
  }

  it("interrupted while the final fix is made: its coder alone is sent, with the findings and the half-done files its commit then takes", () => {
    const { fs, git, record, back, start, interrupt } = resumed("final-review");
    fs.writeText(`${WORK}/review/final.md`, CRITICAL);
    back("final-review", "FAIL");
    assert.deepEqual(sent(back("code-review", "FOUND", "0 0")), ["final-fix"]);
    record("src/half.ts", "half");
    interrupt();
    const out = start();
    assert.deepEqual(sent(out), ["final-fix"]);
    assert.match(out, /^half-done: src\/half\.ts$/m);
    assert.equal(fs.readText(`${WORK}/fix/final-review.md`), CRITICAL);
    assert.deepEqual(sent(back("final-fix", "DONE")), ["tests"]);
    assert.ok(git.commits.find(({ message }) => message === "fix(viber): final review")?.paths.includes("src/half.ts"));
  });

  it("interrupted while a failure is repaired, nothing changed: the repair coder alone is sent, with the failure", () => {
    const { fs, back, start, interrupt } = resumed("tests");
    fs.writeText(`${WORK}/review/tests.md`, FAILURE);
    assert.deepEqual(sent(back("tests", "FAIL")), ["test-fix"]);
    interrupt();
    assert.deepEqual(sent(start()), ["test-fix"]);
    assert.equal(fs.readText(`${WORK}/fix/tests-1.md`), FAILURE);
  });

  it("interrupted while the outcome is finalized: the finalizer alone is sent", () => {
    const { back, start, interrupt } = atWriters();
    back("checks", "STOPPED");
    assert.deepEqual(sent(back("qa", "NONE")), ["finalize"]);
    interrupt();
    assert.deepEqual(sent(start()), ["finalize"]);
  });

  it("one final review had returned: the other alone is sent and the findings of the first are fixed", () => {
    const { fs, back, start, interrupt } = resumed("final-review");
    fs.writeText(`${WORK}/review/final.md`, CRITICAL);
    back("final-review", "FAIL");
    interrupt();
    assert.deepEqual(sent(start()), ["code-review"]);
    assert.deepEqual(sent(back("code-review", "FOUND", "0 0")), ["final-fix"]);
    assert.equal(fs.readText(`${WORK}/fix/final-review.md`), CRITICAL);
  });

  for (const [how, ends] of [["interrupted", true], ["left by a session that died", false]] as const)
    it(`one writer had returned, the run ${how}: the other alone is sent`, () => {
      const { back, start, interrupt } = atWriters();
      back("qa", "NONE");
      if (ends) interrupt();
      assert.deepEqual(sent(start()), ["checks"]);
      assert.deepEqual(sent(back("checks", "STOPPED")), ["finalize"]);
    });

  it("the check-writer had returned beside another writer: it is not sent again and its work is committed after that one", () => {
    const { fs, git, record, back, start, interrupt } = atWriters();
    record(CHECK, "allows foo");
    fs.writeText(`${WORK}/checks.md`, "ruled: no-foo | corrected | known: 0 | a\n");
    back("checks", "DONE");
    interrupt();
    assert.deepEqual(sent(start()), ["qa"]);
    assert.deepEqual(sent(back("qa", "NONE")), ["finalize"]);
    assert.ok(git.commits.find(({ message }) => message === "chore(viber): project checks")?.paths.includes(CHECK));
  });

  it("one extension of a step had returned: the other alone is sent, then the finalizer", () => {
    const { back, start, interrupt } = resumed("tests", TWO_EXTENSIONS, agents);
    assert.deepEqual(sent(back("tests", "PASS")), ["ext.docs", "ext.lint"]);
    back("ext.docs", "NONE");
    interrupt();
    assert.deepEqual(sent(start()), ["ext.lint"]);
    assert.deepEqual(sent(back("ext.lint", "NONE")), ["finalize"]);
  });

  for (const [name, change] of [
    ["a commit", ({ git, write }) => (write("src/a.ts", "new"), void git.commit(ROOT, "mine", ["src/a.ts"]))],
    ["an uncommitted edit", ({ write }) => write("src/a.ts", "new")],
    ["a further edit of a file not committed at the test run", ({ write }) => write("src/open.ts", "two")],
  ] as Array<[string, (run: ReturnType<typeof resumed>) => void]>)
    it(`${name} after the final test run: the tester is sent once, then the writer that had not returned`, () => {
      const run = atWriters({}, ({ write }) => write("src/open.ts", "one"));
      run.back("qa", "NONE");
      run.interrupt();
      change(run);
      assert.deepEqual(sent(run.start()), ["tests"]);
      assert.deepEqual(sent(run.back("tests", "PASS")), ["checks"]);
      run.interrupt();
      assert.deepEqual(sent(run.start()), ["checks"]);
    });

  it("the repeated final test run fails: a repair round opens, then the run goes on at the interrupted step, a second interruption meanwhile or not", () => {
    const { fs, write, back, start, interrupt } = atWriters();
    back("qa", "NONE");
    interrupt();
    write("src/a.ts", "new");
    start();
    interrupt();
    assert.deepEqual(sent(start()), ["tests"]);
    fs.writeText(`${WORK}/review/tests.md`, FAILURE);
    assert.deepEqual(sent(back("tests", "FAIL")), ["test-fix"]);
    assert.deepEqual(sent(back("test-fix", "DONE")), ["tests"]);
    assert.deepEqual(sent(back("tests", "PASS")), ["checks"]);
  });

  for (const [name, step, atWork] of [
    ["final-fix", "final-review", ({ fs, back }) => (fs.writeText(`${WORK}/review/final.md`, CRITICAL), back("final-review", "FAIL"), back("code-review", "FOUND", "0 0"))],
    ["test-fix", "tests", ({ fs, back }) => (fs.writeText(`${WORK}/review/tests.md`, FAILURE), back("tests", "FAIL"))],
  ] as Array<[string, Close["step"], (run: ReturnType<typeof resumed>) => string]>)
    it(`an interrupted ${name} goes on from its files, one the user had changed before the run included, which no commit holds until it returns DONE`, () => {
      const run = resumed(step, undefined, {}, { before: ["src/a.ts"] });
      assert.deepEqual(sent(atWork(run)), [name]);
      run.record("src/a.ts", "half");
      run.record("src/new.ts", "half");
      const commits = run.git.commits.length;
      run.interrupt();
      const out = run.start();
      assert.deepEqual(sent(out), [name]);
      assert.deepEqual(/^half-done: (.*)$/m.exec(out)?.[1].split(", ").sort(), ["src/a.ts", "src/new.ts"]);
      assert.equal(run.git.commits.length, commits);
      assert.deepEqual(sent(run.back(name, "DONE")), ["tests"]);
      assert.equal(run.git.commits.length, commits + 1);
      assert.deepEqual(run.git.dirty(ROOT, ["src"]), []);
    });

  it("an interrupted repair of failing tests goes on from a file a blocked final fix had left changed too, and its commit takes it", () => {
    const { fs, git, record, back, start, interrupt } = resumed("final-review");
    fs.writeText(`${WORK}/review/final.md`, CRITICAL);
    back("final-review", "FAIL");
    back("code-review", "FOUND", "0 0");
    record("src/a.ts", "blocked");
    assert.deepEqual(sent(back("final-fix", "BLOCKED")), ["tests"]);
    fs.writeText(`${WORK}/review/tests.md`, FAILURE);
    assert.deepEqual(sent(back("tests", "FAIL")), ["test-fix"]);
    record("src/a.ts", "half");
    record("src/new.ts", "half");
    interrupt();
    assert.deepEqual(/^half-done: (.*)$/m.exec(start())?.[1].split(", ").sort(), ["src/a.ts", "src/new.ts"]);
    back("test-fix", "DONE");
    assert.deepEqual(git.dirty(ROOT, ["src"]), []);
  });

  for (const [how, ends] of [["interrupted", true], ["left by a session that died", false]] as const)
    it(`a half-done repair of failing tests ${how} is sent the same failures and uses up no repair round`, () => {
      const { fs, record, back, start, interrupt } = resumed("tests");
      const fail = (): string[] => (fs.writeText(`${WORK}/review/tests.md`, FAILURE), sent(back("tests", "FAIL")));
      assert.deepEqual(fail(), ["test-fix"]);
      record("src/a.ts", "half");
      if (ends) interrupt();
      assert.deepEqual(sent(start()), ["test-fix"]);
      assert.equal(fs.readText(`${WORK}/fix/tests-1.md`), FAILURE);
      assert.deepEqual(sent(back("test-fix", "DONE")), ["tests"]);
      assert.deepEqual(fail(), ["test-fix"]);
      back("test-fix", "DONE");
      assert.deepEqual(fail(), ["qa"]);
    });

  for (const [name, change] of [
    ["nothing", () => {}],
    ["a memory file, a rule and a check", ({ write }) => {
      for (const path of ["src/CLAUDE.md", ".claude/rules/viber/a.md", ".claude/checks/defs/no-foo.mts"]) write(path, "x");
    }],
    ["the findings log of a build", ({ write }) => write(".claude/memory/log/run0-P1.md", "x")],
    ["the qa.md of the run", ({ write }) => write("docs/specs/run1/P1/qa.md", "x")],
    ["the phases file the end creates for a plan that names none", ({ write }) => write("docs/specs/run1/phases.md", "x")],
    ["the commit of a file as it was tested", ({ git }) => void git.commit(ROOT, "mine", ["src/open.ts"])],
  ] as Array<[string, (run: ReturnType<typeof resumed>) => void]>)
    it(`${name} changed after the final test run: no tester is sent`, () => {
      const run = atWriters({}, ({ write }) => write("src/open.ts", "one"));
      run.back("qa", "NONE");
      run.interrupt();
      change(run);
      assert.deepEqual(sent(run.start()), ["checks"]);
    });

  /** The call dies in the commit it makes. */
  function dying({ git }: ReturnType<typeof resumed>, act: () => unknown): void {
    const { commit } = git;
    git.commit = () => {
      throw new Error("killed");
    };
    assert.throws(act, /killed/);
    git.commit = commit;
  }

  const finalFix = (): ReturnType<typeof resumed> => {
    const run = resumed("final-review");
    run.fs.writeText(`${WORK}/review/final.md`, CRITICAL);
    run.back("final-review", "FAIL");
    run.back("code-review", "FOUND", "0 0");
    return run;
  };
  const testFix = (): ReturnType<typeof resumed> => {
    const run = resumed("tests");
    run.fs.writeText(`${WORK}/review/tests.md`, FAILURE);
    run.back("tests", "FAIL");
    return run;
  };
  const twoExtensions = (): ReturnType<typeof resumed> => {
    const run = resumed("tests", TWO_EXTENSIONS, agents);
    run.back("tests", "PASS");
    return run;
  };

  for (const [name, reach, word, file, message, next] of [
    ["final-fix", finalFix, "DONE", "src/a.ts", "fix(viber): final review", "tests"],
    ["test-fix", testFix, "DONE", "src/a.ts", "fix(viber): post-test repair", "tests"],
    ["qa", atWriters, "WRITTEN", "docs/specs/run1/P1/qa.md", "docs(viber): qa scenarios", "checks"],
    // What the extension wrote is code no tester saw.
    ["ext.docs", twoExtensions, "WRITTEN", "docs/x.md", "chore(viber): extension docs", "tests"],
  ] as const)
    it(`a call killed in the commit of ${name}: the resumed run makes it, then goes on past that agent`, () => {
      const run = reach();
      run.write(file, "done");
      dying(run, () => run.back(name, word, file));
      assert.deepEqual(sent(run.start()), [next]);
      assert.deepEqual(run.git.commits.filter((commit) => commit.message === message).map(({ paths }) => paths.includes(file)), [true]);
      assert.deepEqual(run.git.dirty(ROOT, [file]), []);
    });

  it("a call killed in the commit of a writer: the return of the next one makes it", () => {
    const run = atWriters();
    run.write("docs/specs/run1/P1/qa.md", "done");
    dying(run, () => run.back("qa", "WRITTEN", "docs/specs/run1/P1/qa.md"));
    assert.deepEqual(sent(run.back("checks", "STOPPED")), ["finalize"]);
    assert.deepEqual(run.git.dirty(ROOT, ["docs/specs/run1/P1/qa.md"]), []);
  });

  for (const name of ["memory", "rules"])
    it(`a ${name} writer of an earlier version broken off beside the QA writer: only that one is sent again, also after a repeated final test run, and the file it left is END's to name`, () => {
      const file = name === "memory" ? "src/CLAUDE.md" : ".claude/rules/viber/a.md";
      const run = resumed("final-review");
      run.back("final-review", "PASS");
      run.back("code-review", "FOUND", "0 0");
      run.back("tests", "PASS");
      const state = JSON.parse(run.fs.readText(STATE) ?? "null");
      state.close.open.unshift(`${name}.90`);
      state.close.overruns = { memory: 1, rules: 0 };
      run.fs.writeText(STATE, JSON.stringify(state));
      run.record(file, "half");
      run.write("src/a.ts", "new");
      run.git.commit(ROOT, "mine", ["src/a.ts"]);
      assert.deepEqual(sent(run.start()), ["tests"]);
      assert.deepEqual(sent(run.back("tests", "PASS")), ["qa"]);
      assert.deepEqual(sent(run.back("qa", "NONE")), ["finalize"]);
      assert.match(run.back("finalize", "DONE"), new RegExp(`^Left uncommitted: ${file.replaceAll(".", "\\.")}$`, "m"));
      assert.equal(run.fs.readText(`${ROOT}/${file}`), "half");
    });

  describe("with candidates for the findings log", () => {
    const LOG = ".claude/memory/log/run1-P1.md";
    const CANDIDATES = { candidates: [{ kind: "cause", path: "-", text: "The cache outlives the session." }, { kind: "trap", path: "src/a.ts", text: "pages are capped" }] };
    const lines = [1, 2].map((number) => `LOG | ${number} | ${number === 1 ? "stale-cache-entry | cause" : "capped-page-size | trap"} | src/a.ts | open | It went wrong.`);

    /** At the log, its writer awaited. */
    function atLog() {
      const run = resumed("tests", "", {}, CANDIDATES);
      const out = run.back("tests", "PASS");
      assert.deepEqual(sent(out), ["memory"]);
      const answer = (printed: string, ...given: string[]): void => void run.fs.writeText(/^out: (.*)$/m.exec(printed)?.[1] ?? "", given.join("\n"));
      const logged = (): number => (run.fs.readText(`${ROOT}/${LOG}`) ?? "").split("\n").length - 1;
      return { ...run, out, answer, logged };
    }

    for (const [when, entries] of [["before its first return", 0], ["in its correction round", 1]] as const)
      it(`interrupted ${when}: the writer alone is sent again and the closing commit holds the whole log`, () => {
        const { git, out, answer, logged, back, start, interrupt } = atLog();
        if (entries > 0) {
          answer(out, lines[0]);
          assert.deepEqual(sent(back("memory", "WRITTEN")), ["memory"]);
        }
        assert.equal(logged(), entries);
        interrupt();
        const again = start();
        assert.deepEqual(sent(again), ["memory"]);
        assert.match(again, /^in_progress \| Write findings log$/m);
        answer(again, ...lines.slice(entries));
        assert.deepEqual(sent(back("memory", "WRITTEN")), ["finalize"]);
        assert.equal(logged(), 2);
        interrupt();
        assert.deepEqual(sent(start()), ["finalize"]);
        assert.match(back("finalize", "DONE"), /^END\n(?![^]*Left uncommitted)/);
        assert.deepEqual(git.commits.filter(({ paths }) => paths.includes(LOG)).map(({ message }) => message), ["chore(viber): close run1/P1"]);
      });

    it("interrupted in its correction round and the code changed since: after the repeated test run every candidate is asked for anew", () => {
      const { out, answer, logged, back, start, interrupt, write } = atLog();
      answer(out, lines[0]);
      back("memory", "WRITTEN");
      interrupt();
      write("src/a.ts", "new");
      assert.deepEqual(sent(start()), ["tests"]);
      assert.equal(logged(), 0);
      const again = back("tests", "PASS");
      assert.deepEqual(sent(again), ["memory"]);
      answer(again, ...lines);
      assert.deepEqual(sent(back("memory", "WRITTEN")), ["finalize"]);
      assert.equal(logged(), 2);
    });

    it("a stop naming memory stops its writer alone and leaves nothing unresolved", () => {
      const { call, back } = atLog();
      const [stop, id] = call("stop", "memory").trim().split("\n");
      assert.deepEqual([stop, id.replace(/\d+$/, "")], ["STOP", "memory."]);
      assert.deepEqual(sent(call(id, "STOPPED")), ["finalize"]);
      assert.doesNotMatch(back("finalize", "DONE"), /Left unresolved/);
    });
  });

  for (const step of ["extensions", "finalize"] as const)
    it(`a state of an earlier version saved at the step ${step}, its findings kept without candidates, goes on to its END`, () => {
      const run = resumed(step, "", {}, { findings: [{ review: "T1", text: CRITICAL.trim() }] });
      if (step === "extensions") assert.deepEqual(sent(run.back("memory", "NONE")), ["memory"]);
      if (step === "extensions") assert.deepEqual(sent(run.back("memory", "NONE")), ["finalize"]);
      assert.match(run.back("finalize", "DONE"), /^END\n/);
    });

  it("the start lists the steps completed before the interruption as completed", () => {
    const { back, start, interrupt } = atWriters();
    back("qa", "NONE");
    interrupt();
    const out = start();
    for (const line of ["completed | T1 - one", "completed | Final review", "completed | Final test run", "completed | Write QA scenarios", "in_progress | Settle outdated checks", "pending | Finalize"]) assert.ok(out.includes(`${line}\n`), line);
  });
});

describe("a run recovered from its commits", () => {
  const REL = "docs/specs/run1/P1/work";
  const block = (num: number, files: string, after = "none"): string => `### T${num} - task ${num}\nDelivers: x\nCovers: R1\nFiles: ${files}\nBlocked-by: ${after}\nTDD: none (no-runtime)\nTests: none\nDoD:\n- it works (R1)\nVerify: true => all tests pass\n`;
  const FOUR = `Spec: docs/specs/run1/P1/spec.md\n\n# Plan\n\n## Tasks\n\n${[block(1, "src/a.ts"), block(2, "src/b.ts"), block(3, "src/c.ts"), block(4, "src/d.ts", "T2")].join("\n")}`;
  const START = "chore(viber): start run1/P1";

  /** A run of four tasks, T4 after T2, on a branch that keeps what each commit holds. */
  function run() {
    const paths = ["src/a.ts", "src/b.ts", "src/c.ts", "src/d.ts", "src/half.ts"];
    const fs = fakeFs({ [`${ROOT}/plan.md`]: FOUR, [`${SPEC_DIR}/spec.md`]: "spec", ...Object.fromEntries(paths.map((path) => [`${ROOT}/${path}`, "x"])) });
    const git = fakeGit();
    git.changesText = "M\tsrc/a.ts";
    keepTrail(git, fs);
    let clock = Date.UTC(2026, 0, 1);
    let session = 0;
    const result = (...args: string[]) => runBuild(["plan.md", ...args], ROOT, { fs, git, gh: fakeGh(), runner: fakeRunner(fs), tree: { root: () => ROOT, files: () => paths }, now: () => new Date((clock += 1000)) });
    const call = (...args: string[]): string => {
      const { stdout, stderr } = result(...args);
      assert.equal(stderr, "");
      return stdout;
    };
    const start = (): string => call("start", `s${++session}`);
    const stateOf = () => JSON.parse(fs.readText(STATE) ?? "null");
    /** The return of the agent the task awaits, `files` changed by it. */
    const back = (num: number, word: string, ...files: string[]): string => {
      git.dirtyPaths.push(...files);
      fs.writeText(recordOf(`s${session}`), `${fs.readText(recordOf(`s${session}`))}${files.map((path) => `${ROOT}/${path}\n`).join("")}`);
      return call(stateOf().tasks[num].open, word);
    };
    const lose = (): void => void fs.files.delete(STATE);
    return { fs, git, result, call, start, stateOf, back, lose };
  }

  /** The ids a printout dispatches, those of the coders of tasks as `T<n>` alone. */
  const ids = (out: string): string[] => [...out.matchAll(/^(?:DISPATCH|SKILL): \S+ \| id: (\S+)/gm)].map(([, id]) => id);
  const sent = (out: string): string[] => ids(out).map((id) => id.replace(/\.coder\.\d+$|\.\d+$/, ""));

  const unusable: Array<[string, (all: ReturnType<typeof run>) => void]> = [
    ["missing", ({ lose }) => lose()],
    ["cut off", ({ fs }) => void fs.writeText(STATE, (fs.readText(STATE) ?? "").slice(0, 200))],
    ["the text of a merge conflict", ({ fs }) => void fs.writeText(STATE, `<<<<<<< HEAD\n${fs.readText(STATE)}=======\n{}\n>>>>>>> other\n`)],
    ["empty", ({ fs }) => void fs.writeText(STATE, "")],
    ["JSON that is no state", ({ fs }) => void fs.writeText(STATE, '{ "tasks": { "1": {} } }')],
    ["committed broken", ({ fs, git }) => (fs.writeText(STATE, "{"), void pushCommit(git, "wip", { [`${REL}/state.json`]: "{" }))],
    ["removed by a commit", ({ git, lose }) => (lose(), void pushCommit(git, "wip", { [`${REL}/state.json`]: null }))],
  ];
  for (const [name, damage] of unusable)
    it(`with the state file ${name}, start keeps the committed task, sends the others anew and says which it recovered`, () => {
      const all = run();
      all.start();
      all.back(1, "DONE", "src/a.ts");
      damage(all);
      const out = all.start();
      assert.match(out, /^SAY: The state file of the run could not be used\. Recovered from its commits: T1 - task 1\. The other tasks are built anew\.\n\nTASKS\ncompleted \| T1 - task 1\nin_progress \| T2 - task 2\n/);
      assert.deepEqual(sent(out), ["T2", "T3"]);
      assert.deepEqual([all.stateOf().base, all.stateOf().tasks[1].state], ["base000", "done"]);
      assert.ok(all.git.trail.some(({ sha, subject }) => subject === "T1 - task 1" && sha.startsWith(all.stateOf().tasks[1].sha)));
    });

  it("with no commit of the run every task is built anew, and start says so", () => {
    const all = run();
    all.git.commit = () => ({ kind: "refused", output: "no" });
    all.start();
    all.lose();
    const out = all.start();
    assert.match(out, /^SAY: The state file of the run could not be used, and its commits hold no completed task\. Every task is built anew\.\n/);
    assert.deepEqual(sent(out), ["T1", "T2", "T3"]);
  });

  it("with every task committed the run goes on at its final steps", () => {
    const all = run();
    all.start();
    all.back(1, "DONE", "src/a.ts");
    all.back(2, "DONE", "src/b.ts");
    all.back(3, "DONE", "src/c.ts");
    all.back(4, "DONE", "src/d.ts");
    all.lose();
    const out = all.start();
    assert.match(out, /^SAY: [^\n]* Recovered from its commits: T1 - task 1, T2 - task 2, T3 - task 3, T4 - task 4\. The run goes on at its final steps\.\n/);
    assert.deepEqual(sent(out), ["final-review", "code-review"]);
  });

  it("a task that needed no change has no commit and is recovered from the state a later commit carries", () => {
    const all = run();
    all.start();
    all.back(1, "DONE");
    all.back(2, "DONE", "src/b.ts");
    all.lose();
    assert.deepEqual(sent(all.start()), ["T3", "T4"]);
  });

  it("a task a rebase gave a new commit is recovered with that one", () => {
    const all = run();
    all.start();
    all.back(1, "DONE", "src/a.ts");
    all.back(2, "DONE", "src/b.ts");
    const old = all.stateOf().tasks[1].sha;
    all.git.gone.push(old);
    for (const commit of all.git.trail) if (commit.sha === old) commit.sha = `eeeeeee${"0".repeat(33)}`;
    all.lose();
    assert.deepEqual(sent(all.start()), ["T3", "T4"]);
    assert.match(all.stateOf().tasks[1].sha, /^eeeeeee/);
  });

  const foreign: Array<[string, (all: ReturnType<typeof run>) => void]> = [
    ["another run", ({ git }) => void pushCommit(git, "T2 - task 2", { "docs/specs/run2/P1/work/state.json": git.trail[0].files.get(`${REL}/state.json`) ?? "", "src/z.ts": "z" })],
    ["no run", ({ git }) => void pushCommit(git, "T2 - task 2", { "src/z.ts": "z" })],
  ];
  for (const [name, commit] of foreign) {
    it(`a commit of ${name} with the subject of a task recovers nothing`, () => {
      const all = run();
      all.start();
      all.back(1, "DONE", "src/a.ts");
      commit(all);
      all.lose();
      assert.deepEqual(sent(all.start()), ["T2", "T3"]);
    });

    it(`a commit of ${name} with the subject of a task whose own commit a call died in is not taken for it`, () => {
      const all = run();
      all.start();
      const { commit: made } = all.git;
      all.git.commit = () => {
        throw new Error("killed");
      };
      assert.throws(() => all.back(2, "DONE", "src/b.ts"), /killed/);
      all.git.commit = made;
      commit(all);
      all.start();
      assert.deepEqual(all.git.commits.map(({ message }) => message), [START, "T2 - task 2"]);
      assert.deepEqual(all.git.dirtyPaths, []);
    });
  }

  it("the commits of an earlier run closed in the same directory recover nothing", () => {
    const all = run();
    all.start();
    all.back(1, "DONE", "src/a.ts");
    pushCommit(all.git, "chore(viber): close run1/P1", Object.fromEntries([...all.git.trail[0].files.keys()].filter((path) => path.startsWith(`${REL}/`)).map((path) => [path, null])));
    all.fs.remove(WORK);
    all.fs.remove(`${SPEC_DIR}/outcome.md`);
    all.start();
    all.lose();
    assert.deepEqual(sent(all.start()), ["T1", "T2", "T3"]);
  });

  it("the commits of an earlier run begun anew in the same directory recover nothing", () => {
    const all = run();
    all.start();
    all.back(1, "DONE", "src/a.ts");
    all.fs.remove(WORK);
    all.fs.remove(`${SPEC_DIR}/outcome.md`);
    all.git.head = () => "base111";
    all.start();
    all.back(3, "DONE", "src/c.ts");
    all.lose();
    assert.deepEqual(sent(all.start()), ["T1", "T2"]);
  });

  it("no dispatch after a recovery carries an id issued before it, a second recovery with no commit between them included", () => {
    const all = run();
    const issued = ids(all.start());
    issued.push(...ids(all.back(1, "DONE", "src/a.ts")));
    for (let time = 0; time < 2; time++) {
      issued.push(...ids(all.back(2, "BLOCKED")), ...ids(all.back(3, "LOST")));
      all.lose();
      issued.push(...ids(all.start()));
    }
    for (const num of [2, 3, 4]) issued.push(...ids(all.back(num, "DONE", `src/${"abcd"[num - 1]}.ts`)));
    all.lose();
    issued.push(...ids(all.start()));
    assert.ok(issued.includes("T2.coder.2"));
    assert.equal(issued.filter((id) => id.startsWith("final-review.")).length, 2);
    assert.deepEqual(issued, [...new Set(issued)]);
  });

  it("a coder at work when the state was lost is followed by one told the files it left, a task never sent keeps the model of the plan", () => {
    const all = run();
    all.fs.writeText(`${ROOT}/.claude/viber.yml`, "build:\n  parallel: 1\n");
    all.start();
    all.back(1, "DONE", "src/a.ts");
    all.git.dirtyPaths.push("src/b.ts", "src/half.ts");
    all.fs.writeText(recordOf("s1"), `${all.fs.readText(recordOf("s1"))}${ROOT}/src/b.ts\n${ROOT}/src/half.ts\n`);
    all.lose();
    const out = all.start();
    assert.deepEqual(sent(out), ["T2"]);
    assert.match(out, /^half-done: src\/b\.ts, src\/half\.ts$/m);
    const next = all.back(2, "DONE");
    assert.deepEqual(sent(next), ["T3"]);
    assert.doesNotMatch(next, /half-done:|effort: high/);
  });

  it("a directory another machine closed the run in is closed though files git never held are left in it", () => {
    const all = run();
    all.fs.writeText(`${SPEC_DIR}/outcome.md`, "# Outcome: Run\n");
    all.fs.writeText(`${WORK}/blocked/T1.md.1.log`, "exit=0\n");
    assert.equal(all.result("start", "s1").stderr, "build.sh: the run is closed: docs/specs/run1/P1/outcome.md\n");
  });

  describe("whose commits are not on the branch", () => {
    /** T1 and T2 committed, then `gone` taken off the branch. */
    function reset(gone: (all: ReturnType<typeof run>) => string[], lost: boolean) {
      const all = run();
      all.start();
      all.back(1, "DONE", "src/a.ts");
      all.back(2, "DONE", "src/b.ts");
      all.git.gone.push(...gone(all));
      all.git.trail = all.git.trail.filter(({ sha }) => !all.git.gone.includes(sha));
      if (lost) all.lose();
      const before = [new Map(all.fs.files), all.git.commits.length];
      const { stdout, stderr, exit } = all.result("start", "s2");
      assert.deepEqual([new Map(all.fs.files), all.git.commits.length], before);
      return { stdout, stderr, exit };
    }
    const refusal = (what: string) => ({ stdout: "", stderr: `build.sh: not on this branch: ${what}. Check out the branch of the run or fetch its commits (git fetch --unshallow in a shallow clone), then start it again\n`, exit: 2 });
    const first = (all: ReturnType<typeof run>): string => all.stateOf().tasks[1].sha;

    for (const lost of [false, true]) {
      const how = lost ? "with the state file lost too" : "with its state file";
      it(`start refuses and names the commit of a completed task, ${how}`, () => {
        assert.deepEqual(reset((all) => [first(all)], lost), refusal("the commit 0000002 of T1 - task 1"));
      });

      it(`start refuses and names the commit the run began at, ${how}`, () => {
        assert.deepEqual(reset(() => ["base000"], lost), refusal("the commit base000 the run began at"));
      });
    }

    it("start names each that is missing", () => {
      assert.deepEqual(reset((all) => ["base000", first(all), all.stateOf().tasks[2].sha], false), refusal("the commit base000 the run began at, the commit 0000002 of T1 - task 1, the commit 0000003 of T2 - task 2"));
    });
  });

  describe("abandoned", () => {
    const OUTCOME = `${SPEC_DIR}/outcome.md`;
    const END = "The build did not finish. To go on from its outcome, run:\n/viber:intent docs/specs/run1/P1/outcome.md\n";
    const PHASE = "### P1 - Outcome: Plan\n";

    /** T1 committed, T2 and T3 at work, T2 with a half-done file, T4 not started. */
    function open() {
      const all = run();
      all.start();
      all.back(1, "DONE", "src/a.ts");
      all.git.dirtyPaths.push("src/b.ts", "docs/specs/run1/P1/qa.md");
      all.fs.writeText(recordOf("s1"), `${all.fs.readText(recordOf("s1"))}${ROOT}/src/b.ts\n`);
      all.fs.writeText(`${ROOT}/src/b.ts`, "half");
      return { ...all, made: all.git.commits.length };
    }

    for (const lost of [false, true])
      it(`tells the completed and the other tasks in the outcome and commits it with the removed work directory, no agent sent, ${lost ? "its state file unusable" : "its state file whole"}`, () => {
        const all = open();
        const sha = all.git.trail[0].sha.slice(0, 7);
        if (lost) all.fs.writeText(STATE, "{");
        const out = all.call("abandon");
        const states = [`T1 - task 1: done ${sha}`, "T2 - task 2: held (the run was abandoned)", "T3 - task 3: held (the run was abandoned)", "T4 - task 4: skipped (the run was abandoned)"];
        const told = lost ? "The state file of the run could not be used: the done tasks were read from its commits.\n" : "";
        assert.equal(out, `END\nThe run is abandoned. Its code stays and its phase counts as not built.\n${told}${states.join("\n")}\nLeft uncommitted: src/b.ts\nOutcome: docs/specs/run1/P1/outcome.md\n${END}`);
        const outcome = all.fs.readText(OUTCOME) ?? "";
        for (const line of states) assert.ok(outcome.includes(`- ${line}\n`), line);
        assert.equal(all.fs.exists(WORK), false);
        assert.deepEqual(all.git.commits.slice(all.made).map(({ message }) => message), ["chore(viber): abandon run1/P1"]);
        const head = all.git.trail[0].files;
        assert.equal(head.get("docs/specs/run1/P1/outcome.md"), outcome);
        assert.deepEqual([...head.keys()].filter((path) => path.startsWith(REL)), []);
      });

    it("leaves the code and the half-done files as they were, none of them in its commit", () => {
      const all = open();
      const code = () => [...all.fs.files].filter(([path]) => path.startsWith(`${ROOT}/src/`));
      const before = code();
      all.call("abandon");
      assert.deepEqual(code(), before);
      assert.deepEqual(all.git.dirtyPaths, ["src/b.ts", "docs/specs/run1/P1/qa.md"]);
      assert.deepEqual(all.git.restores, []);
      assert.equal(all.git.trail[0].files.has("src/b.ts"), false);
    });

    it("names a file a stopped coder left outside its Files as one of the run", () => {
      const all = open();
      all.git.dirtyPaths.push("src/half.ts");
      all.fs.writeText(recordOf("s1"), `${all.fs.readText(recordOf("s1"))}${ROOT}/src/half.ts\n`);
      all.call("stop", "");
      for (const num of [2, 3]) all.call(all.stateOf().tasks[num].open, "STOPPED");
      assert.match(all.call("abandon"), /^Left uncommitted: src\/b\.ts, src\/half\.ts$/m);
    });

    it("a completed task whose commit a call died in is told as not completed", () => {
      const all = open();
      const { commit } = all.git;
      all.git.commit = () => {
        throw new Error("killed");
      };
      assert.throws(() => all.back(2, "DONE"), /killed/);
      all.git.commit = commit;
      assert.match(all.call("abandon"), /^T2 - task 2: held \(its changes were not committed\)$/m);
    });

    it("with every task completed the outcome names the step it ends at", () => {
      const all = run();
      all.start();
      for (const num of [1, 2, 3, 4]) all.back(num, "DONE", `src/${"abcd"[num - 1]}.ts`);
      all.call("abandon");
      assert.match(all.fs.readText(OUTCOME) ?? "", /^- run \| not completed from the step "final review" on$/m);
    });

    it("creates the phases file of a change with none, its phase unbuilt, names it in the outcome and commits it", () => {
      const all = open();
      all.call("abandon");
      assert.equal(all.fs.readText(PHASES), PHASE);
      assert.match(all.fs.readText(OUTCOME) ?? "", /^Phases: docs\/specs\/run1\/phases\.md$/m);
      assert.equal(all.git.trail[0].files.get("docs/specs/run1/phases.md"), PHASE);
    });

    for (const name of ["the plan it was started with", "the plan the abandon command names"])
      it(`refuses a start and another abandoning by ${name}, nothing changed`, () => {
        const all = open();
        const plan = name.includes("command") ? `${WORK}/plan.md` : "plan.md";
        const call = (...args: string[]) => runBuild([plan, ...args], ROOT, { fs: all.fs, git: all.git, gh: fakeGh(), runner: fakeRunner(all.fs), tree: { root: () => ROOT, files: () => [] } });
        // A run of a plan with a `Spec:` line keeps no plan beside its spec.
        if (plan !== "plan.md") all.fs.writeText(`${SPEC_DIR}/plan.md`, FOUR);
        assert.equal(call("abandon").exit, 0);
        const before = [new Map(all.fs.files), all.git.commits.length];
        for (const args of [["abandon"], ["start", "s2"]]) assert.deepEqual(call(...args), { stdout: "", stderr: "build.sh: the run is closed: docs/specs/run1/P1/outcome.md\n", exit: 2 });
        assert.deepEqual([new Map(all.fs.files), all.git.commits.length], before);
      });

    it("refuses a closed run outside the repository, which keeps its state, nothing changed", () => {
      const dir = "/elsewhere/run1";
      const state = { base: "base000", before: [], tasks: { "1": { ...freshTask([], 2), state: "done", sha: "abc1234" } }, close: { ...freshClose(7), step: "end", tests: "PASS", phase: 1 } };
      const plan = PLAN.replace("docs/specs/run1", dir);
      const fs = fakeFs({
        [`${ROOT}/plan.md`]: plan,
        [`${dir}/phases.md`]: "### P1 - One (built)\n\n### P2 - Two\n",
        [`${dir}/P1/spec.md`]: `# S\n\nPhases: ${dir}/phases.md\n`,
        [`${dir}/P1/outcome.md`]: "# Outcome: Run\n",
        [`${dir}/P1/work/plan.md`]: plan,
        [`${dir}/P1/work/state.json`]: JSON.stringify(state),
      });
      const git = fakeGit([]);
      const before = new Map(fs.files);
      const result = runBuild(["plan.md", "abandon"], ROOT, { fs, git, gh: fakeGh(), runner: fakeRunner(fs), tree: { root: () => ROOT, files: () => [] } });
      assert.deepEqual(result, { stdout: "", stderr: `build.sh: the run is closed: ${dir}/P1/outcome.md\n`, exit: 2 });
      assert.deepEqual(fs.files, before);
      assert.deepEqual(git.commits, []);
    });

    it("killed in its commit is finished by the next call", () => {
      const all = open();
      const { commit } = all.git;
      all.git.commit = () => {
        throw new Error("killed");
      };
      assert.throws(() => all.call("abandon"), /killed/);
      all.git.commit = commit;
      assert.match(all.call("abandon"), /^END\nThe run is abandoned\./);
      assert.equal(all.git.trail[0].subject, "chore(viber): abandon run1/P1");
    });

    it("goes through for a run whose commits are not on the branch and names them", () => {
      const all = open();
      all.git.gone.push(all.stateOf().tasks[1].sha);
      assert.match(all.call("abandon"), /^Not on this branch: the commit 0000002 of T1 - task 1\.$/m);
    });
  });
});
