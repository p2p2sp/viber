/*
 * simple-report.ts - what a coder writes to its `report:` file: the failures not repaired of a final test run, their merge
 * across the dispatches of a run and their lines in the outcome, the checks any coder reports as outdated, the
 * candidates for the log, and the findings a fix coder left. The line forms are those of the Full flow's coders, whose build-close.ts reads the findings
 * left by the same rule.
 */

import { withOutdated, type Outdated } from "../../../../scripts/lib/checks.ts";
import { judgedTests, reportedIn, withCandidates, type Candidate } from "../../../../scripts/lib/log-candidates.ts";
import { judgedIn, testLines } from "../../../full-implementor/scripts/lib/build-state.ts";
import { repoPath } from "./simple-commit.ts";

/** `judged` entries `<test> | <kind> | <reason>`. */
export interface Lists {
  judged: string[];
}

/** The list of a report text: its `JUDGED | <test> | <kind> | <reason>` lines, every other line ignored. */
export function readReport(text: string): Lists {
  const lf = text.replace(/\r\n?/g, "\n");
  return { judged: onePerTest(judgedIn(lf)) };
}

/** The test of a `judged` entry. */
const testOf = (entry: string): string => entry.split(" | ")[0];

/** The entries with the first one of each test kept. */
function onePerTest(entries: string[]): string[] {
  const seen = new Set<string>();
  return entries.filter((entry) => {
    const test = testOf(entry);
    if (seen.has(test)) return false;
    seen.add(test);
    return true;
  });
}

/** A later report over the earlier list: its judged failures join them, a test once. */
export const mergeReport = (earlier: Lists, report: Lists): Lists => ({ judged: onePerTest([...earlier.judged, ...report.judged]) });

/** The lists after a dispatch: its report text merged in, or as they were when it wrote none. */
export const applyReport = (earlier: Lists, text: string | null): Lists => (text === null ? earlier : mergeReport(earlier, readReport(text)));

/** The outdated checks after a dispatch: those its report text names added, each check once, or as they were when it wrote none. */
export const applyOutdated = (earlier: Outdated[], text: string | null): Outdated[] => (text === null ? earlier : withOutdated(earlier, text));

/** The `- tests | ...` lines of the lists for the outcome's `## Notes`: those of the Full flow. */
export const outcomeLines = (lists: Lists): string[] => testLines(lists);

/** The candidates for the log after a dispatch: the causes, traps and contradicted instructions its report text holds added, and, of a coder that `judges`, the tests it judged old or unstable, a test once whatever its reason, the paths repo-relative. */
export function applyCandidates(root: string, known: Candidate[], text: string | null, judges: boolean): Candidate[] {
  const reported = reportedIn(text ?? "").map((each) => ("path" in each ? { ...each, path: repoPath(root, each.path) ?? each.path } : each));
  const judged = judges ? judgedTests(judgedIn(text ?? "")) : [];
  const textsOf = (all: Candidate[]): string[] => all.flatMap((each) => (each.kind === "test" ? [each.text] : []));
  return withCandidates(known, [...reported, ...judgedTests(onePerTest([...textsOf(known), ...textsOf(judged)]))]);
}

/** The place a finding, a `DISPUTE` or an `UNFIXED` line names: its second field, without backticks. */
const placeOf = (line: string): string => (line.split("|")[1] ?? "").replace(/`/g, "").trim();

/** What a fix coder made of its findings: `fixed` those no line of it names, `notes` its lines as the outcome holds them. */
export interface FixResults {
  fixed: string[];
  unfixed: string[];
  disputed: string[];
  notes: string[];
}

/** The findings sorted by the lines `UNFIXED | <place> | <reason>` (left standing) and `DISPUTE | <place> | <proof>` (proved wrong, one line a finding) of a coder that returned `DONE`. */
export function fixResults(findings: string[], text: string | null): FixResults {
  const lines = (word: string): string[] => (text ?? "").split(/\r?\n/).flatMap((line) => new RegExp(`^\\s*(?:-\\s*)?(${word}\\s*\\|.*\\S)`).exec(line)?.[1] ?? []);
  const [reported, disputes] = [lines("UNFIXED"), lines("DISPUTE")];
  const names = (all: string[], finding: string): boolean => all.some((line) => placeOf(line) === placeOf(finding));
  const at = (all: string[], finding: string): number => all.filter((line) => placeOf(line) === placeOf(finding)).length;
  // Two findings may share a place (`-` above all). Named by both lines, one is taken as unfixed, so none is lost; with
  // fewer DISPUTE lines than findings there, one of them was fixed and no line tells which, so all count as fixed.
  const unfixed = findings.filter((each) => names(reported, each));
  const disputed = findings.filter((each) => !unfixed.includes(each) && names(disputes, each) && at(disputes, each) >= at(findings, each));
  const said = (label: string, all: string[]): string[] => all.map((line) => `- ${label} | ${line.slice(line.indexOf("|") + 1).trim()}`);
  return { fixed: findings.filter((each) => !unfixed.includes(each) && !disputed.includes(each)), unfixed, disputed, notes: [...said("unfixed", reported), ...said("dispute", disputes)] };
}
