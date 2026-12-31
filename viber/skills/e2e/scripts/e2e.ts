/*
 * e2e.ts - whether the host project runs verification tests of the kind `e2e`,
 * and how many writers may write them at once.
 *
 * Contract:
 *   argv   : none.
 *   cwd    : any directory inside the host project: <root> is the repository
 *            root, the cwd outside a repository.
 *   reads  : <root>/.claude/viber.yml (`build.verification`,
 *            `build.parallel`) and whether
 *            <root>/.claude/verification/run.test.mts exists.
 *   writes : nothing.
 *   stdout : one of:
 *              READY=yes, then PARALLEL=<n>, `build.parallel`, 3 without it
 *              STOP=<word>[, <word>]  each condition that fails:
 *                no-kind  `build.verification` does not list `e2e`
 *                no-job   the runner of the nightly job is not installed
 *   exit   : 0.
 */

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { configPath, parallelOf, VERIFICATION_RUNNER, verificationKinds } from "../../full-implementor/scripts/lib/build-config.ts";

function root(): string {
  try {
    return execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf-8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return process.cwd();
  }
}

const base = root().replaceAll("\\", "/");
const config = configPath(base);
const yaml = existsSync(config) ? readFileSync(config, "utf-8") : null;
const missing = [
  ...(verificationKinds(yaml).includes("e2e") ? [] : ["no-kind"]),
  ...(existsSync(`${base}/${VERIFICATION_RUNNER}`) ? [] : ["no-job"]),
];
console.log(missing.length === 0 ? `READY=yes\nPARALLEL=${parallelOf(yaml)}` : `STOP=${missing.join(", ")}`);
