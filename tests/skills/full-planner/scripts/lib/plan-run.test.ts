/*
 * The subcommands of plan.sh over a fake file system.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { runPlan, verification } from "../../../../../viber/skills/full-planner/scripts/lib/plan-run.ts";

const ROOT = "/r";
const INTENT = `${ROOT}/docs/specs/run1/intent.md`;
const HEAD = "## Requirements\n\n- R1: x\n\n## Out of scope\n\n- CSV export\n";
const TASKS = "## Tasks\n\n### T1 - a\nDelivers: x\nCovers: R1\nFiles: src/a.ts, tests/a.test.ts\nBlocked-by: none\nTDD: optional\nTests: unit\nDoD:\n- done\nVerify: true\n";

describe("plan.sh maps", () => {
  const maps = (code: string) => {
    const files = new Map([[`${ROOT}/code.md`, code], [`${ROOT}/tests.md`, ""]]);
    const result = runPlan(["maps", `${ROOT}/code.md`, `${ROOT}/tests.md`], ROOT, {
      fs: { readText: (path) => files.get(path) ?? null, writeText: () => true, list: () => [], remove: () => {}, lock: () => true, unlock: () => {} },
      tree: { root: () => ROOT, files: () => [] },
      clock: { now: () => new Date(0) },
    });
    return { stdout: result.stdout, exit: result.exit };
  };

  // Changed on purpose: a map is made once, so no line of it is sent back.
  it("names the conflicts and passes any other line as it is", () => {
    assert.deepEqual(maps("src/a.ts and src/b.ts | x | R1\nconflict | src/a.ts | does z | R1\n"), { stdout: "CONFLICT: src/a.ts | does z | R1\n", exit: 1 });
    assert.deepEqual(maps("src/a.ts | x | R1\n"), { stdout: "PASS\n", exit: 0 });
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
      lock: () => true,
      unlock: () => {},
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
    const missing = runPlan(["adr", `${ROOT}/nowhere`], ROOT, { fs: { readText: () => null, writeText: () => true, list: () => [], remove: () => {}, lock: () => true, unlock: () => {} }, tree: { root: () => ROOT, files: () => [] }, clock: { now: () => new Date(0) } });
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

const STAGED = `${ROOT}/.temp/viber/run1/adr`;

/** A stateful fake file system holding the staged records, intent.md, a draft and a map; calls share it. */
function session(records: Record<string, string>): { run: (argv: string[]) => { stdout: string; exit: number }; staged: () => string[]; files: Map<string, string> } {
  const files = new Map<string, string>([
    [`${ROOT}/draft.md`, `# T\n\n${HEAD}\n## Decisions\n\n- D1: y\n\n${TASKS}`],
    [INTENT, "An interview."],
    ...Object.entries(records).map(([name, text]) => [`${STAGED}/${name}`, text] as [string, string]),
  ]);
  const fs = {
    readText: (path: string) => files.get(path) ?? null,
    writeText: (path: string, text: string) => {
      files.set(path, text);
      return true;
    },
    list: (dir: string) => [...files.keys()].filter((path) => path.startsWith(`${dir}/`) && !path.slice(dir.length + 1).includes("/")).map((path) => path.slice(dir.length + 1)).sort(),
    remove: (path: string) => {
      files.delete(path);
    },
    lock: () => true,
    unlock: () => {},
  };
  const ports = { fs, tree: { root: () => ROOT, files: () => ["src/a.ts", "tests/a.test.ts"] }, clock: { now: () => new Date(0) } };
  return { run: (argv) => runPlan(argv, ROOT, ports), staged: () => fs.list(STAGED), files };
}

const ALL = { "20261207-queue.md": RECORD, "0001-old.md": OLD_SUPERSEDED, "0002-workers.md": OLD_ADDENDUM, "20261208-other.md": RECORD.replace("Use one queue", "Other") };

