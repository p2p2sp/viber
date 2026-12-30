/*
 * The move of finished changes to the directory of their year in
 * spec-years.ts, over in-memory ports: what is due, what is left where it
 * lies, the references corrected, and the second call after an interruption.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { applyTidy, changeDir, planTidy, tidyLines, tidyPaths } from "../../../viber/scripts/lib/spec-years.ts";
import { fakeFs, fakeGit, ROOT } from "../../fake-ports.ts";

const A = "2026-12-30-10-00-00_a";
const OLD = `docs/specs/${A}`;
const NEW = `docs/specs/2026/${A}`;
const OWN = "docs/specs/2027/2027-01-02-00-00-00_own/P1";

/** A repository holding these repo-relative files, all tracked, with the ones of `dirty` differing from HEAD. */
function repo(files: Record<string, string>, dirty: string[] = []) {
  const fs = fakeFs(Object.fromEntries(Object.entries(files).map(([path, text]) => [`${ROOT}/${path}`, text])));
  const git = fakeGit(dirty);
  const plan = (own = OWN, specs = "specs") => planTidy(ROOT, specs, own, Object.keys(files), { fs, git });
  const text = (path: string) => fs.readText(`${ROOT}/${path}`);
  return { fs, git, plan, text };
}

describe("changeDir", () => {
  it("takes the year from the stamp", () => {
    assert.equal(changeDir("done", "2025-12-31-23-59-59_x"), "docs/done/2025/2025-12-31-23-59-59_x");
  });
});

describe("planTidy, the changes due", () => {
  const moves = (files: Record<string, string>, dirty: string[] = [], own?: string) => repo(files, dirty).plan(own).moves;
  const due = [{ from: OLD, to: NEW }];

  it("a change with an outcome in a phase directory, or in itself with unmarked phases in it", () => {
    assert.deepEqual(moves({ [`${OLD}/P1/outcome.md`]: "o" }), due);
    assert.deepEqual(moves({ [`${OLD}/P1/outcome.md`]: "o", [`${OLD}/phases.md`]: "### P1 - One (built)\n" }), due);
    assert.deepEqual(moves({ [`${OLD}/spec.md`]: "s", [`${OLD}/outcome.md`]: "# O\n\n## Phases\n\n### P1 - One\n\n### P2 - Two\n" }), due);
  });

  for (const [name, files, dirty, own] of [
    ["no outcome", { [`${OLD}/spec.md`]: "s", [`${OLD}/P1/intent.md`]: "i" }],
    ["an outcome in no phase directory", { [`${OLD}/notes/outcome.md`]: "o" }],
    ["a phase directory with work/", { [`${OLD}/P1/outcome.md`]: "o", [`${OLD}/P2/work/state.json`]: "{}" }],
    ["work/ in the change itself", { [`${OLD}/outcome.md`]: "o", [`${OLD}/work/state.json`]: "{}" }],
    ["an unbuilt phase", { [`${OLD}/P1/outcome.md`]: "o", [`${OLD}/phases.md`]: "### P1 - One (built)\n\n### P2 - Two\n" }],
    ["a file that differs from HEAD", { [`${OLD}/P1/outcome.md`]: "o" }, [`${OLD}/P2/intent.md`]],
    ["the change of the running build", { [`${OLD}/P1/outcome.md`]: "o" }, [], `${OLD}/P2`],
    ["a taken place", { [`${OLD}/P1/outcome.md`]: "o", [`${NEW}/P1/outcome.md`]: "o" }],
    ["a change in the directory of its year", { [`${NEW}/P1/outcome.md`]: "o" }],
    ["a name with no stamp", { "docs/specs/notes/outcome.md": "o", "docs/specs/outcome.md": "o" }],
    ["another directory than the specifications", { [`docs/other/${A}/outcome.md`]: "o" }],
  ] as Array<[string, Record<string, string>, string[]?, string?]>) {
    it(`left where it lies: ${name}`, () => assert.deepEqual(moves(files, dirty, own), []));
  }
});

