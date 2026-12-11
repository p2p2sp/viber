/*
 * agent-usage.ts - where the agent-usage hook appends a SubagentStop payload:
 * the open run of the Full flow (build.sh) whose work/state.json changed last,
 * as <root>/.temp/viber/<name>/agents.jsonl. build.sh reads that file at
 * `end` (spec-implementor's lib/build-usage.ts) and removes the directory.
 */

import fs from "node:fs";
import path from "node:path";
import { configPath, directoriesOf } from "../../../skills/spec-implementor/scripts/lib/build-config.ts";
import { AGENTS_FILE } from "../../../skills/spec-implementor/scripts/lib/build-usage.ts";

/** The nearest directory at or above `dir` holding `.git`; null with none. */
export function rootOf(dir: string): string | null {
  for (let at = dir.replace(/\\/g, "/"); ; ) {
    if (fs.existsSync(`${at}/.git`)) return at;
    const up = path.posix.dirname(at);
    if (up === at) return null;
    at = up;
  }
}

/** The file the payload goes to: null when no run of the Full flow is open under the root. */
export function agentsFileOf(root: string): string | null {
  let config: string | null = null;
  try {
    config = fs.readFileSync(configPath(root), "utf-8");
  } catch {}
  const runs = `${root}/docs/${directoriesOf(config).runs}`;
  let best: { name: string; time: number } | null = null;
  let names: string[] = [];
  try {
    names = fs.readdirSync(runs);
  } catch {
    return null;
  }
  for (const name of names) {
    try {
      const time = fs.statSync(`${runs}/${name}/work/state.json`).mtimeMs;
      if (best === null || time > best.time) best = { name, time };
    } catch {}
  }
  return best === null ? null : `${root}/.temp/viber/${best.name}/${AGENTS_FILE}`;
}
