/*
 * final-test-run.ts - the scope of the final test run, one sentence for all three flows:
 * "The final test run runs the builds of the changed packages, all unit and component
 * tests and the integration tests of each changed module; the end-to-end tests and
 * the integration tests of unchanged modules are left to CI."
 *
 * The wording of the final test run shared by the task
 * lists of the Full and the Simple flow and by the Simple flow's script: the
 * subject, the goal the Simple flow hands its coder for that run, the END
 * sentences after the run and after the fix of the findings, the commit line's
 * subject and the failed-step line. build-list.ts and simple-list.ts print the
 * subject; simple-run.ts prints the goal, the sentences and the two lines.
 * Also the three END sentences of the lists a final test run leaves (the test
 * commands the root CLAUDE.md lacks, the integration tests that did not run,
 * the failures not repaired): resultSentences makes them for the Full flow's
 * build-close.ts and for the Simple flow's script (R14, R15), so both print the
 * same words. No import: the module is constants and pure functions.
 */

export const FINAL_TEST_RUN = "Final test run";

/** The goal of the Simple and Direct flows' test run, after `goal: `: the whole test list, then the repair of what the change broke. */
export const TEST_RUN_GOAL = "run the whole test list: the build or typecheck of the packages holding the files of changed:, all unit and component tests, the integration tests of each changed module and the changed test files the rest does not cover, then repair what the change broke";

/** The END sentence once the step `tests` closed. */
export const TESTS_DONE = "The final test run is done: the whole test list ran and what the change broke was fixed.";

/** The END sentence once the fix of the findings closed. */
export const FIXED_AND_RAN = "The findings were fixed, except the nit ones, and the whole test list ran again.";

/** The subject of the commit line of the step `tests`: `<subject> committed: <sha>.` or `<subject> not committed.`. */
export const TESTS_COMMIT = "The fixes of the final test run are";

/** The failed-step line of the step `tests` that returned no `DONE` twice. */
export const TESTS_FAILED = "The final test run did not finish after a second try.";

/** The test commands a final test run may find missing: the kind of a `- Missing | <kind> |` line and what END calls it. */
export const MISSING_COMMANDS: Array<[string, string]> = [
  ["unit", "all unit and component tests"],
  ["integration", "one package's integration tests"],
];

/**
 * The three END sentences of the lists a final test run leaves, in this order, a sentence only for a list that holds an entry:
 * `missing` the kinds of MISSING_COMMANDS, `notStarted` entries `<what> | <reason>`, `judged` entries `<test> | <kind> | <reason>`.
 */
export function resultSentences(lists: { missing?: string[]; notStarted?: string[]; judged?: string[] }): string[] {
  const out: string[] = [];
  const lacks = MISSING_COMMANDS.filter(([kind]) => (lists.missing ?? []).includes(kind)).map(([, what]) => what);
  if (lacks.length > 0) out.push(`The root CLAUDE.md names no command for ${lacks.join(" and ")}.`);
  const idle = (lists.notStarted ?? []).map((each) => each.replace(/^(.*?) \| (.*)$/, "$1 ($2)"));
  if (idle.length > 0) out.push(`Integration tests did not run: ${idle.join("; ")}.`);
  const judged = (lists.judged ?? []).map((each) => each.replace(/^(.*?) \| (.*?) \| (.*)$/, "$1 ($2: $3)"));
  if (judged.length > 0) out.push(`Failures not repaired: ${judged.join("; ")}.`);
  return out;
}