describe("plan.sh drop", () => {
  it("removes a staged new record and prints DROPPED", () => {
    const s = session({ "20261207-queue.md": RECORD, "20261208-other.md": ALL["20261208-other.md"] });
    const dropped = s.run(["drop", STAGED, "20261207-queue.md"]);
    assert.deepEqual({ stdout: dropped.stdout, exit: dropped.exit }, { stdout: "DROPPED: 20261207-queue.md\n", exit: 0 });
    assert.deepEqual(s.staged(), ["20261208-other.md"]);
  });

  it("removes the rewrites joined to a dropped new record and prints one DROPPED line per file", () => {
    const s = session(ALL);
    const dropped = s.run(["drop", STAGED, "20261207-queue.md"]);
    assert.equal(dropped.exit, 0);
    assert.deepEqual(dropped.stdout.trim().split("\n").sort(), ["DROPPED: 0001-old.md", "DROPPED: 0002-workers.md", "DROPPED: 20261207-queue.md"]);
    assert.deepEqual(s.staged(), ["20261208-other.md"]);
  });

  it("prints MISSING for a file not staged, still removes the others and exits 0", () => {
    const s = session(ALL);
    const dropped = s.run(["drop", STAGED, "nope.md", "20261208-other.md"]);
    assert.equal(dropped.exit, 0);
    assert.deepEqual(dropped.stdout.trim().split("\n"), ["MISSING: nope.md", "DROPPED: 20261208-other.md"]);
    assert.ok(!s.staged().includes("20261208-other.md"));
    assert.equal(s.staged().length, 3);
  });

  it("removes only a named joined rewrite and leaves its new record staged", () => {
    const s = session(ALL);
    const dropped = s.run(["drop", STAGED, "0001-old.md"]);
    assert.deepEqual({ stdout: dropped.stdout, exit: dropped.exit }, { stdout: "DROPPED: 0001-old.md\n", exit: 0 });
    assert.deepEqual(s.staged(), ["0002-workers.md", "20261207-queue.md", "20261208-other.md"]);
  });

  it("prints DROPPED once for a file named with its own group", () => {
    const s = session(ALL);
    const dropped = s.run(["drop", STAGED, "20261207-queue.md", "0001-old.md"]);
    assert.deepEqual(dropped.stdout.trim().split("\n").filter((line) => line.endsWith("0001-old.md")), ["DROPPED: 0001-old.md"]);
  });

  it("lets land write an ADR line only for each file still staged", () => {
    const s = session(ALL);
    s.run(["drop", STAGED, "20261207-queue.md"]);
    const landed = s.run(["land", `${ROOT}/draft.md`, INTENT, `${ROOT}/plan.md`]);
    assert.equal(landed.exit, 0);
    const adrLines = (s.files.get(`${ROOT}/plan.md`) ?? "").split("\n").filter((line) => line.startsWith("ADR:"));
    assert.deepEqual(adrLines, ["ADR: .temp/viber/run1/adr/20261208-other.md"]);
  });
});

// A draft of an earlier run names ids the new one does not have.
describe("plan.sh paths", () => {
  const paths = (intent: string, removed: string[] = []) =>
    runPlan(["paths", intent], ROOT, {
      fs: { readText: (path) => (path === intent ? "An interview." : null), writeText: () => true, list: () => [], remove: (path) => void removed.push(path), lock: () => true, unlock: () => {} },
      tree: { root: () => ROOT, files: () => [] },
      clock: { now: () => new Date(0) },
    });

  it("removes the draft and the staged records, and keeps the maps", () => {
    const removed: string[] = [];
    assert.equal(paths(INTENT, removed).stdout.split("\n")[0], `draft: ${ROOT}/.temp/viber/run1/plan-draft.md`);
    assert.deepEqual(removed, [`${ROOT}/.temp/viber/run1/adr`, `${ROOT}/.temp/viber/run1/plan-draft.md`, `${ROOT}/.temp/viber/run1/phase.md`]);
  });

  // A phase directory names no run alone: every change has a P1.
  it("keys the work directory by the change and its phase, and names the slice of the phases file in it", () => {
    const lines = paths(`${ROOT}/docs/specs/2026_x/P2-2/intent.md`).stdout.split("\n");
    assert.equal(lines[0], `draft: ${ROOT}/.temp/viber/2026_x-P2-2/plan-draft.md`);
    // Changed on purpose: the agents read the slice, never the whole phases file.
    assert.equal(lines[4], `phases: ${ROOT}/.temp/viber/2026_x-P2-2/phase.md`);
  });

  it("refuses a spec of an older version and removes nothing", () => {
    const removed: string[] = [];
    assert.equal(paths(`${ROOT}/docs/specs/2026_x/P1/spec.md`, removed).exit, 2);
    assert.deepEqual(removed, []);
  });
});

