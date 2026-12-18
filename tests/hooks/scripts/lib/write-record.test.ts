/*
 * writeRecord: the path an Edit, Write or NotebookEdit wrote appended to the
 * session's open record of the repository found above the cwd, and nothing
 * written with no open record or an unusable payload.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { writeRecord, type RecordIo } from "../../../../viber/hooks/scripts/lib/write-record.ts";

const RECORD = "/r/.temp/viber/records/s1";

function io(existing: string[], real: Record<string, string> = {}): RecordIo & { appended: Array<[string, string]> } {
  const appended: Array<[string, string]> = [];
  return { appended, exists: (path) => existing.includes(path), append: (path, text) => void appended.push([path, text]), real: (path) => real[path] ?? null };
}

describe("writeRecord", () => {
  it("appends the written path to the open record of the repository above the cwd", () => {
    const fake = io(["/r/.git", RECORD]);
    const done = writeRecord({ session_id: "s1", cwd: "/r/sub", tool_name: "Write", tool_input: { file_path: "/r/sub/a.ts" } }, "", fake);
    assert.equal(done, true);
    assert.deepEqual(fake.appended, [[RECORD, "/r/sub/a.ts\n"]]);
  });

  it("writes nothing while no record is open for the session", () => {
    const fake = io(["/r/.git", "/r/.temp/viber/records/other"]);
    assert.equal(writeRecord({ session_id: "s1", cwd: "/r", tool_input: { file_path: "/r/a.ts" } }, "", fake), false);
    assert.deepEqual(fake.appended, []);
  });

  it("records the notebook path of NotebookEdit and a Windows path with forward slashes", () => {
    const record = "c:/Projects/app/.temp/viber/records/s1";
    const fake = io(["c:/Projects/app/.git", record]);
    writeRecord({ session_id: "s1", cwd: "C:\\Projects\\app", tool_input: { notebook_path: "C:\\Projects\\app\\n.ipynb" } }, "", fake);
    assert.deepEqual(fake.appended, [[record, "c:/Projects/app/n.ipynb\n"]]);
  });

  it("records the path as the file system spells it", () => {
    const record = "c:/Projects/app/.temp/viber/records/s1";
    const fake = io(["c:/Projects/app/.git", record], { "c:/Projects/app/Src/A.ts": "C:\\Projects\\app\\src\\a.ts" });
    writeRecord({ session_id: "s1", cwd: "C:/Projects/app", tool_input: { file_path: "C:\\Projects\\app\\Src\\A.ts" } }, "", fake);
    assert.deepEqual(fake.appended, [[record, "c:/Projects/app/src/a.ts\n"]]);
  });

  it("finds the repository of a UNC cwd and keeps its record on the share", () => {
    const record = "//server/share/proj/.temp/viber/records/s1";
    const fake = io(["//server/share/proj/.git", record]);
    writeRecord({ session_id: "s1", cwd: "\\\\server\\share\\proj\\sub", tool_input: { file_path: "\\\\server\\share\\proj\\a.ts" } }, "", fake);
    assert.deepEqual(fake.appended, [[record, "//server/share/proj/a.ts\n"]]);
  });

  it("takes the project directory when the payload has no cwd, and a relative path against it", () => {
    const fake = io(["/r/.git", RECORD]);
    writeRecord({ session_id: "s1", tool_input: { file_path: "src/a.ts" } }, "/r", fake);
    assert.deepEqual(fake.appended, [[RECORD, "/r/src/a.ts\n"]]);
  });

  it("writes nothing for an unusable payload or outside a repository", () => {
    const payloads: unknown[] = [
      null,
      "text",
      { cwd: "/r", tool_input: { file_path: "/r/a.ts" } },
      { session_id: "s1", cwd: "/r", tool_input: {} },
      { session_id: "s1", cwd: "relative", tool_input: { file_path: "/r/a.ts" } },
      { session_id: "s1", cwd: "/elsewhere", tool_input: { file_path: "/elsewhere/a.ts" } },
    ];
    for (const payload of payloads) {
      const fake = io(["/r/.git", RECORD]);
      assert.equal(writeRecord(payload, "", fake), false, JSON.stringify(payload));
      assert.deepEqual(fake.appended, []);
    }
  });
});
