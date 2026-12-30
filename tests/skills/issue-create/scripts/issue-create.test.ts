/*
 * issue-create.sh with a substituted `gh`: a failed creation is an error that
 * leaves the body, a failed extra of a created issue is only a field.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import { afterEach, beforeEach, it } from "node:test";
import { removeDir, runShell, tempDir, writeFiles } from "../../../temp-repo.ts";

const URL = "https://github.com/o/r/issues/8";
let dir = "";
beforeEach(() => {
  dir = tempDir();
  writeFiles(dir, { "body.md": "text\n" });
});
afterEach(() => removeDir(dir));

const create = (gh: string, ...flags: string[]) => runShell("viber/skills/issue-create/scripts/issue-create.sh", ["body.md", "A title", ...flags], dir, gh);
const bodyLeft = (): boolean => fs.existsSync(`${dir}/body.md`);
/** A gh that creates the issue; `type` and `parent` answer the call of each extra. */
const ghOf = (type: string, parent: string): string =>
  `case "$*" in "issue create"*) echo ${URL} ;; *PATCH*) ${type} ;; *sub_issues*) ${parent} ;; *) echo 800 ;; esac`;

for (const [what, gh] of [
  ["a failed creation", 'echo "no permission" >&2; exit 1'],
  ["a failed creation that names an issue", `echo ${URL}; exit 1`],
  ["an answer without an issue link", "echo created"],
]) {
  it(`${what} is an error and leaves the body`, () => {
    const done = create(gh);
    assert.deepEqual([done.status, done.stdout, bodyLeft()], [1, "", true]);
    assert.match(done.stderr, /^ERROR issue-create\.sh: gh issue create failed/);
  });
}

it("a created issue is printed with its type and parent, and its body removed", () => {
  const done = create(ghOf("exit 0", "exit 0"), "--type", "Bug", "--label", "ui", "--parent", "3");
  assert.equal(done.status, 0);
  assert.equal(done.stdout, `ISSUE_URL=${URL}\nISSUE_NUMBER=8\nTYPE=applied\nPARENT=applied\n`);
  assert.equal(done.calls[0], "issue create --title A title --body-file body.md --label ui");
  assert.ok(done.calls.includes("api --hostname github.com -X POST repos/o/r/issues/3/sub_issues -F sub_issue_id=800"));
  assert.equal(bodyLeft(), false);
});

it("a refused type and a parent that cannot be set are fields of a created issue", () => {
  const done = create(ghOf('echo "HTTP 404: Not Found" >&2; exit 1', 'echo "HTTP 500" >&2; exit 1'), "--type", "Bug", "--parent", "3");
  assert.equal(done.status, 0);
  assert.equal(done.stdout, `ISSUE_URL=${URL}\nISSUE_NUMBER=8\nTYPE=dropped\nTYPE_ERROR=HTTP 404: Not Found\nPARENT=error\nPARENT_ERROR=HTTP 500\n`);
});
