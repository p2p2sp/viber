/*
 * plan-split.ts - what each R weighs in a code map, and the split of a plan
 * draft its maps or its tasks proved too large: the plan writer moves the R's
 * of a later phase out of Requirements into `phases.md` of the change, this
 * closes the gaps in the ids, cuts the tasks written before and cuts the code
 * map to the R's that stay, so the run goes on with no second mapping of the
 * code. The contract lives in the header of ../plan.ts.
 */

import { baseOf, entryFiles, idsField, idsOf, mapEntries } from "./plan-check.ts";
import { parsePlan } from "./plan-parse.ts";
import { blocksOf } from "../../../../scripts/lib/phase-dir.ts";

const BUILT = " (built)";
// An id in the text, with the bare number behind it that the build reads as the end of a range (`R2-4`, `R2 to 4`: NAMED_RE of build-cut.ts), though it may be a quantity (`R2 to 4 attempts`).
const NAMED_RE = /\b([RD]\d+)\b(?:[`*]*\s*(?:[-\u2013\u2014]|to|through)\s*[`*]*(\d+)\b)?/g;

const num = (id: string): number => Number(id.slice(1));
const bare = (line: string): string => line.replace(/\r$/, "");

interface Size {
  entries: number;
  read: number;
  files: Set<string>;
}

/** What each R of a code map weighs, and the map as a whole: an entry counts for every R it carries, `files` are the files its entries name, a glob as the tree files it matches. */
function sizesOf(map: string, tree: string[]): { sizes: Map<string, Size>; all: Size } {
  const sizes = new Map<string, Size>();
  const all: Size = { entries: 0, read: 0, files: new Set<string>() };
  for (const line of mapEntries(map)) {
    const read = /\|\s*read\s*$/.test(line);
    const files = entryFiles(line, tree);
    all.entries++;
    if (read) all.read++;
    for (const file of files) all.files.add(file);
    for (const id of new Set(idsOf(line).map(baseOf))) {
      const size = sizes.get(id) ?? { entries: 0, read: 0, files: new Set<string>() };
      size.entries++;
      if (read) size.read++;
      for (const file of files) size.files.add(file);
      sizes.set(id, size);
    }
  }
  return { sizes, all };
}

export interface Heaviest {
  id: string;
  count: number;
}

/** Per measure, the R of a code map that weighs most and its weight, the lowest id of equals: what no split brings the map under. Null for a map naming no R. */
export function heaviest(map: string, tree: string[]): Record<"entries" | "read" | "files", Heaviest> | null {
  const sizes = [...sizesOf(map, tree).sizes].sort(([a], [b]) => num(a) - num(b));
  if (sizes.length === 0) return null;
  const top = (of: (size: Size) => number): Heaviest => sizes.reduce<Heaviest>((most, [id, size]) => (of(size) > most.count ? { id, count: of(size) } : most), { id: sizes[0][0], count: of(sizes[0][1]) });
  return { entries: top((size) => size.entries), read: top((size) => size.read), files: top((size) => size.files.size) };
}

/**
 * One `SIZE: R<n> | <e> entries | <r> read | <f> files` line per R of a code
 * map, in id order: the sizes sum past the map (sizesOf). The `BUDGET:` line
 * above them is each limit scaled by that overlap: what the sizes of the R's
 * a split keeps may sum to.
 */
export function sizeLines(map: string, tree: string[], maxEntries: number, maxRead: number, maxFiles: number): string[] {
  const { sizes, all } = sizesOf(map, tree);
  if (sizes.size === 0) return [];
  const total = (of: (size: Size) => number): number => [...sizes.values()].reduce((sum, size) => sum + of(size), 0);
  const scaled = (limit: number, sum: number, whole: number): number => (whole === 0 ? limit : Math.max(limit, Math.floor((limit * sum) / whole)));
  return [
    `BUDGET: ${scaled(maxEntries, total((size) => size.entries), all.entries)} entries | ${scaled(maxRead, total((size) => size.read), all.read)} read | ${scaled(maxFiles, total((size) => size.files.size), all.files.size)} files`,
    ...[...sizes].sort(([a], [b]) => num(a) - num(b)).map(([id, size]) => `SIZE: ${id} | ${size.entries} entries | ${size.read} read | ${size.files.size} files`),
  ];
}

interface Phase {
  title: string;
  built: boolean;
  body: string;
}

