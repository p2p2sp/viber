/*
 * session-record: a record opened anew, read as repo-relative paths each once
 * (Windows separators and drive case, paths outside the repository), closed,
 * and a session id that cannot name a file.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { closeRecord, openRecord, recordedPaths, recordFile, recordLength, recordOwner } from "../../../viber/scripts/lib/session-record.ts";
import { fakeFs } from "../../fake-ports.ts";

const RECORD = "/r/.temp/viber/records/s1";

describe("session record", () => {
  it("reads the recorded paths repo-relative, each once, in the order first written", () => {
    const fs = fakeFs({ [RECORD]: "/r/b.ts\n/r/a/x.ts\n/r/b.ts\n\n" });
    assert.deepEqual(recordedPaths(fs, "/r", "s1"), ["b.ts", "a/x.ts"]);
  });

  it("leaves out a path outside the repository, one beside it with a longer name and the root itself", () => {
    const fs = fakeFs({ [RECORD]: "/other/a.ts\n/r2/a.ts\n/r\n/r/sub/../in.ts\n" });
    assert.deepEqual(recordedPaths(fs, "/r", "s1"), ["in.ts"]);
  });

  it("matches Windows paths with backslashes and another drive case against the root git prints", () => {
    const fs = fakeFs({ "c:/Projects/app/.temp/viber/records/s1": "C:\\Projects\\app\\src\\a.ts\r\nc:/projects/app/b.ts\r\n" });
    assert.deepEqual(recordedPaths(fs, "C:/Projects/app", "s1"), ["src/a.ts", "b.ts"]);
  });

  it("matches a Git Bash path against a drive root", () => {
    const fs = fakeFs({ "c:/Projects/app/.temp/viber/records/s1": "/c/Projects/app/src/a.ts\n" });
    assert.deepEqual(recordedPaths(fs, "C:/Projects/app", "s1"), ["src/a.ts"]);
  });

  it("keeps the record of a UNC root on its share", () => {
    const fs = fakeFs({ "//wsl.localhost/Ubuntu/proj/.temp/viber/records/s1": "\\\\wsl.localhost\\Ubuntu\\proj\\a.ts\n" });
    assert.equal(recordFile("\\\\wsl.localhost\\Ubuntu\\proj", "s1"), "//wsl.localhost/Ubuntu/proj/.temp/viber/records/s1");
    assert.deepEqual(recordedPaths(fs, "//wsl.localhost/Ubuntu/proj", "s1"), ["a.ts"]);
  });

  it("open begins the record anew and close ends it", () => {
    const fs = fakeFs({ [RECORD]: "/r/left.ts\n" });
    assert.equal(openRecord(fs, "/r", "s1"), true);
    assert.deepEqual(recordedPaths(fs, "/r", "s1"), []);
    assert.equal(fs.readText(RECORD), "");
    closeRecord(fs, "/r", "s1");
    assert.equal(fs.exists(RECORD), false);
  });

  it("a record opened with an owner names it on a first line that is no entry; one opened with none names no owner", () => {
    const fs = fakeFs();
    assert.equal(openRecord(fs, "/r", "s1", "run1"), true);
    assert.equal(recordOwner(fs, "/r", "s1"), "run1");
    fs.writeText(RECORD, `${fs.readText(RECORD)}/r/a.ts\n/r/b.ts\n`);
    assert.equal(recordLength(fs, "/r", "s1"), 2);
    assert.deepEqual(recordedPaths(fs, "/r", "s1", 1), ["b.ts"]);
    assert.equal(openRecord(fs, "/r", "s1"), true);
    assert.equal(recordOwner(fs, "/r", "s1"), null);
    assert.equal(recordOwner(fs, "/r", "none"), null);
  });

  it("keeps no record for a session id that cannot name a file", () => {
    for (const session of ["", "..", "a/b", "a\\b"]) {
      const fs = fakeFs();
      assert.equal(openRecord(fs, "/r", session), false, session);
      assert.equal(fs.files.size, 0, session);
    }
  });
});
