/*
 * The choice of the next phase directory of a change in phase-dir.ts, over an
 * in-memory file system.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { comparePhaseDirs, nextPhaseDir, type PhaseFs } from "../../../viber/scripts/lib/phase-dir.ts";

const CHANGE = "/r/docs/specs/2026-01-01-00-00-00_a";
const OUTCOME = `${CHANGE}/P1/outcome.md`;

/** A file system holding these files; a directory exists when a file lies below it. */
function memFs(files: Record<string, string>): PhaseFs {
  const paths = Object.keys(files);
  return {
    readText: (path) => files[path] ?? null,
    exists: (path) => paths.some((each) => each === path || each.startsWith(`${path}/`)),
    list: (dir) => [...new Set(paths.filter((each) => each.startsWith(`${dir}/`)).map((each) => each.slice(dir.length + 1).split("/")[0]))],
  };
}

const PHASES = "# Phases\n\n### P1 - one (built)\n\n```\n### P2 - fenced\n```\n\n### P2 - two\n\n### P3 - three\n";

describe("nextPhaseDir", () => {
  it("takes the first unbuilt phase of phases.md, a heading inside a code block skipped", () => {
    const fs = memFs({ [OUTCOME]: "o", [`${CHANGE}/phases.md`]: PHASES });
    assert.deepEqual(nextPhaseDir(OUTCOME, fs), {
      kind: "dir",
      change: CHANGE,
      dir: "P2",
      key: "2026-01-01-00-00-00_a-P2",
      phases: `${CHANGE}/phases.md`,
    });
  });

  it("a phase directory already taken: the lowest free attempt from 2", () => {
    const fs = memFs({ [OUTCOME]: "o", [`${CHANGE}/phases.md`]: PHASES, [`${CHANGE}/P2/spec.md`]: "s", [`${CHANGE}/P2-3/spec.md`]: "s" });
    const next = nextPhaseDir(OUTCOME, fs);
    assert.equal(next.kind === "dir" && next.dir, "P2-2");
    assert.equal(next.kind === "dir" && next.key, "2026-01-01-00-00-00_a-P2-2");
  });

  it("no unbuilt phase or no phases.md: the highest phase plus one", () => {
    const built = "### P1 - one (built)\n### P2 - two (built)\n";
    assert.equal((nextPhaseDir(`${CHANGE}/P2/outcome.md`, memFs({ [`${CHANGE}/P2/outcome.md`]: "o", [`${CHANGE}/phases.md`]: built })) as { dir: string }).dir, "P3");
    assert.equal((nextPhaseDir(OUTCOME, memFs({ [OUTCOME]: "o", [`${CHANGE}/P4-2/outcome.md`]: "o" })) as { dir: string }).dir, "P5");
  });

  it("refuses while the outcome's phase directory holds work/", () => {
    const fs = memFs({ [OUTCOME]: "o", [`${CHANGE}/P1/work/state.json`]: "{}" });
    assert.deepEqual(nextPhaseDir(OUTCOME, fs), { kind: "refused", message: `the run is still open: ${OUTCOME}` });
  });

  it("refuses an outcome missing or lying in no phase directory", () => {
    assert.deepEqual(nextPhaseDir(OUTCOME, memFs({})), { kind: "refused", message: `cannot read the outcome: ${OUTCOME}` });
    const flat = `${CHANGE}/outcome.md`;
    assert.deepEqual(nextPhaseDir(flat, memFs({ [flat]: "o" })), { kind: "refused", message: `cannot read the outcome: ${flat}` });
  });
});

describe("comparePhaseDirs", () => {
  it("orders by phase number, then attempt", () => {
    assert.deepEqual(["P10", "P2-2", "P1", "P2", "P10-2"].sort(comparePhaseDirs), ["P1", "P2", "P2-2", "P10", "P10-2"]);
  });
});
