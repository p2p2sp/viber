/*
 * spec-paths.sh, run as a child process in a temporary repository.
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, it } from "node:test";
import { REPO, removeDir, tempDir, writeFiles } from "../../../temp-repo.ts";

const SCRIPT = path.join(REPO, "viber/skills/intent/scripts/spec-paths.sh").replaceAll("\\", "/");
let dir = "";
afterEach(() => removeDir(dir));

function run(args: string[]): { lines: string[]; stderr: string; status: number } {
  const done = spawnSync("bash", [SCRIPT, ...args], { cwd: dir, encoding: "utf-8" });
  return { lines: done.stdout.trim().split("\n"), stderr: done.stderr, status: done.status ?? 1 };
}

describe("spec-paths.sh, a new change", () => {
  it("names the P1 directory under the configured specifications, phases with --split", () => {
    dir = tempDir(true);
    writeFiles(dir, { ".claude/viber.yml": "directories:\n  specifications: no\nbuild:\n  specifications: 'done'  # why\n  extensions:\n    specifications: deeper\n", "m.html": "<p>" });
    const { lines, status } = run(["my-change", "--split", "m.html"]);
    assert.equal(status, 0);
    const name = /\/docs\/done\/(\d{4}\/\d{4}(?:-\d\d){5}_my-change)\/P1\/intent\.md$/.exec(lines[1])?.[1];
    assert.ok(name !== undefined, lines[1]);
    // Changed on purpose: a change lies in the directory of the year of its stamp.
    assert.equal(name.slice(0, 4), name.slice(5, 9));
    assert.deepEqual(lines, [
      // Changed on purpose: the phases path is printed repo-relative, as the committed Phases line names it.
      `phases: docs/done/${name}/phases.md`,
      `intent: ${dir}/docs/done/${name}/P1/intent.md`,
      // Changed on purpose: one mockup a change, beside its phase directories.
      `prototype: ${dir}/docs/done/${name}/prototype.html`,
    ]);
    assert.equal(fs.readFileSync(`${dir}/docs/done/${name}/prototype.html`, "utf-8"), "<p>");
  });

  it("a value holding a slash keeps the default, no phases line without --split", () => {
    dir = tempDir(true);
    writeFiles(dir, { ".claude/viber.yml": "build:\n  specifications: a/b\n" });
    const { lines } = run(["my-change"]);
    assert.match(lines[0], /\/docs\/specs\/\d{4}\/[^/]+_my-change\/P1\/intent\.md$/);
    assert.equal(lines.length, 1);
  });
});

describe("spec-paths.sh --phase", () => {
  const CHANGE = "docs/specs/2026-01-01-00-00-00_a";
  const SLICE = ["Shared.", "", "### P2 - two", "", "- b", "", "## Later phases, titles only", "", "- P3 - three"];

  it("prints the shared facts, the current phase and the titles behind it", () => {
    dir = tempDir(true);
    writeFiles(dir, { [`${CHANGE}/P1/outcome.md`]: "o", [`${CHANGE}/phases.md`]: "Shared.\n\n### P1 - one (built)\n\n- a\n\n### P2 - two\n\n- b\n\n### P3 - three\n\n- c\n" });
    assert.deepEqual(run(["--phase", `${CHANGE}/P1/outcome.md`]), { lines: SLICE, stderr: "", status: 0 });
  });

  it("reads the section of an old outcome and writes nothing", () => {
    dir = tempDir(true);
    writeFiles(dir, { [`${CHANGE}/outcome.md`]: "# O\n\n## Phases\n\nShared.\n\n### P1 - one (built)\n\n### P2 - two\n\n- b\n\n### P3 - three\n" });
    assert.deepEqual(run(["--phase", `${CHANGE}/outcome.md`]).lines, SLICE);
    assert.equal(fs.existsSync(`${dir}/${CHANGE}/phases.md`), false);
  });

  it("says when no phase is left, and refuses an outcome it cannot read", () => {
    dir = tempDir(true);
    writeFiles(dir, { [`${CHANGE}/P1/outcome.md`]: "o", [`${CHANGE}/phases.md`]: "### P1 - one (built)\n" });
    assert.deepEqual(run(["--phase", `${CHANGE}/P1/outcome.md`]).lines, ["NO PHASE LEFT"]);
    assert.equal(run(["--phase", `${CHANGE}/P9/outcome.md`]).status, 1);
    assert.equal(run(["--phase"]).status, 2);
  });
});

describe("spec-paths.sh --next", () => {
  const CHANGE = "docs/specs/2026-01-01-00-00-00_a";

  it("names the next phase of the outcome's change", () => {
    dir = tempDir(true);
    writeFiles(dir, { [`${CHANGE}/P1/outcome.md`]: "o", [`${CHANGE}/phases.md`]: "### P1 - one (built)\n### P2 - two\n" });
    const { lines, status } = run(["--next", `${CHANGE}/P1/outcome.md`]);
    assert.equal(status, 0);
    assert.deepEqual(lines, [
      // Changed on purpose: the phases path is printed repo-relative.
      `phases: ${CHANGE}/phases.md`,
      `intent: ${dir}/${CHANGE}/P2/intent.md`,
    ]);
  });

  it("a change in the directory of its year stays there", () => {
    dir = tempDir(true);
    const change = "docs/specs/2026/2026-01-01-00-00-00_a";
    writeFiles(dir, { [`${change}/P1/outcome.md`]: "o", [`${change}/phases.md`]: "### P1 - one (built)\n### P2 - two\n" });
    assert.deepEqual(run(["--next", `${change}/P1/outcome.md`]).lines, [`phases: ${change}/phases.md`, `intent: ${dir}/${change}/P2/intent.md`]);
  });

  it("an outcome of the old layout: its directory is the change, its ## Phases section written to phases.md", () => {
    dir = tempDir(true);
    writeFiles(dir, { [`${CHANGE}/outcome.md`]: "# Outcome: a\n\n## Phases\n\n### P1 - one (built)\n\n### P2 - two\n" });
    const { lines, status } = run(["--next", `${CHANGE}/outcome.md`]);
    assert.equal(status, 0);
    assert.equal(lines[1], `intent: ${dir}/${CHANGE}/P2/intent.md`);
    assert.equal(fs.readFileSync(`${dir}/${CHANGE}/phases.md`, "utf-8"), "### P1 - one (built)\n\n### P2 - two\n");
  });

  it("the change's own mockup stays as it is, one of an older phase directory moves up to the change", () => {
    dir = tempDir(true);
    writeFiles(dir, { [`${CHANGE}/P1/outcome.md`]: "o", [`${CHANGE}/P1/prototype.html`]: "<p>", [`${CHANGE}/phases.md`]: "### P1 - one (built)\n### P2 - two\n" });
    for (const mockup of [`${CHANGE}/P1/prototype.html`, `${CHANGE}/prototype.html`]) {
      const { lines, stderr, status } = run(["--next", `${CHANGE}/P1/outcome.md`, mockup]);
      assert.deepEqual([lines[2], stderr, status], [`prototype: ${dir}/${CHANGE}/prototype.html`, "", 0]);
    }
    assert.equal(fs.readFileSync(`${dir}/${CHANGE}/prototype.html`, "utf-8"), "<p>");
    assert.equal(fs.existsSync(`${dir}/${CHANGE}/P2`), false);
  });
});

describe("spec-paths.sh, a change with an open run", () => {
  it("--phase and --next refuse with the resume command, print no phase and create nothing", () => {
    dir = tempDir(true);
    const change = "docs/specs/2026/2026-01-01-00-00-00_a";
    writeFiles(dir, {
      [`${change}/P1/outcome.md`]: "o",
      [`${change}/phases.md`]: "### P1 - one (built)\n### P2 - two\n### P3 - three\n",
      [`${change}/P2/work/plan.md`]: "# A\n\n## Tasks\n\n### T1 - one\n",
      "m.html": "<p>",
    });
    const entries = (): string[] => fs.readdirSync(`${dir}/docs`, { recursive: true, encoding: "utf-8" }).sort();
    const before = entries();
    const open = `${dir}/${change}/P2`;
    const refused = { lines: [""], stderr: `spec-paths.sh: the run is still open: ${open}/outcome.md - resume it with /viber:full-implementor "${open}/work/plan.md"\n`, status: 1 };
    assert.deepEqual(run(["--phase", `${change}/P1/outcome.md`]), refused);
    assert.deepEqual(run(["--next", `${change}/P1/outcome.md`, "m.html"]), refused);
    assert.deepEqual(entries(), before);
  });
});
