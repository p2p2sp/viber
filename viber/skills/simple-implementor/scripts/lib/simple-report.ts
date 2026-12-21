/*
 * simple-report.ts - the failures not repaired a final test run's coder writes to its `report:` file, their merge across
 * the dispatches of a run and their lines in the outcome. The line form is that of the Full flow's repair coder.
 */

import { judgedIn, testLines } from "../../../spec-implementor/scripts/lib/build-state.ts";

/** `judged` entries `<test> | <kind> | <reason>`. */
export interface Lists {
  judged: string[];
}

export const emptyLists = (): Lists => ({ judged: [] });

/** The list of a report text: its `JUDGED | <test> | <kind> | <reason>` lines, every other line ignored. */
export function readReport(text: string): Lists {
  const lf = text.replace(/\r\n?/g, "\n");
  return { judged: onePerTest(judgedIn(lf)) };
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

/** A later report over the earlier list: its judged failures join them, a test once. */
export const mergeReport = (earlier: Lists, report: Lists): Lists => ({ judged: onePerTest([...earlier.judged, ...report.judged]) });

/** The lists after a dispatch: its report text merged in, or as they were when it wrote none. */
export const applyReport = (earlier: Lists, text: string | null): Lists => (text === null ? earlier : mergeReport(earlier, readReport(text)));

/** The `- tests | ...` lines of the lists for the outcome's `## Notes`: those of the Full flow. */
export const outcomeLines = (lists: Lists): string[] => testLines(lists);
