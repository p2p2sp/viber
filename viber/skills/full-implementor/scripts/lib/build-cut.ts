/*
 * build-cut.ts - the cut of one task: the one file its coder and its reviewer
 * are handed, holding the task, the requirements it covers, the technical
 * sections that bind it, what the tasks it is blocked by built and what those
 * it consumes will offer. The
 * sections are the plan's own; for a plan with a `Spec:` line, those of its spec.
 */

import { blockers } from "../../../full-planner/scripts/lib/plan-order.ts";
import { blocksOf, MOCKUP } from "../../../../scripts/lib/phase-dir.ts";
import { FIELDS, specSections, type Task } from "../../../full-planner/scripts/lib/plan-parse.ts";

// The sections handed to the tasks, in the order of the plan: each whole to every task, bar Contracts (see contractsOf). A decision is a choice of the whole change: one cut by `Covers` would miss the tasks it also binds.
const WHOLE = ["Out of scope", "Must not change", "Decisions", "Contracts", "Constraints", "Root cause", "Assumed"];
// An `R` in the prose of a contract, or a range of them: `R1-R3`, `R1-3`, with an en or em dash, `to` or `through` for the hyphen. Behind a sub-item only an end with its own `R` counts: `R1.1-2` names two sub-items of R1.
const NAMED_RE = /\bR(\d+)(?:(?:\.\d+)?[`*]*\s*(?:[-\u2013\u2014]|to|through)\s*[`*]*R(\d+)|[`*]*\s*(?:[-\u2013\u2014]|to|through)\s*(\d+))?\b/g;
const FIELD_RE = new RegExp(`^(${FIELDS.join("|")}):`);

/** One contract: its lines, and the numbers of the requirements its prose names, a range (NAMED_RE) as its two ends; `names` empty for a contract of every task. */
interface Contract {
  lines: string[];
  names: Array<[number, number]>;
}

export interface SpecCut {
  /** Each `- R<n>:` item of Requirements by id, its continuation lines included. */
  items: Map<string, string[]>;
  /** The body of each WHOLE section there is, Contracts left out. */
  sections: Map<string, string[]>;
  contracts: Contract[];
}

/** The lines with the blank ones at both ends cut. */
function trimmed(lines: string[]): string[] {
  const written = (line: string): boolean => line.trim() !== "";
  return lines.slice(Math.max(lines.findIndex(written), 0), lines.findLastIndex(written) + 1);
}

/** How far out a line opens a contract, 0 the outermost: a `###` to `######` heading, a paragraph (after a blank line or a code block), a top-level list item; null for a line that opens none. */
function rankOf(line: string, apart: boolean): number | null {
  const heading = /^(#{3,6}) /.exec(line);
  if (heading) return heading[1].length - 3;
  if (/^([-*+]|\d+[.)]) /.test(line)) return 5;
  return apart && /^[^\s|]/.test(line) ? 4 : null;
}

/**
 * The contracts of a Contracts section. A line opens a new one when it ranks at least as far out as the line that opened
 * the one at hand, so a list, table or code block below a paragraph belongs to it, and all below a heading to that heading.
 * Ids inside a code block are the shape's own text and name nothing, nor does an id outside `declared`: a contract
 * is handed to a task too many rather than lost.
 */
function contractsOf(body: string[], declared: number[]): Contract[] {
  const contracts: Contract[] = [];
  let rank = 0;
  const { inside } = blocksOf(body);
  let apart = true;
  for (const [index, line] of body.entries()) {
    const inBlock = inside[index];
    const found = inBlock ? null : rankOf(line, apart);
    if (contracts.length === 0 || (found !== null && found <= rank)) {
      contracts.push({ lines: [], names: [] });
      rank = found ?? 4;
    }
    const contract = contracts[contracts.length - 1];
    contract.lines.push(line);
    if (!inBlock) {
      for (const id of line.matchAll(NAMED_RE)) {
        const [from, to] = [Number(id[1]), Number(id[2] ?? id[3] ?? id[1])].sort((a, b) => a - b);
        if (declared.some((num) => num >= from && num <= to)) contract.names.push([from, to]);
      }
    }
    apart = line.trim() === "" || inBlock;
  }
  return contracts;
}

/** Reads what the tasks are cut from: a plan, or with `old` the spec of a plan with a `Spec:` line, whose contracts all bind every task. */
export function readSpec(text: string, old = false): SpecCut {
  const all = specSections(text);
  const items = new Map<string, string[]>();
  let item: string[] | null = null;
  for (const line of all.get("Requirements") ?? []) {
    const id = /^- (R\d+): /.exec(line);
    if (id) {
      item = [line];
      items.set(id[1], item);
    } else if (item !== null && (line.trim() === "" || /^\s/.test(line))) item.push(line);
    else item = null;
  }
  for (const [id, lines] of items) items.set(id, trimmed(lines));
  const sections = new Map<string, string[]>();
  for (const name of WHOLE) {
    const body = all.get(name);
    if (body !== undefined && name !== "Contracts") sections.set(name, trimmed(body));
  }
  const contracts = trimmed(all.get("Contracts") ?? []);
  return { items, sections, contracts: old ? [{ lines: contracts, names: [] }] : contractsOf(contracts, [...items.keys()].map((id) => Number(id.slice(1)))) };
}

/** The file of one task. `Model`, `Blocked-by` and `Consumes` are the script's, so they stay out; each DoD clause gets the number a finding cites. `mockup` is the path of the change's mockup, null when it has none: while an `R` names it, a task covering that `R` or carrying `UI` is handed the path. */
export function cutTask(task: Task, tasks: Task[], spec: SpecCut, mockup: string | null): string {
  const out = [`# T${task.num} - ${task.title}`];
  let inDod = false;
  let clause = 0;
  for (const line of task.block.slice(1)) {
    const field = FIELD_RE.exec(line);
    if (field) inDod = field[1] === "DoD";
    if (field && ["Model", "Blocked-by", "Consumes"].includes(field[1])) continue;
    const written = inDod ? /^- +(.*?)\s*$/.exec(line) : null;
    out.push(written ? `- DoD.${++clause}: ${written[1]}` : line);
  }

  const ids = (task.fields.get("Covers")?.value ?? "").split(",").map((id) => id.trim()).filter((id) => spec.items.has(id));
  const covered = ids.flatMap((id) => spec.items.get(id) ?? []);
  if (covered.length > 0) out.push("", "## Spec", "", ...covered);
  const drawn = (line: string): boolean => line.includes(MOCKUP);
  const ui = task.fields.has("UI") && [...spec.items.values()].some((lines) => lines.some(drawn));
  if (mockup !== null && (ui || covered.some(drawn))) out.push("", "## Mockup", "", mockup);
  const nums = ids.map((id) => Number(id.slice(1)));
  const contracts = spec.contracts.filter(({ names }) => names.length === 0 || names.some(([from, to]) => nums.some((num) => num >= from && num <= to)));
  for (const name of WHOLE) {
    const body = name === "Contracts" ? trimmed(contracts.flatMap((contract) => contract.lines)) : (spec.sections.get(name) ?? []);
    if (body.length > 0) out.push("", `## ${name}`, "", ...body);
  }

  const named = (nums: number[]): Task[] => nums.flatMap((num) => tasks.find((each) => each.num === num) ?? []);
  const fieldsOf = (each: Task, names: string[]): string[] => names.flatMap((name) => (each.fields.has(name) ? [`${name}: ${each.fields.get(name)?.value}`] : []));
  const before = named(blockers(task));
  if (before.length > 0) out.push("", "## Built before");
  for (const each of before) out.push("", `### T${each.num} - ${each.title}`, ...fieldsOf(each, ["Delivers", "Files", "Produces"]));
  const beside = named([...(task.fields.get("Consumes")?.value ?? "").matchAll(/\bT(\d+)\b/g)].map((match) => Number(match[1])));
  if (beside.length > 0) out.push("", "## Built beside");
  for (const each of beside) out.push("", `### T${each.num} - ${each.title}`, ...fieldsOf(each, ["Produces"]));
  return `${out.join("\n")}\n`;
}
