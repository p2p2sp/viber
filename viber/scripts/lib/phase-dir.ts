/*
 * phase-dir.ts - the phase directories of a change: a change lives in
 * docs/<specifications>/<year>/<stamp>_<slug>/ (spec-years.ts; one of before
 * the year directories in docs/<specifications>/ itself until a build closes),
 * each phase in a subdirectory `P<n>/`,
 * a later attempt of the same phase in `P<n>-<k>/` (k >= 2), `phases.md` of a
 * split change and `prototype.html`, the one mockup of all its phases, beside
 * them. The choice of the next phase's directory, read by
 * the intent skill's spec-paths.sh (through scripts/phase-dir.ts) and by
 * simple.sh start (openRefusal, phaseDirFor, gapsPhase and oldPhases on the change of a
 * plan's `Phases:` line: it starts from no outcome).
 *
 * Contract of nextPhaseDir(outcome):
 *   outcome : the outcome.md of the previous phase, `<change>/<P dir>/outcome.md`,
 *             or of a change of the old layout, `<stamp>_<slug>/outcome.md`
 *             (the directory is the change, its `## Phases` section the
 *             phases file while `phases.md` is missing: `migrate`).
 *   refuses : `the run is still open: <outcome>`, then the command that
 *             resumes it (openRefusal), while a P dir of the change (or the old
 *             directory itself) holds `work/`, <outcome> written yet or not;
 *             `cannot read the outcome: <path>` for a missing file or one in
 *             neither place.
 *   phase   : the number of the first `### P<n> - <title>` heading outside a
 *             code block of `<change>/phases.md` not ending in ` (built)`; with
 *             no file or no such heading (only a plan of an earlier version
 *             with a `Gaps of:` line starts a run then): the highest heading
 *             number plus one, 2 with no heading (that run writes
 *             `### P1 - ... (built)` first).
 *   dir     : `P<n>`, or `P<n>-<k>` with the lowest free k >= 2 while `P<n>`
 *             exists.
 *
 * A phases file grows with every split and keeps its built phases, so no agent
 * is handed it whole: phaseSlice cuts out what the current phase needs, for the
 * plan writer and its reviewer (plan-run.ts) and for the interview
 * (currentPhase, through spec-paths.sh --phase, refusing as nextPhaseDir does).
 */

import { resumeCommand, type Flow } from "./run-interruption.ts";

/** The file system as the choice reads it: absolute paths with `/`. */
export interface PhaseFs {
  readText(path: string): string | null;
  exists(path: string): boolean;
  /** The names of the entries of a directory; none for an absent one. */
  list(dir: string): string[];
}

/** A phase directory's name: `P<n>` or `P<n>-<k>`, k >= 2. */
const PHASE_DIR_RE = /^P([1-9]\d*)(?:-([1-9]\d*))?$/;
/** The `### P<n> - <title>` heading of a phase: the number its group. Matched only on lines outside a code block (blocksOf). */
export const PHASE_HEADING_RE = /^### P([1-9]\d*) - \S/;
/** The end of the heading of a phase built. */
export const BUILT = " (built)";
/** The name of a change directory: `<stamp>_<slug>`. */
export const CHANGE_RE = /^\d{4}(?:-\d{2}){5}_/;

/** The phase and attempt of a phase directory's name (attempt 1 for `P<n>`); null for any other name. */
export function phaseDirOf(name: string): { phase: number; attempt: number } | null {
  const match = PHASE_DIR_RE.exec(name);
  if (match === null) return null;
  const attempt = match[2] === undefined ? 1 : Number(match[2]);
  return attempt === 1 && match[2] !== undefined ? null : { phase: Number(match[1]), attempt };
}

const phaseDirName = (phase: number, attempt = 1): string => (attempt === 1 ? `P${phase}` : `P${phase}-${attempt}`);

/** Orders phase directory names by phase, then attempt, ascending; names of no phase directory first. */
export function comparePhaseDirs(a: string, b: string): number {
  const [x, y] = [phaseDirOf(a), phaseDirOf(b)];
  if (x === null || y === null) return (x === null ? 0 : 1) - (y === null ? 0 : 1);
  return x.phase - y.phase || x.attempt - y.attempt;
}

/** The line that opens or closes a code block: its fence and the info after it; one that closes on itself (```` ```npm test``` ````) is text. */
const FENCE_RE = /^\s*(`{3,}(?=[^`]*$)|~{3,})([^\n]*)$/;

