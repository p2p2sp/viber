/*
 * findings-register.ts - the register of recurring problems of the host
 * project, .claude/checks/findings.md, committed there: one line per class of
 * statically checkable problem the reviews of a build found, `- <class> |
 * <file> | <date> | <build>`. Only a build script writes it, from the classes
 * the check-writer names for the findings the build kept. Pure: text in, text
 * out.
 */

import { CHECKS_DIR } from "./checks.ts";
import { relativeTo } from "./session-record.ts";

/** Repo-relative. */
export const REGISTER = `${CHECKS_DIR}/findings.md`;

// Beyond it the oldest line drops out: that problem coming back later is a first occurrence.
const MAX_LINES = 50;

const HEAD = "# Recurring problems\n\nWritten by viber builds: class | file | date | build.\n\n";

/** A finding of a review kept for the close of the build. */
export interface Finding {
  /** The review it is of, whatever its round: `T<n>` or `final`. */
  review: string;
  /** The finding as reported, the lines indented under it included. */
  text: string;
}

/** `known` with the findings of one round of `review` added; one an earlier round of it reported, its first line the same, is not added again. */
export function withFindings(known: Finding[], review: string, texts: string[]): Finding[] {
  const all = [...known];
  const first = (text: string): string => text.split("\n")[0];
  for (const text of texts) if (!all.some((each) => each.review === review && first(each.text) === first(text))) all.push({ review, text });
  return all;
}

/** A class of problem and the file it was found in. */
export interface ProblemClass {
  name: string;
  file: string;
}

const unquoted = (text: string): string => text.trim().replace(/^[`'"]+|[`'"]+$/g, "");

/** The `class: <class> | <file>` lines of the check-writer's note, the file repo-relative, each class once: its first line stands. */
export function classesIn(note: string, root: string): ProblemClass[] {
  const out: ProblemClass[] = [];
  for (const line of note.split(/\r?\n/)) {
    const found = /^\s*(?:[-*]\s+)?class:([^|]*)\|([^|]*)$/.exec(line);
    if (found === null) continue;
    const name = unquoted(found[1]);
    const path = unquoted(found[2]).replaceAll("\\", "/").replace(/^\.\//, "").replace(/:\d+$/, "");
    const file = relativeTo(root, path) ?? path;
    if (name !== "" && file !== "" && !out.some((each) => each.name === name)) out.push({ name, file });
  }
  return out;
}

interface Entry extends ProblemClass {
  date: string;
  build: string;
}

function entryOf(line: string): Entry | null {
  const found = /^- ([^|]+) \| ([^|]+) \| (\d{4}-\d{2}-\d{2}) \| (.*\S)\s*$/.exec(line);
  return found === null ? null : { name: found[1], file: found[2], date: found[3], build: found[4] };
}

/** True when the register holds a line the build wrote. */
export const namesBuild = (register: string, build: string): boolean => register.split(/\r?\n/).some((line) => entryOf(line)?.build === build);

/**
 * The register's text (null: none yet) with one line for each class it lacks, `date` as `YYYY-MM-DD`; a class it holds
 * keeps its line. Past 50 lines the oldest ones by date drop out, the upper one first; what is no such line stays.
 */
export function withClasses(register: string | null, classes: ProblemClass[], date: string, build: string): string {
  const lines = (register === null || register.trim() === "" ? HEAD : register).trimEnd().split(/\r?\n/);
  const entries = (): Entry[] => lines.flatMap((line) => entryOf(line) ?? []);
  const fresh = classes.filter(({ name }) => !entries().some((each) => each.name === name));
  if (fresh.length === 0) return register ?? "";
  // Under the heading, a list needs a blank line above it.
  if (entries().length === 0) lines.push("");
  lines.push(...fresh.map(({ name, file }) => `- ${name} | ${file} | ${date} | ${build}`));
  // The line goes by its place, not its class: a merge can leave two lines of one class.
  const dated = lines.flatMap((line, at) => {
    const entry = entryOf(line);
    return entry === null ? [] : [{ at, date: entry.date }];
  });
  dated.sort((a, b) => (a.date === b.date ? a.at - b.at : a.date < b.date ? -1 : 1));
  const dropped = new Set(dated.slice(0, Math.max(0, dated.length - MAX_LINES)).map(({ at }) => at));
  return `${lines.filter((_, at) => !dropped.has(at)).join("\n")}\n`;
}
