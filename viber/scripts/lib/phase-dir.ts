/*
 * phase-dir.ts - the phase directories of a change: a change lives in
 * docs/<specifications>/<stamp>_<slug>/, each phase in a subdirectory `P<n>/`,
 * a later attempt of the same phase in `P<n>-<k>/` (k >= 2), `phases.md` of a
 * split change beside them. The choice of the next phase's directory, read by
 * the intent skill's spec-paths.sh (through scripts/phase-dir.ts) and by
 * simple.sh start (openRun, phaseDirFor, gapsPhase and oldPhases on the change of a
 * plan's `Phases:` line: it starts from no outcome).
 *
 * Contract of nextPhaseDir(outcome):
 *   outcome : the outcome.md of the previous phase, `<change>/<P dir>/outcome.md`,
 *             or of a change of the old layout, `<stamp>_<slug>/outcome.md`
 *             (the directory is the change, its `## Phases` section the
 *             phases file while `phases.md` is missing: `migrate`).
 *   refuses : `cannot read the outcome: <path>` for a missing file or one in
 *             neither place; `the run is still open: <outcome>` while a P dir
 *             of the change (or the old directory itself) holds `work/`.
 *   phase   : the number of the first `### P<n> - <title>` heading outside a
 *             code block of `<change>/phases.md` not ending in ` (built)`; with
 *             no file or no such heading (a run of gaps only): the highest
 *             heading number plus one, 2 with no heading (the writer of the
 *             gaps adds `### P1 - ... (built)` first).
 *   dir     : `P<n>`, or `P<n>-<k>` with the lowest free k >= 2 while `P<n>`
 *             exists.
 *   key     : `<change name>-<dir>`, the key of the run's temp directory.
 */

/** The file system as the choice reads it: absolute paths with `/`. */
export interface PhaseFs {
  readText(path: string): string | null;
  exists(path: string): boolean;
  /** The names of the entries of a directory; none for an absent one. */
  list(dir: string): string[];
}

/** A phase directory's name: `P<n>` or `P<n>-<k>`, k >= 2. */
const PHASE_DIR_RE = /^P([1-9]\d*)(?:-([1-9]\d*))?$/;
const HEADING_RE = /^### P([1-9]\d*) - \S/;
const BUILT = " (built)";
/** The name of a change directory: `<stamp>_<slug>`. */
const CHANGE_RE = /^\d{4}(?:-\d{2}){5}_/;

/** The phase and attempt of a phase directory's name (attempt 1 for `P<n>`); null for any other name. */
export function phaseDirOf(name: string): { phase: number; attempt: number } | null {
  const match = PHASE_DIR_RE.exec(name);
  if (match === null) return null;
  const attempt = match[2] === undefined ? 1 : Number(match[2]);
  return attempt === 1 && match[2] !== undefined ? null : { phase: Number(match[1]), attempt };
}

export const phaseDirName = (phase: number, attempt = 1): string => (attempt === 1 ? `P${phase}` : `P${phase}-${attempt}`);

/** Orders phase directory names by phase, then attempt, ascending; names of no phase directory first. */
export function comparePhaseDirs(a: string, b: string): number {
  const [x, y] = [phaseDirOf(a), phaseDirOf(b)];
  if (x === null || y === null) return (x === null ? 0 : 1) - (y === null ? 0 : 1);
  return x.phase - y.phase || x.attempt - y.attempt;
}

/** The `### P<n> - <title>` headings outside a code block, in file order. */
function headingsOf(text: string): Array<{ phase: number; built: boolean }> {
  const found: Array<{ phase: number; built: boolean }> = [];
  let fenced = false;
  for (const raw of text.split("\n")) {
    const line = raw.replace(/\r$/, "");
    if (/^\s*```/.test(line)) fenced = !fenced;
    else if (!fenced) {
      const match = HEADING_RE.exec(line);
      if (match !== null) found.push({ phase: Number(match[1]), built: line.trimEnd().endsWith(BUILT) });
    }
  }
  return found;
}

/** The number of the first heading of a phases file not marked built; null with none. */
export const firstUnbuilt = (text: string): number | null => headingsOf(text).find((heading) => !heading.built)?.phase ?? null;

export type NextPhase = { kind: "dir"; change: string; dir: string; key: string; phases: string; migrate: string | null } | { kind: "refused"; message: string };

/** The number of a new phase of gaps appended to a phases file holding `text`: the highest heading plus one, 2 with none (`### P1 - ... (built)` written first). */
export const gapsPhase = (text: string): number => Math.max(1, ...headingsOf(text).map((heading) => heading.phase)) + 1;

/** What lies below the `## Phases` heading of an old outcome, up to the next `## ` heading outside a code block, leading blank lines cut, ending in a newline; null with none. */
export function oldPhases(text: string): string | null {
  const lines = text.split("\n").map((line) => line.replace(/\r$/, ""));
  let fenced = false;
  let start = -1;
  let end = lines.length;
  for (const [index, line] of lines.entries()) {
    if (/^\s*```/.test(line)) fenced = !fenced;
    else if (!fenced && /^## /.test(line)) {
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

/** The outcome.md of the first phase directory of a change (absolute, `/`) that still holds `work/`: a run still open; null with none. */
export function openRun(change: string, fs: PhaseFs): string | null {
  const open = fs.list(change).filter((name) => phaseDirOf(name) !== null && fs.exists(`${change}/${name}/work`)).sort(comparePhaseDirs);
  return open.length === 0 ? null : `${change}/${open[0]}/outcome.md`;
}

/** The name of the next phase directory of a change (absolute, `/`) whose phases file holds `text` (empty with none), by the rule of the header. */
export function phaseDirFor(change: string, text: string, fs: PhaseFs): string {
  const taken = fs.list(change).filter((name) => phaseDirOf(name) !== null);
  const phase = firstUnbuilt(text) ?? gapsPhase(text);
  let attempt = 1;
  while (taken.includes(phaseDirName(phase, attempt)) || fs.exists(`${change}/${phaseDirName(phase, attempt)}`)) attempt = attempt === 1 ? 2 : attempt + 1;
  return phaseDirName(phase, attempt);
}

/** The directory of the next phase of the change whose previous phase wrote `outcome` (absolute, `/`). */
export function nextPhaseDir(outcome: string, fs: PhaseFs): NextPhase {
  const parts = outcome.split("/");
  const old = parts.length >= 2 && phaseDirOf(parts[parts.length - 2]) === null && CHANGE_RE.test(parts[parts.length - 2]);
  const change = parts.slice(0, old ? -1 : -2).join("/");
  const outcomeText = fs.readText(outcome);
  if ((!old && (parts.length < 3 || phaseDirOf(parts[parts.length - 2]) === null)) || outcomeText === null) return { kind: "refused", message: `cannot read the outcome: ${outcome}` };
  const open = old && fs.exists(`${change}/work`) ? outcome : openRun(change, fs);
  if (open !== null) return { kind: "refused", message: `the run is still open: ${open}` };
  const phases = `${change}/phases.md`;
  const read = fs.readText(phases);
  const migrate = read === null && old ? oldPhases(outcomeText) : null;
  const dir = phaseDirFor(change, read ?? migrate ?? "", fs);
  return { kind: "dir", change, dir, key: `${change.split("/").pop()}-${dir}`, phases, migrate };
}
