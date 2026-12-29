/*
 * simple-stages.ts - the stages of a simple plan: one `## <n>. <goal>` heading
 * each, in plan order, with the paths of the `Files:` line under it, and the
 * cut of one stage: the one file its coder is handed. The rule of the cut
 * lives in the header of ../simple.ts. A line inside a code block is text,
 * never a heading or a field.
 */

export interface Stage {
  num: number;
  goal: string;
  files: string[];
}

/** One stage as written: its fields and the facts under its heading. */
interface Section extends Stage {
  /** The value of its `Screen:` line, what of the mockup it builds; null with none. */
  screen: string | null;
  facts: string[];
}

/** The line that opens or closes a code block; one that closes on itself (```` ```npm test``` ````) is text. */
const FENCE_RE = /^\s*```[^`]*$/;
/** A line above the first `## ` heading the script reads for itself, no fact of the change: the first of each key, unindented. */
const SCRIPT_LINE = /^(?:(Invoke the viber:simple-implementor skill)\b|(?:[-*]\s+)?(Plan|Issue|Mockup|Understanding|Phases|Gaps of):)/;
/** The mark of a fact that binds some stages only: `[stage 2] `, `[stages 1, 3-5] `. */
const MARK = /^(?:[-*]\s+)?\[stages?\s+(\d+(?:\s*-\s*\d+)?(?:\s*(?:,|and)\s*\d+(?:\s*-\s*\d+)?)*)\s*\]/i;

/** The plan as its stages and the lines that lie under none of them; the `## Phases` section, the record of a split, is in neither. `open`: a code block is never closed, so what follows it was read as text. */
function read(text: string): { stages: Section[]; shared: string[]; open: boolean } {
  const stages: Section[] = [];
  const shared: string[] = [];
  let into: string[] | null = shared;
  let fenced = false;
  let head = true;
  const seen = new Set<string>();
  for (const line of text.split(/\r?\n/)) {
    const fence = FENCE_RE.test(line);
    const inBlock = fenced || fence;
    if (fence) fenced = !fenced;
    if (!inBlock && line.startsWith("## ")) {
      head = false;
      const heading = /^## +(\d+)\. +(\S.*?)\s*$/.exec(line);
      if (heading !== null) {
        stages.push({ num: Number(heading[1]), goal: heading[2], files: [], screen: null, facts: [] });
        into = stages[stages.length - 1].facts;
        continue;
      }
      into = /^## +Phases\s*$/.test(line) ? null : shared;
    }
    const last = stages.at(-1);
    if (!inBlock && last !== undefined && into === last.facts) {
      const files = /^Files:\s*(.*?)\s*$/.exec(line);
      if (files !== null && last.files.length === 0) {
        last.files = files[1]
          .split(",")
          .map((path) => path.trim().replace(/^`|`$/g, "").replaceAll("\\", "/"))
          .filter((path) => path !== "");
        continue;
      }
      const screen = /^(?:[-*]\s+)?Screen:\s*(\S.*?)\s*$/.exec(line);
      if (screen !== null && last.screen === null) {
        last.screen = screen[1];
        continue;
      }
    }
    const own = head && !inBlock ? SCRIPT_LINE.exec(line) : null;
    const key = own?.[1] ?? own?.[2];
    if (key === undefined || seen.has(key)) into?.push(line);
    else seen.add(key);
  }
  return { stages, shared, open: fenced };
}

/** The stages in plan order; none when the plan holds no stage heading. */
export const parseStages = (text: string): Stage[] => read(text).stages.map(({ num, goal, files }) => ({ num, goal, files }));

/** True for a plan with a code block never closed: its later stages would be read as text of that block. */
export const unclosedBlock = (text: string): boolean => read(text).open;

/** The stages a marked line names; null for a line with no mark or naming a stage the plan lacks: it binds every stage, so no fact is lost. */
function markedFor(line: string, known: number[]): number[] | null {
  const mark = MARK.exec(line);
  if (mark === null) return null;
  const nums = mark[1].split(/,|and/).flatMap((part) => {
    const [from, to = from] = part.split("-").map((num) => Number(num));
    return known.filter((num) => num >= from && num <= to).length === to - from + 1 ? known.filter((num) => num >= from && num <= to) : [NaN];
  });
  return nums.some(Number.isNaN) ? null : nums;
}

/** The shared lines that bind the stage `num`: all but the facts marked for other stages, each with the indented lines and the code block right below it. */
function sharedFor(shared: string[], num: number, known: number[]): string[] {
  const out: string[] = [];
  let only: number[] | null = null;
  let fenced = false;
  for (const line of shared) {
    const fence = FENCE_RE.test(line);
    if (!fenced && !fence && !/^\s+\S/.test(line)) only = markedFor(line, known);
    if (fence) fenced = !fenced;
    if (only === null || only.includes(num)) out.push(line);
  }
  return out;
}

/** The lines with the blank ones at both ends cut. */
function trimmed(lines: string[]): string[] {
  const written = (line: string): boolean => line.trim() !== "";
  return lines.slice(Math.max(lines.findIndex(written), 0), lines.findLastIndex(written) + 1);
}

/** The file of the stage at `index`, and whether its coder is handed the mockup: a stage with a `Screen:` line, or every stage of a plan with no such line. */
export function cutStage(text: string, index: number): { text: string; mockup: boolean } {
  const { stages, shared } = read(text);
  const stage = stages[index];
  const files = (each: Section): string[] => (each.files.length === 0 ? [] : [`Files: ${each.files.join(", ")}`]);
  const out = [`# Stage ${stage.num} - ${stage.goal}`, ...files(stage), ...(stage.screen === null ? [] : [`Screen: ${stage.screen}`])];
  const section = (title: string, body: string[]): void => {
    if (body.length > 0) out.push("", `## ${title}`, "", ...body);
  };
  section("Facts of this stage", trimmed(stage.facts));
  section("Shared facts", trimmed(sharedFor(shared, stage.num, stages.map((each) => each.num))));
  section("Built before", stages.slice(0, index).map((each) => [`- Stage ${each.num} - ${each.goal}`, ...files(each)].join(" | ")));
  section("Built later, not by you", stages.slice(index + 1).map((each) => `- Stage ${each.num} - ${each.goal}`));
  return { text: `${out.join("\n")}\n`, mockup: stage.screen !== null || stages.every((each) => each.screen === null) };
}