describe("plan.sh head", () => {
  const RUN = `${ROOT}/docs/specs/chg/P1/intent.md`;
  const WORK = `${ROOT}/.temp/viber/chg-P1`;
  const head = (draft: string, phases: string | null = null) => {
    const files = new Map([[`${ROOT}/draft.md`, draft], [RUN, "An interview."], ...(phases === null ? [] : [[`${ROOT}/docs/specs/chg/phases.md`, phases] as [string, string]])]);
    const removed: string[] = [];
    const result = runPlan(["head", `${ROOT}/draft.md`, RUN], ROOT, {
      fs: { readText: (path) => files.get(path) ?? null, writeText: () => true, list: () => [], remove: (path) => void removed.push(path), lock: () => true, unlock: () => {} },
      tree: { root: () => ROOT, files: () => [] },
      clock: { now: () => new Date(2026, 11, 29, 8, 5, 3) },
    });
    return { lines: result.stdout.trim().split("\n"), exit: result.exit, removed };
  };

  it("passes a draft with no tasks yet, naming the record directory only when it holds a decision", () => {
    assert.deepEqual(head(`# T\n\n${HEAD}`), { lines: ["PASS"], exit: 0, removed: [`${WORK}/phase.md`, `${WORK}/adr`] });
    assert.deepEqual(head(`# T\n\n${HEAD}\n## Decisions\n\n- D1: y\n`).lines, ["PASS", `adr: ${WORK}/adr`, "stamp: 20261229080503"]);
  });

  it("holds the phases file of the change to its headings and keeps the staged records", () => {
    assert.deepEqual(head(`# T\n\n${HEAD}`, "### P1 - one (built)\n\n### P3 - three\n"), {
      lines: ["FIX: line 3 of docs/specs/chg/phases.md: expected P2, found P3: number from 1 without gaps"],
      exit: 1,
      removed: [],
    });
  });
});

