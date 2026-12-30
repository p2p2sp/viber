import assert from "node:assert/strict";
import fs from "node:fs";
import { afterEach, beforeEach, it } from "node:test";
import { removeDir, runShell, tempDir, writeFiles } from "../../../temp-repo.ts";

const SCRIPT = "viber/skills/code-auditor/scripts/audit-report.sh";
let dir = "";
beforeEach(() => {
  dir = tempDir();
});
afterEach(() => removeDir(dir));

it("joins the parts in argument order, each ending its last line, and names an absent one", () => {
  writeFiles(dir, { "parts/bugs.md": "## bugs (1)", "parts/tests.md": "## tests (0)\n" });
  const done = runShell(SCRIPT, ["parts", "src", "tests", "design", "bugs"], dir);
  assert.equal(done.status, 0);
  const [missing, report] = done.stdout.trimEnd().split("\n");
  assert.equal(missing, "MISSING=design");
  assert.match(report, /^REPORT=docs\/code-auditor\/\d{8}-\d{6}-tests-design-bugs\.md$/);
  assert.equal(fs.readFileSync(`${dir}/${report.slice("REPORT=".length)}`, "utf-8"), "# Code audit: src\n\n## tests (0)\n\n## bugs (1)\n");
});

it("a part it cannot read is an error with its line, and no half report is left", { skip: process.platform === "win32" || process.getuid?.() === 0 }, () => {
  writeFiles(dir, { "parts/bugs.md": "## bugs (1)\n", "parts/tests.md": "## tests (0)\n" });
  fs.chmodSync(`${dir}/parts/tests.md`, 0);
  const done = runShell(SCRIPT, ["parts", "src", "bugs", "tests"], dir);
  assert.deepEqual([done.status, done.stdout], [1, ""]);
  assert.match(done.stderr, /^error: audit-report\.sh: cannot write .*\n$/);
  assert.deepEqual(fs.readdirSync(`${dir}/docs/code-auditor`), []);
});
