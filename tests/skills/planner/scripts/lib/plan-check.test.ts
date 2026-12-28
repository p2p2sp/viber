/*
 * The Seam rule of plan-check.ts: the test side takes one test file or several,
 * each of them a Files entry.
 */

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { checkMap, checkPlaces, checkPlan, goneFix, mapEntries, mapFix, placeFix, UI_REFS } from "../../../../../viber/skills/planner/scripts/lib/plan-check.ts";
import { parsePlan, specPlaces } from "../../../../../viber/skills/planner/scripts/lib/plan-parse.ts";

const TREE = ["src/a.ts", "tests/a.test.ts", "tests/b.test.ts", "app/(shop)/cart.test.ts"];

function fixes(seam: string, files = "src/a.ts, tests/a.test.ts, tests/b.test.ts", tdd = "required"): string[] {
  const draft = `# T\n\n## Tasks\n\n### T1 - a\nDelivers: x\nCovers: R1\nFiles: ${files}\nBlocked-by: none\nTDD: ${tdd}\nTests: unit\nSeam: ${seam}\nDoD:\n- done\nVerify: true\n`;
  return checkPlan(parsePlan(draft), new Set(["R1"]), TREE).fix;
}

describe("checkPlan title", () => {
  it("takes a title past 64 characters", () => {
    const title = "a".repeat(90);
    const draft = `# T\n\n## Tasks\n\n### T1 - ${title}\nDelivers: x\nCovers: R1\nFiles: src/a.ts, tests/a.test.ts\nBlocked-by: none\nTDD: required\nTests: unit\nSeam: run() | tests/a.test.ts\nDoD:\n- done\nVerify: true\n`;
    const plan = parsePlan(draft);
    assert.equal(plan.tasks[0].title, title);
    assert.deepEqual(checkPlan(plan, new Set(["R1"]), TREE).fix, []);
  });
});

describe("checkPlan integration paths", () => {
  const integrationFix = (path: string) => fixes("run() | tests/a.test.ts", `src/a.ts, tests/a.test.ts, +${path}`).filter((line) => line.includes("set Tests to integration"));

  it("knows an integration test by its path", () => {
    for (const path of ["tests/integration/a.test.ts", "integration-tests/a.ts", "src/a.integration.test.ts", "backend/App.Tasks.IntegrationTests/CycleTests.cs", "backend/App.Integration.Tests/CycleTests.cs"]) {
      assert.equal(integrationFix(path).length, 1, path);
    }
  });

  it("leaves every other path alone", () => {
    for (const path of ["backend/App.Tasks.UnitTests/CycleTests.cs", "backend/App.Integration/Client.cs", "src/integrations/a.ts"]) {
      assert.equal(integrationFix(path).length, 0, path);
    }
  });
});

describe("checkPlan task size", () => {
  const tree = Array.from({ length: 31 }, (_, index) => `src/m/f${index}.ts`);
  const draft = (files: string) => parsePlan(`# T\n\n## Tasks\n\n### T1 - a\nDelivers: x\nCovers: R1\nFiles: ${files}\nBlocked-by: none\nTDD: none (refactor)\nTests: none\nSeam: none\nDoD:\n- done\nVerify: true\n`);

  it("refuses a task whose Files hold more than 30 files, a glob counted as the files it matches", () => {
    const fix = checkPlan(draft("src/m/*.ts"), new Set(["R1"]), tree).fix;
    assert.equal(fix.length, 1);
    assert.match(fix[0], /^FIX: T1: Files holds 31 files, a glob counted as the files it matches, and the limit is 30: split the task /);
    assert.equal(checkPlan(draft("src/m/f?.ts, src/m/f1?.ts, +src/new.ts"), new Set(["R1"]), tree).fix.length, 0);
    assert.equal(checkPlan(draft("src/m/*.ts"), new Set(["R1"]), tree.slice(0, 30)).fix.length, 0);
  });
});

