/*
 * phase-dir.ts - the phase directories of a change: a change lives in
 * docs/<specifications>/<stamp>_<slug>/, each phase in a subdirectory `P<n>/`,
 * a later attempt of the same phase in `P<n>-<k>/` (k >= 2), `phases.md` of a
 * split change beside them. The choice of the next phase's directory, read by
 * the spec skill's spec-paths.sh (through scripts/phase-dir.ts) and by
 * simple.sh start (openRun, phaseDirFor and highestPhase on the change of a
 * plan's `Phases:` line: it starts from no outcome).
 *
 * Contract of nextPhaseDir(outcome):
 *   outcome : the outcome.md of the previous phase, `<change>/<P dir>/outcome.md`.
 *   refuses : `cannot read the outcome: <path>` for a missing file or one not
 *             lying in a P dir; `the run is still open: <path>` while its
 *             P dir holds `work/`.
 *   phase   : the number of the first `### P<n> - <title>` heading outside a
 *             code block of `<change>/phases.md` not ending in ` (built)`; with
 *             no file or no such heading (a run of gaps only): the highest phase
 *             number of the P dirs and the headings, plus one.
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

export type NextPhase = { kind: "dir"; change: string; dir: string; key: string; phases: string } | { kind: "refused"; message: string };

/** The highest phase number of a change (absolute, `/`): of its P dirs and of the headings of its phases file's `text`; 0 with none. */
export function highestPhase(change: string, text: string, fs: PhaseFs): number {
  const taken = fs.list(change).filter((name) => phaseDirOf(name) !== null);
  return Math.max(0, ...taken.map((name) => phaseDirOf(name)!.phase), ...headingsOf(text).map((heading) => heading.phase));
}

/** The outcome.md of the first phase directory of a change (absolute, `/`) that still holds `work/`: a run still open; null with none. */
export function openRun(change: string, fs: PhaseFs): string | null {
  const open = fs.list(change).filter((name) => phaseDirOf(name) !== null && fs.exists(`${change}/${name}/work`)).sort(comparePhaseDirs);
  return open.length === 0 ? null : `${change}/${open[0]}/outcome.md`;
}

/** The name of the next phase directory of a change (absolute, `/`) whose phases file holds `text` (empty with none), by the rule of the header. */
export function phaseDirFor(change: string, text: string, fs: PhaseFs): string {
  const taken = fs.list(change).filter((name) => phaseDirOf(name) !== null);
  const phase = firstUnbuilt(text) ?? highestPhase(change, text, fs) + 1;
  let attempt = 1;
  while (taken.includes(phaseDirName(phase, attempt)) || fs.exists(`${change}/${phaseDirName(phase, attempt)}`)) attempt = attempt === 1 ? 2 : attempt + 1;
  return phaseDirName(phase, attempt);
}

/** The directory of the next phase of the change whose previous phase wrote `outcome` (absolute, `/`). */
export function nextPhaseDir(outcome: string, fs: PhaseFs): NextPhase {
  const parts = outcome.split("/");
  const phaseDir = parts.slice(0, -1).join("/");
  const change = parts.slice(0, -2).join("/");
  if (parts.length < 3 || phaseDirOf(parts[parts.length - 2]) === null || fs.readText(outcome) === null) return { kind: "refused", message: `cannot read the outcome: ${outcome}` };
  if (fs.exists(`${phaseDir}/work`)) return { kind: "refused", message: `the run is still open: ${outcome}` };
  const phases = `${change}/phases.md`;
  const dir = phaseDirFor(change, fs.readText(phases) ?? "", fs);
  return { kind: "dir", change, dir, key: `${parts[parts.length - 3]}-${dir}`, phases };
}
