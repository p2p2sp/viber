/*
 * plan-adr.ts - what the user is shown of the decision records the adr agent
 * staged: one `ADR:` line per new record, and under it one `  also:` line per
 * rewritten old record that names it; and the removal of a dropped group. The contract lives in the header of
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

/** The kind of change of a rewrite. */
type Kind = "superseded" | "deprecated" | "addendum";

/** A record name after `docs/adr/` in a line. */
const NAMED = /docs\/adr\/([^\s)]+\.md)/g;

/** The records a rewrite names in its `Status:` line or an `Addendum` paragraph, each with the kind of change that line states; none for a new record. */
function namedBy(text: string): Map<string, Kind> {
  const named = new Map<string, Kind>();
  for (const line of text.replaceAll("\r", "").split("\n")) {
    let kind: Kind | null = null;
    if (/^Status:\s*superseded by /.test(line)) kind = "superseded";
    else if (/^Addendum \(/.test(line)) kind = / - superseded by docs\/adr\//.test(line) ? "superseded" : / - deprecated\b/.test(line) ? "deprecated" : "addendum";
    if (kind === null) continue;
    for (const match of line.matchAll(NAMED)) if (!named.has(match[1])) named.set(match[1], kind);
  }
  return named;
}

/** A heading or field line: never the deprecation sentence. */
const NOT_SENTENCE = /^(?:#|Status:|Rejected:|Consequences:|Addendum \()/;

/** The kind and sentence of a rewrite (a deprecated record, an addendum, a record superseded by an unstaged one), or null for a new record. */
function changeOf(text: string): { kind: Kind; sentence: string } | null {
  const lines = text.replaceAll("\r", "").split("\n");
  const status = lines.find((line) => /^Status:\s*(?:superseded by |deprecated\b)/.test(line));
  if (status !== undefined) {
    const own = status.replace(/^Status:\s*/, "").replace(/\s*\([^)]*\)\s*/, " ").trim();
    if (own.startsWith("superseded")) return { kind: "superseded", sentence: own };
    const last = [...lines].reverse().find((line) => line.trim() !== "" && !NOT_SENTENCE.test(line))?.trim();
    return { kind: "deprecated", sentence: own.replace(/^deprecated\s*/, "") || last || UNKNOWN };
  }
  const addendum = lines.find((line) => /^Addendum \(/.test(line));
  if (addendum === undefined) return null;
  const kind: Kind = / - superseded by docs\/adr\//.test(addendum) ? "superseded" : / - deprecated\b/.test(addendum) ? "deprecated" : "addendum";
  return { kind, sentence: addendum.replace(/^Addendum \([^)]*\):?\s*/, "").trim() || UNKNOWN };
}

/** The staged records of the adr directory, which of them are rewrites joined to a new record, and each new record's joined rewrites in file order. */
function groups(dir: string, fs: Fs): { records: { name: string; text: string }[]; rewrites: Set<string>; joined: Map<string, string[]>; kinds: Map<string, string[]> } {
  const records = fs
    .list(dir)
    .filter((name) => name.endsWith(".md"))
    .map((name) => ({ name, text: fs.readText(`${dir}/${name}`) ?? "" }));
  const staged = new Set(records.map((record) => record.name));
  const joined = new Map<string, string[]>();
  const kinds = new Map<string, string[]>();
  const rewrites = new Set<string>();
  for (const { name, text } of records) {
    for (const [target, kind] of namedBy(text)) {
      if (target === name || !staged.has(target)) continue;
      rewrites.add(name);
      joined.set(target, [...(joined.get(target) ?? []), name]);
      kinds.set(target, [...(kinds.get(target) ?? []), `  also: ${name} | ${kind}`]);
    }
  }
  return { records, rewrites, joined, kinds };
}

/**
 * The lines of every `.md` record in the adr directory; none when it is empty or absent. A rewrite naming a staged
 * record is no line of its own: it is an `  also: <old file> | <kind>` line under the `ADR:` line of that record. A
 * rewrite naming no staged record is one `CHANGE: <file> | <kind> | <sentence>` line.
 */
export function adrLines(dir: string, fs: Fs): string[] {
  const { records, rewrites, kinds } = groups(dir, fs);
  return records.flatMap(({ name, text }) => {
    if (rewrites.has(name)) return [];
    const change = changeOf(text);
    if (change !== null) return [`CHANGE: ${name} | ${change.kind} | ${change.sentence}`];
    return [adrLine(name, text), ...(kinds.get(name) ?? [])];
  });
}

/**
 * Removes each named file of the adr directory with the rewrites joined to it, and returns the lines: `DROPPED: <file>`
 * once per file removed, `MISSING: <file>` for a name that is not staged. A named rewrite joined to another record
 * removes only itself.
 */
export function dropRecords(dir: string, names: string[], fs: Fs): string[] {
  const { records, joined } = groups(dir, fs);
  const staged = new Set(records.map((record) => record.name));
  const lines: string[] = [];
  const removed = new Set<string>();
  for (const raw of names) {
    const name = raw.replaceAll("\\", "/").split("/").pop() ?? raw;
    if (!staged.has(name)) {
      lines.push(`MISSING: ${name}`);
      continue;
    }
    for (const file of [name, ...(joined.get(name) ?? [])]) {
      if (removed.has(file)) continue;
      removed.add(file);
      fs.remove(`${dir}/${file}`);
      lines.push(`DROPPED: ${file}`);
    }
  }
  return lines;
}
