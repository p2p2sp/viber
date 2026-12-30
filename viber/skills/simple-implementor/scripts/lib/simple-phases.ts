/*
 * simple-phases.ts - where a run of the simple flow writes: the change
 * directory docs/<specifications>/<year>/<stamp>_<slug>/, its phase directory `P<n>/`
 * or `P<n>-<k>/` (viber/scripts/lib/phase-dir.ts) and its phases file
 * `phases.md`, chosen on `start` from the plan's lines. The rule lives in the
 * header of ../simple.ts.
 */

import { firstUnbuilt, gapsPhase, oldPhases, openRun, phaseDirFor, phaseDirOf, type PhaseFs } from "../../../../scripts/lib/phase-dir.ts";
import { isAbsolutePath, relativeTo } from "../../../../scripts/lib/session-record.ts";
import { changeDir } from "../../../../scripts/lib/spec-years.ts";
import { phasesOf } from "../../../spec-implementor/scripts/lib/build-state.ts";
import { repoPath } from "./simple-commit.ts";

/** The place of a run, every path repo-relative: `phases` null for a change with no phases file; `write` the phases file's new text, null to leave it; `understanding` the plan's understanding when the run writes beside it, else null. */
export type PhasePlace = { kind: "place"; change: string; dir: string; phases: string | null; write: string | null; understanding: string | null } | { kind: "refused"; message: string };

/** The plan as the choice reads it. */
export interface PhaseInput {
  /** The value of the plan's `Phases:` line; null with none. */
  phases: string | null;
  /** The value of the plan's `Gaps of:` line (the title of the outcome a run of gaps started from), written only by a plan of an earlier version; null with none. */
  gapsOf: string | null;
  /** The value of the plan's `Understanding:` line; null with none. */
  understanding: string | null;
  /** The plan's text: its `## Phases` section is the phases file of a new split change. */
  text: string;
  /** The goals of the plan's stages, in order: the first names a new change and a phase of gaps. */
  goals: string[];
}

const pad = (n: number): string => String(n).padStart(2, "0");

/** The change directory's name, by the rule of the intent skill's spec-paths.sh: the local time to the second, `_`, a slug of the first four words of `goal`. */
export function changeName(goal: string, at: Date): string {
  const stamp = `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}-${pad(at.getHours())}-${pad(at.getMinutes())}-${pad(at.getSeconds())}`;
  // Diacritics fold to their ASCII letter (`ł` has no decomposition, so by name): the slug stays the `[a-z0-9-]` of spec-paths.sh.
  const folded = goal.toLowerCase().replace(/ł/g, "l").normalize("NFD").replace(/\p{M}+/gu, "");
  const words = folded.split(/[^a-z0-9]+/).filter((word) => word !== "");
  return `${stamp}_${words.length === 0 ? "change" : words.slice(0, 4).join("-")}`;
}

/** What lies below the `## Phases` heading of a plan, leading blank lines cut, ending in a newline; null with no such section. */
export function phasesBody(text: string): string | null {
  const section = phasesOf(text);
  if (section === null) return null;
  const body = section.slice(1);
  while (body.length > 0 && body[0].trim() === "") body.shift();
  return `${body.join("\n")}\n`;
}

/**
 * The place of the run. No `Phases:` line: a new change named by `name` under docs/<specifications>/<year>/, phase `P1`, its
 * phases file the plan's `## Phases` section when it has one. A `Phases:` line (absolute, or relative to the root): the
 * change is the directory holding that file; refused while a phase directory of it holds `work/`; a missing file is
 * written from the `## Phases` section of the change's own `outcome.md` (the old layout) when it has one; with a
 * `Gaps of:` line (a plan of an earlier version) and no unbuilt heading, a phase of gaps `### P<n> - <first goal>` (n by gapsPhase) with each goal
 * as a `- ` line is appended, the file made with `### P1 - <Gaps of> (built)` first when missing; the phase directory
 * then by phaseDirFor.
 * An `Understanding:` line: the run writes into that file's phase directory, unless it holds an `outcome.md` already (the
 * plan run a second time); refused when the file cannot be read, lies in no phase directory or in another change than
 * the `Phases:` line's, and while a phase directory of the change holds `work/`.
 */
export function phasePlace(input: PhaseInput, root: string, specifications: string, name: string, fs: PhaseFs): PhasePlace {
  const open = (change: string): PhasePlace | null => {
    const run = openRun(`${root}/${change}`, fs);
    return run === null ? null : { kind: "refused", message: `the run is still open: ${relativeTo(root, run) ?? run}` };
  };
  let own: { change: string; dir: string; path: string } | null = null;
  if (input.understanding !== null) {
    const path = repoPath(root, input.understanding);
    if (path === null || fs.readText(`${root}/${path}`) === null) return { kind: "refused", message: `cannot read the understanding: ${input.understanding}` };
    const parts = path.split("/");
    const [change, dir] = [parts.slice(0, -2).join("/"), parts.at(-2) ?? ""];
    if (change === "" || phaseDirOf(dir) === null) return { kind: "refused", message: `the understanding lies in no phase directory of a change: ${input.understanding}` };
    if (!fs.exists(`${root}/${change}/${dir}/outcome.md`)) own = { change, dir, path };
  }
  const understanding = own?.path ?? null;
  if (input.phases === null) {
    const change = own?.change ?? changeDir(specifications, name);
    const refused = own === null ? null : open(change);
    if (refused !== null) return refused;
    const body = phasesBody(input.text);
    return { kind: "place", change, dir: own?.dir ?? "P1", phases: body === null ? null : `${change}/phases.md`, write: body, understanding };
  }
  const named = input.phases.replaceAll("\\", "/").replace(/^\.\//, "");
  const phases = isAbsolutePath(named) ? relativeTo(root, named) : named;
  if (phases === null || !phases.includes("/")) return { kind: "refused", message: `the phases file lies in no change of the repository: ${input.phases}` };
  const change = phases.slice(0, phases.lastIndexOf("/"));
  const absChange = `${root}/${change}`;
  if (own !== null && own.change !== change) return { kind: "refused", message: `the understanding lies in another change than the phases file: ${input.understanding}` };
  const refused = open(change);
  if (refused !== null) return refused;
  const oldOutcome = fs.readText(`${absChange}/outcome.md`);
  const read = fs.readText(`${root}/${phases}`) ?? (oldOutcome === null ? null : oldPhases(oldOutcome));
  if (read === null && input.gapsOf === null) return { kind: "refused", message: `cannot read the phases file: ${input.phases}` };
  let text = read ?? "";
  let write: string | null = fs.readText(`${root}/${phases}`) === null ? read : null;
  if (input.gapsOf !== null && firstUnbuilt(text) === null) {
    if (read === null) text = `### P1 - ${input.gapsOf} (built)\n`;
    const next = gapsPhase(text);
    text = `${text.replace(/\n*$/, "")}\n\n### P${next} - ${input.goals[0] ?? "Gaps"}\n\n${input.goals.map((goal) => `- ${goal}\n`).join("")}`;
    write = text;
  }
  return { kind: "place", change, dir: own?.dir ?? phaseDirFor(absChange, text, fs), phases, write, understanding };
}