describe("sub-items of an R", () => {
  const SPEC = "# S\n\n## Requirements\n\n- R1: every place:\n  - R1.1: the list\n  - R1.2: the export\n  - R1.3: the feed\n- R2: b\n\n## Out of scope\n\n- R9.1: no item\n";
  const PLACES = ["R1.1", "R1.2", "R1.3"];
  const plan = (covers: string, clause: string) => parsePlan(`# T\n\n## Tasks\n\n### T1 - a\nDelivers: x\nCovers: ${covers}\nFiles: src/a.ts\nBlocked-by: none\nTDD: none (shape)\nTests: none\nSeam: none\nDoD:\n- ${clause}\nVerify: true\n`);

  it("reads the indented sub-items of Requirements", () => {
    assert.deepEqual(specPlaces(SPEC), PLACES);
  });

  it("names each sub-item no map line carries", () => {
    const map = "src/a.ts | list | R1.1\nmet | src/b.ts | does it | R1.2\n# src/c.ts | R1.3 no entry\n";
    assert.deepEqual(placeFix(PLACES, map), ["FIX: R1.3 has no map line: add the entry it earns, or a 'met' or 'none' line naming it"]);
    assert.deepEqual(placeFix(PLACES, `${map}none | no code | R1.3\n`), []);
  });

  it("wants each sub-item with an entry named in a DoD clause of a task covering its R", () => {
    const map = "src/a.ts | list | R1.1, R1.2\nnone | no code | R1.3\n";
    assert.deepEqual(checkPlaces(plan("R1", "the list (R1.1) and the export (R1.2) use it"), PLACES, map), []);
    assert.deepEqual(checkPlaces(plan("R1", "the list uses it (R1.1), see R1.21"), PLACES, map), ["FIX: R1.2 is named in no DoD clause of a task covering R1: name it in the clause that delivers it"]);
    assert.deepEqual(checkPlaces(plan("R2", "R1.1 and R1.2"), PLACES, map).length, 2);
  });

  it("wants a clause for a sub-item the map gives an entry beside its met line", () => {
    const map = "src/a.ts | list | R1.1\nmet | src/a.ts | half of it | R1.1\nmet | src/b.ts | all | R1.2\nnone | no code | R1.3\n";
    assert.deepEqual(checkPlaces(plan("R1", "done"), PLACES, map), ["FIX: R1.1 is named in no DoD clause of a task covering R1: name it in the clause that delivers it"]);
  });

  it("wants no clause for a sub-item whose only entries the draft dropped", () => {
    const map = "src/a.ts | list | R1.1\n+ ./src/b.ts | export | R1.2\nnone | no code | R1.3\n";
    const dropped = parsePlan("# T\n\nDropped: src/b.ts | the export\n\n## Tasks\n\n### T1 - a\nDelivers: x\nCovers: R1\nFiles: src/a.ts\nBlocked-by: none\nTDD: none (shape)\nTests: none\nSeam: none\nDoD:\n- the list (R1.1)\nVerify: true\n");
    assert.deepEqual(checkPlaces(dropped, PLACES, map), []);
    assert.deepEqual(checkPlaces(dropped, PLACES, `${map}src/c.ts | export too | R1.2\n`), ["FIX: R1.2 is named in no DoD clause of a task covering R1: name it in the clause that delivers it"]);
  });
});

