/*
 * simple-review.ts - the result file of the code review of a Simple build, of
 * the final review step of a Full one (build-close.ts) and of a Direct build
 * (the implementor skill's direct-run.ts), one shared format:
 * as the review is asked for it, and the findings read from a file in it.
 * Pure: text in, findings out.
 *
 *   - <severity> | <path>:<line> or - | <problem>
 *     further lines of the finding, indented
 */

/** The format as the review request spells it out, on one line. */
export const REVIEW_FORMAT =
  "one line for each finding as `- <severity> | <path>:<line> | <problem>`, <severity> one of important, pre_existing or nit, <path> repo-relative, `-` in place of <path>:<line> when no one file holds it, <problem> what is wrong and the fix, any further line of the finding indented under it";

/** The flags after the level: without them the review leaves out the findings of these two severities on newer models. */
export const REVIEW_KINDS = "--include-pre-existing --include-nits";

export interface ReviewFinding {
  /** `nit`: not fixed. */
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
