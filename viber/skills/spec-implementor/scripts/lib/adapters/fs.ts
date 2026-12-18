/*
 * fs.ts - the node:fs adapter of the Fs port: a failed read is null, a failed
 * write or move is false.
 */

import fs from "node:fs";
import path from "node:path";
import type { Fs } from "../ports.ts";

// Between two tries for the lock: short against a call that takes a second, long enough not to spin.
const RETRY_MS = 100;

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    // EPERM: the process lives under another account.
    return (error as NodeJS.ErrnoException).code === "EPERM";
  }
}

// A take older than this was left by a killed waiter: judging a holder takes milliseconds.
const TAKE_STALE_MS = 5000;

/**
 * Removes the lock when its holder is dead, judged by one waiter at a time under `<dir>.take`, the pid read again there:
 * two waiters judging one stale pid would each remove the lock the other had just taken. True when it removed the lock.
 */
function takeOver(dir: string): boolean {
  const take = `${dir}.take`;
  try {
    fs.mkdirSync(take);
  } catch {
    try {
      if (Date.now() - fs.statSync(take).mtimeMs > TAKE_STALE_MS) fs.rmdirSync(take);
    } catch {}
    return false;
  }
  try {
    let holder = 0;
    try {
      holder = Number(fs.readFileSync(`${dir}/pid`, "utf-8"));
    } catch {}
    if (!(holder > 0) || alive(holder)) return false;
    fs.rmSync(dir, { recursive: true, force: true });
    return true;
  } finally {
    try {
      fs.rmdirSync(take);
    } catch {}
  }
}

export const nodeFs: Fs = {
  readText(file) {
    try {
      return fs.readFileSync(file, "utf-8");
    } catch {
      return null;
    }
  },
  writeText(file, text) {
    try {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, text);
      return true;
    } catch {
      return false;
    }
  },
  exists(file) {
    return fs.existsSync(file);
  },
  remove(file) {
    fs.rmSync(file, { recursive: true, force: true });
  },
  removeEmptyDir(dir) {
    // rmdir fails on any entry, an absent path and a file alike: all three are left as they are.
    try {
      fs.rmdirSync(dir);
    } catch {}
  },
  move(from, to) {
    try {
      fs.mkdirSync(path.dirname(to), { recursive: true });
      fs.renameSync(from, to);
      return true;
    } catch {
      return false;
    }
  },
  lock(dir, waitMs) {
    const until = Date.now() + waitMs;
    try {
      fs.mkdirSync(path.dirname(dir), { recursive: true });
    } catch {
      return false;
    }
    for (;;) {
      try {
        fs.mkdirSync(dir);
        fs.writeFileSync(`${dir}/pid`, String(process.pid));
        return true;
      } catch {
        // Held: by a living call, or by one that died before it could leave.
      }
      const holder = Number(nodeFs.readText(`${dir}/pid`) ?? "");
      if (holder > 0 && !alive(holder) && takeOver(dir)) continue;
      if (Date.now() > until) return false;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, RETRY_MS);
    }
  },
  unlock(dir) {
    fs.rmSync(dir, { recursive: true, force: true });
  },
};
