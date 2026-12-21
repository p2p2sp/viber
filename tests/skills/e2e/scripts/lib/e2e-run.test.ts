/*
 * Characterization of the config read of e2e-run.ts: `find` with no argument
 * looks for the newest qa.e2e.md under the `directories` of
 * <root>/.claude/viber.yml.
 */

import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { removeDir, runEntry, tempDir, writeFiles } from "../../../../temp-repo.ts";

const ENTRY = "viber/skills/e2e/scripts/e2e.ts";
let dir = "";
afterEach(() => removeDir(dir));
// Changed on purpose: the entry prints every path with `/`, so the expected root does too (Windows).
const slashed = (path: string) => path.replaceAll("\\", "/");

describe("e2e find", () => {
  // Changed on purpose: a handoff lies in a phase directory of a change under docs/<specifications>/, `runs` is no setting.
  it("reads directories from <root>/.claude/viber.yml", () => {
    dir = tempDir(true);
    writeFiles(dir, {
      ".claude/viber.yml": "directories:\n  specifications: done\n",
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
});
