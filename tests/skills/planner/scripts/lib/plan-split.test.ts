/*
 * The split of a draft proved too large: `plan.sh sizes` weighs each R in the
 * code map, `plan.sh split` closes the id gaps the plan writer left and cuts
 * the tasks and the code map to the R's that stay. `plan.sh maps` tells a `met` entry
 * without holding the run.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { runPlan } from "../../../../../viber/skills/planner/scripts/lib/plan-run.ts";
import { phasesLine } from "../../../../../viber/skills/planner/scripts/lib/plan-split.ts";

const ROOT = "/r";
const INTENT = `${ROOT}/docs/specs/chg/P2/intent.md`;
const DRAFT = `${ROOT}/.temp/viber/chg-P2/plan-draft.md`;
const PHASES = `${ROOT}/docs/specs/chg/phases.md`;
const CODE = `${ROOT}/map-code.md`;
const TESTS = `${ROOT}/map-tests.md`;

// R2 and D1 moved to P3: the writer left R1, R3 and D2 with their old ids.
const SPLIT_DRAFT = [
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
].join("\n");
const SPLIT_PHASES = "Shared: R9 stays as written.\n\n### P1 - one (built)\n\n### P2 - two\n\n- a\n\n### P3 - three\n\n- b\n";
const MAP = "src/a.ts | x | R1 | read\nsrc/b.ts | y | R2\nsrc/c.ts | z | R2 R3\n# src/d.ts | no entry\nmet | src/e.ts | does it | R3\n";

// The draft `sizes` saved before the writer split it; with no phases file saved beside it, the split is held to nothing.
const BEFORE = `${ROOT}/.temp/viber/chg-P2/split-before.md`;
const PHASES_SAVED = `${ROOT}/.temp/viber/chg-P2/split-before-phases.md`;

function run(argv: string[], initial: Record<string, string>, tree: string[] = [], absent: string[] = []): { stdout: string; exit: number; files: Map<string, string>; written: string[] } {
  const files = new Map(Object.entries({ [BEFORE]: "# S\n", [PHASES]: SPLIT_PHASES, [INTENT]: "An interview.", ...initial }));
  for (const path of absent) files.delete(path);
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
      remove: (path) => void files.delete(path),
    },
    tree: { root: () => ROOT, files: () => tree },
    clock: { now: () => new Date(0) },
  });
  return { stdout: result.stdout, exit: result.exit, files, written };
}

describe("plan.sh sizes", () => {
  // 4 entries carry 5 ids: the budget is the limit of 90 scaled by 5/4.
  it("counts each entry, and each read entry, for every R it carries", () => {
    const sized = run(["sizes", CODE, DRAFT, INTENT], { [CODE]: MAP, [DRAFT]: SPLIT_DRAFT });
    assert.equal(sized.exit, 0);
    // Changed on purpose: each line carries the files too, 3 files named 4 times scale the limit of 100 by 4/3.
    assert.equal(sized.stdout, "BUDGET: 112 entries | 8 read | 133 files\nSIZE: R1 | 1 entries | 1 read | 1 files\nSIZE: R2 | 2 entries | 0 read | 2 files\nSIZE: R3 | 2 entries | 0 read | 1 files\n");
  });

  it("counts a glob entry as the tree files it matches", () => {
    const tree = ["src/a.ts", "src/m/x.ts", "src/m/y.ts", "src/m/deep/z.ts"];
    const sized = run(["sizes", CODE, DRAFT, INTENT], { [CODE]: "src/a.ts | x | R1\nsrc/m/*.ts (2 files) | y | R1, R2\n+src/new.ts | z | R2\n", [DRAFT]: SPLIT_DRAFT }, tree);
    assert.equal(sized.stdout, "BUDGET: 120 entries | 8 read | 150 files\nSIZE: R1 | 2 entries | 0 read | 3 files\nSIZE: R2 | 2 entries | 0 read | 3 files\n");
  });

  it("saves the draft and the phases file of the change for the split", () => {
    const sized = run(["sizes", CODE, DRAFT, INTENT], { [CODE]: MAP, [DRAFT]: SPLIT_DRAFT });
    assert.equal(sized.files.get(BEFORE), SPLIT_DRAFT);
    assert.equal(sized.files.get(PHASES_SAVED), SPLIT_PHASES);
  });

  it("drops a phases file saved earlier when the change has none", () => {
    const sized = run(["sizes", CODE, DRAFT, INTENT], { [CODE]: MAP, [DRAFT]: SPLIT_DRAFT, [PHASES_SAVED]: "old" }, [], [PHASES]);
    assert.equal(sized.files.has(PHASES_SAVED), false);
  });
});

describe("plan.sh split", () => {
  it("numbers the kept R and D from 1, cuts the map to them and names the phases", () => {
    const split = run(["split", DRAFT, INTENT, CODE, TESTS], { [DRAFT]: SPLIT_DRAFT, [CODE]: MAP, [TESTS]: "layers: unit\n" });
    assert.equal(split.exit, 0);
    assert.equal(split.stdout, "PASS\nNOW: P2 - two\nLATER: P3 - three\n");
    const draft = split.files.get(DRAFT) ?? "";
    assert.match(draft, /\n- R1: a\n- R2: c, as in R1\n/);
    assert.match(draft, /\n- D1: for R2\n/);
    // The phases file is never written: no id of it follows.
    assert.equal(split.files.get(PHASES), SPLIT_PHASES);
    assert.equal(split.files.get(CODE), "src/a.ts | x | R1 | read\nsrc/c.ts | z | R2\n# src/d.ts | no entry\nmet | src/e.ts | does it | R2\n");
  });

  it("asks to reword a bare number behind an id whose range changes, which may be a quantity, and leaves one no id bears", () => {
    const four = SPLIT_DRAFT.replace("- R3: c, as in R1\n", "- R3: c, as in R1\n- R4: d\n- R5: e\n");
    const split = (line: string) => run(["split", DRAFT, INTENT, CODE, TESTS], { [DRAFT]: four.replace("- x\n", `- ${line}\n`), [CODE]: `${MAP}src/f.ts | f | R4 R5\n`, [TESTS]: "" });
    for (const text of ["R3-4", "R3 to 5", "R1-2", "R3 - 5"]) {
      const done = split(`limit ${text} attempts`);
      assert.match(done.stdout, new RegExp(`^FIX: line \\d+: '${text}' reads as a range of ids: write its end as R${text.at(-1)}, `));
      assert.deepEqual(done.written, []);
    }
    assert.match(split("R3-R5, R3 to 90 seconds").files.get(DRAFT) ?? "", /\n- R2-R4, R2 to 90 seconds\n/);
  });

  it("renumbers only the ids field of a line of Code", () => {
    const coded = `${SPLIT_DRAFT}\n## Code\n\n- src/R3.ts:10 | the client of D2 | R1, R3\n`;
    const split = run(["split", DRAFT, INTENT, CODE, TESTS], { [DRAFT]: coded, [CODE]: MAP, [TESTS]: "" });
    assert.equal(split.exit, 0);
    assert.match(split.files.get(DRAFT) ?? "", /\n- src\/R3\.ts:10 \| the client of D2 \| R1, R2\n/);
    const gone = run(["split", DRAFT, INTENT, CODE, TESTS], { [DRAFT]: coded.replace("R1, R3\n", "R2\n"), [CODE]: MAP, [TESTS]: "" });
    assert.equal(gone.stdout, "FIX: line 18: names R2, which Requirements no longer holds: reword the line to stand without it\n");
  });

  it("leaves the text of a code block as it is, an id in it kept or gone", () => {
    const shaped = `${SPLIT_DRAFT}\n## Contracts\n\nThe file of R3:\n\n\`\`\`\nstorage: R3\nbackup: R2\n\`\`\`\n`;
    const split = run(["split", DRAFT, INTENT, CODE, TESTS], { [DRAFT]: shaped, [CODE]: MAP, [TESTS]: "" });
    assert.equal(split.exit, 0);
    assert.ok(split.files.get(DRAFT)?.endsWith("\nThe file of R2:\n\n```\nstorage: R3\nbackup: R2\n```\n"));
  });

  it("changes nothing on its own result", () => {
    const first = run(["split", DRAFT, INTENT, CODE, TESTS], { [DRAFT]: SPLIT_DRAFT, [CODE]: MAP, [TESTS]: "" });
    const second = run(["split", DRAFT, INTENT, CODE, TESTS], Object.fromEntries(first.files));
    assert.equal(second.stdout, first.stdout);
    assert.deepEqual(second.written, []);
  });

  it("writes nothing while a kept line names an R that went", () => {
    const split = run(["split", DRAFT, INTENT, CODE, TESTS], { [DRAFT]: SPLIT_DRAFT.replace("as in R1", "as in R2"), [CODE]: MAP, [TESTS]: "" });
    assert.equal(split.exit, 1);
    assert.equal(split.stdout, "FIX: line 6: names R2, which Requirements no longer holds: reword the line to stand without it\n");
    assert.deepEqual(split.written, []);
  });

  it("refuses a split that put the moved R in no later phase", () => {
    const split = run(["split", DRAFT, INTENT, CODE, TESTS], { [DRAFT]: SPLIT_DRAFT, [PHASES]: SPLIT_PHASES.replace("### P3 - three\n\n- b\n", ""), [CODE]: MAP, [TESTS]: "" });
    assert.equal(split.exit, 1);
    assert.match(split.stdout, /^FIX: the phases file holds no phase after the current one/);
    assert.deepEqual(split.written, []);
  });

  it("leaves the text of a block that holds a shorter fence as it is", () => {
    const shaped = `${SPLIT_DRAFT}\n## Contracts\n\n\`\`\`\`md\n\`\`\`\nstorage: R3\n\`\`\`\`\n\nThe file of R3.\n`;
    const split = run(["split", DRAFT, INTENT, CODE, TESTS], { [DRAFT]: shaped, [CODE]: MAP, [TESTS]: "" });
    assert.ok(split.files.get(DRAFT)?.endsWith("```\nstorage: R3\n````\n\nThe file of R2.\n"));
  });

  it("reads the Phases line below such a block", () => {
    assert.equal(phasesLine("````md\n```\nPhases: sample.md\n````\nPhases: docs/phases.md\n"), "docs/phases.md");
  });

  it("counts no phase in a block that holds a shorter fence", () => {
    const phases = SPLIT_PHASES.replace("### P3 - three\n\n- b\n", "````md\n```\n### P3 - fenced\n````\n");
    const split = run(["split", DRAFT, INTENT, CODE, TESTS], { [DRAFT]: SPLIT_DRAFT, [PHASES]: phases, [CODE]: MAP, [TESTS]: "" });
    assert.match(split.stdout, /^FIX: the phases file holds no phase after the current one/);
  });

  it("refuses a split of a change with no phases file", () => {
    const missing = run(["split", DRAFT, INTENT, CODE, TESTS], { [DRAFT]: SPLIT_DRAFT, [CODE]: MAP, [TESTS]: "" }, [], [PHASES]);
    assert.equal(missing.stdout, `FIX: cannot read the phases file ${PHASES}: write the phases there, the R's taken out of Requirements in a new phase\n`);
    assert.deepEqual(missing.written, []);
  });

  it("cuts what was drafted for the tasks before the split, a heading inside a contract left alone", () => {
    const above = SPLIT_DRAFT.replace("## Requirements", "Dropped: src/b.ts | no change: R2 reads it\nUnmapped: src/x.ts | R2\n\n## Requirements");
    const drafted = `${above}\n## Contracts\n\n\`\`\`\n## Tasks\n\`\`\`\n\n- R3 returns it\n\n## Tasks\n\n### T1 - x\n\nCovers: R2\n`;
    const split = run(["split", DRAFT, INTENT, CODE, TESTS], { [DRAFT]: drafted, [CODE]: MAP, [TESTS]: "" });
    assert.equal(split.exit, 0);
    const draft = split.files.get(DRAFT) ?? "";
    assert.doesNotMatch(draft, /Dropped:|Unmapped:|T1/);
    assert.ok(draft.endsWith("\n## Contracts\n\n```\n## Tasks\n```\n\n- R2 returns it\n"));
  });

  describe("against the phases file before the split", () => {
    const PHASES_BEFORE = "Shared: s.\n\n### P1 - one (built)\n\n- z\n\n### P2 - two\n\n- a\n- b\n\n### P3 - later\n\n- c\n";
    const after = "Shared: s.\n\n### P1 - one (built)\n\n- z\n\n### P2 - two kept\n\n- a\n\n### P3 - new\n\n- b\n\n### P4 - later\n\n- c\n";
    const split = (phases: string) => run(["split", DRAFT, INTENT, CODE, TESTS], { [PHASES_SAVED]: PHASES_BEFORE, [PHASES]: phases, [DRAFT]: SPLIT_DRAFT, [CODE]: MAP, [TESTS]: "" });

    it("passes the built phase and a later one kept, renumbered behind the new one", () => {
      const passed = split(after);
      assert.equal(passed.exit, 0);
      assert.equal(passed.stdout, "PASS\nNOW: P2 - two kept\nLATER: P3 - new\nLATER: P4 - later\n");
    });

    it("refuses a later phase the split lost", () => {
      const lost = split(after.replace("\n### P4 - later\n\n- c\n", ""));
      assert.equal(lost.stdout, "FIX: the phases file holds 3 phases: it keeps the 3 it had before the split, P2 the current one, and gains one new phase right after it\n");
      assert.deepEqual(lost.written, []);
    });

    it("refuses a built phase whose mark went, a later phase and shared facts changed", () => {
      const changed = split(after.replace("P1 - one (built)", "P1 - one").replace("- c\n", "- d\n").replace("Shared: s.", "Shared: t."));
      assert.equal(
        changed.stdout,
        [
          "FIX: the shared facts of the phases file changed: restore them as they were before the split",
          "FIX: P1 must stay 'P1 - one (built)': restore it as it was before the split",
          "FIX: P4 must be 'P3 - later', renumbered only: restore it as it was before the split",
          "",
        ].join("\n"),
      );
    });

    it("is refused with no draft saved by sizes", () => {
      const files = { [DRAFT]: SPLIT_DRAFT, [INTENT]: "An interview.", [PHASES]: after, [CODE]: MAP, [TESTS]: "" };
      const refused = runPlan(["split", DRAFT, INTENT, CODE, TESTS], ROOT, {
        fs: { readText: (path) => (files as Record<string, string>)[path] ?? null, writeText: () => true, list: () => [], remove: () => {} },
        tree: { root: () => ROOT, files: () => [] },
        clock: { now: () => new Date(0) },
      });
      assert.equal(refused.exit, 2);
    });
  });

  it("prints the OVER: lines when the cut map is still past a limit", () => {
    // Changed on purpose: up to a quarter past the limit of 90 passes, so 113 is the first count over; no kept R holds them alone.
    const big = Array.from({ length: 113 }, (_, index) => `src/f${index}.ts | x | ${index % 2 === 0 ? "R1" : "R3"}`).join("\n");
    const split = run(["split", DRAFT, INTENT, CODE, TESTS], { [DRAFT]: SPLIT_DRAFT, [CODE]: `${big}\nsrc/b.ts | y | R2\n`, [TESTS]: "" });
    assert.equal(split.exit, 1);
    assert.equal(split.stdout, "OVER: the code map holds 113 entries, the limit is 90\n");
  });

  it("passes a cut map one kept R holds past a limit alone, and says so", () => {
    const big = Array.from({ length: 113 }, (_, index) => `src/f${index}.ts | x | R1`).join("\n");
    const split = run(["split", DRAFT, INTENT, CODE, TESTS], { [DRAFT]: SPLIT_DRAFT, [CODE]: `${big}\nsrc/b.ts | y | R2\n`, [TESTS]: "" });
    assert.equal(split.exit, 0);
    assert.equal(split.stdout, "PASS\nNOW: P2 - two\nLATER: P3 - three\nWHOLE: the code map holds 113 entries, the limit is 90; R1 alone holds 113, which no split brings under\n");
  });

  it("holds a split on a limit no kept R breaks alone, beside one that an R does", () => {
    const tree = Array.from({ length: 126 }, (_, index) => `src/m/f${index}.ts`);
    const reads = Array.from({ length: 11 }, (_, index) => `src/r${index}.ts | x | ${index % 2 === 0 ? "R1" : "R3"} | read`).join("\n");
    const split = run(["split", DRAFT, INTENT, CODE, TESTS], { [DRAFT]: SPLIT_DRAFT, [CODE]: `src/m/*.ts (126 files) | renamed | R1\n${reads}\n`, [TESTS]: "" }, tree);
    assert.equal(split.exit, 1);
    assert.equal(split.stdout, "OVER: the code map names 137 files, a glob counted as the files it matches, the limit is 100; R1 alone names 132, which no split brings under\nOVER: the code map marks 11 files 'read', the limit is 8\n");
  });

  it("passes a cut map up to a quarter past a limit", () => {
    const big = Array.from({ length: 112 }, (_, index) => `src/f${index}.ts | x | R1`).join("\n");
    const split = run(["split", DRAFT, INTENT, CODE, TESTS], { [DRAFT]: SPLIT_DRAFT, [CODE]: `${big}\nsrc/b.ts | y | R2\n`, [TESTS]: "" });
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
    assert.equal(held.stdout, "OVER: the code map names 126 files, a glob counted as the files it matches, the limit is 100; R1 alone names 126, which no split brings under\n");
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
  const PLACES_DRAFT = "# S\n\n## Requirements\n\n- R1: a\n- R3: every place:\n  - R3.1: the list\n  - R3.2: the feed\n\n## Out of scope\n\n- x\n";
  const PLACES_MAP = "src/a.ts | x | R1\nsrc/b.ts | y | R2\nsrc/c.ts | z | R3.1, R3.2\nmet | src/d.ts | does it | R3.2\n";

  it("holds the maps on a sub-item no line names", () => {
    const held = run(["maps", CODE, TESTS, DRAFT, INTENT], { [CODE]: "src/a.ts | x | R1\nsrc/c.ts | z | R3.1\n", [TESTS]: "", [DRAFT]: PLACES_DRAFT });
    assert.equal(held.exit, 1);
    assert.equal(held.stdout, "FIX: R3.2 has no map line: add the entry it earns, or a 'met' or 'none' line naming it\n");
    assert.equal(run(["maps", CODE, TESTS, DRAFT, INTENT], { [CODE]: PLACES_MAP, [TESTS]: "", [DRAFT]: PLACES_DRAFT }).stdout, "PASS\nMET: src/d.ts | does it | R3.2\n");
  });

  it("weighs a sub-item for its R", () => {
    // Changed on purpose: each line carries the files too.
    assert.equal(run(["sizes", CODE, DRAFT, INTENT], { [CODE]: PLACES_MAP, [DRAFT]: PLACES_DRAFT }).stdout, "BUDGET: 90 entries | 8 read | 100 files\nSIZE: R1 | 1 entries | 0 read | 1 files\nSIZE: R2 | 1 entries | 0 read | 1 files\nSIZE: R3 | 2 entries | 0 read | 1 files\n");
  });

  it("renumbers a sub-item with its R", () => {
    const split = run(["split", DRAFT, INTENT, CODE, TESTS], { [DRAFT]: PLACES_DRAFT, [PHASES]: "### P1 - one\n\n### P2 - two\n\n- b\n", [CODE]: PLACES_MAP, [TESTS]: "" });
    assert.equal(split.exit, 0);
    assert.match(split.files.get(DRAFT) ?? "", /- R2: every place:\n  - R2\.1: the list\n  - R2\.2: the feed/);
    assert.equal(split.files.get(CODE), "src/a.ts | x | R1\nsrc/c.ts | z | R2.1, R2.2\nmet | src/d.ts | does it | R2.2\n");
  });
});
