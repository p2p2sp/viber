/*
 * phase-dir.ts <outcome> - the directory of the next phase of a change, for
 * spec-paths.sh: nextPhaseDir of viber/scripts/lib/phase-dir.ts, whose header
 * is the rule. With `--phase` before <outcome>: what that phase needs of the
 * phases file (currentPhase there), nothing written.
 * With `--new <slug>`: the name of a new change (newChange of spec-years.ts).
 *   argv   : --new <slug>, or [--phase] and the previous phase's outcome.md, absolute or relative to cwd.
 *   stdout : the phase directory, absolute with `/`; with `--phase` the shared
 *            facts, the current phase and the titles behind it, or
 *            `NO PHASE LEFT`; with `--new` `<stamp>_<slug>`.
 *   writes : <change>/phases.md from the `## Phases` section of an outcome of
 *            the old layout, when the file is missing.
 *   stderr : `spec-paths.sh: <refusal>`, with `--phase` too while a run of the
 *            change is still open.
 *   exit   : 0 ok, 1 refused, 2 bad usage.
 */

import fs from "node:fs";
import { resolve } from "node:path";
import { currentPhase, nextPhaseDir, type PhaseFs } from "../../../scripts/lib/phase-dir.ts";
import { newChange } from "../../../scripts/lib/spec-years.ts";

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

/** Prints the answer or the refusal; returns the exit code. */
function run(argv: string[]): number {
  if (argv[0] === "--new" && argv.length === 2) {
    console.log(newChange(argv[1], new Date()));
    return 0;
  }
  const reading = argv[0] === "--phase";
  const args = argv.slice(reading ? 1 : 0);
  if (args.length !== 1 || args[0].trim() === "") {
    console.error("usage: phase-dir.ts --new <slug> | [--phase] <outcome>");
    return 2;
  }
  const outcome = resolve(process.cwd(), args[0]).replaceAll("\\", "/");
  if (reading) {
    const current = currentPhase(outcome, disk);
    if ("message" in current) {
      console.error(`spec-paths.sh: ${current.message}`);
      return 1;
    }
    console.log(current.text?.trimEnd() ?? "NO PHASE LEFT");
    return 0;
  }
  const result = nextPhaseDir(outcome, disk);
  if (result.kind === "refused") {
    console.error(`spec-paths.sh: ${result.message}`);
    return 1;
  }
  if (result.migrate !== null) {
    try {
      fs.writeFileSync(result.phases, result.migrate);
    } catch {
      console.error(`spec-paths.sh: cannot write ${result.phases}`);
      return 1;
    }
  }
  console.log(`${result.change}/${result.dir}`);
  return 0;
}

process.exitCode = run(process.argv.slice(2));
