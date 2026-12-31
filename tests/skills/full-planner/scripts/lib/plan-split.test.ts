/*
 * The split of a draft proved too large: `plan.sh sizes` weighs each R in the
 * code map, `plan.sh split` closes the id gaps the plan writer left and cuts
 * the tasks and the code map to the R's that stay. `plan.sh maps` tells a `met` entry
 * without holding the run.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { runPlan } from "../../../../../viber/skills/full-planner/scripts/lib/plan-run.ts";
import { phasesLine } from "../../../../../viber/skills/full-planner/scripts/lib/plan-split.ts";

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
// The phases file before the split, its slice as the writer left it, and what the script makes of both.
const PHASES_BEFORE = "Shared: R9 stays as written.\n\n### P1 - one (built)\n\n### P2 - two\n\n- a\n- b\n";
const SPLIT_SLICE = "Shared: R9 stays as written.\n\n### P2 - two\n\n- a\n\n### P3 - three\n\n- b\n";
const SPLIT_PHASES = "Shared: R9 stays as written.\n\n### P1 - one (built)\n\n### P2 - two\n\n- a\n\n### P3 - three\n\n- b\n";
const MAP = "src/a.ts | x | R1 | read\nsrc/b.ts | y | R2\nsrc/c.ts | z | R2 R3\n# src/d.ts | no entry\nconflict | src/e.ts | does it | R3\n";

// The draft and the phases file `sizes` saved before the writer split them, and the slice the writer works in.
const BEFORE = `${ROOT}/.temp/viber/chg-P2/split-before.md`;
const PHASES_SAVED = `${ROOT}/.temp/viber/chg-P2/split-before-phases.md`;
const SLICE = `${ROOT}/.temp/viber/chg-P2/phase.md`;

function run(argv: string[], initial: Record<string, string>, tree: string[] = [], absent: string[] = []): { stdout: string; exit: number; files: Map<string, string>; written: string[] } {
  const files = new Map(Object.entries({ [BEFORE]: "# S\n", [PHASES]: PHASES_BEFORE, [PHASES_SAVED]: PHASES_BEFORE, [SLICE]: SPLIT_SLICE, [INTENT]: "An interview.", ...initial }));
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
      lock: () => true,
      unlock: () => {},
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
    assert.equal(sized.files.get(PHASES_SAVED), PHASES_BEFORE);
    // Cut anew for the writer: the built phase stays out.
    assert.equal(sized.files.get(SLICE), "Shared: R9 stays as written.\n\n### P2 - two\n\n- a\n- b\n");
  });

  it("drops a phases file saved earlier when the change has none", () => {
    const sized = run(["sizes", CODE, DRAFT, INTENT], { [CODE]: MAP, [DRAFT]: SPLIT_DRAFT, [PHASES_SAVED]: "old" }, [], [PHASES]);
    assert.equal(sized.files.has(PHASES_SAVED), false);
    assert.equal(sized.files.has(SLICE), false);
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
    // Changed on purpose: the script writes the new phase into the phases file, no id of it follows.
    assert.equal(split.files.get(PHASES), SPLIT_PHASES);
    assert.equal(split.files.get(CODE), "src/a.ts | x | R1 | read\nsrc/c.ts | z | R2\n# src/d.ts | no entry\nconflict | src/e.ts | does it | R2\n");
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
    const split = run(["split", DRAFT, INTENT, CODE, TESTS], { [DRAFT]: SPLIT_DRAFT, [SLICE]: SPLIT_SLICE.replace("### P3 - three\n\n- b\n", ""), [CODE]: MAP, [TESTS]: "" });
    assert.equal(split.exit, 1);
    assert.match(split.stdout, /^FIX: the phases file holds 1 phases: it holds the current one and, right below it, one new /);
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
    const slice = SPLIT_SLICE.replace("### P3 - three\n\n- b\n", "````md\n```\n### P3 - fenced\n````\n");
    const split = run(["split", DRAFT, INTENT, CODE, TESTS], { [DRAFT]: SPLIT_DRAFT, [SLICE]: slice, [CODE]: MAP, [TESTS]: "" });
    assert.match(split.stdout, /^FIX: the phases file holds 1 phases: it holds the current one and, right below it, one new /);
  });

  it("refuses a split whose writer wrote no phases file", () => {
    const missing = run(["split", DRAFT, INTENT, CODE, TESTS], { [DRAFT]: SPLIT_DRAFT, [CODE]: MAP, [TESTS]: "" }, [], [PHASES, PHASES_SAVED, SLICE]);
    assert.equal(missing.stdout, `FIX: cannot read the phases file ${SLICE}: write the phases there, the R's taken out of Requirements in a new phase\n`);
    assert.deepEqual(missing.written, []);
  });

  it("cuts what was drafted for the tasks before the split, a heading inside a contract left alone", () => {
    const drafted = `${SPLIT_DRAFT}\n## Contracts\n\n\`\`\`\n## Tasks\n\`\`\`\n\n- R3 returns it\n\n## Tasks\n\n### T1 - x\n\nCovers: R2\n`;
    const split = run(["split", DRAFT, INTENT, CODE, TESTS], { [DRAFT]: drafted, [CODE]: MAP, [TESTS]: "" });
    assert.equal(split.exit, 0);
    const draft = split.files.get(DRAFT) ?? "";
    assert.doesNotMatch(draft, /T1/);
    assert.ok(draft.endsWith("\n## Contracts\n\n```\n## Tasks\n```\n\n- R2 returns it\n"));
  });

  // Changed on purpose: the writer holds the slice alone, the script writes the new phase into the file `sizes` saved.
  describe("into the phases file before the split", () => {
    const before = "Shared: s.\n\n### P1 - one (built)\n\n- z\n\n### P2 - two\n\n- a\n- b\n\n### P3 - later\n\n- c\n\n### P4 - last\n";
    const LATER = "## Later phases, titles only\n\n- P3 - later\n- P4 - last\n";
    const kept = "Shared: s.\n\n### P2 - two kept\n\n- a\n";
    const after = "Shared: s.\n\n### P1 - one (built)\n\n- z\n\n### P2 - two kept\n\n- a\n\n### P3 - new\n\n- b\n\n### P4 - later\n\n- c\n\n### P5 - last\n";
    const split = (slice: string, whole: string | null = before) => run(["split", DRAFT, INTENT, CODE, TESTS], { ...(whole === null ? {} : { [PHASES_SAVED]: whole, [PHASES]: whole }), [SLICE]: slice, [DRAFT]: SPLIT_DRAFT, [CODE]: MAP, [TESTS]: "" }, [], whole === null ? [PHASES, PHASES_SAVED] : []);

    it("puts the new phase behind the current one and numbers the later ones on, above the list of titles or below it", () => {
      for (const slice of [`${kept}\n### P3 - new\n\n- b\n\n${LATER}`, `${kept}\n${LATER}\n### P3 - new\n\n- b\n`]) {
        const passed = split(slice);
        assert.equal(passed.stdout, "PASS\nNOW: P2 - two kept\nLATER: P3 - new\nLATER: P4 - later\nLATER: P5 - last\n");
        assert.equal(passed.files.get(PHASES), after);
      }
    });

    it("keeps the line ends of the file", () => {
      assert.equal(split(`${kept}\n### P3 - new\n\n- b\n`, before.replaceAll("\n", "\r\n")).files.get(PHASES), after.replaceAll("\n", "\r\n"));
    });

    it("makes the file of a change that had none", () => {
      const made = "### P1 - kept\n\n- a\n\n### P2 - new\n\n- b\n";
      const passed = split(made, null);
      assert.equal(passed.stdout, "PASS\nNOW: P1 - kept\nLATER: P2 - new\n");
      assert.equal(passed.files.get(PHASES), made);
    });

    it("follows the last phase when all are built", () => {
      const passed = split("### P2 - kept\n\n- a\n\n### P3 - new\n\n- b\n", "### P1 - one (built)\n");
      assert.equal(passed.files.get(PHASES), "### P1 - one (built)\n\n### P2 - kept\n\n- a\n\n### P3 - new\n\n- b\n");
    });

    it("refuses shared facts changed and a code block never closed, nothing written", () => {
      const changed = split(`${kept.replace("Shared: s.", "Shared: t.")}\n### P3 - new\n\n- b\n`);
      assert.equal(changed.stdout, "FIX: the shared facts of the phases file changed: restore them as they were before the split\n");
      assert.deepEqual(changed.written, []);
      assert.match(split(`${kept}\n### P3 - new\n\n\`\`\`\n- b\n`).stdout, /^FIX: the phases file holds a code block never closed\n/);
    });

    it("is refused with no draft saved by sizes", () => {
      const files = { [DRAFT]: SPLIT_DRAFT, [INTENT]: "An interview.", [SLICE]: SPLIT_SLICE, [CODE]: MAP, [TESTS]: "" };
      const refused = runPlan(["split", DRAFT, INTENT, CODE, TESTS], ROOT, {
        fs: { readText: (path) => (files as Record<string, string>)[path] ?? null, writeText: () => true, list: () => [], remove: () => {}, lock: () => true, unlock: () => {} },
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

  it("holds the run on a conflict entry", () => {
    const held = run(["maps", CODE, TESTS], { [CODE]: MAP, [TESTS]: "" });
    assert.equal(held.exit, 1);
    assert.equal(held.stdout, "CONFLICT: src/e.ts | does it | R3\n");
  });
});

describe("sub-items in the maps", () => {
  const PLACES_DRAFT = "# S\n\n## Requirements\n\n- R1: a\n- R3: every place:\n  - R3.1: the list\n  - R3.2: the feed\n\n## Out of scope\n\n- x\n";
  const PLACES_MAP = "src/a.ts | x | R1\nsrc/b.ts | y | R2\nsrc/c.ts | z | R3.1, R3.2\nconflict | src/d.ts | does it | R3.2\n";

  it("weighs a sub-item for its R", () => {
    // Changed on purpose: each line carries the files too.
    assert.equal(run(["sizes", CODE, DRAFT, INTENT], { [CODE]: PLACES_MAP, [DRAFT]: PLACES_DRAFT }).stdout, "BUDGET: 90 entries | 8 read | 100 files\nSIZE: R1 | 1 entries | 0 read | 1 files\nSIZE: R2 | 1 entries | 0 read | 1 files\nSIZE: R3 | 2 entries | 0 read | 1 files\n");
  });

  it("renumbers a sub-item with its R", () => {
    const split = run(["split", DRAFT, INTENT, CODE, TESTS], { [DRAFT]: PLACES_DRAFT, [CODE]: PLACES_MAP, [TESTS]: "" });
    assert.equal(split.exit, 0);
    assert.match(split.files.get(DRAFT) ?? "", /- R2: every place:\n {2}- R2\.1: the list\n {2}- R2\.2: the feed/);
    assert.equal(split.files.get(CODE), "src/a.ts | x | R1\nsrc/c.ts | z | R2.1, R2.2\nconflict | src/d.ts | does it | R2.2\n");
  });
});