describe("checkPlan Seam", () => {
  it("takes one test file of Files", () => {
    assert.deepEqual(fixes("run() | tests/a.test.ts"), []);
    assert.deepEqual(fixes("run() | ./tests/a.test.ts"), []);
  });

  it("takes several test files separated by commas", () => {
    assert.deepEqual(fixes("run() | tests/a.test.ts, tests/b.test.ts"), []);
  });

  it("takes a note in parentheses behind a test file", () => {
    assert.deepEqual(fixes("run() | tests/a.test.ts (fake side), tests/b.test.ts (real side)"), []);
    assert.deepEqual(fixes("run() | tests/a.test.ts (fake, shared)"), []);
  });

  it("keeps the parentheses of a path", () => {
    assert.deepEqual(fixes("run() | app/(shop)/cart.test.ts (real side)", "src/a.ts, app/(shop)/cart.test.ts"), []);
  });

  // Changed on purpose: a test the task only runs is no Files entry, so only a file neither listed nor in the tree is named.
  it("names each test file neither Files nor the tree holds", () => {
    assert.deepEqual(fixes("run() | tests/a.test.ts (fake side), tests/c.test.ts, tests/d.test.ts"), [
      "FIX: T1: Seam names the test file 'tests/c.test.ts', which Files does not list and the tree does not hold: add it to Files as '+tests/c.test.ts' or correct the path",
      "FIX: T1: Seam names the test file 'tests/d.test.ts', which Files does not list and the tree does not hold: add it to Files as '+tests/d.test.ts' or correct the path",
    ]);
  });

  it("takes a test file the task only runs: in the tree, or created by an earlier task", () => {
    assert.deepEqual(fixes("run() | tests/a.test.ts, tests/b.test.ts", "src/a.ts, tests/a.test.ts"), []);
    assert.deepEqual(fixes("run() | tests/b.test.ts", "src/a.ts", "none (refactor)"), []);
    const task = (num: number, files: string, seam: string) => `### T${num} - a\nDelivers: x\nCovers: R1\nFiles: ${files}\nBlocked-by: none\nTDD: none (refactor)\nTests: unit\nSeam: ${seam}\nDoD:\n- done\nVerify: true\n`;
    const draft = `# T\n\n## Tasks\n\n${task(1, "src/a.ts, +tests/new.test.ts", "run() | tests/new.test.ts")}\n${task(2, "src/a.ts", "run() | tests/new.test.ts")}`;
    assert.deepEqual(checkPlan(parsePlan(draft), new Set(["R1"]), TREE).fix, []);
  });

  it("on TDD required wants one Seam test file in Files", () => {
    assert.deepEqual(fixes("run() | tests/b.test.ts", "src/a.ts"), ["FIX: T1: TDD required writes a test, and Files lists no test file of Seam: add the one this task writes or changes"]);
  });

  it("holds TDD optional to the same test rules as required", () => {
    assert.deepEqual(fixes("run() | tests/a.test.ts", "src/a.ts, tests/a.test.ts", "optional"), []);
    assert.deepEqual(fixes("run() | tests/b.test.ts", "src/a.ts", "optional"), ["FIX: T1: TDD optional writes a test, and Files lists no test file of Seam: add the one this task writes or changes"]);
    assert.deepEqual(fixes("none", "src/a.ts, tests/a.test.ts", "optional"), ["FIX: T1: Seam is none: name the public entry and the test file as '<entry> | <test file>'"]);
  });

  it("refuses a missing side or an empty test file", () => {
    const shape = ["FIX: T1: Seam must be '<public entry> | <test file>' or 'none'"];
    assert.deepEqual(fixes("tests/a.test.ts"), shape);
    assert.deepEqual(fixes("| tests/a.test.ts"), shape);
    assert.deepEqual(fixes("run() | tests/a.test.ts,"), shape);
  });

  // Changed on purpose: a second '|' gets its own line, the pairs a writer makes of several entries.
  it("refuses a second '|', naming the one form", () => {
    const pipes = (n: number) => [`FIX: T1: Seam holds ${n} '|': write every public entry before one '|' and every test file after it, each separated by commas`];
    assert.deepEqual(fixes("run() | a | tests/a.test.ts"), pipes(2));
    assert.deepEqual(fixes("run() | tests/a.test.ts, stop() | tests/b.test.ts"), pipes(2));
  });

  it("on repro wants one of the test files in the tree", () => {
    assert.deepEqual(fixes("run() | tests/a.test.ts, tests/new.test.ts", "src/a.ts, tests/a.test.ts, +tests/new.test.ts", "none (repro)"), []);
    assert.deepEqual(fixes("run() | tests/new.test.ts", "src/a.ts, +tests/new.test.ts", "none (repro)"), [
      "FIX: T1: TDD none (repro) needs the failing test in the tree, and 'tests/new.test.ts' is not there",
    ]);
  });

  it("on repro wants the failing test of the tree in Files, so the task's commit takes it", () => {
    const fix = ["FIX: T1: TDD none (repro) commits the failing test with the fix, and Files does not list 'tests/a.test.ts': add it"];
    assert.deepEqual(fixes("run() | tests/a.test.ts", "src/a.ts", "none (repro)"), fix);
    assert.deepEqual(fixes("run() | tests/a.test.ts, tests/new.test.ts", "src/a.ts, +tests/new.test.ts", "none (repro)"), fix);
  });
});

