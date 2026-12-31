/*
 * The choice of the next phase directory of a change in phase-dir.ts, over an
 * in-memory file system.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { comparePhaseDirs, currentPhase, headingsOf, nextPhaseDir, oldPhases, type PhaseFs } from "../../../viber/scripts/lib/phase-dir.ts";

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

describe("code blocks", () => {
  it("a longer or a tilde fence holds the shorter ones in it, on CRLF lines too", () => {
    for (const [open, close] of [["````md", "````"], ["~~~", "~~~"]]) {
      const text = `### P1 - one (built)\n\n${open}\n\`\`\`\n## x\n### P2 - fenced\n${close}\n\n### P2 - two\n`;
      for (const each of [text, text.replaceAll("\n", "\r\n")]) assert.deepEqual(headingsOf(each).map((heading) => heading.title), ["one", "two"], open);
      assert.equal(oldPhases(`# O\n\n## Phases\n\n${text}\n## Notes\n`), text);
    }
  });
});

describe("nextPhaseDir", () => {
  it("takes the first unbuilt phase of phases.md, a heading inside a code block skipped", () => {
    const fs = memFs({ [OUTCOME]: "o", [`${CHANGE}/phases.md`]: PHASES });
    assert.deepEqual(nextPhaseDir(OUTCOME, fs), {
      kind: "dir",
      change: CHANGE,
      dir: "P2",
      phases: `${CHANGE}/phases.md`,
      migrate: null,
    });
  });

  it("a change in the directory of its year, of either layout, is the change", () => {
    const change = "/r/docs/specs/2026/2026-01-01-00-00-00_a";
    for (const outcome of [`${change}/P1/outcome.md`, `${change}/outcome.md`]) {
      const next = nextPhaseDir(outcome, memFs({ [outcome]: "o", [`${change}/phases.md`]: PHASES }));
      assert.deepEqual(next.kind === "dir" && [next.change, next.dir], [change, "P2"]);
    }
  });

  it("a phase directory already taken: the lowest free attempt from 2", () => {
    const fs = memFs({ [OUTCOME]: "o", [`${CHANGE}/phases.md`]: PHASES, [`${CHANGE}/P2/spec.md`]: "s", [`${CHANGE}/P2-3/spec.md`]: "s" });
    const next = nextPhaseDir(OUTCOME, fs);
    assert.equal(next.kind === "dir" && next.dir, "P2-2");
  });

  // Changed on purpose: a phase of gaps is numbered from the headings, as its writer numbers its heading.
  it("no unbuilt phase or no phases.md: the highest heading plus one, 2 with none, whatever P dirs lie there", () => {
    const built = "### P1 - one (built)\n### P2 - two (built)\n";
    assert.equal((nextPhaseDir(`${CHANGE}/P2/outcome.md`, memFs({ [`${CHANGE}/P2/outcome.md`]: "o", [`${CHANGE}/phases.md`]: built, [`${CHANGE}/P4/prototype.html`]: "m" })) as { dir: string }).dir, "P3");
    assert.equal((nextPhaseDir(OUTCOME, memFs({ [OUTCOME]: "o" })) as { dir: string }).dir, "P2");
    assert.equal((nextPhaseDir(OUTCOME, memFs({ [OUTCOME]: "o", [`${CHANGE}/P2/prototype.html`]: "m" })) as { dir: string }).dir, "P2-2");
  });

  // Changed on purpose: a run open in any phase directory of the change refuses.
  it("refuses while any phase directory of the change holds work/", () => {
    const fs = memFs({ [OUTCOME]: "o", [`${CHANGE}/P1/work/state.json`]: "{}" });
    assert.deepEqual(nextPhaseDir(OUTCOME, fs), { kind: "refused", message: `the run is still open: ${OUTCOME}` });
    const other = memFs({ [OUTCOME]: "o", [`${CHANGE}/phases.md`]: PHASES, [`${CHANGE}/P2/work/state.json`]: "{}" });
    assert.deepEqual(nextPhaseDir(OUTCOME, other), { kind: "refused", message: `the run is still open: ${CHANGE}/P2/outcome.md` });
  });

  // Changed on purpose: an outcome of the old layout is read as its change.
  it("refuses an outcome missing or lying in neither a phase directory nor a change directory", () => {
    assert.deepEqual(nextPhaseDir(OUTCOME, memFs({})), { kind: "refused", message: `cannot read the outcome: ${OUTCOME}` });
    const loose = "/r/docs/specs/outcome.md";
    assert.deepEqual(nextPhaseDir(loose, memFs({ [loose]: "o" })), { kind: "refused", message: `cannot read the outcome: ${loose}` });
  });

  it("an outcome of the old layout: its directory is the change, its ## Phases section the phases file to write", () => {
    const flat = `${CHANGE}/outcome.md`;
    const text = "# Outcome: a\n\n## Tasks\n\n- T1 - x: done\n\n## Phases\n\nShared.\n\n### P1 - one (built)\n\n### P2 - two\n";
    assert.deepEqual(nextPhaseDir(flat, memFs({ [flat]: text })), {
      kind: "dir",
      change: CHANGE,
      dir: "P2",
      phases: `${CHANGE}/phases.md`,
      migrate: "Shared.\n\n### P1 - one (built)\n\n### P2 - two\n",
    });
    const gaps = nextPhaseDir(flat, memFs({ [flat]: "# Outcome: a\n" }));
    assert.equal(gaps.kind === "dir" && `${gaps.dir}|${gaps.migrate}`, "P2|null");
    assert.deepEqual(nextPhaseDir(flat, memFs({ [flat]: "o", [`${CHANGE}/work/state.json`]: "{}" })), { kind: "refused", message: `the run is still open: ${flat}` });
  });
});

describe("a change with an open run", () => {
  const FULL = "# A\n\n```\n## 1. quoted\n```\n\n## Tasks\n\n### T1 - one\n";
  const SIMPLE = "Facts.\n\n```\n### T1 - quoted\n```\n\n## 1. First\n";
  const refusal = (flow: string, dir: string): string => `the run is still open: ${dir}/outcome.md - resume it with /viber:${flow}-implementor "${dir}/work/plan.md"`;

  for (const { title, flow, plan } of [
    { title: "an open Full run refuses the current and the next phase with its resume command, its state file unusable", flow: "full", plan: FULL },
    { title: "an open Simple run refuses the current and the next phase with its resume command, its state file unusable", flow: "simple", plan: SIMPLE },
  ]) {
    it(title, () => {
      const fs = memFs({ [OUTCOME]: "o", [`${CHANGE}/phases.md`]: PHASES, [`${CHANGE}/P2/work/plan.md`]: plan, [`${CHANGE}/P2/work/state.json`]: "{" });
      const message = refusal(flow, `${CHANGE}/P2`);
      assert.deepEqual(currentPhase(OUTCOME, fs), { message });
      assert.deepEqual(nextPhaseDir(OUTCOME, fs), { kind: "refused", message });
    });
  }

  it("a run that wrote no outcome yet is refused as open, not as unreadable", () => {
    const fs = memFs({ [`${CHANGE}/P1/work/plan.md`]: SIMPLE });
    const message = refusal("simple", `${CHANGE}/P1`);
    assert.deepEqual(currentPhase(OUTCOME, fs), { message });
    assert.deepEqual(nextPhaseDir(OUTCOME, fs), { kind: "refused", message });
  });
});

describe("comparePhaseDirs", () => {
  it("orders by phase number, then attempt", () => {
    assert.deepEqual(["P10", "P2-2", "P1", "P2", "P10-2"].sort(comparePhaseDirs), ["P1", "P2", "P2-2", "P10", "P10-2"]);
  });
});
