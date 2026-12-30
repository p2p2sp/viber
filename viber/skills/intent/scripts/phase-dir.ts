/*
 * phase-dir.ts <outcome> - the directory of the next phase of a change, for
 * spec-paths.sh: nextPhaseDir of viber/scripts/lib/phase-dir.ts, whose header
 * is the rule. With `--phase` before <outcome>: what that phase needs of the
 * phases file (currentPhase there), nothing written.
 *   argv   : [--phase] and the previous phase's outcome.md, absolute or relative to cwd.
 *   stdout : the phase directory, absolute with `/`; with `--phase` the shared
 *            facts, the current phase and the titles behind it, or
 *            `NO PHASE LEFT`.
 *   writes : <change>/phases.md from the `## Phases` section of an outcome of
 *            the old layout, when the file is missing.
 *   stderr : `spec-paths.sh: <refusal>`.
 *   exit   : 0 ok, 1 refused, 2 bad usage.
 */

import fs from "node:fs";
import { resolve } from "node:path";
import { currentPhase, nextPhaseDir, type PhaseFs } from "../../../scripts/lib/phase-dir.ts";

const reading = process.argv[2] === "--phase";
const args = process.argv.slice(reading ? 3 : 2);
if (args.length !== 1 || args[0].trim() === "") {
  console.error("usage: phase-dir.ts [--phase] <outcome>");
  process.exit(2);
}
const outcome = resolve(process.cwd(), args[0]).replaceAll("\\", "/");
const disk: PhaseFs = {
  readText: (path) => {
    try {
      return fs.readFileSync(path, "utf-8");
    } catch {
      return null;
    }
  },
  exists: (path) => fs.existsSync(path),
  list: (dir) => {
    try {
      return fs.readdirSync(dir);
    } catch {
      return [];
    }
  },
};
if (reading) {
  const current = currentPhase(outcome, disk);
  if ("message" in current) {
    console.error(`spec-paths.sh: ${current.message}`);
    process.exit(1);
  }
  console.log(current.text?.trimEnd() ?? "NO PHASE LEFT");
  process.exit(0);
}
const result = nextPhaseDir(outcome, disk);
if (result.kind === "refused") {
  console.error(`spec-paths.sh: ${result.message}`);
  process.exit(1);
}
if (result.migrate !== null) {
  try {
    fs.writeFileSync(result.phases, result.migrate);
  } catch {
    console.error(`spec-paths.sh: cannot write ${result.phases}`);
    process.exit(1);
  }
}
console.log(`${result.change}/${result.dir}`);
