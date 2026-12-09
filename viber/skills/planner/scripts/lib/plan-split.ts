/*
 * plan-split.ts - what each R weighs in a code map, and the split of a spec
 * its maps proved too large: the spec writer moves the R's of a later phase
 * out of Requirements, this closes the gaps in the ids and cuts the code map
 * to the R's that stay, so the run goes on with no second mapping. The
 * contract lives in the header of ../plan.ts.
 */

import { baseOf, idsField, idsOf, mapEntries } from "./plan-check.ts";

const BUILT = " (built)";

const num = (id: string): number => Number(id.slice(1));
const bare = (line: string): string => line.replace(/\r$/, "");

/**
 * One `SIZE: R<n> | <e> entries | <r> read` line per R of a code map, in id
 * order: an entry counts for every R it carries, so the sizes sum past the
 * map. The `BUDGET:` line above them is each limit scaled by that overlap:
 * what the sizes of the R's a split keeps may sum to.
 */
export function sizeLines(map: string, maxEntries: number, maxRead: number): string[] {
  const sizes = new Map<string, { entries: number; read: number }>();
  const all = { entries: 0, read: 0 };
  for (const line of mapEntries(map)) {
    const read = /\|\s*read\s*$/.test(line);
    all.entries++;
    if (read) all.read++;
    for (const id of new Set(idsOf(line).map(baseOf))) {
      const size = sizes.get(id) ?? { entries: 0, read: 0 };
      size.entries++;
      if (read) size.read++;
      sizes.set(id, size);
    }
  }
  if (sizes.size === 0) return [];
  const sum = (key: "entries" | "read"): number => [...sizes.values()].reduce((total, size) => total + size[key], 0);
  const scaled = (limit: number, key: "entries" | "read"): number => (all[key] === 0 ? limit : Math.max(limit, Math.floor((limit * sum(key)) / all[key])));
  return [
    `BUDGET: ${scaled(maxEntries, "entries")} entries | ${scaled(maxRead, "read")} read`,
    ...[...sizes].sort(([a], [b]) => num(a) - num(b)).map(([id, size]) => `SIZE: ${id} | ${size.entries} entries | ${size.read} read`),
  ];
}

export interface Split {
  spec: string;
  map: string;
  /** The current phase, `P<n> - <title>`. */
  now: string;
  /** The phases after it. */
  later: string[];
}

/**
 * A split spec and its code map made whole again. The R and D items the spec
 * still declares are numbered from 1 in their order, every `R<n>`/`D<n>` of
 * the text outside `## Phases` following, of a `## Code` line only those of
 * its ids field (its path and its text are the code's); a map entry keeps the R's the spec
 * still holds and goes when it holds none. `fix` instead, nothing changed,
 * when the split is not one: no R left, an id declared twice, no phase after
 * the current one, or a line outside `## Phases` naming an id that went (an R
 * the map knows or below the highest kept, a D below the highest kept).
 * Running it on its own result changes nothing.
 */
export function splitSpec(specText: string, mapText: string): Split | { fix: string[] } {
  const lines = specText.split("\n");
  const inPhases: boolean[] = [];
  const inCode: boolean[] = [];
  const declared = { R: [] as string[], D: [] as string[] };
  const phases: string[] = [];
  let section = "";
  let fenced = false;
  lines.forEach((raw, index) => {
    const line = bare(raw);
    const fence = /^\s*```/.test(line);
    const heading = fenced || fence ? null : /^## +(.*\S)\s*$/.exec(line);
    if (fence) fenced = !fenced;
    if (heading) section = heading[1];
    inPhases[index] = section === "Phases";
    inCode[index] = section === "Code";
    if (fenced || fence) return;
    const item = section === "Requirements" ? /^- (R\d+): /.exec(line) : section === "Decisions" ? /^- (D\d+): /.exec(line) : null;
    if (item) declared[item[1][0] as "R" | "D"].push(item[1]);
    const phase = section === "Phases" ? /^### (P\d+ - .*\S)\s*$/.exec(line) : null;
    if (phase) phases.push(phase[1]);
  });

  const fix: string[] = [];
  if (declared.R.length === 0) fix.push("FIX: Requirements holds no '- R<n>: ' item: the current phase keeps the R's it builds");
  for (const id of [...declared.R, ...declared.D].filter((each, index, all) => all.indexOf(each) !== index)) fix.push(`FIX: ${id} is declared twice`);
  const now = phases.findIndex((phase) => !phase.endsWith(BUILT));
  if (now < 0 || now === phases.length - 1) fix.push("FIX: '## Phases' holds no phase after the current one: the R's taken out of Requirements go there, under a new '### P<n> - <title>' heading");

  const to = new Map<string, string>();
  declared.R.forEach((id, index) => to.set(id, `R${index + 1}`));
  declared.D.forEach((id, index) => to.set(id, `D${index + 1}`));
  const mapped = new Set(mapEntries(mapText).flatMap(idsOf).map(baseOf));
  const highest = { R: Math.max(0, ...declared.R.map(num)), D: Math.max(0, ...declared.D.map(num)) };
  const gone = (id: string): boolean => num(id) < highest[id[0] as "R" | "D"] || mapped.has(id);

  const renumber = (text: string, index: number): string =>
    text.replace(/\b[RD]\d+\b/g, (id) => {
      const next = to.get(id);
      if (next !== undefined) return next;
      if (gone(id)) fix.push(`FIX: line ${index + 1}: names ${id}, which ${id[0] === "R" ? "Requirements" : "Decisions"} no longer holds: reword the line to stand without it`);
      return id;
    });
  const spec = lines.map((raw, index) => {
    if (inPhases[index]) return raw;
    if (!inCode[index]) return renumber(raw, index);
    const fields = bare(raw).split("|");
    const at = idsField(fields);
    if (at < 0) return raw;
    fields[at] = renumber(fields[at], index);
    return `${fields.join("|")}${raw.endsWith("\r") ? "\r" : ""}`;
  });
  if (fix.length > 0) return { fix };

  const map = mapText.split("\n").flatMap((raw) => {
    const line = bare(raw);
    if (line.trim() === "" || line.trimStart().startsWith("#")) return [raw];
    const fields = line.split("|");
    const at = idsField(fields);
    if (at < 0) return [raw];
    const old = fields[at].trim().split(/[\s,]+/);
    // A sub-item `R<n>.<k>` follows its R.
    const kept = [...new Set(old.flatMap((id) => { const next = to.get(baseOf(id)); return next === undefined ? [] : [`${next}${id.slice(baseOf(id).length)}`]; }))];
    if (kept.length === 0) return [];
    if (kept.join() === old.join()) return [raw];
    fields[at] = ` ${kept.join(", ")}${at === fields.length - 1 ? "" : " "}`;
    return [`${fields.join("|")}${raw.endsWith("\r") ? "\r" : ""}`];
  });

  return { spec: spec.join("\n"), map: map.join("\n"), now: phases[now], later: phases.slice(now + 1) };
}
