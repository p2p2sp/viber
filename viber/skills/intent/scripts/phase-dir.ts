/*
 * phase-dir.ts <outcome> - the directory of the next phase of a change, for
 * spec-paths.sh: nextPhaseDir of viber/scripts/lib/phase-dir.ts, whose header
 * is the rule.
 *   argv   : the previous phase's outcome.md, absolute or relative to cwd.
 *   stdout : two lines: the phase directory, absolute with `/`; the temp key
 *            `<change name>-<P dir>`.
 *   writes : <change>/phases.md from the `## Phases` section of an outcome of
 *            the old layout, when the file is missing.
 *   stderr : `spec-paths.sh: <refusal>`.
 *   exit   : 0 ok, 1 refused, 2 bad usage.
 */

import fs from "node:fs";
import { resolve } from "node:path";
import { nextPhaseDir } from "../../../scripts/lib/phase-dir.ts";

const args = process.argv.slice(2);
if (args.length !== 1 || args[0].trim() === "") {
  console.error("usage: phase-dir.ts <outcome>");
  process.exit(2);
}
const outcome = resolve(process.cwd(), args[0]).replaceAll("\\", "/");
const result = nextPhaseDir(outcome, {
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
});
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
console.log(`${result.change}/${result.dir}\n${result.key}`);
