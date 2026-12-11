/*
 * agent-usage.ts - viber / SubagentStop hook: records every agent that stops
 * while a run of the Full flow is open, so build.sh can name at `end` the
 * agent that used the most tokens. The entry holds no logic:
 * lib/agent-usage.ts finds the file.
 *
 * Contract:
 *   stdin  : the SubagentStop payload; "cwd" names the project.
 *   writes : the payload as one JSON line appended to
 *            <root>/.temp/viber/<run>/agents.jsonl, <run> the open run under
 *            docs/<runs>/ whose work/state.json changed last. Nothing with no
 *            open run.
 *   stdout : nothing.
 *   exit   : 0, always: a broken record must not stop an agent.
 */

import fs from "node:fs";
import path from "node:path";
import { agentsFileOf, rootOf } from "./lib/agent-usage.ts";

try {
  const payload = JSON.parse(fs.readFileSync(0, "utf-8"));
  const root = rootOf(String(payload.cwd ?? process.cwd()));
  const file = root === null ? null : agentsFileOf(root);
  if (file !== null) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.appendFileSync(file, `${JSON.stringify(payload)}\n`);
  }
} catch {}
