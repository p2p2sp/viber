/*
 * Characterization of the config read of e2e-run.ts: `find` with no argument
 * looks for the newest qa.e2e.md under the `build.specifications` of
 * <root>/.claude/viber.yml. And what `next` records for the return of a writer.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import { afterEach, beforeEach, describe, it } from "node:test";
import { removeDir, runEntry, tempDir, writeFiles } from "../../../../temp-repo.ts";

const ENTRY = "viber/skills/e2e/scripts/e2e.ts";
let dir = "";
afterEach(() => removeDir(dir));
// Changed on purpose: the entry prints every path with `/`, so the expected root does too (Windows).
const slashed = (path: string) => path.replaceAll("\\", "/");

describe("e2e find", () => {
  // Changed on purpose: a handoff lies in a phase directory of a change under docs/<specifications>/, `runs` is no setting.
  it("reads build.specifications from <root>/.claude/viber.yml", () => {
    dir = tempDir(true);
    writeFiles(dir, {
      ".claude/viber.yml": "build:\n  specifications: done\n",
      "docs/done/20260101-a/P1/qa.e2e.md": "# QA\n",
      "docs/specs/20260202-b/P1/qa.e2e.md": "# QA\n",
    });
    assert.equal(runEntry(ENTRY, ["find"], dir)[0], `HANDOFF=${slashed(dir)}/docs/done/20260101-a/P1/qa.e2e.md`);
  });

  it("no config: the default directory", () => {
    dir = tempDir(true);
    writeFiles(dir, { "docs/done/20260202-b/P1/qa.e2e.md": "# QA\n", "docs/specs/20260101-a/P1/qa.e2e.md": "# QA\n" });
    assert.equal(runEntry(ENTRY, ["find"], dir)[0], `HANDOFF=${slashed(dir)}/docs/specs/20260101-a/P1/qa.e2e.md`);
  });

  it("takes the newest change, then its highest phase, then its last attempt; a flat handoff is not searched", () => {
    dir = tempDir(true);
    writeFiles(dir, {
      "docs/specs/20260101-a/P9/qa.e2e.md": "# QA\n",
      "docs/specs/20260202-b/P2/qa.e2e.md": "# QA\n",
      "docs/specs/20260202-b/P10/qa.e2e.md": "# QA\n",
      "docs/specs/20260202-b/P10-2/qa.e2e.md": "# QA\n",
      "docs/specs/20260202-b/P10-3/qa.e2e.md": "# QA\n",
      "docs/specs/20260303-c/qa.e2e.md": "# QA\n",
    });
    assert.equal(runEntry(ENTRY, ["find"], dir)[0], `HANDOFF=${slashed(dir)}/docs/specs/20260202-b/P10-3/qa.e2e.md`);
  });

  it("orders the changes in a year directory and those beside it by their name, not their path", () => {
    dir = tempDir(true);
    const [first, second, third] = ["docs/specs/2026/2026-01-01-00-00-00_a", "docs/specs/2026-02-02-00-00-00_b", "docs/specs/2026/2026-03-03-00-00-00_c"].map((change) => `${change}/P1/qa.e2e.md`);
    writeFiles(dir, { [first]: "# QA\n", [second]: "# QA\n" });
    assert.equal(runEntry(ENTRY, ["find"], dir)[0], `HANDOFF=${slashed(dir)}/${second}`);
    writeFiles(dir, { [third]: "# QA\n" });
    assert.equal(runEntry(ENTRY, ["find"], dir)[0], `HANDOFF=${slashed(dir)}/${third}`);
  });
});

describe("e2e next", () => {
  const WORK = ".temp/viber/r1/e2e";
  const SPEC = "e2e/qa-1-login.spec.ts";
  const HANDOFF = "# QA\n\n## UI scenarios\n\n### QA-1 Login\n- Covers: R1\n";
  beforeEach(() => {
    dir = tempDir(true);
    const state = { root: slashed(dir), handoff: `${slashed(dir)}/qa.e2e.md`, specDir: "e2e", baseUrl: "http://localhost:1", accounts: "none", current: "QA-1", spec: SPEC, tries: 0, handled: [], failed: {} };
    writeFiles(dir, { "qa.e2e.md": HANDOFF, [SPEC]: "spec\n", [`${WORK}/state.json`]: JSON.stringify(state) });
  });

  const next = (word: string): string[] => runEntry(ENTRY, ["next", "r1", "QA-1", word], dir);
  const text = (path: string): string => fs.readFileSync(`${dir}/${path}`, "utf-8");
  /** The result of a run of the spec, `seconds` after the spec was written. */
  const ran = (result: string, seconds: number): void => {
    writeFiles(dir, { [`${WORK}/QA-1.result`]: result });
    const at = fs.statSync(`${dir}/${SPEC}`).mtimeMs / 1000 + seconds;
    fs.utimesSync(`${dir}/${WORK}/QA-1.result`, at, at);
  };

  it("records a PASS that has a green run of the spec as it is", () => {
    ran("green", 1);
    assert.deepEqual(next("PASS"), ["END", `QA-1 | file | ${SPEC}`, "counts: 1 file, 0 blocked, 0 pending"]);
    assert.equal(text("qa.e2e.md"), `${HANDOFF}\n## Automation\n- QA-1: file ${SPEC}\n`);
    assert.ok(fs.existsSync(`${dir}/${SPEC}`));
  });

  for (const [what, prepare] of [
    ["no run", () => {}],
    ["a red run", () => ran("red", 1)],
    ["a green run of an older spec", () => ran("green", -10)],
  ] as Array<[string, () => void]>) {
    it(`a PASS with ${what} is sent again once, then left pending without its spec`, () => {
      prepare();
      assert.deepEqual(next("PASS"), [`DISPATCH: QA-1 | brief: ${slashed(dir)}/${WORK}/QA-1.md`]);
      assert.match(text(`${WORK}/QA-1.reason`), /without a green run/);
      assert.deepEqual(next("PASS"), ["END", "QA-1 | pending | failed: PASS returned without a green run of the spec as it stands", "counts: 0 file, 0 blocked, 1 pending"]);
      assert.equal(fs.existsSync(`${dir}/${SPEC}`), false);
      assert.equal(text("qa.e2e.md"), HANDOFF);
    });
  }

  it("records a BLOCKED with its reason and removes the spec", () => {
    writeFiles(dir, { [`${WORK}/QA-1.reason`]: "\nneeds a mailbox\n" });
    assert.deepEqual(next("BLOCKED"), ["END", "QA-1 | blocked | needs a mailbox", "counts: 0 file, 1 blocked, 0 pending"]);
    assert.equal(fs.existsSync(`${dir}/${SPEC}`), false);
    assert.match(text("qa.e2e.md"), /^- QA-1: blocked - needs a mailbox$/m);
  });
});
