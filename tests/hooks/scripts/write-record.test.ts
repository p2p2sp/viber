import assert from "node:assert/strict";
import fs from "node:fs";
import { it } from "node:test";
import { callEntry, removeDir, tempDir, writeFiles } from "../../temp-repo.ts";

it("the hook adds each written path to the open record of the session", () => {
  const dir = tempDir(true);
  try {
    const record = ".temp/viber/records/s1";
    writeFiles(dir, { [record]: "# run: x\n", "a.ts": "a\n", "b.ts": "b\n" });
    for (const name of ["a.ts", "b.ts"]) {
      const payload = { hook_event_name: "PostToolUse", session_id: "s1", cwd: dir, tool_name: "Write", tool_input: { file_path: `${dir}/${name}` } };
      const done = callEntry("viber/hooks/scripts/write-record.ts", [], dir, JSON.stringify(payload));
      assert.deepEqual([done.status, done.stdout, done.stderr], [0, "", ""]);
    }
    const lines = fs.readFileSync(`${dir}/${record}`, "utf-8").trimEnd().split("\n");
    assert.deepEqual(lines.map((line) => line.slice(line.lastIndexOf("/") + 1)), ["# run: x", "a.ts", "b.ts"]);
  } finally {
    removeDir(dir);
  }
});