// A decision record the adr agent staged is the build's to land in docs/adr/, so a task holding one asks for a second file; with nothing staged a task writes the record.
describe("checkPlan Files docs/adr", () => {
  const RECORD = "docs/adr/20261130000001-new-record.md";
  const draft = (files: string) => `# T\n\n## Tasks\n\n### T1 - a\nDelivers: x\nCovers: R1\nFiles: ${files}\nBlocked-by: none\nTDD: required\nTests: unit\nSeam: run() | tests/a.test.ts\nDoD:\n- done\nVerify: true\n`;
  const check = (files: string, records: string[], tree = TREE) => checkPlan(parsePlan(draft(files)), new Set(["R1"]), tree, records).fix;
  const refused = (path: string) => `FIX: T1: Files names '${path}', a decision record the planner's adr agent writes: the build lands it in docs/adr/ from the plan's ADR: line, so drop the entry and any DoD clause on the record, and keep the R in Covers`;

  it("refuses a task that creates a record when the adr agent staged one", () => {
    assert.deepEqual(check(`src/a.ts, tests/a.test.ts, +${RECORD}`, [RECORD]), [refused(RECORD)]);
  });

  it("refuses a new record under another name once the adr agent staged any", () => {
    const other = "docs/adr/20261130000002-other.md";
    assert.deepEqual(check(`src/a.ts, tests/a.test.ts, +${other}`, [RECORD]), [refused(other)]);
  });

  it("refuses another spelling of a staged record", () => {
    assert.deepEqual(check("src/a.ts, tests/a.test.ts, +docs\\ADR\\20261130000001-new-record.md", [RECORD]), [refused("docs\\ADR\\20261130000001-new-record.md")]);
    assert.deepEqual(check("src/a.ts, tests/a.test.ts, +docs//adr/20261130000001-new-record.md", [RECORD]), [refused("docs//adr/20261130000001-new-record.md")]);
  });

  it("refuses an existing record the adr agent rewrites", () => {
    const old = "docs/adr/20261127101658-old.md";
    assert.deepEqual(check(`src/a.ts, tests/a.test.ts, ${old}`, [old], [...TREE, old]), [refused(old)]);
  });

  it("takes a task that creates the record when the adr agent staged none", () => {
    assert.deepEqual(check(`src/a.ts, tests/a.test.ts, +${RECORD}`, []), []);
  });

  it("takes a new file under docs/adr/ that is no record", () => {
    assert.deepEqual(check("src/a.ts, tests/a.test.ts, +docs/adr/README.md", [RECORD]), []);
  });

  it("takes a task that changes an existing record the adr agent did not stage", () => {
    assert.deepEqual(check("src/a.ts, tests/a.test.ts, docs/adr/20261127101658-old.md", [RECORD], [...TREE, "docs/adr/20261127101658-old.md"]), []);
  });
});

