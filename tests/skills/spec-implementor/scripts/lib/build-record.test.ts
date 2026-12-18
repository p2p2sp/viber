/*
 * The session record of a Full flow run at its seam: what `start` opens and what the record file of the kept id
 * becomes. Titles name the rule each test pins.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { beginRecord, endRecord, keptRecord, recordPath } from "../../../../../viber/skills/spec-implementor/scripts/lib/build-record.ts";
import { recordFile } from "../../../../../viber/scripts/lib/session-record.ts";
import { fakeFs, NAME, ROOT } from "../../../../fake-ports.ts";

const kept = `${ROOT}/.temp/viber/${NAME}/record.json`;
const file = (id: string): string => `${ROOT}/.temp/viber/records/${id}`;

describe("build-record", () => {
  it("R6.2: a start that finds no kept id opens an empty record for its id", () => {
    const fs = fakeFs({ [file("s1")]: "/r/old.ts\n" });
    assert.equal(beginRecord(fs, ROOT, NAME, "s1"), null);
    assert.equal(fs.readText(file("s1")), "");
    assert.equal(keptRecord(fs, ROOT, NAME), "s1");
  });

  it("R6.1: a start with the kept id whose record file is gone opens an empty record for it", () => {
    const fs = fakeFs({ [kept]: JSON.stringify({ record: "s1" }) });
    assert.equal(fs.exists(file("s1")), false);
    assert.equal(beginRecord(fs, ROOT, NAME, "s1"), null);
    assert.equal(fs.readText(file("s1")), "");
  });

  it("R4: a start whose id differs from the kept one removes the kept id's record, opens an empty one and keeps the new id", () => {
    const fs = fakeFs({ [kept]: JSON.stringify({ record: "s1" }), [file("s1")]: "/r/a.ts\n" });
    assert.equal(beginRecord(fs, ROOT, NAME, "s2"), null);
    assert.equal(fs.exists(file("s1")), false);
    assert.equal(fs.readText(file("s2")), "");
    assert.equal(keptRecord(fs, ROOT, NAME), "s2");
  });

  it("R5: a start with the kept id whose record file is still there leaves every entry in place", () => {
    const fs = fakeFs({ [kept]: JSON.stringify({ record: "s1" }), [file("s1")]: "/r/a.ts\n/r/b.ts\n" });
    assert.equal(beginRecord(fs, ROOT, NAME, "s1"), null);
    assert.equal(fs.readText(file("s1")), "/r/a.ts\n/r/b.ts\n");
    assert.equal(keptRecord(fs, ROOT, NAME), "s1");
  });

  it("R2: record.json keeps the id, in the file beside the lock", () => {
    const fs = fakeFs();
    beginRecord(fs, ROOT, NAME, "s1");
    assert.equal(recordPath(ROOT, NAME), kept);
    assert.deepEqual(JSON.parse(fs.readText(kept) ?? "null"), { record: "s1" });
  });

  it("R3.3: a record that cannot be written is refused with one line and keeps no id", () => {
    const fs = fakeFs();
    fs.writeText = () => false;
    assert.equal(beginRecord(fs, ROOT, NAME, "s1"), `build.sh: cannot write ${recordFile(ROOT, "s1")}`);
    assert.equal(fs.exists(kept), false);
  });

  it("R2: END closes the record of the kept id", () => {
    const fs = fakeFs({ [kept]: JSON.stringify({ record: "s1" }), [file("s1")]: "/r/a.ts\n", [file("s2")]: "" });
    endRecord(fs, ROOT, NAME);
    assert.equal(fs.exists(file("s1")), false);
    assert.equal(fs.exists(file("s2")), true);
  });

  it("R2: END with no kept id removes no record", () => {
    const fs = fakeFs({ [file("s1")]: "" });
    endRecord(fs, ROOT, NAME);
    assert.equal(fs.exists(file("s1")), true);
  });
});
