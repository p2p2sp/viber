/*
 * final-test-run.ts - the scope of the final test run, one sentence for all three flows:
 * "The final test run runs the builds of the changed packages and the tests the run touched
 * (Full flow: the tasks' `Verify` commands; Simple and Direct flows: the test files of
 * `changed:`); the full suite is left to CI." With the runner of the project's
 * checks installed it also runs all of them, on the whole repository, whatever
 * `build.checks` says. Of the lint, typecheck and analysis commands it also runs
 * those the root `CLAUDE.md` names, runner or not: the lint on the files the build
 * changed, of the analysis only the errors in those files. Where `build.gates` of
 * .claude/viber.yml lists commands, they are the typecheck and analysis runs instead.
 *
 * The wording of the final test run in the Simple flow's script: the goal it
 * hands its coder for that run, the END sentences after the run and after the
 * fix of the findings, the commit line's subject and the failed-step line. Its
 * subject in the task lists stands in step-subjects.ts.
 * Also the END sentences of the integration tests that did not start (Full flow)
 * and of the failures not repaired: resultSentences makes them for the Full
 * flow's build-close.ts and for the Simple flow's script, so both print the
 * same words. Constants and pure functions only.
 */

import { RUNNER } from "./checks.ts";

/** Runs all checks of the project from its root: the same command locally, in a build and in CI. */
export const CHECKS_COMMAND = `node --test ${RUNNER}`;

/** The goal of the Simple and Direct flows' test run, after `goal: `. What it runs stands in the coder's prompts (prompts/simple-coder/final.md, run-checks.md). */
export const TEST_RUN_GOAL = "do the final test run your prompt file sets and repair what the change broke";

/** That goal for a coder that also holds `findings:`. */
export const FIX_RUN_GOAL = `fix every important finding, then ${TEST_RUN_GOAL}`;

/** The END sentence once the step `tests` closed, the same whether or not `changed:` names a test file. */
export const TESTS_DONE = "The final test run is done: the test files the change touched ran and what the change broke was fixed.";

/** The END sentence once the fix of the findings closed. */
export const FIXED_AND_RAN = "The important findings were fixed, and the final test run ran once more.";

/** The same with a finding the coder left standing or proved wrong. */
export const FIXED_IN_PART = "The important findings were fixed, bar those the outcome notes as not fixed, and the final test run ran once more.";

/** The subject of the commit line of the step `tests`: `<subject> committed: <sha>.` or `<subject> not committed.`. */
export const TESTS_COMMIT = "The fixes of the final test run are";

/** The line of the step `tests` that returned no `DONE` twice, for END and the outcome. */
export const TESTS_FAILED = "The final test run did not finish after a second try.";

/**
 * The END sentences of the lists a final test run leaves, in this order, a sentence only for a list that holds an entry:
 * `notStarted` entries `<command> | <reason>`, `judged` entries `<test> | <kind> | <reason>`.
 */
export function resultSentences(lists: { notStarted?: string[]; judged?: string[] }): string[] {
  const out: string[] = [];
  const idle = (lists.notStarted ?? []).map((each) => each.replace(/^(.*?) \| (.*)$/, "$1 ($2)"));
  if (idle.length > 0) out.push(`Integration tests did not run: ${idle.join("; ")}.`);
  const judged = (lists.judged ?? []).map((each) => each.replace(/^(.*?) \| (.*?) \| (.*)$/, "$1 ($2: $3)"));
  if (judged.length > 0) out.push(`Failures not repaired: ${judged.join("; ")}.`);
  return out;
}
