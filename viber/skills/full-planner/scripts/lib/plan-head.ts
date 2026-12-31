/*
 * plan-head.ts - every rule a script can hold what stands above the tasks of a
 * plan draft to: the title and the sections with the requirements and the
 * technical facts. Each break is one `FIX:` line naming the line, each gap one
 * `OPEN:` line. The rules live in the header of ../plan.ts.
 */

import type { Plan, Section } from "./plan-parse.ts";
import { blocksOf, PHASE_HEADING_RE } from "../../../../scripts/lib/phase-dir.ts";

/** The sections a plan may hold above `## Order` and `## Tasks`, in their order. */
export const SECTIONS = ["Requirements", "Out of scope", "Must not change", "Decisions", "Contracts", "Constraints", "Tests", "Root cause", "Assumed", "Code"];
const MANDATORY = ["Requirements", "Out of scope"];

// The gap marker in backticks: a line naming the marker, not a gap, unless a question follows it.
const MENTION = "`[?]`";
// directory/.../name.ext, the extension starting with a letter so "1/2.5" passes.
const PATH_RE = /^(~|\.{1,2})?\/?([A-Za-z0-9_.@-]+\/)+[A-Za-z0-9_.-]*\.[A-Za-z][A-Za-z0-9]*$/;
// A line of Code: a path, what is there today, the R ids.
const CODE_RE = /^- [^|]+\|.+\| *(R\d+(?:\.\d+)?(?:[ ,]+R\d+(?:\.\d+)?)*) *$/;

/** Whether a line carries the gap marker `[?]`: a question nobody answered. */
function isGap(line: string): boolean {
  const at = line.indexOf(MENTION);
  const behind = at < 0 ? "" : line.slice(at + MENTION.length).replaceAll(MENTION, "");
  return line.replaceAll(MENTION, "").includes("[?]") || behind.includes("?");
}

