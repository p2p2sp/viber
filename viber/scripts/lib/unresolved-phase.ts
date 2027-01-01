/*
 * unresolved-phase.ts - the problems a build leaves unresolved, recorded in
 * the phases file of its change as one list at the start of the next unbuilt
 * phase, whose plan fixes them first; with none left, of a phase added at the
 * end. Text in, text out: the builds of both flows read and write the files.
 *
 *   ### P<n> - <title>
 *
 *   - <kind> | <detail> | from <P dir>
 *
 *   <the lines of the phase itself>
 */

import { blocksOf, BUILT, headingsOf } from "./phase-dir.ts";

/** The title of the phase added for the list when no unbuilt one is left: a build of a phase so titled is one of fixes. */
const UNRESOLVED_TITLE = "Fix what the builds left unresolved";
/** A line of the list. */
const LEFT_RE = /^- .* \| from \S+$/;

/** A problem a build left; `detail` may hold several lines. */
export interface Problem {
  kind: "Critical" | "important" | "Minor" | "Nit" | "pre_existing" | "test" | "stopped" | "unreviewed" | "conflict";
  detail: string;
}

/** The run whose problems are recorded. */
export interface UnresolvedRun {
  /** The name of its phase directory: `P2`, `P1-2`. */
  from: string;
  /** The number of its own heading in the phases file; null when unknown. */
  phase: number | null;
  /** The text of its outcome.md: its title names the phase of a phases file created. */
  outcome: string;
  /** True for a run closed in full. */
  finished: boolean;
}

/** The index of the first `# ` line; -1 with none. */
const titleAt = (lines: string[]): number => lines.findIndex((line) => /^# +\S/.test(line));

/** A problem folded into one line: no line of a detail can open a code block or a heading. */
export const problemLine = (problem: Problem): string => `- ${problem.kind} | ${problem.detail.replace(/\s+/g, " ").trim()}`;

/** The line of END naming the unbuilt phase of a phases file that holds a line of the run of the phase directory `from`; null with none. */
export function recordedLine(text: string, from: string): string | null {
  const lines = text.split(/\r?\n/).map((line) => line.trimEnd());
  const headings = headingsOf(text);
  const held = headings.find((heading, index) => !heading.built && lines.slice(heading.line + 1, headings[index + 1]?.line).some((line) => LEFT_RE.test(line) && line.endsWith(` | from ${from}`)));
  return held === undefined ? null : `Recorded at the start of the phase P${held.phase} - ${held.title}: its plan fixes them first.`;
}

/** The counts of the problems by kind: `2 Minor, 1 Nit`. */
export function countsOf(problems: Problem[]): string {
  const counts = new Map<string, number>();
  for (const { kind } of problems) counts.set(kind, (counts.get(kind) ?? 0) + 1);
  return [...counts].map(([kind, count]) => `${count} ${kind}`).join(", ");
}

/** The lines of END on where the problems a run left are recorded: recordedLine, then the counts of those no unbuilt phase holds; none when none is recorded. */
export function recordedLines(text: string, problems: Problem[], from: string): string[] {
  const line = recordedLine(text, from);
  if (line === null) return [];
  const lines = text.split(/\r?\n/).map((each) => each.trimEnd());
  const headings = headingsOf(text);
  const held = new Set(headings.flatMap((heading, index) => (heading.built ? [] : lines.slice(heading.line + 1, headings[index + 1]?.line))));
  const rest = problems.filter((problem) => !held.has(`${problemLine(problem)} | from ${from}`));
  return rest.length === 0 ? [line] : [line, `Not recorded there, so no plan fixes them: ${countsOf(rest)}.`];
}

/**
 * The phases file's new text with the problems of a run recorded, null when nothing is to be written. `text` is null for a
 * change with no phases file: one is made, the run's phase its P1, for a run with a line to record or not finished. The
 * caller marks the run's phase built first. Never recorded: a `pre_existing` finding, and a `Nit` or `Minor` one of a run
 * whose own phase is titled UNRESOLVED_TITLE (every finding opening a further phase, their number would have no bound),
 * and the `Nit` ones of a run that leaves nothing else when no unbuilt phase is left: a `Nit` joins a list, it opens no phase.
 * The lines go under the heading of the first unbuilt phase, after those already at its start, a line that phase or one
 * behind it holds left out; with no unbuilt phase, to a new one at the end of the file.
 */
export function withUnresolved(text: string | null, problems: Problem[], run: UnresolvedRun): string | null {
  if (text === null) {
    const lines = run.outcome.split(/\r?\n/);
    const title = lines[titleAt(lines)]?.slice(1).trim() ?? "Outcome";
    const made = `### P1 - ${title}${run.finished ? BUILT : ""}\n`;
    return withUnresolved(made, problems, run) ?? (run.finished ? null : made);
  }

  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const lines = text.trimEnd() === "" ? [] : text.trimEnd().split(/\r?\n/);
  // A code block never closed would hide the lines added below it.
  const { open: unclosed } = blocksOf(lines);
  if (unclosed !== null) lines.push(unclosed.fence);
  const headings = headingsOf(lines.join("\n"));
  const fixes = headings.some((heading) => heading.phase === run.phase && heading.title === UNRESOLVED_TITLE);
  const fits = problems.filter(({ kind }) => kind !== "pre_existing" && !(fixes && (kind === "Nit" || kind === "Minor")));
  const open = headings.findIndex((heading) => !heading.built);
  // A Nit joins a list, it opens no phase: most builds leave one, and each would end on a phase of fixes.
  const listed = open < 0 && fits.every(({ kind }) => kind === "Nit") ? [] : fits;
  const head = open < 0 ? lines.length : headings[open].line + 1;
  const end = headings[open + 1]?.line ?? lines.length;

  // Also the lines of the phases behind it: a close cut off, then abandoned, recorded them with the run's phase built.
  const below = lines.slice(head).map((line) => line.trimEnd());
  const added = [...new Set(listed.map((problem) => `${problemLine(problem)} | from ${run.from}`))].filter((line) => !below.includes(line));
  if (added.length === 0) return null;
  if (open < 0) {
    const number = Math.max(0, ...headings.map((heading) => heading.phase)) + 1;
    lines.push(...(lines.length === 0 ? [] : [""]), `### P${number} - ${UNRESOLVED_TITLE}`, "", ...added);
  } else {
    const past = (from: number, skipped: (line: string) => boolean): number => {
      let at = from;
      while (at < end && skipped(below[at - head])) at++;
      return at;
    };
    // The list the phase holds at its start stays, one blank line around it, ahead of the new lines and the phase's own.
    const from = past(head, (line) => line === "");
    const at = past(from, (line) => LEFT_RE.test(line));
    const rest = past(at, (line) => line === "");
    lines.splice(head, rest - head, "", ...below.slice(from - head, at - head), ...added, ...(rest < lines.length ? [""] : []));
  }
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