describe("plan.sh land sections", () => {
  const RUN = `${ROOT}/docs/specs/chg/P1/intent.md`;
  /** Lands the drafts one after the other over the same plan file; the last landing. */
  const lands = (drafts: string[], extra: Record<string, string> = {}) => {
    const files = new Map<string, string>([[RUN, "An interview."], ...Object.entries(extra)]);
    let stdout = "";
    for (const draft of drafts) {
      files.set(`${ROOT}/draft.md`, draft);
      stdout = runPlan(["land", `${ROOT}/draft.md`, RUN, `${ROOT}/plan.md`], ROOT, {
        fs: { readText: (path) => files.get(path) ?? null, writeText: (path, text) => files.set(path, text) !== undefined, list: () => [], remove: () => {}, lock: () => true, unlock: () => {} },
        tree: { root: () => ROOT, files: () => ["src/a.ts", "tests/a.test.ts"] },
        clock: { now: () => new Date(0) },
      }).stdout;
    }
    return { stdout, plan: files.get(`${ROOT}/plan.md`) ?? "" };
  };

  it("writes a section as the writer wrote it, a code block holding headings included, and the phases file of the change", () => {
    const contracts = "## Contracts\n\n```\n## Tasks\nOPEN: <text>\n\n  indented\n```";
    const { plan } = lands([`# T\n\n${HEAD}\n${contracts}\n\n${TASKS}`], { [`${ROOT}/docs/specs/chg/phases.md`]: "### P1 - one\n" });
    assert.ok(plan.includes(`\n\n${contracts}\n\n## Order\n`), plan);
    assert.match(plan, /\nPlan: plan\.md\nPhases: docs\/specs\/chg\/phases\.md\n\n## Requirements\n/);
  });

  it("names the changed sections beside the changed tasks", () => {
    const first = `# T\n\n${HEAD}\n## Assumed\n\n- a\n\n${TASKS}`;
    assert.match(lands([first]).stdout, /changed: all\n/);
    assert.match(lands([first, first]).stdout, /changed: none\n/);
    assert.match(lands([first, first.replace("- R1: x", "- R1: y").replace("## Assumed\n\n- a\n\n", "")]).stdout, /changed: Requirements,Assumed\n/);
    assert.match(lands([first, first.replace("- a\n", "- b\n").replace("Delivers: x", "Delivers: z")]).stdout, /changed: Assumed,T1\n/);
  });

  it("puts tasks that meet only on a file both mark ~ in one wave", () => {
    const two = `${TASKS}\n${TASKS.replace("## Tasks\n\n", "").replace("T1", "T2").replace("src/a.ts", "+src/b.ts")}`;
    assert.match(lands([`# T\n\n${HEAD}\n${two}`]).plan, /- Wave 1: T1\n- Wave 2: T2\n/);
    assert.match(lands([`# T\n\n${HEAD}\n${two.replaceAll("tests/a.test.ts", "~tests/a.test.ts")}`]).plan, /- Wave 1: T1, T2\n/);
  });

  it("lands nothing while a section breaks a rule", () => {
    assert.equal(lands([`# T\n\n${HEAD}\n## Goal\n\nWhy.\n\n${TASKS}`]).plan, "");
  });
});

// The planner reads .claude/viber.yml for the kinds of verification, and takes them only with the runner of the nightly job installed.
describe("the kinds of verification a plan may hold a task of", () => {
  const CONFIG = `${ROOT}/.claude/viber.yml`;
  const RUNNER = `${ROOT}/.claude/verification/run.test.mts`;
  const listed = (...kinds: string[]): string => `build:\n  verification:\n${kinds.map((kind) => `    - ${kind}\n`).join("")}`;
  const VERIFY = "### T2 - b\nDelivers: x\nCovers: R1\nFiles: +tests/p.test.ts, +.claude/verification/defs/property-total.mts\nBlocked-by: T1\nTDD: none (verify)\nTests: none\nDoD:\n- done\nVerify: npm run build => exit 0\n";
  const ports = (files: Record<string, string>) => ({
    fs: { readText: (path: string) => files[path] ?? null, writeText: () => true, list: () => [], remove: () => {}, lock: () => true, unlock: () => {} },
    tree: { root: () => ROOT, files: () => ["src/a.ts", "tests/a.test.ts"] },
    clock: { now: () => new Date(0) },
  });
  const kinds = (files: Record<string, string>) => verification(ROOT, ports(files).fs);
  const check = (files: Record<string, string>): string => runPlan(["check", `${ROOT}/draft.md`, INTENT], ROOT, ports({ [INTENT]: "An interview.", [`${ROOT}/draft.md`]: `# T\n\n${HEAD}\n${TASKS}\n${VERIFY}`, ...files })).stdout;

  it("are those the file lists, in its order, once the runner is installed", () => {
    assert.deepEqual(kinds({ [CONFIG]: listed("fuzz", "property", "load"), [RUNNER]: "x" }), { kinds: ["fuzz", "property"], missing: [] });
  });

  it("are none, and named as missing, while the runner is not installed", () => {
    assert.deepEqual(kinds({ [CONFIG]: listed("property") }), { kinds: [], missing: ["property"] });
  });

  it("are none with no file, no key, an empty list or the runner alone", () => {
    for (const files of [{}, { [RUNNER]: "x" }, { [CONFIG]: "build:\n  qa: true\n", [RUNNER]: "x" }, { [CONFIG]: listed(), [RUNNER]: "x" }] as Array<Record<string, string>>) assert.deepEqual(kinds(files), { kinds: [], missing: [] });
  });

  it("are each of the five the planner has a task for", () => {
    assert.deepEqual(kinds({ [CONFIG]: listed("e2e", "smoke", "contract", "fuzz", "property"), [RUNNER]: "x" }), { kinds: ["e2e", "smoke", "contract", "fuzz", "property"], missing: [] });
    assert.deepEqual(kinds({ [CONFIG]: listed("contract", "smoke", "e2e") }), { kinds: [], missing: ["contract", "smoke", "e2e"] });
  });

  it("let check take a verification task only of an enabled kind", () => {
    const unknown = "FIX: T2: TDD must be 'optional' or 'none (<reason>)' with one of: no-runtime, refactor, shape, integration\n";
    assert.equal(check({ [CONFIG]: listed("property"), [RUNNER]: "x" }), "PASS\n");
    assert.equal(check({ [CONFIG]: listed("fuzz"), [RUNNER]: "x" }), "FIX: T2: Files names a definition of the kind 'property', and this plan may hold a task of: fuzz: drop the task\n");
    for (const files of [{}, { [CONFIG]: listed("property") }, { [RUNNER]: "x" }] as Array<Record<string, string>>) assert.equal(check(files), unknown);
  });
});
