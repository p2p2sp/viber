/*
 * final-test-run.ts - the subject of the final test run in the task lists of
 * the Full and the Simple flow, and the goal sentence the Simple flow hands its
 * coder for that run. build-list.ts and simple-list.ts print the subject, so
 * both lists name the step the same way; simple-run.ts prints the goal. No
 * import: the module is constants.
 */

export const FINAL_TEST_RUN = "Final test run";

/** The goal of the Simple flow's test run, after `goal: `: the build or typecheck, then the test files of `changed:`. */
export const TEST_RUN_GOAL = "run the project's build or typecheck once, then the test files present in changed: once, and fix what the change broke";