describe("checkMap docs/adr", () => {
  const RECORD = "docs/adr/20261130000001-new-record.md";
  const draft = `# T\n\n## Tasks\n\n### T1 - a\nDelivers: x\nCovers: R1\nFiles: src/a.ts, tests/a.test.ts\nBlocked-by: none\nTDD: required\nTests: unit\nSeam: run() | tests/a.test.ts\nDoD:\n- done\nVerify: true\n`;

  it("skips an entry for a record the adr agent writes, whatever its mark", () => {
    const map = `src/a.ts | x | R1\n+${RECORD} | record | R1\ndocs/adr/20261130000009-unmarked.md | record | R1\n+ docs\\adr\\20261130000001-new-record.md | record | R1\n`;
    assert.deepEqual(checkMap(parsePlan(draft), map, TREE, [RECORD]), []);
  });

  it("wants the record in some task's Files when the adr agent staged none", () => {
    assert.deepEqual(checkMap(parsePlan(draft), `+${RECORD} | record | R1\n`, TREE, []), [
      // Changed on purpose: the writer gets a second way out, a file no R changes.
      `FIX: map line 1: no task's Files holds '${RECORD}': add it to the task whose DoD changes it, or, when no R changes that file, write the line 'Dropped: ${RECORD} | no change: <why>'`,
    ]);
  });

  it("still wants an existing file under docs/adr/ in some task's Files", () => {
    assert.deepEqual(checkMap(parsePlan(draft), "docs/adr/README.md | index | R1\n", [...TREE, "docs/adr/README.md"], [RECORD]), [
      // Changed on purpose: the writer gets a second way out, a file no R changes.
      "FIX: map line 1: no task's Files holds 'docs/adr/README.md': add it to the task whose DoD changes it, or, when no R changes that file, write the line 'Dropped: docs/adr/README.md | no change: <why>'",
    ]);
  });
});

// A name known only when the file is made (a migration stamp) is no path the build can hold the tree to: the coder reports the file in FILES.
describe("checkPlan Files placeholder", () => {
  const draft = (files: string) => `# T\n\n## Tasks\n\n### T1 - a\nDelivers: x\nCovers: R1\nFiles: ${files}\nBlocked-by: none\nTDD: required\nTests: unit\nSeam: run() | tests/a.test.ts\nDoD:\n- done\nVerify: true\n`;

  it("refuses a '+' entry whose name holds a <placeholder>", () => {
    const fix = checkPlan(parsePlan(draft("src/a.ts, tests/a.test.ts, +src/Scripts/M<yyyyMMddHHmm>.cs")), new Set(["R1"]), TREE).fix;
    assert.equal(fix.length, 1);
    assert.match(fix[0], /^FIX: T1: Files .*M<yyyyMMddHHmm>\.cs/);
  });

  it("refuses the other placeholder spellings, keeps a bracketed segment", () => {
    for (const name of ["+src/Scripts/M{timestamp}.cs", "+src/Scripts/MYYYYMMDDHHMM_AddX.cs", "+src/Scripts/Myyyy_x.cs"]) {
      assert.equal(checkPlan(parsePlan(draft(`src/a.ts, tests/a.test.ts, ${name}`)), new Set(["R1"]), TREE).fix.length, 1, name);
    }
    assert.deepEqual(checkPlan(parsePlan(draft("src/a.ts, tests/a.test.ts, +app/[id]/page.tsx")), new Set(["R1"]), TREE).fix, []);
  });

  it("takes 'Files: none' for a task whose only file is named when it is made", () => {
    const plan = `# T\n\n## Tasks\n\n### T1 - a\nDelivers: x\nCovers: R1\nFiles: none\nBlocked-by: none\nTDD: none (shape)\nTests: none\nSeam: none\nDoD:\n- a migration under src/Scripts/ adds the column\nVerify: true\n`;
    assert.deepEqual(checkPlan(parsePlan(plan), new Set(["R1"]), TREE).fix, []);
  });
});

describe("checkMap placeholder", () => {
  const draft = `# T\n\n## Tasks\n\n### T1 - a\nDelivers: x\nCovers: R1\nFiles: src/a.ts, tests/a.test.ts\nBlocked-by: none\nTDD: required\nTests: unit\nSeam: run() | tests/a.test.ts\nDoD:\n- done\nVerify: true\n`;

  it("skips an entry whose path holds '<' or '>'", () => {
    assert.deepEqual(checkMap(parsePlan(draft), "src/a.ts | x | R1\n+src/Scripts/M<yyyyMMddHHmm>.cs | migration | R1\n", TREE), []);
  });
});

