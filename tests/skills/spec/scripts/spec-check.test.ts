/*
 * spec-check.sh, run as a child process on a spec written to a temporary
 * directory.
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { REPO, removeDir, tempDir } from "../../../temp-repo.ts";

const SCRIPT = path.join(REPO, "viber/skills/spec/scripts/spec-check.sh");

/** The stdout lines and the exit code of the check on a spec holding these sections after Goal. */
function check(body: string): { lines: string[]; status: number } {
  const dir = tempDir();
  try {
    const file = path.join(dir, "spec.md");
    fs.writeFileSync(file, `# T\n\n## Goal\n\nA problem.\n\n${body}`);
    const done = spawnSync("bash", [SCRIPT, file.replaceAll("\\", "/")], { encoding: "utf-8" });
    return { lines: done.stdout.trim().split("\n"), status: done.status ?? 1 };
  } finally {
    removeDir(dir);
  }
}

const REQ = "## Requirements\n\n- R1: It works.\n\n## Out of scope\n\n- Nothing.\n";

describe("spec-check.sh Code", () => {
  it("takes file paths in the lines of Code", () => {
    assert.deepEqual(check(`${REQ}\n## Code\n\n- src/a/b.ts:10-20 | reads the row | R1\n- src/c.ts | the caller | R1\n`), { lines: ["PASS"], status: 0 });
  });

  it("refuses a file path outside Code", () => {
    const done = check(`## Requirements\n\n- R1: It changes src/a/b.ts.\n\n## Out of scope\n\n- Nothing.\n`);
    assert.equal(done.status, 1);
    assert.deepEqual(done.lines, ["FAIL: line 9: file path 'src/a/b.ts': a spec names files only in '## Code'"]);
  });

  it("refuses a line of Code that is no entry", () => {
    const done = check(`${REQ}\n## Code\n\n- src/a/b.ts reads the row\n`);
    assert.equal(done.status, 1);
    assert.deepEqual(done.lines, ["FAIL: line 17: line of Code must be '- <path>[:<lines>] | <what is there today> | <R ids>'"]);
  });

  it("refuses a line of Code whose last field is no R id of the spec", () => {
    const line = "FAIL: line 17: line of Code must be '- <path>[:<lines>] | <what is there today> | <R ids>'";
    assert.deepEqual(check(`${REQ}\n## Code\n\n- src/a.ts | x | \n`).lines, [line]);
    assert.deepEqual(check(`${REQ}\n## Code\n\n- src/a.ts | x | whatever\n`).lines, [line]);
    assert.deepEqual(check(`${REQ}\n## Code\n\n- src/a.ts | x | R1, R2.1\n`).lines, ["FAIL: line 17: Code names R2, which Requirements does not hold"]);
  });

});

/** The check of a spec in `<repo>/docs/specs/c/P1/` opening on `head` under its title, the phases file of the change holding `phases` (none when null). */
function checkPhases(head: string, phases: string | null): { lines: string[]; status: number } {
  const dir = tempDir(true);
  try {
    const phase = path.join(dir, "docs/specs/c/P1");
    fs.mkdirSync(phase, { recursive: true });
    if (phases !== null) fs.writeFileSync(path.join(dir, "docs/specs/c/phases.md"), phases);
    const file = path.join(phase, "spec.md");
    fs.writeFileSync(file, `# T\n\n${head}\n\n## Goal\n\nA problem.\n\n${REQ}`);
    const done = spawnSync("bash", [SCRIPT, file.replaceAll("\\", "/")], { encoding: "utf-8" });
    return { lines: done.stdout.trim().split("\n"), status: done.status ?? 1 };
  } finally {
    removeDir(dir);
  }
}

