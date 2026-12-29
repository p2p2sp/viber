/*
 * plan-parse.ts - reads the text of a plan into its sections and its tasks. It
 * judges nothing: every line it cannot place is kept with its number for
 * plan-head.ts and plan-check.ts.
 */

/** The task field names, in the order the template gives them. `DoD` opens the clause list. */
export const FIELDS = ["Delivers", "Covers", "Files", "Blocked-by", "TDD", "Tests", "Seam", "Hard", "UI", "Model", "DoD", "Verify"];

export interface Field {
  value: string;
  line: number;
}

export interface Task {
  /** The number of `T<n>` as written. */
  num: number;
  title: string;
  /** The 1-based line of the `### T<n> - <title>` heading. */
  line: number;
  /** The first occurrence of each field. */
  fields: Map<string, Field>;
  /** The names of the fields written more than once. */
  repeated: string[];
  /** The `- ` clauses under `DoD:`, the marker cut. */
  dod: string[];
  /** The lines that are no field, no clause and not blank. */
  stray: number[];
  /** The raw lines of the block, heading first, trailing blank lines cut. */
  block: string[];
}

/** A `## <name>` section above `## Tasks`: the requirements and the technical part of the plan. */
export interface Section {
  name: string;
  /** The 1-based line of the heading. */
  line: number;
  /** The raw lines below the heading, blank ones too, each with its number; the marker lines are left out. */
  lines: Field[];
}

export interface Plan {
  /** The text of the first `# ` heading, null when the first written line is no such heading. */
  title: string | null;
  /** The `OPEN:` lines above `## Tasks`, in a section or not, as the other marker lines; one inside a code block is none. */
  open: Field[];
  /** The `Dropped: <map path> | <Out of scope item>` and `Dropped: <map path> | no change: <why>` lines above `## Tasks`, the label cut: code-map entries whose change the plan puts out of scope, or whose file no R changes. */
  dropped: Field[];
  /** The `Unmapped: <path> | <R ids>` lines above `## Tasks`, the label cut: files an R needs that the code map lacks. */
  unmapped: Field[];
  /** The written lines no section and no task holds, the title left out. */
  above: number[];
  /** The sections above `## Tasks`, in file order. A heading inside a code block opens none. */
  sections: Section[];
  /** The line of `## Tasks`, 0 when missing. */
  tasksLine: number;
  /** The `##` and `###` headings below `## Tasks` that open no task. */
  headings: Field[];
  tasks: Task[];
}

const TASK_RE = /^### T(\d+) - (.*\S)\s*$/;
const FIELD_RE = new RegExp(`^(${FIELDS.join("|")}):[ \\t]*(.*?)\\s*$`);
const CLAUSE_RE = /^- +(.*?)\s*$/;
export const FENCE_RE = /^\s*```/;
const SECTION_RE = /^## +(.*\S)\s*$/;

/** Reads a plan. Never throws. */
export function parsePlan(text: string): Plan {
  const plan: Plan = { title: null, open: [], dropped: [], unmapped: [], above: [], sections: [], tasksLine: 0, headings: [], tasks: [] };
  const lines = text.split(/\r?\n/);
  let task: Task | null = null;
  let section: Section | null = null;
  let titleSeen = false;
  let fenced = false;
  let inDod = false;

  lines.forEach((line, index) => {
    const n = index + 1;
    if (plan.tasksLine === 0) {
      const fence = FENCE_RE.test(line);
      const inBlock = fenced || fence;
      if (fence) fenced = !fenced;
      const opened = inBlock ? null : SECTION_RE.exec(line);
      const marker = inBlock ? null : /^(OPEN|Dropped|Unmapped):(.*)$/.exec(line);
      if (opened?.[1] === "Tasks") plan.tasksLine = n;
      else if (opened) plan.sections.push((section = { name: opened[1], line: n, lines: [] }));
      else if (marker) (marker[1] === "OPEN" ? plan.open : marker[1] === "Dropped" ? plan.dropped : plan.unmapped).push({ value: marker[2].trim(), line: n });
      else if (section) section.lines.push({ value: line, line: n });
      else if (line.trim() === "") return;
      else if (!titleSeen && /^# \S/.test(line)) plan.title = line.slice(2).trim();
      else plan.above.push(n);
      titleSeen = true;
      return;
    }

    const heading = TASK_RE.exec(line);
    if (heading) {
      task = { num: Number(heading[1]), title: heading[2], line: n, fields: new Map(), repeated: [], dod: [], stray: [], block: [line] };
      plan.tasks.push(task);
      inDod = false;
      return;
    }
    if (/^#{1,3} /.test(line)) {
      plan.headings.push({ value: line.trim(), line: n });
      task = null;
      return;
    }
    if (!task) {
      if (line.trim() !== "") plan.above.push(n);
      return;
    }

    task.block.push(line);
    if (line.trim() === "") return;
    const clause = CLAUSE_RE.exec(line);
    if (inDod && clause) {
      task.dod.push(clause[1]);
      return;
    }
    const field = FIELD_RE.exec(line);
    if (!field) {
      task.stray.push(n);
      return;
    }
    inDod = field[1] === "DoD";
    if (task.fields.has(field[1])) task.repeated.push(field[1]);
    else task.fields.set(field[1], { value: field[2], line: n });
  });

  for (const each of plan.tasks) {
    while (each.block.length > 1 && each.block[each.block.length - 1].trim() === "") each.block.pop();
  }
  return plan;
}

/** The body lines of each `## ` section of a plan, or of the spec of an older one, by name. A heading inside a code block opens none. */
export function specSections(text: string): Map<string, string[]> {
  const sections = new Map<string, string[]>();
  let body: string[] | null = null;
  let fenced = false;
  for (const line of text.split(/\r?\n/)) {
    const fence = FENCE_RE.test(line);
    const heading = fenced || fence ? null : SECTION_RE.exec(line);
    if (fence) fenced = !fenced;
    if (heading) {
      body = [];
      sections.set(heading[1], body);
    } else body?.push(line);
  }
  return sections;
}

/** The ids a plan declares: the `- R<n>: ` items of Requirements and the `- D<n>: ` items of Decisions. */
export function specIds(spec: string): Set<string> {
  const sections = specSections(spec);
  const ids = new Set<string>();
  for (const [name, item] of [["Requirements", /^- (R\d+): /], ["Decisions", /^- (D\d+): /]] as const) {
    for (const line of sections.get(name) ?? []) {
      const id = item.exec(line);
      if (id) ids.add(id[1]);
    }
  }
  return ids;
}

/** The sub-items a plan declares under its R items: the indented `- R<n>.<k>: ` lines of Requirements, in order. */
export function specPlaces(spec: string): string[] {
  return (specSections(spec).get("Requirements") ?? []).flatMap((line) => /^\s+- (R\d+\.\d+): /.exec(line)?.[1] ?? []);
}