// The plan writer comments out a map line whose change an answer put out of scope: no task holds that file.
describe("checkMap commented line", () => {
  const draft = `# T\n\n## Tasks\n\n### T1 - a\nDelivers: x\nCovers: R1\nFiles: src/a.ts, tests/a.test.ts\nBlocked-by: none\nTDD: required\nTests: unit\nSeam: run() | tests/a.test.ts\nDoD:\n- done\nVerify: true\n`;

  it("skips a map line starting with '#'", () => {
    assert.deepEqual(checkMap(parsePlan(draft), "src/a.ts | x | R1\n#src/b.ts | out of scope | R1\n  # src/c.ts | out of scope | R1\n", TREE), []);
  });
});

// The mapper indexed a file only a later phase of the change's phases file changes: no task holds it, no question is asked.
describe("map entry of a later phase only", () => {
  const draft = `# T\n\n## Tasks\n\n### T1 - a\nDelivers: x\nCovers: R1\nFiles: src/a.ts, tests/a.test.ts\nBlocked-by: none\nTDD: required\nTests: unit\nSeam: run() | tests/a.test.ts\nDoD:\n- done\nVerify: true\n`;

  it("checkMap skips an entry whose ids name a phase and no R", () => {
    assert.deepEqual(checkMap(parsePlan(draft), "src/a.ts | x | R1\nsrc/b.ts | form | P2\nsrc/c.ts | form | P2 | read\n", TREE), []);
  });

  it("checkMap still asks for an entry naming an R beside a phase", () => {
    assert.equal(checkMap(parsePlan(draft), "src/a.ts | x | R1\nsrc/b.ts | form | R1, P2\n", TREE).length, 1);
  });

  it("mapEntries leaves out a phase-only entry and conflict, keeps a seam line", () => {
    assert.deepEqual(mapEntries("src/a.ts | x | R1\nsrc/b.ts | form | P2\nconflict | tests/a.test.ts | asserts the old text | P2\nconflict | src/a.ts | already does it | R1\nseam: run() | tests/a.test.ts\n"), [
      "src/a.ts | x | R1",
      "conflict | src/a.ts | already does it | R1",
      "seam: run() | tests/a.test.ts",
    ]);
  });
});

// The plan writer names a map entry whose change the spec puts out of scope in a `Dropped:` line: no task holds that file.
describe("mapFix", () => {
  it("passes a path, a created path, a glob group and the entries that are no path", () => {
    assert.deepEqual(mapFix("# Code map\nsrc/a.ts | x | R1 | read\n+ src/new.ts | y | R1\nsrc/*.ts (3 files) | rename | R1\nnone | no code | R2\nconflict | src/a.ts | does z | R1\nmet | src/a.ts | does it | R1\nsrc/a b.ts | later | P2\n"), []);
  });

  it("names an entry holding two files or no path", () => {
    assert.deepEqual(mapFix("src/a.ts | x | R1\nsrc/a.ts and tests/a.test.ts | x | R1\nsrc/a.ts, src/b.ts | x | R1\n| x | R1\n"), [
      "FIX: map line 2: 'src/a.ts and tests/a.test.ts' is not one repo-relative path: one entry per file, no blank, comma, quote, leading '/' or '..', no glob on a created file",
      "FIX: map line 3: 'src/a.ts, src/b.ts' is not one repo-relative path: one entry per file, no blank, comma, quote, leading '/' or '..', no glob on a created file",
      "FIX: map line 4: '' is not one repo-relative path: one entry per file, no blank, comma, quote, leading '/' or '..', no glob on a created file",
    ]);
  });
});

