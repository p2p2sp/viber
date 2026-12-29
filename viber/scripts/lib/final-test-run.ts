/*
 * final-test-run.ts - the scope of the final test run, one sentence for all three flows:
 * "The final test run runs the builds of the changed packages and the tests the run touched
 * (Full flow: the tasks' `Verify` commands; Simple and Direct flows: the test files of
 * `changed:`); the full suite is left to CI." With the runner of the project's
 * checks installed it also runs all of them, on the whole repository, whatever
 * `build.checks` says. With a lint command in the root `CLAUDE.md` it also runs
 * that command on the files the build changed, runner or not; without one, no lint.
 *
 * The wording of the final test run shared by the task
 * lists of the Full and the Simple flow and by the Simple flow's script: the
 * subject, the goal the Simple flow hands its coder for that run, the END
 * sentences after the run and after the fix of the findings, the commit line's
 * subject and the failed-step line. build-list.ts and simple-list.ts print the
 * subject; simple-run.ts prints the goal, the sentences and the two lines.
 * Also the END sentences of the integration tests that did not start (Full flow)
 * and of the failures not repaired: resultSentences makes them for the Full
 * flow's build-close.ts and for the Simple flow's script, so both print the
 * same words. Constants and pure functions only.
 */

import { RUNNER } from "./checks.ts";

export const FINAL_TEST_RUN = "Final test run";

/** Runs all checks of the project from its root: the same command locally, in a build and in CI. */
export const CHECKS_COMMAND = `node --test ${RUNNER}`;

/** The goal of the Simple and Direct flows' test run, after `goal: `: the build of the changed packages, the touched test files, all checks and the lint of the changed files, then the repair of what the change broke. */
export const TEST_RUN_GOAL = `run the build or typecheck of the packages holding the files of changed:, then the test files present in changed:, then ${CHECKS_COMMAND} when that file exists, then the lint command of the root CLAUDE.md on the existing files of changed: (no lint when it names none), then repair what the change broke`;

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
