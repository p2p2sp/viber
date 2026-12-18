/*
 * Characterization of runBuild: the `directories` names in the refusal of a run
 * archived by a call that died in the archive commit, the plan argument, and the
 * record id `start` takes and the session record it opens.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { planArgument, runBuild } from "../../../../../viber/skills/spec-implementor/scripts/lib/build-run.ts";
import { fakeFs, fakeGh, fakeGit, NAME, OWNED, ROOT, WORK } from "../../../../fake-ports.ts";

function archived(yaml: string | null, runs: string, specifications: string) {
  const fs = fakeFs({ [`${ROOT}/plan.md`]: `Spec: docs/${runs}/run1/spec.md\n\n# Plan\n`, [`${ROOT}/docs/${specifications}/run1/spec.md`]: "spec" });
  if (yaml !== null) fs.writeText(`${ROOT}/.claude/viber.yml`, yaml);
  const git = fakeGit([`docs/${runs}/run1/outcome.md`]);
  return runBuild(["plan.md", "start", "s1"], ROOT, { fs, git, gh: fakeGh(), tree: { root: () => ROOT, files: () => [] } });
}

// Changed on purpose: `start` takes the record id (R1), so every start call of these tests hands one.
describe("runBuild", () => {
  it("reads directories from <root>/.claude/viber.yml", () => {
    assert.deepEqual(archived("directories:\n  runs: open-runs\n  specifications: done\n", "open-runs", "done"), {
      stdout: "",
      stderr: "build.sh: the run is archived at docs/done/run1, the archive commit did not finish: commit docs/open-runs/run1 and docs/done/run1\n",
      exit: 2,
    });
  });

  it("no config: the default directories", () => {
    assert.equal(archived(null, "_specs", "specs").stderr, "build.sh: the run is archived at docs/specs/run1, the archive commit did not finish: commit docs/_specs/run1 and docs/specs/run1\n");
    assert.equal(archived(null, "open-runs", "done").stderr, `build.sh: cannot read the spec ${ROOT}/docs/open-runs/run1/spec.md\n`);
  });

  // The skill is handed the landed plan's lines as its argument: the plan is the path of their `Plan:` line.
  it("reads the plan path from a 'Plan:' line of the argument", () => {
    const run = (plan: string) => {
      const fs = fakeFs({ [`${ROOT}/plan.md`]: "Spec: docs/_specs/run1/spec.md\n\n# Plan\n", [`${ROOT}/docs/specs/run1/spec.md`]: "spec" });
      return runBuild([plan, "start", "s1"], ROOT, { fs, git: fakeGit(["docs/_specs/run1/outcome.md"]), gh: fakeGh(), tree: { root: () => ROOT, files: () => [] } }).stderr;
    };
    const read = run("plan.md");
    assert.equal(run("Spec: docs/_specs/run1/spec.md Plan: plan.md Issue: #7"), read);
    assert.equal(run("Spec: docs/_specs/run1/spec.md\nPlan: plan.md\nIssue: #7"), read);
  });

  // A session once passed the spec and plan paths bare, with no field: the plan is the word holding a `Spec:` line.
  it("reads the plan from bare paths with no 'Plan:' field", () => {
    const fs = fakeFs({ [`${ROOT}/plan.md`]: "Spec: docs/_specs/run1/spec.md\n\n# Plan\n", [`${ROOT}/docs/_specs/run1/spec.md`]: "spec" });
    const result = runBuild(["docs/_specs/run1/spec.md plan.md", "start", "s1"], ROOT, { fs, git: fakeGit([]), gh: fakeGh(), tree: { root: () => ROOT, files: () => [] } });
    assert.doesNotMatch(result.stderr, /cannot read the plan|no landed plan/);
  });

  it("keeps the whole argument when it reads as a file, though it holds ' Plan:'", () => {
    const fs = fakeFs({ [`${ROOT}/My Plan: v2/plan.md`]: "Spec: docs/_specs/run1/spec.md\n\n# Plan\n" });
    const result = runBuild(["My Plan: v2/plan.md", "start", "s1"], ROOT, { fs, git: fakeGit([]), gh: fakeGh(), tree: { root: () => ROOT, files: () => [] } });
    assert.doesNotMatch(result.stderr, /cannot read the plan/);
  });
});

const PLAN = "Spec: docs/_specs/run1/spec.md\n\n# Plan\n\n## Tasks\n\n### T1 - one\nDelivers: x\nCovers: R1\nFiles: src/a.ts\nBlocked-by: none\nTDD: none (shape)\nTests: none\nSeam: none\nDoD:\n- it works (R1)\nVerify: true\n";
const STATE = `${WORK}/state.json`;
const KEPT = `${ROOT}/.temp/viber/${NAME}/record.json`;
const recordOf = (id: string): string => `${ROOT}/.temp/viber/records/${id}`;

function started(argv: string[], extra: Record<string, string> = {}) {
  const fs = fakeFs({ [`${ROOT}/plan.md`]: PLAN, [`${ROOT}/docs/_specs/run1/spec.md`]: "spec", ...extra });
  const result = runBuild(argv, ROOT, { fs, git: fakeGit([]), gh: fakeGh(), tree: { root: () => ROOT, files: () => [] } });
  return { fs, result };
}

describe("a decision record whose commit on start was refused", () => {
  it("is taken by the close commit of the files the tasks left: the plan names it, no agent wrote it", () => {
    const plan = `${PLAN.replace("TDD: none (shape)", "TDD: none (no-runtime)")}`.replace("# Plan\n", "# Plan\n\nADR: .temp/viber/run1/adr/0001-x.md\n");
    const fs = fakeFs({ [`${ROOT}/plan.md`]: plan, [`${ROOT}/docs/_specs/run1/spec.md`]: "spec", [`${ROOT}/.temp/viber/run1/adr/0001-x.md`]: "# X\n", [`${ROOT}/src/a.ts`]: "a" });
    // Clean at the start, so `before` is empty: the start itself moves the record in.
    const git = fakeGit([]);
    fs.move = ((move) => (from: string, to: string) => (git.dirtyPaths.push("docs/adr/0001-x.md", "docs/adr/stray.md"), move(from, to)))(fs.move);
    const commit = git.commit;
    git.commit = (root, message, paths) => (message === "docs(viber): decision records" ? { kind: "refused", output: "hook said no" } : commit(root, message, paths));
    const ports = { fs, git, gh: fakeGh(), tree: { root: () => ROOT, files: () => ["src/a.ts"] } };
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
    assert.equal(started(["plan.md"]).result.stderr, "usage: build.sh <plan> start <record-id>\n       build.sh <plan> <id> <WORD> [<FILES>]\n");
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
    const fs = fakeFs({ [`${ROOT}/plan.md`]: PLAN, [`${ROOT}/docs/_specs/run1/spec.md`]: "spec" });
    const write = fs.writeText;
    fs.writeText = (path, text) => !path.startsWith(`${ROOT}/.temp/viber/records/`) && write(path, text);
    const result = runBuild(["plan.md", "start", "s1"], ROOT, { fs, git: fakeGit([]), gh: fakeGh(), tree: { root: () => ROOT, files: () => [] } });
    assert.deepEqual(result, { stdout: "", stderr: `build.sh: cannot write ${recordOf("s1")}\n`, exit: 2 });
    assert.equal(fs.exists(STATE), false);
  });
});

describe("a call after the start works on the record it can read", () => {
  const later = (damage: (fs: ReturnType<typeof fakeFs>) => void) => {
    const fs = fakeFs({ [`${ROOT}/plan.md`]: PLAN, [`${ROOT}/docs/_specs/run1/spec.md`]: "spec" });
    const ports = { fs, git: fakeGit([]), gh: fakeGh(), tree: { root: () => ROOT, files: () => [] } };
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
    assert.equal(planArgument("docs/_specs/run1/plan.md"), "docs/_specs/run1/plan.md");
  });

  it("a Windows path in the field is kept whole, its drive colon is no field", () => {
    assert.equal(planArgument("Spec: docs/s.md Plan: C:\Users\me\plan.md Issue: #7"), "C:\Users\me\plan.md");
    assert.equal(planArgument("Spec: docs/s.md\r\nPlan: C:/plans/my plan.md\r\nIssue: #7"), "C:/plans/my plan.md");
  });

  it("a title holding 'Plan:' yields to the field below it", () => {
    assert.equal(planArgument("# Release Plan: add the exporter\n\nSpec: docs/s.md\nPlan: C:/plans/p.md\nIssue: #7"), "C:/plans/p.md");
    assert.equal(planArgument("# Plan: add the exporter Spec: docs/s.md Plan: C:/plans/p.md Issue: #7"), "C:/plans/p.md");
  });
});
