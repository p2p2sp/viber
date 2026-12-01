/*
 * The `Dropped:` lines of a draft through `plan.sh land`: a line that switches
 * the map check off for one entry stays in the landed plan, where the plan
 * reviewer and the user read it.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { runPlan } from "../../../../../viber/skills/planner/scripts/lib/plan-run.ts";

const ROOT = "/r";
const SPEC = `${ROOT}/docs/specs/run1/spec.md`;
const TASKS = "## Tasks\n\n### T1 - a\nDelivers: x\nCovers: R1\nFiles: src/a.ts, tests/a.test.ts\nBlocked-by: none\nTDD: required\nTests: unit\nSeam: run() | tests/a.test.ts\nDoD:\n- done\nVerify: true\n";

function land(draft: string): { stdout: string; exit: number; plan: string | null } {
  const files = new Map<string, string>([
    [`${ROOT}/draft.md`, draft],
    [SPEC, "# S\n\n## Requirements\n\n- R1: x\n\n## Out of scope\n\n- CSV export\n"],
    [`${ROOT}/map.md`, "src/a.ts | x | R1\nsrc/b.ts | csv export | R1\n"],
  ]);
  const result = runPlan(["land", `${ROOT}/draft.md`, SPEC, `${ROOT}/map.md`, `${ROOT}/plan.md`], ROOT, {
    fs: {
      readText: (path) => files.get(path) ?? null,
      writeText: (path, text) => {
        files.set(path, text);
        return true;
      },
      list: () => [],
      remove: () => {},
    },
    tree: { root: () => ROOT, files: () => ["src/a.ts", "src/b.ts", "tests/a.test.ts"] },
    clock: { now: () => new Date(0) },
  });
  return { stdout: result.stdout, exit: result.exit, plan: files.get(`${ROOT}/plan.md`) ?? null };
}

describe("plan.sh land Dropped", () => {
  it("carries each Dropped: line of the draft into the plan, above ## Order", () => {
    const landed = land(`# T\n\nDropped: src/b.ts | CSV export\n\n${TASKS}`);
    assert.equal(landed.exit, 0);
    assert.match(landed.plan ?? "", /\nPlan: plan\.md\nDropped: src\/b\.ts \| CSV export\n\n## Order\n/);
  });

  it("lands nothing while a map entry is neither in a task nor dropped", () => {
    const landed = land(`# T\n\n${TASKS}`);
    assert.equal(landed.exit, 1);
    assert.match(landed.stdout, /^FIX: map line 2: no task's Files holds 'src\/b\.ts'/);
    assert.equal(landed.plan, null);
  });
});