/** Per line whether it lies in a code block, its fences included; a block closes on a fence of its own mark, no shorter and with no info. `open`: the fence and the index of the line opening a block never closed; null with none. */
export function blocksOf(lines: string[]): { inside: boolean[]; open: { fence: string; line: number } | null } {
  let open: { fence: string; line: number } | null = null;
  const inside: boolean[] = [];
  for (const [index, line] of lines.entries()) {
    const fence = FENCE_RE.exec(line);
    inside.push(open !== null || fence !== null);
    if (fence === null) continue;
    if (open === null) open = { fence: fence[1], line: index };
    else if (fence[1].startsWith(open.fence) && fence[2].trim() === "") open = null;
  }
  return { inside, open };
}

/** A `### P<n> - <title>` heading of a phases file: `title` without ` (built)`, `line` its index in the lines of the file. */
export interface PhaseHeading {
  phase: number;
  title: string;
  built: boolean;
  line: number;
}

/** The `### P<n> - <title>` headings outside a code block, in file order. */
export function headingsOf(text: string): PhaseHeading[] {
  const lines = text.split("\n").map((line) => line.trimEnd());
  const { inside } = blocksOf(lines);
  return lines.flatMap((line, index) => {
    const match = inside[index] ? null : PHASE_HEADING_RE.exec(line);
    if (match === null) return [];
    const built = line.endsWith(BUILT);
    const title = line.slice(line.indexOf(" - ") + 3, built ? -BUILT.length : undefined).trim();
    return [{ phase: Number(match[1]), title, built, line: index }];
  });
}

/** The mockup of a change: one file for all its phases. */
export const MOCKUP = "prototype.html";

/** The phases file of the change a run directory (`/`) belongs to: beside a phase directory, inside a directory of the old layout. */
export const phasesFileOf = (dir: string): string => `${changeOf(dir)}/phases.md`;

/** The mockup of the change a run directory belongs to, in the place of its phases file. */
export const mockupFileOf = (dir: string): string => `${changeOf(dir)}/${MOCKUP}`;

/** The change a run directory (`/`) belongs to: the directory above a phase directory, the directory itself in the old layout. */
function changeOf(dir: string): string {
  const cut = dir.lastIndexOf("/");
  return phaseDirOf(dir.slice(cut + 1)) === null ? dir : dir.slice(0, cut);
}

/** The number of the first heading of a phases file not marked built; null with none. */
export const firstUnbuilt = (text: string): number | null => headingsOf(text).find((heading) => !heading.built)?.phase ?? null;

/** The heading of a slice above the titles of the phases behind the current one. */
export const LATER_HEADING = "## Later phases, titles only";

/** What the current phase needs of a phases file: the shared facts, the first phase not marked built whole, the titles of those behind it. With every phase built: the shared facts alone. */
export function phaseSlice(text: string): string {
  const lines = text.split(/\r?\n/);
  const headings = headingsOf(text);
  const at = headings.findIndex((heading) => !heading.built);
  const block = (from: number, to?: number): string => lines.slice(from, to).join("\n").replace(/^\n+|\s+$/g, "");
  const later = at < 0 ? [] : headings.slice(at + 1);
  const parts = [
    block(0, headings[0]?.line),
    at < 0 ? "" : block(headings[at].line, headings[at + 1]?.line),
    later.length === 0 ? "" : [LATER_HEADING, "", ...later.map(({ phase, title }) => `- P${phase} - ${title}`)].join("\n"),
  ];
  return `${parts.filter((part) => part !== "").join("\n\n")}\n`;
}

export type NextPhase = { kind: "dir"; change: string; dir: string; phases: string; migrate: string | null } | { kind: "refused"; message: string };

/** The number of the phase of gaps a plan of an earlier version (`Gaps of:`) appends to a phases file holding `text`: the highest heading plus one, 2 with none (`### P1 - ... (built)` written first). */
export const gapsPhase = (text: string): number => Math.max(1, ...headingsOf(text).map((heading) => heading.phase)) + 1;