describe("map entry that is not one path", () => {
  const draft = "## Tasks\n\n### T1 - a\nDelivers: x\nCovers: R1\nFiles: src/a.ts, tests/a.test.ts\nBlocked-by: none\nTDD: required\nTests: unit\nSeam: run() | tests/a.test.ts\nDoD:\n- done\nVerify: true\n";
  const tail = "is not one repo-relative path: one entry per file, no blank, comma, quote, leading '/' or '..', no glob on a created file";

  it("mapFix names a glob of created files", () => {
    assert.deepEqual(mapFix("+ src/new/*.test.ts (7 files) | moved tests | R1\n"), [`FIX: map line 1: 'src/new/*.test.ts' ${tail}`]);
  });

  it("checkMap names a brace group instead of skipping it as a placeholder", () => {
    assert.deepEqual(checkMap(parsePlan(draft), "src/a.ts | x | R1\ntests/{a,b}.test.ts (2 files) | x | R1\n", TREE), [`FIX: map line 2: 'tests/{a,b}.test.ts' ${tail}`]);
  });
});

describe("checkMap dropped entry", () => {
  const tasks = `## Tasks\n\n### T1 - a\nDelivers: x\nCovers: R1\nFiles: src/a.ts, tests/a.test.ts\nBlocked-by: none\nTDD: required\nTests: unit\nSeam: run() | tests/a.test.ts\nDoD:\n- done\nVerify: true\n`;
  const map = "src/a.ts | x | R1\n+src/b.ts | out of scope | R1\n";

  it("skips a map entry a Dropped: line names", () => {
    assert.deepEqual(checkMap(parsePlan(`# T\n\nDropped: src/b.ts | CSV export\n\n${tasks}`), map, TREE), []);
  });

  it("still asks for a map entry no Dropped: line names", () => {
    assert.equal(checkMap(parsePlan(`# T\n\nDropped: src/c.ts | CSV export\n\n${tasks}`), map, TREE).length, 1);
  });

  it("takes a Dropped: line as no stray line of the draft", () => {
    const checked = checkPlan(parsePlan(`# T\n\nDropped: src/b.ts | CSV export\n\n${tasks}`), new Set(["R1"]), TREE);
    assert.deepEqual(checked.fix.filter((line) => line.includes("only the title")), []);
  });

  it("takes an Unmapped: line as no stray line of the draft and returns it as UNMAPPED:", () => {
    const checked = checkPlan(parsePlan(`# T\n\nUnmapped: src/c.ts | R1\n\n${tasks}`), new Set(["R1"]), TREE);
    assert.deepEqual(checked.fix.filter((line) => line.includes("only the title")), []);
    assert.deepEqual(checked.unmapped, ["UNMAPPED: src/c.ts | R1"]);
  });

  // The mapper answered the line, under whatever R: the writer deletes it, the mapper is not asked again.
  it("turns an Unmapped: line whose path the map names into a FIX: for the writer", () => {
    const draft = parsePlan(`# T\n\nUnmapped: src/c.ts | R1\nUnmapped: docs/old/x.md | R1\nUnmapped: src/d.ts | R1\n\n${tasks}`);
    const checked = checkPlan(draft, new Set(["R1"]), TREE, [], "src/c.ts | other | R2\n# docs/old/ | archive\n");
    assert.deepEqual(checked.unmapped, ["UNMAPPED: src/d.ts | R1"]);
    assert.deepEqual(checked.fix.filter((line) => line.includes("Unmapped")), [
      "FIX: line 3: the code map names 'src/c.ts': plan it as the map has it and delete the Unmapped: line",
      "FIX: line 4: the code map names 'docs/old/x.md': plan it as the map has it and delete the Unmapped: line",
    ]);
  });
});

