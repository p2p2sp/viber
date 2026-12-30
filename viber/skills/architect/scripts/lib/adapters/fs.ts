/*
 * fs.ts - the node:fs adapter of the Fs port: maps each failure of the file
 * system to the port's empty answer (null, false).
 */

import fs from "node:fs";
import { dirname } from "node:path";
import type { Fs } from "../ports.ts";

export const nodeFs: Fs = {
  kind(path) {
    try {
      const stat = fs.statSync(path);
      return stat.isFile() ? "file" : stat.isDirectory() ? "dir" : null;
    } catch {
      return null;
    }
  },
  realPath(path) {
    try {
      // native: also the letter case of the disk, which git's names carry.
      return fs.realpathSync.native(path).replaceAll("\\", "/");
    } catch {
      return null;
    }
  },
  writeText(path, text) {
    try {
      fs.mkdirSync(dirname(path), { recursive: true });
      fs.writeFileSync(path, text);
      return true;
    } catch {
      return false;
    }
  },
};
