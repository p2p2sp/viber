/*
 * unresolved-phase.ts - the supplementary phase: the problems a build leaves
 * unresolved, recorded in the phases file of its change for the next intent
 * run. Text in, text out: the builds of both flows read and write the files.
 *
 *   ### P<n> - Fix what the builds left unresolved
 *
 *   - <kind> | <detail> | from <P dir>
 */

import { blocksOf, BUILT, headingsOf } from "./phase-dir.ts";

/** The title of the supplementary phase, by which an unbuilt one is found again: the planner's split renumbers phases. */
export const UNRESOLVED_TITLE = "Fix what the builds left unresolved";

/** A problem a build left; `detail` may hold several lines. */
export interface Problem {
  kind: "Critical" | "important" | "test" | "stopped" | "unreviewed" | "conflict";
  detail: string;
}

/** The run whose problems are recorded. */
export interface UnresolvedRun {
  /** The name of its phase directory: `P2`, `P1-2`. */
  from: string;
  /** The text of its outcome.md: its title names the phase of a phases file created. */
  outcome: string;
  /** True for a run closed in full. */
  finished: boolean;
}

/** The index of the first `# ` line; -1 with none. */
const titleAt = (lines: string[]): number => lines.findIndex((line) => /^# +\S/.test(line));

/** The line of a problem, folded into one: no line of a detail can open a code block or a heading. */
const lineOf = (problem: Problem, from: string): string => `- ${problem.kind} | ${problem.detail.replace(/\s+/g, " ").trim()} | from ${from}`;

/**
 * The phases file's new text with the problems of a run recorded, null when nothing is to be written. `text` is null for a
 * change with no phases file: one is made, the run's phase its P1, for a run with a problem or not finished. The caller
 * marks the run's phase built first, so that a built supplementary phase is followed by a new one. The problems go to the
 * end of the unbuilt phase titled UNRESOLVED_TITLE, a line already there left out, else to a new one at the end of the file.
 */
export function withUnresolved(text: string | null, problems: Problem[], run: UnresolvedRun): string | null {
  if (text === null) {
    if (problems.length === 0 && run.finished) return null;
    const lines = run.outcome.split(/\r?\n/);
    const title = lines[titleAt(lines)]?.slice(1).trim() ?? "Outcome";
    const made = `### P1 - ${title}${run.finished ? BUILT : ""}\n`;
    return withUnresolved(made, problems, run) ?? made;
  }

  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const lines = text.trimEnd() === "" ? [] : text.trimEnd().split(/\r?\n/);
  // A code block never closed would hide the lines added below it.
  const { open: unclosed } = blocksOf(lines);
  if (unclosed !== null) lines.push(unclosed.fence);
  const headings = headingsOf(lines.join("\n"));
  const open = headings.find((heading) => !heading.built && heading.title === UNRESOLVED_TITLE);
  const { inside } = blocksOf(lines);
  const next = open === undefined ? -1 : lines.findIndex((line, index) => index > open.line && !inside[index] && /^#{1,3} /.test(line));
  let end = next < 0 ? lines.length : next;
  while (end > 0 && lines[end - 1].trim() === "") end--;

  const there = open === undefined ? [] : lines.slice(open.line + 1, end).map((line) => line.trimEnd());
  const added = [...new Set(problems.map((problem) => lineOf(problem, run.from)))].filter((line) => !there.includes(line));
  if (added.length === 0) return null;
  if (open === undefined) {
    const number = Math.max(0, ...headings.map((heading) => heading.phase)) + 1;
    added.unshift(...(lines.length === 0 ? [] : [""]), `### P${number} - ${UNRESOLVED_TITLE}`, "");
  } else if (there.length === 0) added.unshift("");
  lines.splice(end, 0, ...added);
  return `${lines.join(eol)}${eol}`;
}

/** The text of an outcome with the line `Phases: <path>` (repo-relative) after its title and `Issue:` line; one that holds a `Phases:` line there is returned as it is. */
export function withPhasesLine(outcome: string, path: string): string {
  const eol = outcome.includes("\r\n") ? "\r\n" : "\n";
  const lines = outcome.split(/\r?\n/);
  const title = titleAt(lines);
  const section = lines.findIndex((line, index) => index > title && /^#{1,6} /.test(line));
  const head = lines.slice(0, section < 0 ? lines.length : section);
  if (head.some((line) => line.startsWith("Phases: "))) return outcome;
  const issue = head.findIndex((line) => line.startsWith("Issue: "));
  const line = `Phases: ${path}`;
  if (issue >= 0) lines.splice(issue + 1, 0, line);
  else lines.splice(title + 1, 0, ...(title < 0 ? [] : [""]), line, ...((lines[title + 1] ?? "") === "" ? [] : [""]));
  return lines.join(eol);
}
