/*
 * simple-report.ts - the three lists a final test run's coder writes to its `report:` file (R14): the missing test commands,
 * the integration tests that did not run, the failures not repaired; their merge across the dispatches of a run (R17, R18) and
 * their lines in the outcome (R15). The line forms are those of the Full flow's tester and repair coder.
 */

import { MISSING_COMMANDS } from "../../../../scripts/lib/final-test-run.ts";
import { missingOf, notStartedOf } from "../../../spec-implementor/scripts/lib/build-close.ts";
import { judgedIn, testLines } from "../../../spec-implementor/scripts/lib/build-state.ts";

/** `missing` the kinds of MISSING_COMMANDS, `notStarted` entries `<what> | <reason>`, `judged` entries `<test> | <kind> | <reason>`. */
export interface Lists {
  missing: string[];
  notStarted: string[];
  judged: string[];
}

export const emptyLists = (): Lists => ({ missing: [], notStarted: [], judged: [] });

/** The lists of a report text: its `- Missing | <kind> | ...`, `- Not started | <what> | <reason>` and `JUDGED | <test> | <kind> | <reason>` lines, every other line ignored. */
export function readReport(text: string): Lists {
  const lf = text.replace(/\r\n?/g, "\n");
  return { missing: missingOf(lf), notStarted: notStartedOf(lf), judged: onePerTest(judgedIn(lf)) };
}

/** The entries with the first one of each test (the text before the first ` | `) kept. */
function onePerTest(entries: string[]): string[] {
  const seen = new Set<string>();
  return entries.filter((entry) => {
    const test = entry.split(" | ")[0];
    if (seen.has(test)) return false;
    seen.add(test);
    return true;
  });
}

/** A later report over the earlier lists: its missing commands and integration tests not run replace the earlier ones, its judged failures join them, a test once. */
export const mergeReport = (earlier: Lists, report: Lists): Lists => ({
  missing: report.missing,
  notStarted: report.notStarted,
  judged: onePerTest([...earlier.judged, ...report.judged]),
});

/** The lists after a dispatch: its report text merged in, or as they were when it wrote none. */
export const applyReport = (earlier: Lists, text: string | null): Lists => (text === null ? earlier : mergeReport(earlier, readReport(text)));

/** The `- tests | ...` lines of the lists for the outcome's `## Notes`: those of the Full flow, and one for each missing command. */
export const outcomeLines = (lists: Lists): string[] => [
  ...MISSING_COMMANDS.filter(([kind]) => lists.missing.includes(kind)).map(([, what]) => `- tests | no command in the root CLAUDE.md | ${what}`),
  ...testLines(lists),
];
