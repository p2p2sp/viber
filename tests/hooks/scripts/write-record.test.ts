import assert from "node:assert/strict";
import fs from "node:fs";
import { spawnSync } from "node:child_process";
import { delimiter } from "node:path";
import { it } from "node:test";
import { callEntry, REPO, removeDir, tempDir, writeFiles } from "../../temp-repo.ts";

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

it("the wrapper starts node only when something may be recorded", { skip: process.platform === "win32" && "a fake node needs a shebang" }, () => {
  const dir = tempDir(true);
  const bin = tempDir();
  try {
    fs.writeFileSync(`${bin}/node`, `#!/bin/sh\ncat > "${bin}/payload"\n`, { mode: 0o755 });
    writeFiles(dir, { ".temp/viber/records/open": "", "sub/a.ts": "a\n" });
    /** What node was handed, null when it was not started. */
    const handed = (fields: Record<string, unknown>): string | null => {
      fs.rmSync(`${bin}/payload`, { force: true });
      const payload = JSON.stringify({ session_id: "s1", cwd: `${dir}/sub`, hook_event_name: "PostToolUse", tool_input: { file_path: `${dir}/sub/a.ts`, content: '"session_id":"open"' }, ...fields });
      const done = spawnSync("bash", [`${REPO}/viber/hooks/scripts/write-record.sh`], { cwd: dir, env: { ...process.env, PATH: `${bin}${delimiter}${process.env.PATH}` }, input: payload, encoding: "utf-8" });
      assert.deepEqual([done.status, done.stdout, done.stderr], [0, "", ""]);
      if (!fs.existsSync(`${bin}/payload`)) return null;
      assert.equal(fs.readFileSync(`${bin}/payload`, "utf-8"), payload);
      return payload;
    };
    assert.equal(handed({}), null);
    assert.equal(handed({ cwd: bin }), null);
    for (const fields of [{ session_id: "open" }, { agent_type: "viber:task-coder" }, { agent_type: "simple-coder" }, { cwd: "C:\\work\\app" }, { cwd: `${dir}/sub/../sub` }, { cwd: undefined }]) {
      assert.notEqual(handed(fields), null, JSON.stringify(fields));
    }
  } finally {
    removeDir(dir);
    removeDir(bin);
  }
});