/** The `Phases: <path>` line of a spec or a landed plan, outside a code block: the path as written; null with none. */
export function phasesLine(specText: string): string | null {
  const lines = specText.split("\n").map(bare);
  const { inside } = blocksOf(lines);
  for (const [index, line] of lines.entries()) {
    const found = inside[index] ? null : /^Phases: *(.*\S)\s*$/.exec(line);
    if (found) return found[1];
  }
  return null;
}

/** A phases file: its shared facts and its phases, each text cut of trailing blanks and of blank lines at its ends. */
function phasesOf(text: string): { shared: string; phases: Phase[] } {
  const lines = text.split("\n").map((line) => bare(line).trimEnd());
  const { inside } = blocksOf(lines);
  const shared: string[] = [];
  const phases: { title: string; built: boolean; body: string[] }[] = [];
  for (const [index, line] of lines.entries()) {
    const phase = inside[index] ? null : /^### P\d+ - (.*\S)$/.exec(line);
    if (phase) phases.push({ title: phase[1].endsWith(BUILT) ? phase[1].slice(0, -BUILT.length) : phase[1], built: phase[1].endsWith(BUILT), body: [] });
    else (phases.length === 0 ? shared : phases[phases.length - 1].body).push(line);
  }
  const block = (lines: string[]): string => lines.join("\n").replace(/^\n+|\n+$/g, "");
  return { shared: block(shared), phases: phases.map((phase) => ({ ...phase, body: block(phase.body) })) };
}

/**
 * The `FIX:` lines of a split that lost or changed what the phases file held
 * before it (`before`, the file as `sizes` saw it): the shared facts and
 * every phase but the current one stay as they were, a phase behind it only
 * renumbered, and one new unbuilt phase comes right after it. The current
 * phase may change but stays unbuilt. No phases file before, or one with no
 * unbuilt phase, had no split to lose.
 */
function phaseFix(before: string | null, after: string): string[] {
  const old = before === null ? null : phasesOf(before);
  const current = old === null ? -1 : old.phases.findIndex((phase) => !phase.built);
  if (old === null || current < 0) return [];
  const now = phasesOf(after);
  const restore = "restore it as it was before the split";
  if (now.phases.length !== old.phases.length + 1) return [`FIX: the phases file holds ${now.phases.length} phases: it keeps the ${old.phases.length} it had before the split, P${current + 1} the current one, and gains one new phase right after it`];
  const fix: string[] = [];
  if (now.shared !== old.shared) fix.push(`FIX: the shared facts of the phases file changed: restore them as they were before the split`);
  const same = (a: Phase, b: Phase): boolean => a.title === b.title && a.built === b.built && a.body === b.body;
  const name = (phase: Phase, num: number): string => `'P${num} - ${phase.title}${phase.built ? BUILT : ""}'`;
  old.phases.forEach((phase, index) => {
    if (index < current && !same(now.phases[index], phase)) fix.push(`FIX: P${index + 1} must stay ${name(phase, index + 1)}: ${restore}`);
    if (index > current && !same(now.phases[index + 1], phase)) fix.push(`FIX: P${index + 2} must be ${name(phase, index + 1)}, renumbered only: ${restore}`);
  });
  for (const at of [current, current + 1]) if (now.phases[at].built) fix.push(`FIX: P${at + 1} is not built: take ' (built)' off its heading`);
  return fix;
}

export interface Split {
  draft: string;
  map: string;
  /** The current phase, `P<n> - <title>`. */
  now: string;
  /** The phases after it. */
  later: string[];
}

/**
 * A split draft and its code map made whole again. The R and D items the
 * draft still declares are numbered from 1 in their order, every
 * `R<n>`/`D<n>` above its tasks following, of a `## Code` line only those of
 * its ids field (its path and its text are the code's), a code block left as
 * it is (its ids are the shape's own text); `## Tasks` with all
 * below it and the `Dropped:` and `Unmapped:` lines go, void once the R's
 * change; a map entry keeps the R's the draft still holds and goes when it
 * holds none. `phasesText` is the phases file of the change, `before` that
 * file as `sizes` saw it (null: none then); neither is written. `fix` instead,
 * nothing changed, when the split is not one: no R left, an id declared twice,
 * no phase after the current one (the first heading not ending in ` (built)`),
 * the phases file lost or changed against `before` (phaseFix), a bare
 * number behind an id that may end a range whose ids change, or a line
 * naming an id that went (an R the map knows or below the highest kept, a D
 * below the highest kept).
 * Running it on its own result changes nothing.
 */
