/*
 * spec-paths.sh, run as a child process in a temporary repository.
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, it } from "node:test";
import { REPO, removeDir, tempDir, writeFiles } from "../../../temp-repo.ts";

const SCRIPT = path.join(REPO, "viber/skills/spec/scripts/spec-paths.sh").replaceAll("\\", "/");
let dir = "";
afterEach(() => removeDir(dir));

function run(args: string[]): { lines: string[]; stderr: string; status: number } {
  const done = spawnSync("bash", [SCRIPT, ...args], { cwd: dir, encoding: "utf-8" });
  return { lines: done.stdout.trim().split("\n"), stderr: done.stderr, status: done.status ?? 1 };
}

describe("spec-paths.sh, a new change", () => {
  it("names the P1 directory under the configured specifications, phases with --split", () => {
    dir = tempDir(true);
    writeFiles(dir, { ".claude/viber.yml": "other:\n  specifications: no\ndirectories:\n  runs: x\n  specifications: 'done'\n", "m.html": "<p>" });
    const { lines, status } = run(["my-change", "--split", "m.html"]);
    assert.equal(status, 0);
    const name = /\/docs\/done\/(\d{4}(?:-\d\d){5}_my-change)\/P1\/spec\.md$/.exec(lines[0])?.[1];
    assert.ok(name !== undefined, lines[0]);
    assert.deepEqual(lines, [
      `spec: ${dir}/docs/done/${name}/P1/spec.md`,
      `intent: ${dir}/.temp/viber/${name}-P1/intent.md`,
      `review: ${dir}/.temp/viber/${name}-P1/spec-review.md`,
      // Changed on purpose: the phases path is printed repo-relative, as the committed Phases line names it.
      `phases: docs/done/${name}/phases.md`,
      // Changed on purpose: every call names the understanding of the phase.
      `understanding: ${dir}/docs/done/${name}/P1/understanding.md`,
      `prototype: ${dir}/docs/done/${name}/P1/prototype.html`,
    ]);
    assert.equal(fs.readFileSync(`${dir}/docs/done/${name}/P1/prototype.html`, "utf-8"), "<p>");
  });

  it("a value holding a slash keeps the default, no phases line without --split", () => {
    dir = tempDir(true);
    writeFiles(dir, { ".claude/viber.yml": "directories:\n  specifications: a/b\n" });
    const { lines } = run(["my-change"]);
    assert.match(lines[0], /\/docs\/specs\/[^/]+_my-change\/P1\/spec\.md$/);
    // Changed on purpose: the understanding line is printed too.
    assert.equal(lines.length, 4);
    assert.ok(!lines.some((line) => line.startsWith("phases:")));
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
      `spec: ${dir}/${CHANGE}/P2/spec.md`,
      `intent: ${dir}/.temp/viber/2026-01-01-00-00-00_a-P2/intent.md`,
      `review: ${dir}/.temp/viber/2026-01-01-00-00-00_a-P2/spec-review.md`,
      // Changed on purpose: the phases path is printed repo-relative.
      `phases: ${CHANGE}/phases.md`,
      `understanding: ${dir}/${CHANGE}/P2/understanding.md`,
    ]);
  });

  it("an outcome of the old layout: its directory is the change, its ## Phases section written to phases.md", () => {
    dir = tempDir(true);
    writeFiles(dir, { [`${CHANGE}/outcome.md`]: "# Outcome: a\n\n## Phases\n\n### P1 - one (built)\n\n### P2 - two\n" });
    const { lines, status } = run(["--next", `${CHANGE}/outcome.md`]);
    assert.equal(status, 0);
    assert.equal(lines[0], `spec: ${dir}/${CHANGE}/P2/spec.md`);
    assert.equal(fs.readFileSync(`${dir}/${CHANGE}/phases.md`, "utf-8"), "### P1 - one (built)\n\n### P2 - two\n");
  });

  it("refuses an open run", () => {
    dir = tempDir(true);
    writeFiles(dir, { [`${CHANGE}/P1/outcome.md`]: "o", [`${CHANGE}/P1/work/state.json`]: "{}" });
    const { lines, stderr, status } = run(["--next", `${CHANGE}/P1/outcome.md`]);
    assert.deepEqual({ lines, stderr, status }, { lines: [""], stderr: `spec-paths.sh: the run is still open: ${dir}/${CHANGE}/P1/outcome.md\n`, status: 1 });
  });
});

describe("spec-paths.sh --at", () => {
  const NAME = "2026-01-01-00-00-00_a";
  const CHANGE = `docs/specs/${NAME}`;
  const paths = (phase: string, phases: boolean): string[] => [
    `spec: ${dir}/${CHANGE}/${phase}/spec.md`,
    `intent: ${dir}/.temp/viber/${NAME}-${phase}/intent.md`,
    `review: ${dir}/.temp/viber/${NAME}-${phase}/spec-review.md`,
    ...(phases ? [`phases: ${CHANGE}/phases.md`] : []),
    `understanding: ${dir}/${CHANGE}/${phase}/understanding.md`,
  ];

  it("names the directory of the file, phases with --split, for a later phase and for a P1 whose change has the file", () => {
    dir = tempDir(true);
    writeFiles(dir, { [`${CHANGE}/P1/understanding.md`]: "u", [`${CHANGE}/P2-2/understanding.md`]: "u", "m.html": "<p>" });
    assert.deepEqual(run(["--at", `${dir}/${CHANGE}/P1/understanding.md`]).lines, paths("P1", false));
    assert.deepEqual(run(["--at", `${CHANGE}/P1/understanding.md`, "--split"]).lines, paths("P1", true));
    assert.deepEqual(run(["--at", `${CHANGE}/P2-2/understanding.md`]).lines, paths("P2-2", true));
    assert.deepEqual(run(["--at", `${CHANGE}/P1/understanding.md`, "m.html"]).lines, [...paths("P1", false), `prototype: ${dir}/${CHANGE}/P1/prototype.html`]);
    assert.equal(fs.readFileSync(`${dir}/${CHANGE}/P1/prototype.html`, "utf-8"), "<p>");
    writeFiles(dir, { [`${CHANGE}/phases.md`]: "### P1 - one\n" });
    assert.deepEqual(run(["--at", `${CHANGE}/P1/understanding.md`]).lines, paths("P1", true));
  });

  it("takes the directory an earlier call named, outside a repository too", () => {
    dir = tempDir();
    const file = run(["my-change"]).lines.at(-1)!.replace("understanding: ", "");
    writeFiles(dir, { [file.slice(dir.length + 1)]: "u" });
    assert.equal(run(["--at", file]).lines.at(-1), `understanding: ${file}`);
  });

  it("refuses a missing file, one of another name and one in no phase directory", () => {
    dir = tempDir(true);
    writeFiles(dir, { [`${CHANGE}/understanding.md`]: "u", [`${CHANGE}/P1/outcome.md`]: "o" });
    for (const file of [`${CHANGE}/understanding.md`, `${CHANGE}/P1/outcome.md`, `${CHANGE}/P1/understanding.md`, "gone/understanding.md"]) {
      assert.deepEqual(run(["--at", file]), { lines: [""], stderr: `spec-paths.sh: no understanding.md of a phase directory: ${file}\n`, status: 1 });
    }
  });
});