describe("UI_REFS", () => {
  const dir = new URL("../../../../../viber/skills/ui-designer/references/", import.meta.url);
  const index = readFileSync(new URL("index.md", dir), "utf8");
  const named = (group: string): string[] => [...(index.split(/^## /m).find((part) => part.startsWith(group)) ?? "").matchAll(/^- `([^`]+)`/gm)].map((hit) => hit[1]);

  it("is the Build group of the ui-designer index", () => {
    assert.deepEqual(named("Build"), UI_REFS);
  });

  it("leaves no reference file out of the index, bar the two preloaded ones", () => {
    const files = readdirSync(dir).map((name) => name.replace(/.md$/, "")).sort();
    assert.deepEqual(files, [...named("Build"), ...named("Direction"), "anti-slop", "index"].sort());
  });
});

// A name the change removes or renames is searched in the tree: a file holding it that the map does not name goes back to the mapper.
describe("goneFix", () => {
  const texts: Record<string, string> = {
    "src/a.ts": "export const teamId = 1;",
    "src/b.ts": "use(teamId)",
    "src/c.ts": "const projectTeamId = teamId2;",
    "src/d.ts": "x.teamId.y",
    "docs/old/spec.md": "teamId",
    "web/e.ts": "GET /teams/:id",
  };
  const read = (file: string): string | null => texts[file] ?? null;
  const files = Object.keys(texts);

  it("names every file holding the name whole that no line of the map names", () => {
    const map = "gone | `teamId` | R1\nsrc/a.ts | the field | R1\n# docs/old/** | archive\n";
    assert.deepEqual(goneFix(map, files, read), [
      "FIX: gone 'teamId' is in 2 files the map does not name: src/b.ts, src/d.ts: give each the entry it earns, or one line '# <path or glob> | <why it stays>'",
    ]);
  });

  it("takes an entry, a glob, a met line and a # line as naming a file", () => {
    assert.deepEqual(goneFix("gone | teamId | R1\ngone | /teams/:id | R2\nsrc/*.ts (4 files) | rename | R1\nmet | web/e.ts | already | R2\n# docs/old/ | archive\n", files, read), []);
  });

  it("finds the last member of a qualified name in quotes, never bare", () => {
    const enums: Record<string, string> = {
      "src/status.ts": "enum Status { Started }",
      "test/parse.test.ts": "expect(parse(\"Started\")).toBe(Status.Started)",
      "test/label.test.ts": "getByText('Started')",
      "src/other.ts": "const Started = 1; started()",
    };
    const map = "gone | Status.Started | R1\nsrc/status.ts | the value | R1\n";
    assert.deepEqual(goneFix(map, Object.keys(enums), (file) => enums[file] ?? null), [
      "FIX: gone 'Status.Started' is in 2 files the map does not name: test/parse.test.ts, test/label.test.ts: give each the entry it earns, or one line '# <path or glob> | <why it stays>'",
    ]);
  });

  it("searches no quoted last member for a path, a file name, a dotted key or a member opening on a small letter", () => {
    const texts: Record<string, string> = {
      "src/api.ts": "if (ext === 'ts') load()",
      "package.json": '{ "title": "x", "started": 1 }',
      "src/keys.ts": "t(`title`)",
    };
    const map = "gone | src/old.ts | R1\ngone | old.ts | R1\ngone | home.title | R2\ngone | Status.started | R3\ngone | a/b::Ts | R4\n";
    assert.deepEqual(goneFix(map, Object.keys(texts), (file) => texts[file] ?? null), []);
  });

  it("prints nothing for a map with no gone line and reads no file", () => {
    assert.deepEqual(goneFix("src/a.ts | x | R1\n", files, () => assert.fail("read")), []);
  });

  it("keeps a gone line out of the entries and out of the map check", () => {
    assert.deepEqual(mapEntries("gone | teamId | R1\nsrc/a.ts | x | R1\n"), ["src/a.ts | x | R1"]);
    const draft = parsePlan("# T\n\n## Tasks\n\n### T1 - a\nDelivers: x\nCovers: R1\nFiles: src/a.ts\nBlocked-by: none\nTDD: none (refactor)\nTests: none\nSeam: none\nDoD:\n- done\nVerify: true\n");
    assert.deepEqual(checkMap(draft, "gone | teamId | R1\nsrc/a.ts | x | R1\n", ["src/a.ts"]), []);
  });
});
