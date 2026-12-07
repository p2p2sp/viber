/*
 * plan-adr.ts - what the user is shown of the decision records the adr agent
 * staged: one `ADR:` line per new record. The contract lives in the header of
 * ../plan.ts.
 */

import type { Fs } from "./ports.ts";

/** A field the record does not hold. */
const UNKNOWN = "?";

/** The first sentence of a paragraph: up to the first `.`, `!` or `?` followed by a blank or the end. */
function firstSentence(paragraph: string): string {
  return /^.*?[.!?](?=\s|$)/.exec(paragraph)?.[0] ?? paragraph;
}

/** A line that opens a field of the record, no part of the decision paragraph. */
const FIELD = /^(?:Rejected|Consequences):/;

/** The paragraph right after the `Status:` line: its lines up to the next blank or field line, blank lines before it skipped. */
function paragraphAfterStatus(lines: string[]): string {
  const status = lines.findIndex((line) => /^Status:/.test(line));
  if (status < 0) return "";
  const rest = lines.slice(status + 1);
  const start = rest.findIndex((line) => line.trim() !== "");
  if (start < 0 || FIELD.test(rest[start])) return "";
  const end = rest.findIndex((line, index) => index > start && (line.trim() === "" || FIELD.test(line)));
  return rest.slice(start, end < 0 ? undefined : end).map((line) => line.trim()).join(" ");
}

/** The `ADR:` line of one new record: `ADR: <file> | <title> | <decision sentence> | Rejected: <option>`. */
export function adrLine(file: string, text: string): string {
  const lines = text.replaceAll("\r", "").split("\n");
  const title = lines.find((line) => line.startsWith("# "))?.slice(2).trim() || UNKNOWN;
  const decision = firstSentence(paragraphAfterStatus(lines)).trim() || UNKNOWN;
  const rejected = lines.find((line) => line.startsWith("Rejected: "))?.slice("Rejected: ".length).trim() || UNKNOWN;
  return `ADR: ${file} | ${title} | ${decision} | Rejected: ${rejected}`;
}

/** The `ADR:` lines of every `.md` record in the adr directory; none when it is empty or absent. */
export function adrLines(dir: string, fs: Fs): string[] {
  return fs
    .list(dir)
    .filter((name) => name.endsWith(".md"))
    .map((name) => adrLine(name, fs.readText(`${dir}/${name}`) ?? ""));
}