describe("the references", () => {
  const B = "2026-12-30-10-00-00_a-b";
  const files = {
    [`${OLD}/P1/outcome.md`]: `Phases: ${OLD}/phases.md\n`,
    [`docs/specs/${B}/spec.md`]: "s",
    "docs/adr/1.md": `See ${OLD}. And ${OLD}/P1/outcome.md, docs/specs/${B}/spec.md, ${A}, docs/specs/2026-12-30-10-00-00_ab.\n`,
    "docs/adr/mine.md": `${OLD}\n`,
    "docs/adr/plain.md": "x\n",
    "docs/list.txt": `${OLD}\n`,
    "README.md": `${OLD}\n`,
    [`${OWN}/work/plan.md`]: `${OLD}\n`,
  };

  it("name the new path in the clean .md files under docs/, whole names of moved changes only", () => {
    const { fs, git, plan, text } = repo(files, ["docs/adr/mine.md"]);
    const planned = plan();
    assert.deepEqual(planned, { moves: [{ from: OLD, to: NEW }], files: [`${OLD}/P1/outcome.md`, "docs/adr/1.md"] });
    const done = applyTidy(ROOT, planned, { fs, git });
    assert.deepEqual(done, { moves: planned.moves, files: ["docs/adr/1.md"] });
    assert.equal(text(`${OLD}/P1/outcome.md`), null);
    assert.equal(text(`${NEW}/P1/outcome.md`), `Phases: ${NEW}/phases.md\n`);
    assert.equal(text("docs/adr/1.md"), `See ${NEW}. And ${NEW}/P1/outcome.md, docs/specs/${B}/spec.md, ${A}, docs/specs/2026-12-30-10-00-00_ab.\n`);
    for (const path of ["docs/adr/mine.md", "docs/list.txt", "README.md", `${OWN}/work/plan.md`]) assert.equal(text(path), `${OLD}\n`, path);
    assert.deepEqual(tidyPaths(done), [OLD, NEW, "docs/adr/1.md"]);
    assert.deepEqual([tidyLines(done), tidyLines({ moves: [], files: [] }), tidyLines(undefined)], [["Moved to the directory of their year: 1 changes."], [], []]);
  });

  it("a specifications name with a character of a pattern is read literally", () => {
    const { plan } = repo({ [`docs/a.b/${A}/outcome.md`]: "o", "docs/x.md": `docs/acb/${A}\n`, "docs/y.md": `docs/a.b/${A}\n` });
    assert.deepEqual(plan(OWN, "a.b").files, ["docs/y.md"]);
  });
});

describe("applyTidy", () => {
  const C = "2025-01-01-00-00-00_c";
  const files = { [`${OLD}/outcome.md`]: `docs/specs/${C}\n`, [`docs/specs/${C}/outcome.md`]: "o", "docs/1.md": `${OLD}\n`, "docs/2.md": `docs/specs/${C}\n` };

  it("called again after an interruption finishes the moves and the files and names all of them", () => {
    const { fs, git, plan, text } = repo(files);
    const planned = plan();
    // The interrupted call moved one change and corrected one file.
    fs.move(`${ROOT}/${OLD}`, `${ROOT}/${NEW}`);
    fs.writeText(`${ROOT}/docs/1.md`, `${NEW}\n`);
    git.dirtyPaths.push(`${OLD}/outcome.md`, `${NEW}/outcome.md`, "docs/1.md");
    const done = applyTidy(ROOT, planned, { fs, git });
    assert.deepEqual(done, { moves: planned.moves, files: ["docs/1.md", "docs/2.md"] });
    assert.equal(text(`${NEW}/outcome.md`), `docs/specs/2025/${C}\n`);
    assert.equal(text("docs/2.md"), `docs/specs/2025/${C}\n`);
    git.dirtyPaths.push(`docs/specs/${C}/outcome.md`, `docs/specs/2025/${C}/outcome.md`, "docs/2.md");
    const before = new Map(fs.files);
    assert.deepEqual(applyTidy(ROOT, planned, { fs, git }), done);
    assert.deepEqual(fs.files, before);
  });

  it("leaves a change and a file the user edited since the plan, and the references to a change it could not move", () => {
    const { fs, git, plan, text } = repo(files);
    const planned = plan();
    git.dirtyPaths.push(`docs/specs/${C}/outcome.md`, "docs/1.md");
    assert.deepEqual(applyTidy(ROOT, planned, { fs, git }), { moves: [{ from: OLD, to: NEW }], files: [] });
    assert.equal(text(`docs/specs/${C}/outcome.md`), "o");
    assert.equal(text("docs/1.md"), `${OLD}\n`);
    assert.equal(text("docs/2.md"), `docs/specs/${C}\n`);
  });
});
