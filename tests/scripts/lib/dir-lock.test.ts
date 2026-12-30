import assert from "node:assert/strict";
import fs from "node:fs";
import { afterEach, beforeEach, describe, it } from "node:test";
import { dropLock, takeLock } from "../../../viber/scripts/lib/dir-lock.ts";
import { removeDir, tempDir } from "../../temp-repo.ts";

describe("the lock of a run", () => {
  let dir = "";
  let lock = "";
  beforeEach(() => {
    dir = tempDir();
    lock = `${dir}/run/lock`;
  });
  afterEach(() => removeDir(dir));

  /** A lock directory as old as `ms`, holding `pid` when one is given. */
  function left(ms: number, pid?: number): void {
    fs.mkdirSync(lock, { recursive: true });
    if (pid !== undefined) fs.writeFileSync(`${lock}/pid`, String(pid));
    const at = new Date(Date.now() - ms);
    fs.utimesSync(lock, at, at);
  }

  it("is refused while a living call holds it, and free once dropped", () => {
    assert.equal(takeLock(lock, 0), true);
    assert.equal(takeLock(lock, 0), false);
    dropLock(lock);
    assert.equal(takeLock(lock, 0), true);
  });

  it("is taken over from a dead holder", () => {
    left(0, 2 ** 30);
    assert.equal(takeLock(lock, 0), true);
    assert.equal(fs.readFileSync(`${lock}/pid`, "utf-8"), String(process.pid));
  });

  it("with no pid is taken over once too old for one to come, not before", () => {
    left(0);
    assert.equal(takeLock(lock, 0), false);
    left(60_000);
    assert.equal(takeLock(lock, 0), true);
  });

  it("is taken over although a killed waiter left its take behind, once that take is stale", () => {
    left(0, 2 ** 30);
    fs.mkdirSync(`${lock}.take`);
    assert.equal(takeLock(lock, 0), false);
    assert.equal(fs.existsSync(`${lock}.take`), true);
    const old = new Date(Date.now() - 60_000);
    fs.utimesSync(`${lock}.take`, old, old);
    assert.equal(takeLock(lock, 2000), true);
    assert.equal(fs.existsSync(`${lock}.take`), false);
  });
});
