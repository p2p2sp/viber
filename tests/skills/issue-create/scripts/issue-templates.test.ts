import assert from "node:assert/strict";
import { it } from "node:test";
import { removeDir, runShell, tempDir, writeFiles } from "../../../temp-repo.ts";

it("reads the labels of an issue form in every way they are written, without their quotes", () => {
  const dir = tempDir(true);
  try {
    writeFiles(dir, {
      ".github/ISSUE_TEMPLATE/a.yml": 'name: "Bug"\ndescription: It breaks # always\ntype: Bug\ntitle: \'[Bug]: \'\nlabels: ["bug", \'needs triage\', ui]\nassignees: ann, bob\nbody:\n  - type: input\n    labels: [nested]\n',
      ".github/ISSUE_TEMPLATE/b.yaml": 'name: Idea\r\nlabels:\r\n  - "idea"\r\n  # a note\r\n  - ui\r\nprojects: ["o/1"]\r\n',
      ".github/ISSUE_TEMPLATE/c.yml": 'name: Task\nlabels: [\n  "task",\n  ui\n]\n',
      ".github/ISSUE_TEMPLATE/config.yml": "blank_issues_enabled: false\n",
    });
    const done = runShell("viber/skills/issue-create/scripts/issue-templates.sh", [], dir, "echo https://github.com/o/r");
    assert.equal(done.status, 0);
    const [head, ...blocks] = done.stdout.split(/^--- template /m);
    assert.equal(head, "STATUS=ready\nREPO=https://github.com/o/r\n");
    assert.deepEqual(blocks.map((block) => block.trimEnd().split("\n")), [
      [".github/ISSUE_TEMPLATE/a.yml ---", "NAME=Bug", "DESCRIPTION=It breaks", "TYPE=Bug", "TITLE=[Bug]: ", "LABELS=bug, needs triage, ui", "ASSIGNEES=ann, bob", "PROJECTS="],
      [".github/ISSUE_TEMPLATE/b.yaml ---", "NAME=Idea", "DESCRIPTION=", "TYPE=", "TITLE=", "LABELS=idea, ui", "ASSIGNEES=", "PROJECTS=o/1"],
      [".github/ISSUE_TEMPLATE/c.yml ---", "NAME=Task", "DESCRIPTION=", "TYPE=", "TITLE=", "LABELS=task, ui", "ASSIGNEES=", "PROJECTS="],
    ]);
  } finally {
    removeDir(dir);
  }
});

it("reads a block scalar of an issue form as its text", () => {
  const dir = tempDir(true);
  try {
    writeFiles(dir, {
      ".github/ISSUE_TEMPLATE/a.yml": 'name: |\r\n  Bug\r\ndescription: >- # folded\r\n  Report something\r\n\r\n  broken, see #1 or # 2\r\ntitle: ">"\r\nlabels:\r\n  - bug\r\nbody:\r\n  - type: input\r\n',
    });
    const done = runShell("viber/skills/issue-create/scripts/issue-templates.sh", [], dir, "echo https://github.com/o/r");
    assert.equal(done.status, 0);
    assert.deepEqual(done.stdout.trimEnd().split("\n").slice(3), [
      "NAME=Bug", "DESCRIPTION=Report something broken, see #1 or # 2", "TYPE=", "TITLE=>", "LABELS=bug", "ASSIGNEES=", "PROJECTS=",
    ]);
  } finally {
    removeDir(dir);
  }
});
