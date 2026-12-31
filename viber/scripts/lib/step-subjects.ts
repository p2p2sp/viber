/*
 * step-subjects.ts - the subjects under which the task lists of the Full and
 * the Simple flow show their closing steps, and the names the user stops one
 * by: build-list.ts and simple-list.ts print the subjects, stop.ts tells by
 * them which step is over. Constants only.
 */

export const FINAL_REVIEW = "Final review";
export const FINAL_TEST_RUN = "Final test run";
export const CODE_REVIEW = "Code review";
export const FIX = "Fix review findings";
export const MEMORY = "Update project memory";
export const RULES = "Update project rules";
export const QA = "Write QA scenarios";
export const CHECKS = "Settle outdated checks";
export const EXTENSIONS = "Run extensions";
export const FINALIZE = "Finalize";

/** The subject of each step the user can stop by name; the name is also the prefix of its dispatch ids, `review` for the code review of the Simple flow. */
export const STOPPABLE: Record<string, string> = { tests: FINAL_TEST_RUN, "code-review": CODE_REVIEW, fix: FIX, memory: MEMORY, rules: RULES, qa: QA, checks: CHECKS };
