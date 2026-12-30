/*
 * dir-lock.ts - a lock between the calls of one script on one machine: a
 * directory holding the pid of its holder. A lock whose holder died, or died
 * before it wrote its pid, is taken over. Shared by the Fs adapters of the
 * full-planner and the full-implementor.
 */

import fs from "node:fs";
import path from "node:path";

// Between two tries for the lock: short against a call that takes a second, long enough not to spin.
const RETRY_MS = 100;
// A take older than this was left by a killed waiter: judging a holder takes milliseconds.
const TAKE_STALE_MS = 5000;
// A lock with no pid older than this was left by a call killed before it wrote one: the write follows the mkdir at once.
const NO_PID_STALE_MS = 5000;

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    // EPERM: the process lives under another account.
    return (error as NodeJS.ErrnoException).code === "EPERM";
  }
}

/** True for a lock nobody holds: its pid is dead, or it has none and is too old for one still to come. False for no lock. */
function abandoned(dir: string): boolean {
  let holder = 0;
  try {
    holder = Number(fs.readFileSync(`${dir}/pid`, "utf-8"));
  } catch {}
  if (holder > 0) return !alive(holder);
  try {
    return Date.now() - fs.statSync(dir).mtimeMs > NO_PID_STALE_MS;
  } catch {
    return false;
  }
}

/**
 * Removes an abandoned lock, judged by one waiter at a time under `<dir>.take`, the lock read again there: two waiters
 * judging one stale lock would each remove the one the other had just taken. True when it removed the lock.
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
    if (!abandoned(dir)) return false;
    fs.rmSync(dir, { recursive: true, force: true });
    return true;
  } finally {
    try {
      fs.rmdirSync(take);
    } catch {}
  }
}

/** Takes the lock `dir`, waiting up to `waitMs` for its holder; false when it is still held then or cannot be written. */
export function takeLock(dir: string, waitMs: number): boolean {
  const until = Date.now() + waitMs;
  try {
    fs.mkdirSync(path.dirname(dir), { recursive: true });
  } catch {
    return false;
  }
  for (;;) {
    let made = false;
    try {
      fs.mkdirSync(dir);
      made = true;
      fs.writeFileSync(`${dir}/pid`, String(process.pid));
      return true;
    } catch {
      // Its own lock with no pid (a full disk) is not left behind. Else held: by a living call, or by one that died before it could leave.
      if (made) {
        dropLock(dir);
        return false;
      }
    }
    if (abandoned(dir) && takeOver(dir)) continue;
    if (Date.now() > until) return false;
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, RETRY_MS);
  }
}

export function dropLock(dir: string): void {
  fs.rmSync(dir, { recursive: true, force: true });
}
