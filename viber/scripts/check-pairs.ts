/*
 * check-pairs.ts - verifies checks of the host project against their rule
 * files, for a coder ordered to add, change or remove a check. The entry holds
 * no logic: `mismatches` of lib/checks.ts decides.
 *
 * Contract:
 *   argv   : <check id>...
 *   cwd    : the root of the host project's repository.
 *   stdout : one line per mismatch, `check <id> fails: <what>`; `OK` with none.
 *   exit   : 0 every pair matches; 1 a mismatch; 2 no id given.
 */

import { mismatches } from "./lib/checks.ts";

const ids = process.argv.slice(2);
if (ids.length === 0) {
  process.stderr.write("usage: check-pairs.sh <check id>...\n");
  process.exitCode = 2;
} else {
  const wrong = mismatches(process.cwd(), ids);
  process.stdout.write(`${wrong.length === 0 ? "OK" : wrong.join("\n")}\n`);
  process.exitCode = wrong.length === 0 ? 0 : 1;
}
