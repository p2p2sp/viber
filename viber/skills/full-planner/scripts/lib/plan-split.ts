/*
 * plan-split.ts - what each R weighs in a code map, and the split of a plan
 * draft its maps or its tasks proved too large: the plan writer moves the R's
 * of a later phase out of Requirements into a new phase of the slice it holds, this
 * writes that phase into `phases.md` of the change,
 * closes the gaps in the ids, cuts the tasks written before and cuts the code
 * map to the R's that stay, so the run goes on with no second mapping of the
 * code. The contract lives in the header of ../plan.ts.
 */

import { baseOf, entryFiles, idsField, idsOf, mapEntries } from "./plan-check.ts";
import { parsePlan } from "./plan-parse.ts";
import { blocksOf, BUILT, headingsOf, LATER_HEADING, PHASE_HEADING_RE } from "../../../../scripts/lib/phase-dir.ts";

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
  const phases: { title: string; body: string[] }[] = [];
  for (const [index, line] of lines.entries()) {
    const title = !inside[index] && PHASE_HEADING_RE.test(line) ? line.slice(line.indexOf(" - ") + 3) : null;
    if (title !== null) phases.push({ title: title.endsWith(BUILT) ? title.slice(0, -BUILT.length) : title, body: [] });
    else (phases.length === 0 ? shared : phases[phases.length - 1].body).push(line);
  }
  const block = (lines: string[]): string => lines.join("\n").replace(/^\n+|\n+$/g, "");
  return { shared: block(shared), phases: phases.map((phase) => ({ ...phase, body: block(phase.body) })) };
}

/** A slice without its list of later titles, wherever the writer put the new phase: below the list or above it. */
function withoutLater(slice: string): string {
  const lines = slice.split(/\r?\n/);
  const { inside } = blocksOf(lines);
  let listed = false;
  return lines
    .filter((line, index) => {
      if (!inside[index] && /^#{1,3} /.test(line)) listed = line.trimEnd() === LATER_HEADING;
      return !listed;
    })
    .join("\n");
}

/**
 * The phases file with a split written into it: the phases of `slice`, the
 * current one and the new one the writer put below it, take the place of the
 * current phase of `before` (the file as `sizes` saw it), or follow its last
 * phase when all are built; the phases behind are numbered on, no other line
 * changes. No phases file before (null): the slice is the file. `fix` when the
 * slice holds no such two phases or lost a shared fact.
 */
function joinSplit(before: string | null, slice: string): { text: string } | { fix: string[] } {
  const own = phasesOf(withoutLater(slice));
  const fix: string[] = [];
  if (blocksOf(slice.split("\n").map(bare)).open !== null) fix.push("FIX: the phases file holds a code block never closed");
  if (own.phases.length !== 2) fix.push(`FIX: the phases file holds ${own.phases.length} phases: it holds the current one and, right below it, one new '### P<n> - <title>' with the R's taken out of Requirements`);
  if (before !== null && own.shared !== phasesOf(before).shared) fix.push("FIX: the shared facts of the phases file changed: restore them as they were before the split");
  if (fix.length > 0) return { fix };

  const eol = before?.includes("\r\n") ? "\r\n" : "\n";
  const lines = (before ?? own.shared).trimEnd().split(/\r?\n/);
  const headings = headingsOf(lines.join("\n"));
  const at = headings.findIndex((heading) => !heading.built);
  const first = at < 0 ? headings.length + 1 : headings[at].phase;
  const end = at < 0 ? lines.length : headings[at].line;
  const behind = at < 0 ? [] : headings.slice(at + 1);
  for (const { phase, line } of behind) lines[line] = lines[line].replace(/^### P\d+/, `### P${phase + 1}`);
  const head = lines.slice(0, end).join("\n").trimEnd();
  const blocks = own.phases.map(({ title, body }, index) => `### P${first + index} - ${title}${body === "" ? "" : `\n\n${body}`}`);
  const rest = behind.length === 0 ? "" : lines.slice(behind[0].line).join("\n");
  return { text: `${[head, ...blocks, rest].filter((part) => part !== "").join("\n\n")}\n`.replaceAll("\n", eol) };
}

export interface Split {
  draft: string;
  map: string;
  /** The current phase, `P<n> - <title>`. */
  now: string;
  /** The phases after it. */
  later: string[];
  /** The new text of the phases file. */
  phases: string;
}

/**
 * A split draft and its code map made whole again. The R and D items the
 * draft still declares are numbered from 1 in their order, every
 * `R<n>`/`D<n>` above its tasks following, of a `## Code` line only those of
 * its ids field (its path and its text are the code's), a code block left as
 * it is (its ids are the shape's own text); `## Tasks` with all
 * below it goes, void once the R's change; a map entry keeps the R's the draft still holds and goes when it
 * holds none. `slice` is what the writer was handed of the phases file, the
 * new phase in it, `before` the whole file as `sizes` saw it (null: none
 * then): joinSplit makes the new one of both. `fix` instead,
 * nothing changed, when the split is not one: no R left, an id declared twice,
 * a slice joinSplit refuses, a bare
 * number behind an id that may end a range whose ids change, or a line
 * naming an id that went (an R the map knows or below the highest kept, a D
 * below the highest kept).
 * Running it on its own result changes nothing.
 */
export function splitDraft(draftText: string, mapText: string, slice: string, before: string | null): Split | { fix: string[] } {
  const plan = parsePlan(draftText);
  const all = draftText.split("\n");
  const lines = plan.tasksLine === 0 ? all : all.slice(0, plan.tasksLine - 1);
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
  const fix: string[] = [];
  if (declared.R.length === 0) fix.push("FIX: Requirements holds no '- R<n>: ' item: the current phase keeps the R's it builds");
  for (const id of [...declared.R, ...declared.D].filter((each, index, all) => all.indexOf(each) !== index)) fix.push(`FIX: ${id} is declared twice`);
  const joined = joinSplit(before, slice);
  if ("fix" in joined) fix.push(...joined.fix);

  const to = new Map<string, string>();
  for (const [index, id] of declared.R.entries()) to.set(id, `R${index + 1}`);
  for (const [index, id] of declared.D.entries()) to.set(id, `D${index + 1}`);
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
    if (inShape[index]) return [raw];
    if (!inCode[index]) return [renumber(raw, index)];
    const fields = bare(raw).split("|");
    const at = idsField(fields);
    if (at < 0) return [raw];
    fields[at] = renumber(fields[at], index);
    return [`${fields.join("|")}${raw.endsWith("\r") ? "\r" : ""}`];
  });
  if ("fix" in joined || fix.length > 0) return { fix };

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
  const [now, ...later] = headingsOf(joined.text).filter((heading) => !heading.built).map(({ phase, title }) => `P${phase} - ${title}`);
  return { draft, map: map.join("\n"), now, later, phases: joined.text };
}
