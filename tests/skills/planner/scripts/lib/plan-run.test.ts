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

/** `plan.sh adr` over a fake adr directory: the names listed and the text of each. */
function adr(files: Record<string, string>): { stdout: string; exit: number } {
  const dir = `${ROOT}/.temp/viber/run1/adr`;
  const result = runPlan(["adr", dir], ROOT, {
    fs: {
      readText: (path) => (path.startsWith(`${dir}/`) ? (files[path.slice(dir.length + 1)] ?? null) : null),
      writeText: () => true,
      list: (path) => (path === dir ? Object.keys(files).sort() : []),
      remove: () => {},
    },
    tree: { root: () => ROOT, files: () => [] },
    clock: { now: () => new Date(0) },
  });
  return { stdout: result.stdout, exit: result.exit };
}

const RECORD = "# Use one queue\nStatus: accepted (2026-12-07)\nWe need ordering. A single queue gives it, at the price of one worker. Simple wins.\nRejected: a queue per tenant - ordering across tenants breaks\nConsequences: none\n";

describe("plan.sh adr", () => {
  it("prints the ADR line of one staged record", () => {
    const listed = adr({ "20261207-queue.md": RECORD });
    assert.equal(listed.exit, 0);
    assert.equal(listed.stdout, "ADR: 20261207-queue.md | Use one queue | We need ordering. | Rejected: a queue per tenant - ordering across tenants breaks\n");
  });

  it("prints one ADR line per record and leaves a file not ending in .md out", () => {
    const listed = adr({ "1-a.md": RECORD, "2-b.md": RECORD.replace("Use one queue", "Second"), "notes.txt": RECORD });
    assert.deepEqual(listed.stdout.trim().split("\n").map((line) => line.split(" | ")[0]), ["ADR: 1-a.md", "ADR: 2-b.md"]);
  });

  it("prints ? for a field it cannot read and still lists the record", () => {
    const listed = adr({ "1-a.md": "Status: accepted (2026-12-07)\n" });
    assert.equal(listed.exit, 0);
    assert.equal(listed.stdout, "ADR: 1-a.md | ? | ? | Rejected: ?\n");
    assert.equal(adr({ "1-a.md": "# T\nStatus: accepted (2026-12-07)\n\nRejected: x - y\n" }).stdout, "ADR: 1-a.md | T | ? | Rejected: x - y\n");
    assert.equal(adr({ "1-a.md": "# T\nNo status here.\n" }).stdout, "ADR: 1-a.md | T | ? | Rejected: ?\n");
  });

  it("prints nothing and exits 0 for an empty or a missing directory", () => {
    assert.deepEqual(adr({}), { stdout: "", exit: 0 });
    const missing = runPlan(["adr", `${ROOT}/nowhere`], ROOT, { fs: { readText: () => null, writeText: () => true, list: () => [], remove: () => {} }, tree: { root: () => ROOT, files: () => [] }, clock: { now: () => new Date(0) } });
    assert.deepEqual({ stdout: missing.stdout, exit: missing.exit }, { stdout: "", exit: 0 });
  });
});

const OLD_SUPERSEDED = "# Use two queues\nStatus: superseded by docs/adr/20261207-queue.md (2026-12-07)\nWe used two queues. Old.\nRejected: none - n/a\n";
const OLD_ADDENDUM = "# Workers\nStatus: accepted (2026-01-01)\nOne worker. Fine.\n\nAddendum (2026-12-07): see docs/adr/20261207-queue.md for the queue.\n";
const OLD_MULTI = "# Many\n\n### First\nStatus: accepted (2026-01-01)\nA thing.\n\n### Second\nAnother thing.\n\nAddendum (2026-12-07): Second - superseded by docs/adr/20261207-queue.md\n";
const OLD_MULTI_DEPRECATED = OLD_MULTI.replace("Second - superseded by docs/adr/20261207-queue.md", "Second - deprecated, replaced by docs/adr/20261207-queue.md");

describe("plan.sh adr joined rewrites", () => {
  it("lists a rewrite superseded by a staged record as an also line under that record, with no line of its own", () => {
    const listed = adr({ "20261207-queue.md": RECORD, "0001-old.md": OLD_SUPERSEDED });
    assert.equal(
      listed.stdout,
      "ADR: 20261207-queue.md | Use one queue | We need ordering. | Rejected: a queue per tenant - ordering across tenants breaks\n  also: 0001-old.md | superseded\n",
    );
  });

  it("joins a rewrite naming the staged record in an Addendum paragraph, with its kind of change", () => {
    const lines = adr({ "20261207-queue.md": RECORD, "0002-workers.md": OLD_ADDENDUM, "0003-many.md": OLD_MULTI, "0004-dep.md": OLD_MULTI_DEPRECATED }).stdout.trim().split("\n");
    assert.deepEqual(lines.slice(1), ["  also: 0002-workers.md | addendum", "  also: 0003-many.md | superseded", "  also: 0004-dep.md | deprecated"]);
    assert.equal(lines.length, 4);
  });

  it("prints one also line per rewrite under the one ADR line of the record", () => {
    const lines = adr({ "20261207-queue.md": RECORD, "0001-old.md": OLD_SUPERSEDED, "0002-workers.md": OLD_ADDENDUM }).stdout.trim().split("\n");
    assert.deepEqual(lines.map((line) => line.split(" | ")[0]), ["ADR: 20261207-queue.md", "  also: 0001-old.md", "  also: 0002-workers.md"]);
  });
});

describe("plan.sh adr rewrite-only groups", () => {
  it("prints a staged deprecated record as one CHANGE line and no ADR line", () => {
    const listed = adr({ "0005-cache.md": "# Cache\nStatus: deprecated (2026-12-07)\nWe cached in memory.\nRejected: none - n/a\nReplaced by the shared store.\n" });
    assert.equal(listed.stdout, "CHANGE: 0005-cache.md | deprecated | Replaced by the shared store.\n");
  });

  it("prints an addendum naming no staged record as one CHANGE line with the addendum text", () => {
    const listed = adr({ "0002-workers.md": "# Workers\nStatus: accepted (2026-01-01)\nOne worker. Fine.\n\nAddendum (2026-12-07): Two workers now.\n" });
    assert.equal(listed.stdout, "CHANGE: 0002-workers.md | addendum | Two workers now.\n");
  });

  it("prints a rewrite superseded by a record that is not staged as one CHANGE line and nothing else", () => {
    const listed = adr({ "20261207-queue.md": RECORD, "0001-old.md": "# Use two queues\nStatus: superseded by docs/adr/9999-other.md (2026-12-07)\nOld.\n" });
    assert.equal(
      listed.stdout,
      "CHANGE: 0001-old.md | superseded | superseded by docs/adr/9999-other.md\nADR: 20261207-queue.md | Use one queue | We need ordering. | Rejected: a queue per tenant - ordering across tenants breaks\n",
    );
  });
});
