/*
 * Characterization of the config read of runBuild: the `directories` names in
 * the refusal of a run archived by a call that died in the archive commit.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { planArgument, runBuild } from "../../../../../viber/skills/spec-implementor/scripts/lib/build-run.ts";
import { fakeFs, fakeGh, fakeGit, ROOT } from "../../../../fake-ports.ts";

function archived(yaml: string | null, runs: string, specifications: string) {
  const fs = fakeFs({ [`${ROOT}/plan.md`]: `Spec: docs/${runs}/run1/spec.md\n\n# Plan\n`, [`${ROOT}/docs/${specifications}/run1/spec.md`]: "spec" });
  if (yaml !== null) fs.writeText(`${ROOT}/.claude/viber.yml`, yaml);
  const git = fakeGit([`docs/${runs}/run1/outcome.md`]);
  return runBuild(["plan.md", "start"], ROOT, "/refs", { fs, git, gh: fakeGh(), tree: { root: () => ROOT, files: () => [] } });
}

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
      return runBuild([plan, "start"], ROOT, "/refs", { fs, git: fakeGit(["docs/_specs/run1/outcome.md"]), gh: fakeGh(), tree: { root: () => ROOT, files: () => [] } }).stderr;
    };
    const read = run("plan.md");
    assert.equal(run("Spec: docs/_specs/run1/spec.md Plan: plan.md Issue: #7"), read);
    assert.equal(run("Spec: docs/_specs/run1/spec.md\nPlan: plan.md\nIssue: #7"), read);
  });

  // A session once passed the spec and plan paths bare, with no field: the plan is the word holding a `Spec:` line.
  it("reads the plan from bare paths with no 'Plan:' field", () => {
    const fs = fakeFs({ [`${ROOT}/plan.md`]: "Spec: docs/_specs/run1/spec.md\n\n# Plan\n", [`${ROOT}/docs/_specs/run1/spec.md`]: "spec" });
    const result = runBuild(["docs/_specs/run1/spec.md plan.md", "start"], ROOT, "/refs", { fs, git: fakeGit([]), gh: fakeGh(), tree: { root: () => ROOT, files: () => [] } });
    assert.doesNotMatch(result.stderr, /cannot read the plan|no landed plan/);
  });

  it("keeps the whole argument when it reads as a file, though it holds ' Plan:'", () => {
    const fs = fakeFs({ [`${ROOT}/My Plan: v2/plan.md`]: "Spec: docs/_specs/run1/spec.md\n\n# Plan\n" });
    const result = runBuild(["My Plan: v2/plan.md", "start"], ROOT, "/refs", { fs, git: fakeGit([]), gh: fakeGh(), tree: { root: () => ROOT, files: () => [] } });
    assert.doesNotMatch(result.stderr, /cannot read the plan/);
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
