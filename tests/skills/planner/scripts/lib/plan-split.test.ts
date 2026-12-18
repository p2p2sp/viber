/*
 * The split of a spec the maps proved too large: `plan.sh sizes` weighs each R
 * in the code map, `plan.sh split` closes the id gaps the spec writer left and
 * cuts the code map to the R's that stay. `plan.sh maps` tells a `met` entry
 * without holding the run.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { runPlan } from "../../../../../viber/skills/planner/scripts/lib/plan-run.ts";

const ROOT = "/r";
const SPEC = `${ROOT}/docs/_specs/run1/spec.md`;
const CODE = `${ROOT}/map-code.md`;
const TESTS = `${ROOT}/map-tests.md`;

// R2 and D1 moved to P3: the writer left R1, R3 and D2 with their old ids.
const SPLIT_SPEC = [
  "# S",
  "",
  "## Requirements",
  "",
  "- R1: a",
  "- R3: c, as in R1",
  "",
  "## Out of scope",
  "",
  "- x",
  "",
  "## Decisions",
  "",
  "- D2: for R3",
  "",
  "## Phases",
  "",
  "Shared: R9 stays as written.",
  "",
  "### P1 - one (built)",
  "",
  "### P2 - two",
  "",
  "- a",
  "",
  "### P3 - three",
  "",
  "- b",
  "",
].join("\n");
const MAP = "src/a.ts | x | R1 | read\nsrc/b.ts | y | R2\nsrc/c.ts | z | R2 R3\n# src/d.ts | no entry\nmet | src/e.ts | does it | R3\n";

// The spec `sizes` saved before the writer split it: by default one with no `## Phases`, which holds the split to nothing.
const BEFORE = `${ROOT}/.temp/viber/run1/split-before.md`;

function run(argv: string[], initial: Record<string, string>, tree: string[] = []): { stdout: string; exit: number; files: Map<string, string>; written: string[] } {
  const files = new Map(Object.entries({ [BEFORE]: "# S\n", ...initial }));
  const written: string[] = [];
  const result = runPlan(argv, ROOT, {
    fs: {
      readText: (path) => files.get(path) ?? null,
      writeText: (path, text) => {
        written.push(path);
        files.set(path, text);
        return true;
      },
      list: () => [],
      remove: () => {},
    },
    tree: { root: () => ROOT, files: () => tree },
    clock: { now: () => new Date(0) },
  });
  return { stdout: result.stdout, exit: result.exit, files, written };
}

describe("plan.sh sizes", () => {
  // 4 entries carry 5 ids: the budget is the limit of 60 scaled by 5/4.
  it("counts each entry, and each read entry, for every R it carries", () => {
    const sized = run(["sizes", CODE, SPEC], { [CODE]: MAP, [SPEC]: SPLIT_SPEC });
    assert.equal(sized.exit, 0);
    // Changed on purpose: each line carries the files too, 3 files named 4 times scale the limit of 100 by 4/3.
    assert.equal(sized.stdout, "BUDGET: 75 entries | 8 read | 133 files\nSIZE: R1 | 1 entries | 1 read | 1 files\nSIZE: R2 | 2 entries | 0 read | 2 files\nSIZE: R3 | 2 entries | 0 read | 1 files\n");
  });

  it("counts a glob entry as the tree files it matches", () => {
    const tree = ["src/a.ts", "src/m/x.ts", "src/m/y.ts", "src/m/deep/z.ts"];
    const sized = run(["sizes", CODE, SPEC], { [CODE]: "src/a.ts | x | R1\nsrc/m/*.ts (2 files) | y | R1, R2\n+src/new.ts | z | R2\n", [SPEC]: SPLIT_SPEC }, tree);
    assert.equal(sized.stdout, "BUDGET: 80 entries | 8 read | 150 files\nSIZE: R1 | 2 entries | 0 read | 3 files\nSIZE: R2 | 2 entries | 0 read | 3 files\n");
  });

  it("saves the spec for the split", () => {
    const sized = run(["sizes", CODE, SPEC], { [CODE]: MAP, [SPEC]: SPLIT_SPEC });
    assert.equal(sized.files.get(BEFORE), SPLIT_SPEC);
  });
});

describe("plan.sh split", () => {
  it("numbers the kept R and D from 1, cuts the map to them and names the phases", () => {
    const split = run(["split", SPEC, CODE, TESTS], { [SPEC]: SPLIT_SPEC, [CODE]: MAP, [TESTS]: "layers: unit\n" });
    assert.equal(split.exit, 0);
    assert.equal(split.stdout, "PASS\nNOW: P2 - two\nLATER: P3 - three\n");
    const spec = split.files.get(SPEC) ?? "";
    assert.match(spec, /\n- R1: a\n- R2: c, as in R1\n/);
    assert.match(spec, /\n- D1: for R2\n/);
    // `## Phases` is copied text: no id of it follows.
    assert.match(spec, /\nShared: R9 stays as written\.\n/);
    assert.equal(split.files.get(CODE), "src/a.ts | x | R1 | read\nsrc/c.ts | z | R2\n# src/d.ts | no entry\nmet | src/e.ts | does it | R2\n");
  });

  it("renumbers only the ids field of a line of Code", () => {
    const coded = SPLIT_SPEC.replace("## Phases", "## Code\n\n- src/R3.ts:10 | the client of D2 | R1, R3\n\n## Phases");
    const split = run(["split", SPEC, CODE, TESTS], { [SPEC]: coded, [CODE]: MAP, [TESTS]: "" });
    assert.equal(split.exit, 0);
    assert.match(split.files.get(SPEC) ?? "", /\n- src\/R3\.ts:10 \| the client of D2 \| R1, R2\n/);
    const gone = run(["split", SPEC, CODE, TESTS], { [SPEC]: coded.replace("R1, R3\n", "R2\n"), [CODE]: MAP, [TESTS]: "" });
    assert.equal(gone.stdout, "FIX: line 18: names R2, which Requirements no longer holds: reword the line to stand without it\n");
  });

  it("changes nothing on its own result", () => {
    const first = run(["split", SPEC, CODE, TESTS], { [SPEC]: SPLIT_SPEC, [CODE]: MAP, [TESTS]: "" });
    const second = run(["split", SPEC, CODE, TESTS], Object.fromEntries(first.files));
    assert.equal(second.stdout, first.stdout);
    assert.deepEqual(second.written, []);
  });

  it("writes nothing while a kept line names an R that went", () => {
    const split = run(["split", SPEC, CODE, TESTS], { [SPEC]: SPLIT_SPEC.replace("as in R1", "as in R2"), [CODE]: MAP, [TESTS]: "" });
    assert.equal(split.exit, 1);
    assert.equal(split.stdout, "FIX: line 6: names R2, which Requirements no longer holds: reword the line to stand without it\n");
    assert.deepEqual(split.written, []);
  });

  it("refuses a split that put the moved R in no later phase", () => {
    const split = run(["split", SPEC, CODE, TESTS], { [SPEC]: SPLIT_SPEC.replace("### P3 - three\n\n- b\n", ""), [CODE]: MAP, [TESTS]: "" });
    assert.equal(split.exit, 1);
    assert.match(split.stdout, /^FIX: '## Phases' holds no phase after the current one/);
    assert.deepEqual(split.written, []);
  });

  describe("against the phases of the spec before the split", () => {
    const PHASES_BEFORE = "## Phases\n\nShared: s.\n\n### P1 - one (built)\n\n- z\n\n### P2 - two\n\n- a\n- b\n\n### P3 - later\n\n- c\n";
    const PHASES_AFTER = "## Phases\n\nShared: s.\n\n### P1 - one (built)\n\n- z\n\n### P2 - two kept\n\n- a\n\n### P3 - new\n\n- b\n\n### P4 - later\n\n- c\n";
    const before = `# S\n\n## Requirements\n\n- R1: a\n- R2: b\n- R3: c\n\n${PHASES_BEFORE}`;
    const after = SPLIT_SPEC.slice(0, SPLIT_SPEC.indexOf("## Phases")) + PHASES_AFTER;
    const split = (spec: string) => run(["split", SPEC, CODE, TESTS], { [BEFORE]: before, [SPEC]: spec, [CODE]: MAP, [TESTS]: "" });

    it("passes the built phase and a later one kept, renumbered behind the new one", () => {
      const passed = split(after);
      assert.equal(passed.exit, 0);
      assert.equal(passed.stdout, "PASS\nNOW: P2 - two kept\nLATER: P3 - new\nLATER: P4 - later\n");
    });

    it("refuses a later phase the split lost", () => {
      const lost = split(after.replace("\n### P4 - later\n\n- c\n", ""));
      assert.equal(lost.stdout, "FIX: '## Phases' holds 3 phases: it keeps the 3 it had before the split, P2 the current one, and gains one new phase right after it\n");
      assert.deepEqual(lost.written, []);
    });

    it("refuses a built phase whose mark went, a later phase and shared facts changed", () => {
      const changed = split(after.replace("P1 - one (built)", "P1 - one").replace("- c\n", "- d\n").replace("Shared: s.", "Shared: t."));
      assert.equal(
        changed.stdout,
        [
          "FIX: the shared facts of '## Phases' changed: restore them as they were before the split",
          "FIX: P1 must stay 'P1 - one (built)': restore it as it was before the split",
          "FIX: P4 must be 'P3 - later', renumbered only: restore it as it was before the split",
          "",
        ].join("\n"),
      );
    });

    it("is refused with no spec saved by sizes", () => {
      const files = { [SPEC]: after, [CODE]: MAP, [TESTS]: "" };
      const refused = runPlan(["split", SPEC, CODE, TESTS], ROOT, {
        fs: { readText: (path) => (files as Record<string, string>)[path] ?? null, writeText: () => true, list: () => [], remove: () => {} },
        tree: { root: () => ROOT, files: () => [] },
        clock: { now: () => new Date(0) },
      });
      assert.equal(refused.exit, 2);
    });
  });

  it("prints the OVER: lines when the cut map is still past a limit", () => {
    // Changed on purpose: up to a quarter past the limit of 60 passes, so 76 is the first count over; no kept R holds them alone.
    const big = Array.from({ length: 76 }, (_, index) => `src/f${index}.ts | x | ${index % 2 === 0 ? "R1" : "R3"}`).join("\n");
    const split = run(["split", SPEC, CODE, TESTS], { [SPEC]: SPLIT_SPEC, [CODE]: `${big}\nsrc/b.ts | y | R2\n`, [TESTS]: "" });
    assert.equal(split.exit, 1);
    assert.equal(split.stdout, "OVER: the code map holds 76 entries, the limit is 60\n");
  });

  it("passes a cut map one kept R holds past a limit alone, and says so", () => {
    const big = Array.from({ length: 76 }, (_, index) => `src/f${index}.ts | x | R1`).join("\n");
    const split = run(["split", SPEC, CODE, TESTS], { [SPEC]: SPLIT_SPEC, [CODE]: `${big}\nsrc/b.ts | y | R2\n`, [TESTS]: "" });
    assert.equal(split.exit, 0);
    assert.equal(split.stdout, "PASS\nNOW: P2 - two\nLATER: P3 - three\nWHOLE: the code map holds 76 entries, the limit is 60; R1 alone holds 76, which no split of the spec brings under\n");
  });

  it("holds a split on a limit no kept R breaks alone, beside one that an R does", () => {
    const tree = Array.from({ length: 126 }, (_, index) => `src/m/f${index}.ts`);
    const reads = Array.from({ length: 11 }, (_, index) => `src/r${index}.ts | x | ${index % 2 === 0 ? "R1" : "R3"} | read`).join("\n");
    const split = run(["split", SPEC, CODE, TESTS], { [SPEC]: SPLIT_SPEC, [CODE]: `src/m/*.ts (126 files) | renamed | R1\n${reads}\n`, [TESTS]: "" }, tree);
    assert.equal(split.exit, 1);
    assert.equal(split.stdout, "OVER: the code map names 137 files, a glob counted as the files it matches, the limit is 100; R1 alone names 132, which no split of the spec brings under\nOVER: the code map marks 11 files 'read', the limit is 8\n");
  });

  it("passes a cut map up to a quarter past a limit", () => {
    const big = Array.from({ length: 75 }, (_, index) => `src/f${index}.ts | x | R1`).join("\n");
    const split = run(["split", SPEC, CODE, TESTS], { [SPEC]: SPLIT_SPEC, [CODE]: `${big}\nsrc/b.ts | y | R2\n`, [TESTS]: "" });
    assert.equal(split.exit, 0);
  });
});

describe("plan.sh maps", () => {
  // Up to a quarter past the limit of 100 files passes, so 126 is the first count over.
  it("holds the run on a map whose globs match more files than the limit", () => {
    const tree = (count: number): string[] => Array.from({ length: count }, (_, index) => `src/m/f${index}.ts`);
    const map = "src/m/*.ts (126 files) | renamed | R1\n";
    const held = run(["maps", CODE, TESTS], { [CODE]: map, [TESTS]: "" }, tree(126));
    assert.equal(held.exit, 1);
    assert.equal(held.stdout, "OVER: the code map names 126 files, a glob counted as the files it matches, the limit is 100; R1 alone names 126, which no split of the spec brings under\n");
    // Changed on purpose: the line of a limit one R breaks alone says so. R1 naming 100 files and R2 116 break none alone.
    const shared = "src/m/f?.ts | a | R1\nsrc/m/f??.ts | a | R1, R2\nsrc/m/f1??.ts | b | R2\n";
    assert.equal(run(["maps", CODE, TESTS], { [CODE]: shared, [TESTS]: "" }, tree(126)).stdout, "OVER: the code map names 126 files, a glob counted as the files it matches, the limit is 100\n");
    assert.equal(run(["maps", CODE, TESTS], { [CODE]: map, [TESTS]: "" }, tree(125)).stdout, "PASS\n");
  });

  it("tells a met entry under PASS and holds the run on a conflict entry", () => {
    const met = run(["maps", CODE, TESTS], { [CODE]: MAP, [TESTS]: "" });
    assert.equal(met.exit, 0);
    assert.equal(met.stdout, "PASS\nMET: src/e.ts | does it | R3\n");
    const held = run(["maps", CODE, TESTS], { [CODE]: `${MAP}conflict | src/g.ts | breaks | R1\n`, [TESTS]: "" });
    assert.equal(held.exit, 1);
    assert.equal(held.stdout, "CONFLICT: src/g.ts | breaks | R1\nMET: src/e.ts | does it | R3\n");
  });
});

describe("sub-items in the maps", () => {
  const PLACES_SPEC = "# S\n\n## Requirements\n\n- R1: a\n- R3: every place:\n  - R3.1: the list\n  - R3.2: the feed\n\n## Out of scope\n\n- x\n\n## Phases\n\n### P1 - one\n\n### P2 - two\n\n- b\n";
  const PLACES_MAP = "src/a.ts | x | R1\nsrc/b.ts | y | R2\nsrc/c.ts | z | R3.1, R3.2\nmet | src/d.ts | does it | R3.2\n";

  it("holds the maps on a sub-item no line names", () => {
    const held = run(["maps", CODE, TESTS, SPEC], { [CODE]: "src/a.ts | x | R1\nsrc/c.ts | z | R3.1\n", [TESTS]: "", [SPEC]: PLACES_SPEC });
    assert.equal(held.exit, 1);
    assert.equal(held.stdout, "FIX: R3.2 has no map line: add the entry it earns, or a 'met' or 'none' line naming it\n");
    assert.equal(run(["maps", CODE, TESTS, SPEC], { [CODE]: PLACES_MAP, [TESTS]: "", [SPEC]: PLACES_SPEC }).stdout, "PASS\nMET: src/d.ts | does it | R3.2\n");
  });

  it("weighs a sub-item for its R", () => {
    // Changed on purpose: each line carries the files too.
    assert.equal(run(["sizes", CODE, SPEC], { [CODE]: PLACES_MAP, [SPEC]: PLACES_SPEC }).stdout, "BUDGET: 60 entries | 8 read | 100 files\nSIZE: R1 | 1 entries | 0 read | 1 files\nSIZE: R2 | 1 entries | 0 read | 1 files\nSIZE: R3 | 2 entries | 0 read | 1 files\n");
  });

  it("renumbers a sub-item with its R", () => {
    const split = run(["split", SPEC, CODE, TESTS], { [SPEC]: PLACES_SPEC, [CODE]: PLACES_MAP, [TESTS]: "" });
    assert.equal(split.exit, 0);
    assert.match(split.files.get(SPEC) ?? "", /- R2: every place:\n  - R2\.1: the list\n  - R2\.2: the feed/);
    assert.equal(split.files.get(CODE), "src/a.ts | x | R1\nsrc/c.ts | z | R2.1, R2.2\nmet | src/d.ts | does it | R2.2\n");
  });
});