export function splitDraft(draftText: string, mapText: string, phasesText: string, before: string | null): Split | { fix: string[] } {
  const plan = parsePlan(draftText);
  const all = draftText.split("\n");
  const lines = plan.tasksLine === 0 ? all : all.slice(0, plan.tasksLine - 1);
  const cut = new Set([...plan.dropped, ...plan.unmapped].map((entry) => entry.line - 1));
  const inCode: boolean[] = [];
  const { inside: inShape } = blocksOf(lines);
  const declared = { R: [] as string[], D: [] as string[] };
  let section = "";
  lines.forEach((raw, index) => {
    const line = bare(raw);
    const heading = inShape[index] ? null : /^## +(.*\S)\s*$/.exec(line);
    if (heading) section = heading[1];
    inCode[index] = section === "Code";
    if (inShape[index]) return;
    const item = section === "Requirements" ? /^- (R\d+): /.exec(line) : section === "Decisions" ? /^- (D\d+): /.exec(line) : null;
    if (item) declared[item[1][0] as "R" | "D"].push(item[1]);
  });
  const headings: string[] = [];
  const phasesLines = phasesText.split("\n").map(bare);
  const { inside } = blocksOf(phasesLines);
  for (const [index, line] of phasesLines.entries()) {
    const phase = inside[index] ? null : /^### (P\d+ - .*\S)\s*$/.exec(line);
    if (phase) headings.push(phase[1]);
  }

  const fix: string[] = [];
  if (declared.R.length === 0) fix.push("FIX: Requirements holds no '- R<n>: ' item: the current phase keeps the R's it builds");
  for (const id of [...declared.R, ...declared.D].filter((each, index, all) => all.indexOf(each) !== index)) fix.push(`FIX: ${id} is declared twice`);
  const now = headings.findIndex((phase) => !phase.endsWith(BUILT));
  if (now < 0 || now === headings.length - 1) fix.push("FIX: the phases file holds no phase after the current one: the R's taken out of Requirements go there, under a new '### P<n> - <title>' heading");
  else fix.push(...phaseFix(before, phasesText));

  const to = new Map<string, string>();
  declared.R.forEach((id, index) => to.set(id, `R${index + 1}`));
  declared.D.forEach((id, index) => to.set(id, `D${index + 1}`));
  const mapped = new Set(mapEntries(mapText).flatMap(idsOf).map(baseOf));
  const highest = { R: Math.max(0, ...declared.R.map(num)), D: Math.max(0, ...declared.D.map(num)) };
  const gone = (id: string): boolean => num(id) < highest[id[0] as "R" | "D"] || mapped.has(id);

  const renumber = (text: string, index: number): string => {
    const renamed = (id: string): string => {
      const next = to.get(id);
      if (next !== undefined) return next;
      if (gone(id)) fix.push(`FIX: line ${index + 1}: names ${id}, which ${id[0] === "R" ? "Requirements" : "Decisions"} no longer holds: reword the line to stand without it`);
      return id;
    };
    return text.replace(NAMED_RE, (whole, id: string, bareEnd: string | undefined) => {
      const end = `${id[0]}${bareEnd}`;
      // Whether it is an id or a quantity only the writer can tell: never renumbered on a guess.
      if (bareEnd !== undefined && Number(bareEnd) > num(id) && (to.has(end) ? to.get(end) !== end : gone(end))) fix.push(`FIX: line ${index + 1}: '${whole}' reads as a range of ids: write its end as ${end}, or reword a quantity so that it does not follow the id`);
      return `${renamed(id)}${whole.slice(id.length)}`;
    });
  };
  const kept = lines.flatMap((raw, index) => {
    if (cut.has(index)) return [];
    if (inShape[index]) return [raw];
    if (!inCode[index]) return [renumber(raw, index)];
    const fields = bare(raw).split("|");
    const at = idsField(fields);
    if (at < 0) return [raw];
    fields[at] = renumber(fields[at], index);
    return [`${fields.join("|")}${raw.endsWith("\r") ? "\r" : ""}`];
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

  const draft = plan.tasksLine === 0 ? kept.join("\n") : `${kept.join("\n").trimEnd()}\n`;
  return { draft, map: map.join("\n"), now: headings[now], later: headings.slice(now + 1) };
}
