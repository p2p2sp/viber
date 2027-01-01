/*
 * fs.ts - the node:fs adapter of the Fs port: a failed read is null, a failed
 * write or move is false.
 */

import fs from "node:fs";
import path from "node:path";
import { dropLock, takeLock } from "../../../../../scripts/lib/dir-lock.ts";
import type { Fs } from "../ports.ts";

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
  list(dir) {
    try {
      return fs.readdirSync(dir);
    } catch {
      return [];
    }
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
  lock: takeLock,
  unlock: dropLock,
};