/** What lies below the `## Phases` heading of an old outcome, up to the next `## ` heading outside a code block, leading blank lines cut, ending in a newline; null with none. */
export function oldPhases(text: string): string | null {
  const lines = text.split("\n").map((line) => line.replace(/\r$/, ""));
  const { inside } = blocksOf(lines);
  let start = -1;
  let end = lines.length;
  for (const [index, line] of lines.entries()) {
    if (!inside[index] && /^## /.test(line)) {
      if (start >= 0) {
        end = index;
        break;
      }
      if (/^## Phases\s*$/.test(line)) start = index + 1;
    }
  }
  if (start < 0) return null;
  const body = lines.slice(start, end);
  while (body.length > 0 && body[0].trim() === "") body.shift();
  while (body.length > 0 && body[body.length - 1].trim() === "") body.pop();
  return `${body.join("\n")}\n`;
}

/** The directory of the first run of a change (absolute, `/`) that still holds `work/`: the change itself in the old layout, else a phase directory; null with none open. */
export function openRun(change: string, fs: PhaseFs): string | null {
  if (fs.exists(`${change}/work`)) return change;
  const open = fs.list(change).filter((name) => phaseDirOf(name) !== null && fs.exists(`${change}/${name}/work`)).sort(comparePhaseDirs);
  return open.length === 0 ? null : `${change}/${open[0]}`;
}

/** The flow whose plan `text` is, by its first task (`### T<n> - `) or stage (`## <n>. `) heading outside a code block; null with neither. */
function flowOf(text: string): Flow | null {
  const lines = text.split(/\r?\n/);
  const { inside } = blocksOf(lines);
  const heading = lines.find((line, index) => !inside[index] && /^(?:### T\d+ - |## +\d+\. +)\S/.test(line));
  return heading === undefined ? null : heading.startsWith("###") ? "full" : "simple";
}

/** The refusal of a change (absolute, `/`) with a run still open, its resume command on the same line, left out when no `work/plan.md` tells the flow; null with none open. `shown` turns an absolute path into the one printed. */
export function openRefusal(change: string, fs: PhaseFs, shown: (path: string) => string = (path) => path): string | null {
  const run = openRun(change, fs);
  if (run === null) return null;
  const plan = `${run}/work/plan.md`;
  const flow = flowOf(fs.readText(plan) ?? "");
  return `the run is still open: ${shown(`${run}/outcome.md`)}${flow === null ? "" : ` - resume it with ${resumeCommand(flow, shown(plan))}`}`;
}

/** The name of the next phase directory of a change (absolute, `/`) whose phases file holds `text` (empty with none), by the rule of the header. */
export function phaseDirFor(change: string, text: string, fs: PhaseFs): string {
  const taken = fs.list(change).filter((name) => phaseDirOf(name) !== null);
  const phase = firstUnbuilt(text) ?? gapsPhase(text);
  let attempt = 1;
  while (taken.includes(phaseDirName(phase, attempt)) || fs.exists(`${change}/${phaseDirName(phase, attempt)}`)) attempt = attempt === 1 ? 2 : attempt + 1;
  return phaseDirName(phase, attempt);
}

/** The change whose phase wrote `outcome` (absolute, `/`) and its phases: `read` the text of its phases file, `migrate` the `## Phases` section standing in for a missing one in the old layout; the refusal of a run still open or of no readable outcome of a change. */
function changeAt(outcome: string, fs: PhaseFs): { change: string; phases: string; read: string | null; migrate: string | null } | { message: string } {
  const parts = outcome.split("/");
  const old = parts.length >= 2 && phaseDirOf(parts[parts.length - 2]) === null && CHANGE_RE.test(parts[parts.length - 2]);
  const change = parts.slice(0, old ? -1 : -2).join("/");
  const unreadable = { message: `cannot read the outcome: ${outcome}` };
  if (!old && (parts.length < 3 || phaseDirOf(parts[parts.length - 2]) === null)) return unreadable;
  const open = openRefusal(change, fs);
  if (open !== null) return { message: open };
  const outcomeText = fs.readText(outcome);
  if (outcomeText === null) return unreadable;
  const phases = `${change}/phases.md`;
  const read = fs.readText(phases);
  return { change, phases, read, migrate: read === null && old ? oldPhases(outcomeText) : null };
}

/** The slice of the phase to interview next in the change whose previous phase wrote `outcome` (absolute, `/`): `text` null when none is left. */
export function currentPhase(outcome: string, fs: PhaseFs): { text: string | null } | { message: string } {
  const found = changeAt(outcome, fs);
  if ("message" in found) return found;
  const text = found.read ?? found.migrate ?? "";
  return { text: firstUnbuilt(text) === null ? null : phaseSlice(text) };
}

/** The directory of the next phase of the change whose previous phase wrote `outcome` (absolute, `/`). */
export function nextPhaseDir(outcome: string, fs: PhaseFs): NextPhase {
  const found = changeAt(outcome, fs);
  if ("message" in found) return { kind: "refused", message: found.message };
  const { change, phases, read, migrate } = found;
  const dir = phaseDirFor(change, read ?? migrate ?? "", fs);
  return { kind: "dir", change, dir, phases, migrate };
}
