/*
 * fs.ts - the node:fs adapter of the Fs port: a failed read is the port's
 * empty answer (null).
 */

import fs from "node:fs";
import type { Fs } from "../ports.ts";

export const nodeFs: Fs = {
  readText(path) {
    try {
      return fs.readFileSync(path, "utf-8");
    } catch {
      return null;
    }
  },
};
