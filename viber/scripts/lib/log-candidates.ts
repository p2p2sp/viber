/*
 * log-candidates.ts - what a build may write to its log: the findings of its
 * reviews with their state, the tests judged old or unstable, and the causes,
 * traps and contradicted instructions its coders report. Pure: text in,
 * candidates out; each flow keeps them in its state.
 */

export type FindingState = "open" | "fixed" | "refuted";

interface FindingCandidate {
  /** `critical`: rated `Critical` or `important`. */
  kind: "critical" | "minor" | "pre-existing" | "nit";
  /** The review it is of, whatever its round. */
  review: string;
  /** The finding as reported, the lines indented under it included. */
  text: string;
  /** `refuted`: its coder disputed it and no review repeated it. */
  state: FindingState;
}

/** `path`: the file concerned, `-` for none. */
export type Candidate = FindingCandidate | { kind: "test" | "cause" | "trap"; path: string; text: string } | { kind: "instruction"; path: string; quote: string; actual: string };

const KINDS = new Map<string, FindingCandidate["kind"]>([["Critical", "critical"], ["important", "critical"], ["Minor", "minor"], ["pre_existing", "pre-existing"], ["Nit", "nit"], ["nit", "nit"]]);

const firstLine = (text: string): string => text.split("\n")[0];

export const isFinding = (candidate: Candidate): candidate is FindingCandidate => "state" in candidate;

/** What tells a candidate from another: of a finding its review and first line, as a later round may quote the code anew. */
const keyOf = (candidate: Candidate): string => JSON.stringify(isFinding(candidate) ? [candidate.review, firstLine(candidate.text)] : candidate);

/** `known` with `more` added, each once: a finding reported again takes the place of the earlier one, its state included. */
export const withCandidates = (known: Candidate[], more: Candidate[]): Candidate[] => [...new Map([...known, ...more].map((each) => [keyOf(each), each])).values()];

/** The findings `- <severity> | ...` of one review as candidates; a text of no known severity is none. */
export const findingCandidates = (review: string, texts: string[], state: FindingState = "open"): Candidate[] =>
  texts.flatMap((text) => {
    const kind = KINDS.get(/^- (\w+)/.exec(text)?.[1] ?? "");
    return kind === undefined ? [] : [{ kind, review, text, state }];
  });

/** `known` with the open findings of `texts`, of whatever review, in this state: a repair is handed those of several reviews. */
export function settledAs(known: Candidate[], texts: string[], state: FindingState): Candidate[] {
  const settled = new Set(texts.map(firstLine));
  return known.map((each) => (isFinding(each) && each.state === "open" && settled.has(firstLine(each.text)) ? { ...each, state } : each));
}

/** A path as a coder wrote it, without backticks, with `/`. */
const pathIn = (raw: string): string => raw.replaceAll("`", "").trim().replaceAll("\\", "/").replace(/^\.\//, "");

/** The lines `CAUSE | <path or -> | <cause>`, `TRAP | <path or -> | <trap>` and `INSTRUCTION | <path> | <quote> | <actual state>` of a coder's text; a `|` inside an instruction's quote belongs to it. */
export const reportedIn = (text: string): Candidate[] =>
  text.split(/\r\n?|\n/).flatMap((line): Candidate[] => {
    const [, label, rest] = /^\s*(?:[-*]\s*)?(CAUSE|TRAP|INSTRUCTION)\s*\|(.*)$/.exec(line) ?? [];
    if (label === undefined) return [];
    const [first, ...fields] = rest.split("|");
    const path = pathIn(first);
    if (label !== "INSTRUCTION") {
      const said = fields.join("|").trim();
      return path === "" || said === "" ? [] : [{ kind: label === "CAUSE" ? "cause" : "trap", path, text: said }];
    }
    const actual = (fields.pop() ?? "").trim();
    const quote = fields.join("|").trim();
    return path === "" || path === "-" || quote === "" || actual === "" ? [] : [{ kind: "instruction", path, quote, actual }];
  });

/** The entries `<test> | <kind> | <reason>` of the tests judged old or unstable; a parallel one failed by another session's work, which says nothing of the test. */
export const judgedTests = (judged: string[]): Candidate[] => judged.filter((entry) => /^.*? \| (?:old|unstable) \| /.test(entry)).map((entry) => ({ kind: "test", path: "-", text: entry }));
