/*
 * final-test-run.ts - the wording of the final test run shared by the task
 * lists of the Full and the Simple flow and by the Simple flow's script: the
 * subject, the goal the Simple flow hands its coder for that run, the END
 * sentences after the run and after the fix of the findings, the commit line's
 * subject and the failed-step line. build-list.ts and simple-list.ts print the
 * subject; simple-run.ts prints the goal, the sentences and the two lines. No
 * import: the module is constants.
 */

export const FINAL_TEST_RUN = "Final test run";

/** The goal of the Simple flow's test run, after `goal: `: the build or typecheck of the changed packages, then the test files of `changed:`. */
export const TEST_RUN_GOAL = "run the build or typecheck of the packages holding the files of changed: once, then the test files present in changed: once, and fix what the change broke";

/** The END sentence once the step `tests` closed, the same whether or not `changed:` names a test file. */
export const TESTS_DONE = "The final test run is done: the test files the change touched ran once and what the change broke was fixed.";

/** The END sentence once the fix of the findings closed. */
export const FIXED_AND_RAN = "The findings were fixed, except the nit ones, and the final test run ran once more.";

/** The subject of the commit line of the step `tests`: `<subject> committed: <sha>.` or `<subject> not committed.`. */
export const TESTS_COMMIT = "The fixes of the final test run are";

/** The failed-step line of the step `tests` that returned no `DONE` twice. */
export const TESTS_FAILED = "The final test run did not finish after a second try.";
