/*
 * The session record of a Full flow run at its seam: what `start` opens and what the record file of the kept id
 * becomes. Titles name the rule each test pins.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { beginRecord, endRecord, keptRecord, markRecord, readRecord, recordedSince, recordPath } from "../../../../../viber/skills/spec-implementor/scripts/lib/build-record.ts";
import { recordFile } from "../../../../../viber/scripts/lib/session-record.ts";
import { fakeFs, NAME, OWNED, ROOT } from "../../../../fake-ports.ts";

const kept = `${ROOT}/.temp/viber/${NAME}/record.json`;
const file = (id: string): string => `${ROOT}/.temp/viber/records/${id}`;

describe("build-record", () => {
  it("R6.2: a start that finds no kept id opens an empty record for its id", () => {
    const fs = fakeFs({ [file("s1")]: "/r/old.ts\n" });
    assert.equal(beginRecord(fs, ROOT, NAME, "s1"), null);
    // Changed on purpose: an opened record names its run on the first line, which is no entry.
    assert.equal(fs.readText(file("s1")), OWNED);
    assert.deepEqual(readRecord(fs, ROOT, NAME), { record: "s1", recorded: [] });
    assert.equal(keptRecord(fs, ROOT, NAME), "s1");
  });

  it("R6.1: a start with the kept id whose record file is gone opens an empty record for it", () => {
    const fs = fakeFs({ [kept]: JSON.stringify({ record: "s1" }) });
    assert.equal(fs.exists(file("s1")), false);
    assert.equal(beginRecord(fs, ROOT, NAME, "s1"), null);
    // Changed on purpose: the owner line.
    assert.equal(fs.readText(file("s1")), OWNED);
  });

  it("R4: a start whose id differs from the kept one removes the kept id's record, opens an empty one and keeps the new id", () => {
    const fs = fakeFs({ [kept]: JSON.stringify({ record: "s1" }), [file("s1")]: `${OWNED}/r/a.ts\n` });
    assert.equal(beginRecord(fs, ROOT, NAME, "s2"), null);
    assert.equal(fs.exists(file("s1")), false);
    // Changed on purpose: the owner line.
    assert.equal(fs.readText(file("s2")), OWNED);
    assert.equal(keptRecord(fs, ROOT, NAME), "s2");
  });

  it("a start whose id differs from the kept one leaves the kept id's record when another run opened it since", () => {
    for (const taken of ["/r/b.ts\n", "# run: other\n/r/b.ts\n"]) {
      const fs = fakeFs({ [kept]: JSON.stringify({ record: "s1" }), [file("s1")]: taken });
      assert.equal(beginRecord(fs, ROOT, NAME, "s2"), null);
      assert.equal(fs.readText(file("s1")), taken);
      assert.equal(fs.readText(file("s2")), OWNED);
    }
  });

  it("a start with the kept id whose record another run opened since begins it anew: that run's entries are not this one's", () => {
    for (const taken of ["", "/r/b.ts\n", "# run: other\n/r/b.ts\n"]) {
      const fs = fakeFs({ [kept]: JSON.stringify({ record: "s1" }), [file("s1")]: taken });
      assert.equal(beginRecord(fs, ROOT, NAME, "s1"), null);
      assert.equal(fs.readText(file("s1")), OWNED);
    }
  });

  it("R5: a start with the kept id whose record file is still there leaves every entry in place", () => {
    const fs = fakeFs({ [kept]: JSON.stringify({ record: "s1" }), [file("s1")]: `${OWNED}/r/a.ts\n/r/b.ts\n` });
    assert.equal(beginRecord(fs, ROOT, NAME, "s1"), null);
    assert.equal(fs.readText(file("s1")), `${OWNED}/r/a.ts\n/r/b.ts\n`);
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
    const fs = fakeFs({ [kept]: JSON.stringify({ record: "s1" }), [file("s1")]: `${OWNED}/r/a.ts\n`, [file("s2")]: "" });
    endRecord(fs, ROOT, NAME);
    assert.equal(fs.exists(file("s1")), false);
    assert.equal(fs.exists(file("s2")), true);
  });

  it("END leaves the record of the kept id that another run opened since", () => {
    const fs = fakeFs({ [kept]: JSON.stringify({ record: "s1" }), [file("s1")]: "/r/a.ts\n" });
    endRecord(fs, ROOT, NAME);
    assert.equal(fs.exists(file("s1")), true);
  });

  it("R2: END with no kept id removes no record", () => {
    const fs = fakeFs({ [file("s1")]: "" });
    endRecord(fs, ROOT, NAME);
    assert.equal(fs.exists(file("s1")), true);
  });
});

describe("readRecord", () => {
  it("DoD.1: the kept id with a record file gives the id and the repo-relative paths the record holds", () => {
    const fs = fakeFs({ [kept]: JSON.stringify({ record: "s1" }), [file("s1")]: `${OWNED}/r/src/a.ts\n/r/src/b.ts\n/elsewhere/c.ts\n/r/src/a.ts\n` });
    assert.deepEqual(readRecord(fs, ROOT, NAME), { record: "s1", recorded: ["src/a.ts", "src/b.ts"] });
  });

  it("a record of the kept id that another run opened since reads as none, and is neither marked nor read since a mark", () => {
    for (const taken of ["/r/src/a.ts\n", "# run: other\n/r/src/a.ts\n"]) {
      const fs = fakeFs({ [kept]: JSON.stringify({ record: "s1", marks: { writers: 0 } }), [file("s1")]: taken });
      assert.deepEqual(readRecord(fs, ROOT, NAME), { record: null, recorded: [] });
      assert.deepEqual(recordedSince(fs, ROOT, NAME, "writers"), []);
      markRecord(fs, ROOT, NAME, "final-fix");
      assert.deepEqual(JSON.parse(fs.readText(kept) ?? "null"), { record: "s1", marks: { writers: 0 } });
    }
  });

  it("R7: a kept id whose record file is gone reads an empty record", () => {
    const fs = fakeFs({ [kept]: JSON.stringify({ record: "s1" }) });
    assert.deepEqual(readRecord(fs, ROOT, NAME), { record: null, recorded: [] });
  });

  it("R7: no record.json reads an empty record", () => {
    const fs = fakeFs({ [file("s1")]: "/r/src/a.ts\n" });
    assert.deepEqual(readRecord(fs, ROOT, NAME), { record: null, recorded: [] });
  });

  it("R7: a record.json that does not parse reads an empty record", () => {
    const fs = fakeFs({ [kept]: "{ not json", [file("s1")]: "/r/src/a.ts\n" });
    assert.deepEqual(readRecord(fs, ROOT, NAME), { record: null, recorded: [] });
  });
});

describe("marks of the record", () => {
  it("D8: a mark keeps the record length of that moment under its key in record.json, the id still read", () => {
    const fs = fakeFs({ [kept]: JSON.stringify({ record: "s1" }), [file("s1")]: `${OWNED}/r/a.ts\n/r/b.ts\n` });
    markRecord(fs, ROOT, NAME, "final-fix");
    assert.deepEqual(JSON.parse(fs.readText(kept) ?? "null"), { record: "s1", marks: { "final-fix": 2 } });
    assert.equal(keptRecord(fs, ROOT, NAME), "s1");
  });

  it("D8: recordedSince gives only the paths of the entries appended after the mark", () => {
    const fs = fakeFs({ [kept]: JSON.stringify({ record: "s1" }), [file("s1")]: `${OWNED}/r/a.ts\n/r/b.ts\n` });
    markRecord(fs, ROOT, NAME, "final-fix");
    fs.writeText(file("s1"), `${OWNED}/r/a.ts\n/r/b.ts\n/r/c.ts\n/r/a.ts\n`);
    assert.deepEqual(recordedSince(fs, ROOT, NAME, "final-fix"), ["c.ts", "a.ts"]);
  });

  it("D8: a second mark of the same key replaces the first and keeps the other keys", () => {
    const fs = fakeFs({ [kept]: JSON.stringify({ record: "s1" }), [file("s1")]: `${OWNED}/r/a.ts\n` });
    markRecord(fs, ROOT, NAME, "test-fix");
    markRecord(fs, ROOT, NAME, "final-fix");
    fs.writeText(file("s1"), `${OWNED}/r/a.ts\n/r/b.ts\n`);
    markRecord(fs, ROOT, NAME, "test-fix");
    assert.deepEqual(JSON.parse(fs.readText(kept) ?? "null").marks, { "test-fix": 2, "final-fix": 1 });
  });

  it("R7: with no readable record.json a mark writes nothing and nothing is recorded since it", () => {
    const fs = fakeFs({ [file("s1")]: "/r/a.ts\n" });
    markRecord(fs, ROOT, NAME, "final-fix");
    assert.equal(fs.exists(kept), false);
    assert.deepEqual(recordedSince(fs, ROOT, NAME, "final-fix"), []);
  });

  it("D8: a key never marked records nothing since, never the whole record", () => {
    const fs = fakeFs({ [kept]: JSON.stringify({ record: "s1" }), [file("s1")]: "/r/a.ts\n" });
    assert.deepEqual(recordedSince(fs, ROOT, NAME, "final-fix"), []);
  });
});