/** The first file path of a line, the punctuation and markdown around it cut; none in a link. */
function pathIn(line: string): string | undefined {
  return line
    .split(/\s+/)
    .filter((token) => !token.includes("://"))
    .map((token) => token.replace(/^[`"'([<*]+/, "").replace(/[`"')\]>*,;:.!?]+$/, ""))
    .find((token) => PATH_RE.test(token));
}

const placeholder = (text: string): boolean => text.includes("{{") || text.includes("}}");

/** Checks the title and the sections of a parsed draft; the tasks are plan-check.ts's. */
export function checkHead(plan: Plan): { fix: string[]; open: string[] } {
  const fix: string[] = [];
  const open = plan.open.map((entry) => ({ line: entry.line, text: entry.value }));
  const say = (line: number, text: string) => fix.push(`FIX: line ${line}: ${text}`);

  if (plan.title === null) say(1, "the first line must be the title: '# <title>'");
  else if (placeholder(plan.title)) say(1, "a template placeholder is left in the title: fill it");
  for (const line of plan.above) say(line, "only the title and OPEN: lines stand outside the sections and the tasks: move it into one or drop it");

  // The R items above the section at hand: a line of Code names one of them.
  let requirements = new Set<number>();
  let last = -1;
  const seen = new Set<string>();
  for (const section of plan.sections) {
    const at = SECTIONS.indexOf(section.name);
    if (at < 0) say(section.line, `unknown section '${section.name}': a plan holds only ${SECTIONS.join(", ")} and Tasks`);
    else {
      if (seen.has(section.name)) say(section.line, `section '${section.name}' appears twice`);
      else if (at < last) say(section.line, `section '${section.name}' is out of order: ${SECTIONS.join(", ")}`);
      last = at;
      seen.add(section.name);
    }
    if (section.lines.every((entry) => entry.value.trim() === "")) say(section.line, `section '${section.name}' is empty: fill it or remove its heading`);
    const items = checkSection(section, requirements, say, (line, text) => open.push({ line, text }));
    if (section.name === "Requirements") requirements = items;
  }
  for (const name of MANDATORY) if (!seen.has(name)) fix.push(`FIX: mandatory section '${name}' is missing`);
  return { fix, open: open.sort((a, b) => a.line - b.line).map((entry) => `OPEN: line ${entry.line}: ${entry.text}`) };
}

/**
 * Checks the lines of one section and returns the numbers of its `R` or `D` items; `requirements` are those of the R items
 * above it. A number may be missing: the code map names an R by it, so the one of an R that went is never given again.
 */
function checkSection(section: Section, requirements: Set<number>, say: (line: number, text: string) => void, gap: (line: number, text: string) => void): Set<number> {
  const letter = section.name === "Requirements" ? "R" : section.name === "Decisions" ? "D" : null;
  const itemRe = new RegExp(`^- ${letter}(\\d+): \\S`);
  const items = new Set<number>();
  let last = 0;
  let places = 0;
  const { inside, open } = blocksOf(section.lines.map((entry) => entry.value));
  for (const [index, { value: line, line: n }] of section.lines.entries()) {
    if (inside[index] && !inside[index - 1] && section.name !== "Contracts") say(n, "code block outside Contracts");
    // A code block's content is a contract shape, not prose: nothing below applies.
    if (inside[index] || line.trim() === "") continue;
    if (placeholder(line)) say(n, "a template placeholder is left: fill it");
    if (isGap(line)) gap(n, line.trim());

    const place = letter === "R" ? /^\s+- (R\d+\.\d+): \S/.exec(line) : null;
    if (letter !== null && !/^\s/.test(line)) {
      // The map check and the build read these two sections by item: any other line reaches no task.
      const item = itemRe.exec(line);
      if (item === null) say(n, `line is no '- ${letter}<n>: ' item: make it one, or indent it under its item`);
      else {
        if (Number(item[1]) <= last) say(n, `${letter}${item[1]} stands below ${letter}${last}: number the items upwards, each number once`);
        last = Number(item[1]);
        items.add(last);
      }
      places = 0;
    } else if (place) {
      const [r, k] = place[1].slice(1).split(".").map(Number);
      if (r !== last || k <= places) say(n, `${place[1]} is out of place: a sub-item of R${last} is R${last}.<k>, numbered upwards, each number once`);
      places = k;
    } else if (letter === "R" && /^\s+- R\d+\./.test(line)) say(n, "sub-item must be '  - R<n>.<k>: <place or case>'");

    if (section.name === "Code") {
      const code = CODE_RE.exec(line);
      if (code === null) say(n, "line of Code must be '- <path>[:<lines>] | <what is there today> | <R ids>'");
      else for (const id of code[1].split(/[ ,]+/)) {
        const num = Number(id.slice(1).split(".")[0]);
        if (!requirements.has(num)) say(n, `Code names R${num}, which Requirements does not hold`);
      }
    } else if (section.name !== "Contracts") {
      const path = pathIn(line);
      if (path !== undefined) say(n, `file path '${path}': above the tasks a plan names files only in '## Code' and '## Contracts'`);
    }
  }
  if (open !== null) say(section.lines[open.line].line, "code block never closed");
  if (letter !== null && items.size === 0) say(section.line, `${section.name} holds no '- ${letter}1: ' item`);
  return items;
}

/** The `FIX:` lines of a phases file, `name` its path as printed: every `###` line outside a code block is `### P<n> - <title>`, numbered from P1 without gaps, at least one. */
export function phasesFix(text: string, name: string): string[] {
  const fix: string[] = [];
  const say = (line: number, problem: string) => fix.push(`FIX: line ${line} of ${name}: ${problem}`);
  const lines = text.split(/\r?\n/);
  const { inside, open } = blocksOf(lines);
  let phases = 0;
  lines.forEach((line, index) => {
    if (!inside[index] && line.startsWith("###")) {
      const phase = PHASE_HEADING_RE.exec(line);
      if (phase === null) {
        say(index + 1, "phase heading must be '### P<n> - <title>'");
        return;
      }
      if (Number(phase[1]) !== phases + 1) say(index + 1, `expected P${phases + 1}, found P${phase[1]}: number from 1 without gaps`);
      phases = Number(phase[1]);
    }
  });
  if (open !== null) say(open.line + 1, "code block never closed");
  if (phases === 0) say(1, "holds no '### P1 - <title>' heading");
  return fix;
}
