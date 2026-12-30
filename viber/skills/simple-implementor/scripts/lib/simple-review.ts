/*
 * simple-review.ts - the result file of the code review of a Simple build, of
 * the final review step of a Full one (build-close.ts) and of a Direct build
 * (the direct-implementor skill's direct-run.ts), one shared format:
 * as the review is asked for it, and the findings read from a file in it, with
 * the notes both builds leave of them. Pure: text in, findings out.
 *
 *   - <severity> | <path>:<line> or - | <problem>
 *     further lines of the finding, indented
 */

import type { Problem } from "../../../../scripts/lib/unresolved-phase.ts";
import { under } from "../../../full-implementor/scripts/lib/build-state.ts";

/** The format as the review request spells it out, on one line. */
export const REVIEW_FORMAT =
  "one line for each finding as `- <severity> | <path>:<line> | <problem>`, <severity> one of important, pre_existing or nit, <path> repo-relative, `-` in place of <path>:<line> when no one file holds it, <problem> what is wrong and the fix, any further line of the finding indented under it";

/** The flags after the level: without them the review leaves out the findings of these two severities on newer models. */
export const REVIEW_KINDS = "--include-pre-existing --include-nits";

export interface ReviewFinding {
  /** Only `important` is fixed. */
  severity: "important" | "pre_existing" | "nit";
  /** As the review wrote it: `<path>:<line>`, or `-` for none. */
  file: string;
  /** The problem, the lines indented under it included. */
  problem: string;
}

/** The findings of a result file, null for a missing one; a line off the format is no finding. */
export function reviewFindings(text: string | null): ReviewFinding[] {
  const out: ReviewFinding[] = [];
  let open: ReviewFinding | null = null;
  for (const line of (text ?? "").split(/\r?\n/)) {
    const found = /^- (important|pre_existing|nit) *\| *([^|]*[^|\s]) *\| *(\S.*)$/.exec(line);
    if (found !== null) {
      open = { severity: found[1] as ReviewFinding["severity"], file: found[2], problem: found[3].trimEnd() };
      out.push(open);
    } else if (open !== null && /^\s+\S/.test(line)) open.problem += `\n${line.trimEnd()}`;
    else if (line.trim() !== "") open = null;
  }
  return out;
}

/** The top-level list lines off the format, which `reviewFindings` drops. */
export const malformedLines = (text: string | null): string[] =>
  (text ?? "").split(/\r?\n/).filter((line) => /^(?:[-*]|\d+[.)])\s+\S/.test(line) && reviewFindings(line).length === 0);

/** The findings of these severities as list items, the further lines of each below it. */
export const findingTexts = (found: ReviewFinding[], ...severities: Array<ReviewFinding["severity"]>): string[] =>
  found.filter(({ severity }) => severities.includes(severity)).map(({ severity, file, problem }) => `- ${severity} | ${file} | ${problem}`);

/**
 * The outcome's notes of a review file, whatever becomes of its `important` findings: those never fixed, the numbers
 * the review returned (`<findings> <important>`, null to compare none) when the file holds others, the lines off the format.
 */
export function reviewNotes(text: string | null, told: { count: number; important: number } | null): string[] {
  const found = reviewFindings(text);
  const out: string[] = [];
  for (const kind of ["pre_existing", "nit"] as const) {
    const kept = findingTexts(found, kind);
    if (kept.length > 0) out.push(`- code review | not fixed, ${kind}:`, ...kept.flatMap(under));
  }
  const important = findingTexts(found, "important").length;
  if (told !== null && (told.count !== found.length || told.important !== important))
    out.push(`- code review | returned ${told.count} findings, ${told.important} important; its file holds ${found.length} readable, ${important} important`);
  return [...out, ...malformedLines(text).map((line) => `- code review | malformed | ${line.replace(/^(?:[-*]|\d+[.)])\s+/, "")}`)];
}

/** The findings as problems of the supplementary phase, those of another severity than `Critical`, `important` and `Minor` left out. */
export const findingProblems = (findings: string[]): Problem[] =>
  findings.flatMap((finding) => {
    const [, kind, detail] = /^- (Critical|important|Minor) *\| *([\s\S]*)$/.exec(finding) ?? [];
    return kind === undefined ? [] : [{ kind: kind as Problem["kind"], detail }];
  });