describe("spec-check.sh Phases line", () => {
  const LINE = "Phases: docs/specs/c/phases.md";

  it("takes the line under the title and a phases file numbered from P1, a code block and a built mark in it", () => {
    assert.deepEqual(checkPhases(LINE, "Shared: a.\n\n### P1 - one (built)\n\n- a\n\n```\n### not a heading\n```\n\n### P2 - two\n\n- b\n"), { lines: ["PASS"], status: 0 });
  });

  it("refuses a phases file with a gap, a malformed heading or no heading", () => {
    assert.deepEqual(checkPhases(LINE, "### P1 - one\n\n### P3 - three\n\n### Two\n").lines, [
      "FAIL: line 3 of docs/specs/c/phases.md: expected P2, found P3: number from 1 without gaps",
      "FAIL: line 5 of docs/specs/c/phases.md: phase heading must be '### P<n> - <title>'",
    ]);
    assert.deepEqual(checkPhases(LINE, "Shared only.\n").lines, ["FAIL: line 1 of docs/specs/c/phases.md: holds no '### P1 - <title>' heading"]);
  });

  it("refuses a line naming no readable file, and one inside a section", () => {
    assert.deepEqual(checkPhases(LINE, null).lines, ["FAIL: line 3: cannot read the phases file 'docs/specs/c/phases.md'"]);
    const inside = check(`${REQ}\n${LINE}\n`);
    assert.deepEqual(inside.lines, ["FAIL: line 15: the 'Phases: <path>' line belongs under the title, above the first section"]);
  });

  // Changed on purpose: the phases live in phases.md, a spec holds no such section.
  it("refuses a Phases section", () => {
    assert.match(check(`${REQ}\n## Phases\n\n### P1 - a\n`).lines.join("\n"), /unknown section 'Phases'/);
  });
});

describe("spec-check.sh sub-items", () => {
  const spec = (items: string): string => `## Requirements\n\n- R1: a\n- R2: every place:\n${items}\n## Out of scope\n\n- Nothing.\n`;

  it("takes the sub-items of an R numbered from 1", () => {
    assert.deepEqual(check(spec("  - R2.1: the list\n  - R2.2: the feed\n")), { lines: ["PASS"], status: 0 });
  });

  it("refuses a gap and another R's number", () => {
    assert.deepEqual(check(spec("  - R2.1: the list\n  - R2.3: the feed\n")).lines, ["FAIL: line 12: expected R2.2, found R2.3: number the sub-items of an R from 1 without gaps"]);
    assert.deepEqual(check(spec("  - R1.1: the list\n")).lines, ["FAIL: line 11: expected R2.1, found R1.1: number the sub-items of an R from 1 without gaps"]);
  });

  it("refuses an indented line that opens like a sub-item and is none", () => {
    assert.deepEqual(check(spec("  - R2.1: the list\n  - R2.3 the feed\n  - R2.2: the export\n")).lines, ["FAIL: line 12: sub-item must be '  - R<n>.<k>: <place or case>'"]);
    assert.deepEqual(check(spec("  - R2.1:\n")).lines, ["FAIL: line 11: sub-item must be '  - R<n>.<k>: <place or case>'"]);
    assert.deepEqual(check(spec("  Given a list, R2.1 holds.\n")), { lines: ["PASS"], status: 0 });
  });
});

describe("spec-check.sh gap marker", () => {
  it("prints a line carrying the marker as OPEN", () => {
    const done = check("## Requirements\n\n- R1: It works. [?] How fast?\n\n## Out of scope\n\n- Nothing.\n");
    assert.deepEqual(done, { lines: ["OPEN: line 9: - R1: It works. [?] How fast?"], status: 1 });
  });

  it("takes the marker named in backticks as a mention", () => {
    assert.deepEqual(check("## Requirements\n\n- R1: The writer ends no line with `[?]`.\n\n## Out of scope\n\n- Nothing.\n"), { lines: ["PASS"], status: 0 });
    assert.equal(check("## Requirements\n\n- R1: The writer ends no line with `[?]`. [?] Which lines?\n\n## Out of scope\n\n- Nothing.\n").status, 1);
  });

  it("prints a marker in backticks with a question behind it as OPEN", () => {
    const done = check("## Requirements\n\n- R1: It works. `[?]` How fast?\n\n## Out of scope\n\n- Nothing.\n");
    assert.deepEqual(done, { lines: ["OPEN: line 9: - R1: It works. `[?]` How fast?"], status: 1 });
    assert.deepEqual(check(`${REQ}\n## Code\n\n- src/a.ts | does it work? | R1\n`), { lines: ["PASS"], status: 0 });
  });
});
