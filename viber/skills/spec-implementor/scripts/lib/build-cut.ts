/*
 * build-cut.ts - the cut of one task: the one file its coder and its reviewer
 * are handed, holding the task, the spec lines it covers and what the tasks it
 * is blocked by built.
 */

import { resolve } from "node:path";
import { blockers } from "../../../planner/scripts/lib/plan-order.ts";
import { seamTestFiles } from "../../../planner/scripts/lib/plan-check.ts";
import { FIELDS, specSections, type Task } from "../../../planner/scripts/lib/plan-parse.ts";

// The spec sections that bind every task, in the order of the spec. A decision is a choice of the whole change: one cut by `Covers` would miss the tasks it also binds.
const WHOLE = ["Out of scope", "Must not change", "Decisions", "Contracts", "Constraints", "Root cause"];
// The mockup of the change, beside the spec: the spec skill's spec-paths.sh copies it there under this name, and the spec names it in one `R`.
export const MOCKUP = "prototype.html";
const FIELD_RE = new RegExp(`^(${FIELDS.join("|")}):`);

// The plugin that holds this script: the script sits in <plugin>/skills/spec-implementor/scripts/lib. Every path is read with `/` as its only separator.
const PLUGIN = resolve(import.meta.dirname, "../../../..").replaceAll("\\", "/");
/** The testing strategy of the plugin, whole. */
export const TESTING_STRATEGY = `${PLUGIN}/references/testing-strategy.md`;
/** The integration tests rules of the plugin, whole. */
export const INTEGRATION_TESTS = `${PLUGIN}/references/integration-tests.md`;
/** The directory of the ui-designer references of the plugin; its `index.md` lists them. */
export const UI_REFERENCES = `${PLUGIN}/skills/ui-designer/references`;

/** The plugin's rule texts a cut is handed: the two testing references, the ui-designer references' directory and the text of its `index.md`. */
export interface Rules {
  testing: string;
  integration: string;
  uiDir: string;
  uiIndex: string;
}

export interface SpecCut {
  /** Each `- R<n>:` item of Requirements by id, its continuation lines included. */
  items: Map<string, string[]>;
  /** The body of each WHOLE section the spec holds. */
  sections: Map<string, string[]>;
}

/** The lines with the blank ones at both ends cut. */
function trimmed(lines: string[]): string[] {
  const written = (line: string): boolean => line.trim() !== "";
  return lines.slice(Math.max(lines.findIndex(written), 0), lines.findLastIndex(written) + 1);
}

export function readSpec(text: string): SpecCut {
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
    if (body !== undefined) sections.set(name, trimmed(body));
  }
  return { items, sections };
}

/** The file of one task. `Model` and `Blocked-by` are the script's, so they stay out; each DoD clause gets the number a finding cites. `mockup` is the path of the run's mockup, null when it has none: while an `R` of the spec names it, a task covering that `R` or carrying `UI` is handed the path. `rules` is the plugin's rule texts; the section `## Testing strategy` holds the testing text whole, appended when `Files` names a test file of the `Seam`; the section `## Integration tests` holds the integration text whole, appended when `Tests` is `integration`; the section `## UI references` is written last when the task has a `UI` line: for each name the path `<rules.uiDir>/<name>.md` and that name's line of `rules.uiIndex`, under one sentence to read each file whole. */
export function cutTask(task: Task, tasks: Task[], spec: SpecCut, mockup: string | null, rules: Rules): string {
  const out = [`# T${task.num} - ${task.title}`];
  let inDod = false;
  let clause = 0;
  for (const line of task.block.slice(1)) {
    const field = FIELD_RE.exec(line);
    if (field) inDod = field[1] === "DoD";
    if (field && (field[1] === "Model" || field[1] === "Blocked-by")) continue;
    const written = inDod ? /^- +(.*?)\s*$/.exec(line) : null;
    out.push(written ? `- DoD.${++clause}: ${written[1]}` : line);
  }

  const covered = (task.fields.get("Covers")?.value ?? "").split(",").flatMap((id) => spec.items.get(id.trim()) ?? []);
  if (covered.length > 0) out.push("", "## Spec", "", ...covered);
  const named = (line: string): boolean => line.includes(MOCKUP);
  const ui = task.fields.has("UI") && [...spec.items.values()].some((lines) => lines.some(named));
  if (mockup !== null && (ui || covered.some(named))) out.push("", "## Mockup", "", mockup);
  for (const name of WHOLE) {
    const body = spec.sections.get(name) ?? [];
    if (body.length > 0) out.push("", `## ${name}`, "", ...body);
  }

  const before = blockers(task).flatMap((num) => tasks.find((each) => each.num === num) ?? []);
  if (before.length > 0) out.push("", "## Built before");
  for (const each of before) {
    out.push("", `### T${each.num} - ${each.title}`, `Delivers: ${each.fields.get("Delivers")?.value ?? ""}`, `Files: ${each.fields.get("Files")?.value ?? ""}`);
  }
  const tests = seamTestFiles(task.fields.get("Seam")?.value ?? "").filter((file) => file !== "");
  const files = (task.fields.get("Files")?.value ?? "").split(",").map((file) => file.trim().replace(/^\+/, "").replace(/^\.\//, ""));
  if (tests.some((file) => files.includes(file))) out.push("", "## Testing strategy", "", rules.testing.replace(/\n+$/, ""));
  if (task.fields.get("Tests")?.value === "integration") out.push("", "## Integration tests", "", rules.integration.replace(/\n+$/, ""));
  const names = (task.fields.get("UI")?.value ?? "").split(",").map((name) => name.trim()).filter((name) => name !== "");
  if (names.length > 0) {
    out.push("", "## UI references", "", "Read each file below whole before you build, fix or review.");
    const index = rules.uiIndex.split("\n");
    for (const name of names) out.push("", `${rules.uiDir}/${name}.md`, ...index.filter((line) => line.startsWith(`- \`${name}\` - `)));
  }
  return `${out.join("\n")}\n`;
}
