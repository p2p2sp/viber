import assert from "node:assert/strict";
import { afterEach, beforeEach, it } from "node:test";
import { removeDir, runShell, tempDir, writeFiles } from "../../../temp-repo.ts";

const SCRIPT = "viber/skills/attach/scripts/artifact-create.sh";
const ISSUE = "https://github.com/o/r/issues/8";
const GH = `case "$*" in
  "issue view"*) echo ${ISSUE} ;;
  *b.png) printf 'failed\\t\\tb.png\\tb.png\\ttoo large\\n'; exit 1 ;;
  *) printf 'created\\t3\\ta.md\\ta.md\\t\\n' ;;
esac`;
let dir = "";
beforeEach(() => {
  dir = tempDir();
  writeFiles(dir, { "a.md": "x\n", "b.png": "x\n", "c.zip": "x\n" });
});
afterEach(() => removeDir(dir));

it("a created attachment is printed with its link", () => {
  const done = runShell(SCRIPT, ["#8", "a.md"], dir, GH);
  assert.deepEqual([done.status, done.stdout], [0, `CREATED=${ISSUE}/artifacts/3\n`]);
});

it("a failed one gives its reason, a file of an unknown type is refused without a call", () => {
  const done = runShell(SCRIPT, ["8", "a.md", "b.png", "c.zip"], dir, GH);
  assert.deepEqual([done.status, done.stdout], [1, `CREATED=${ISSUE}/artifacts/3\nFAILED=b.png\nREASON=too large\nREFUSED=c.zip\n`]);
  assert.deepEqual(done.calls.slice(1), [`issue artifact create ${ISSUE} a.md`, `issue artifact create ${ISSUE} --name b.png --body b.png --attach b.png`]);
});
