/*
 * prompts.ts - the prompts of one dispatch: the parts of an agent's instructions
 * that hold for it, put together in one file its prompt names on `prompts:`. The
 * agent's own prompt keeps what holds on every dispatch, so no agent reads a
 * rule of a mode it is not in, nor decides which mode that is.
 *
 * The parts are markdown files of the plugin, prompts/<agent>/<part>.md, and the
 * references of the plugin an agent would else open one by one. `{{plugin}}`
 * in a part is the plugin's directory.
 */

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { RUNNER } from "./checks.ts";

export const PLUGIN = fileURLToPath(new URL("../..", import.meta.url)).replaceAll("\\", "/").replace(/\/$/, "");

/** What the prompts read of the run and where they are written. */
export interface PromptsPort {
  readText(path: string): string | null;
  writeText(path: string, text: string): boolean;
  exists(path: string): boolean;
}

type Labels = Map<string, string>;

const TESTING = "references/testing-strategy.md";
const INTEGRATION = "references/integration-tests.md";
const TEST_RUN = "references/test-run.md";
const own = (agent: string, ...names: string[]): string[] => names.map((name) => `prompts/${agent}/${name}.md`);
const shared = (...names: string[]): string[] => own("shared", ...names);
const when = (holds: boolean, ...parts: string[]): string[] => (holds ? parts : []);

/** The value of a `<field>:` line of a task file; empty with none. */
const fieldOf = (text: string, field: string): string => new RegExp(`^${field}:[ \\t]*(.*?)[ \\t]*$`, "m").exec(text)?.[1] ?? "";

/** What of a task file decides on the parts of its coder and its reviewer. */
function traits(task: string): { proving: boolean; tested: boolean; integration: boolean; writesIntegration: boolean; interfaces: boolean; mockup: boolean; ui: boolean } {
  const tdd = fieldOf(task, "TDD");
  const tests = fieldOf(task, "Tests");
  const integration = tests === "integration";
  // The task's own block: below it stand the `Produces` of others.
  const block = task.split(/^## /m, 1)[0];
  return {
    // Each clause with a decision in the logic gets its test. A refactor or a shape may still write or adapt tests: `tested` alone.
    proving: tdd !== "" && !tdd.startsWith("none"),
    tested: tests !== "" && tests !== "none",
    integration,
    // Its clauses hold what only the dependency shows; a refactor adapts the tests there are.
    writesIntegration: integration && /^none \((shape|integration)\)$/.test(tdd),
    interfaces: fieldOf(block, "Produces") !== "" || /^## Built beside$/m.test(task),
    mockup: /^## Mockup$/m.test(task),
    ui: fieldOf(task, "UI") !== "",
  };
}

function taskCoder(labels: Labels, port: PromptsPort, checks: boolean): string[] {
  const mine = (...names: string[]): string[] => own("task-coder", ...names);
  const fixing = labels.has("fix");
  const judging = labels.has("judge");
  const { proving, tested, integration, interfaces, mockup, ui } = traits(port.readText(labels.get("task") ?? "") ?? "");
  // A fix of the close may touch a test of any layer.
  const testing = proving || tested || (!labels.has("task") && !judging);
  return [
    ...when(!fixing, ...mine("build")),
    ...when(fixing && !judging, ...mine("fix", labels.has("task") ? "fix-task" : "fix-spec")),
    ...when(labels.has("base") && !judging, ...mine("repair", "judgement")),
    ...when(judging, ...mine("judge", "judgement")),
    ...when(labels.has("task") && proving, ...mine("pairs")),
    ...when(!fixing && proving, ...mine("tdd"), "references/tdd.md"),
    ...when(testing, TESTING),
    ...when(integration || (testing && !labels.has("task")), INTEGRATION),
    ...when(interfaces, ...mine("interfaces")),
    ...when(labels.has("shared"), ...mine("shared-files")),
    ...when(mockup || labels.has("mockup"), ...shared("mockup")),
    ...when(ui, ...shared("ui", "ui-reference")),
    // The fix of the close has no task to tell a screen by: its `ui:` line does, and the part itself says when it holds.
    ...when(labels.has("ui"), ...shared("ui", "ui-when")),
    ...when(checks, ...mine("checks"), ...shared("check-pair")),
    ...mine(labels.has("task") ? "runs-task" : "runs-spec"),
    TEST_RUN,
  ];
}

function simpleCoder(labels: Labels, port: PromptsPort, checks: boolean): string[] {
  const mine = (...names: string[]): string[] => own("simple-coder", ...names);
  const final = labels.has("before");
  const reported = labels.has("report");
  // The title of the stage file is the goal; its other lines name what other stages build too.
  const stage = port.readText(labels.get("stage") ?? "")?.split("\n", 1)[0];
  return [
    ...mine(final ? "final" : "stage"),
    ...when(labels.has("findings"), ...mine("findings", reported ? "findings-report" : "findings-return")),
    ...when(final, ...mine("judgement", reported ? "judged-report" : "judged-return")),
    ...when(labels.has("mockup"), ...shared("mockup")),
    // No label tells a stage or a fix with a screen from one without: the part itself says when it holds.
    ...when(!final || labels.has("findings"), ...shared("ui", "ui-when")),
    ...when(!final, ...shared("ui-reference")),
    ...when(final && checks, ...mine("run-checks")),
    ...when(checks, ...mine("checks", reported ? "outdated-report" : "outdated-return"), ...shared("check-pair")),
    ...mine("tests"),
    TESTING,
    ...when(/integration/i.test(stage ?? labels.get("goal") ?? ""), INTEGRATION),
    ...mine(labels.has("blocked") ? "runs-blocked" : "runs"),
    TEST_RUN,
  ];
}

function taskReviewer(labels: Labels, port: PromptsPort): string[] {
  const mine = (...names: string[]): string[] => own("task-reviewer", ...names);
  const { proving, tested, integration, writesIntegration, interfaces, mockup, ui } = traits(port.readText(labels.get("task") ?? "") ?? "");
  const [judged, how] = labels.has("ran") ? [mine("verify-log"), []] : [mine("verify"), [TEST_RUN]];
  const others = when(labels.has("shared"), ...mine("shared-files"));
  // The findings of the look are judged again by what defined them.
  if (labels.has("previous")) return [...mine("again"), ...judged, ...others, ...when(mockup, ...shared("mockup-binds")), ...when(ui, ...shared("ui")), ...how];
  return [
    ...mine("first"),
    ...judged,
    ...others,
    ...when(interfaces, ...mine("interfaces")),
    ...when(proving, ...mine("tests")),
    ...when(writesIntegration, ...mine("dependency-tests")),
    ...when(proving || tested, ...mine("test-quality"), TESTING),
    ...when(integration, ...mine("integration"), INTEGRATION),
    ...when(mockup, ...mine("mockup"), ...shared("mockup-binds")),
    ...when(ui, ...mine("ui"), ...shared("ui")),
    ...how,
  ];
}

function checkWriter(labels: Labels, port: PromptsPort): string[] {
  const mine = (...names: string[]): string[] => own("check-writer", ...names);
  const brief = port.readText(labels.get("brief") ?? "") ?? "";
  const holds = (label: string): boolean => new RegExp(`^${label}:`, "m").test(brief);
  const [request, candidates, unpaired, outdated, findings] = [labels.has("request"), holds("candidate"), holds("no rule file"), holds("outdated"), holds("findings")];
  return [
    ...when(request, ...mine("request")),
    ...when(candidates, ...mine("candidates")),
    ...when(unpaired, ...mine("unpaired")),
    ...when(outdated, ...mine("outdated")),
    ...when(findings, ...mine("findings")),
    ...when(request || candidates, ...mine("notes")),
    ...when(outdated || findings, ...mine("files")),
    ...when(labels.has("red"), ...mine("red")),
    ...when(labels.has("red") && candidates, ...mine("red-candidates")),
    ...when(labels.has("red") && unpaired, ...mine("red-unpaired")),
    ...when(labels.has("red") && outdated, ...mine("red-outdated")),
    ...when(labels.has("red") && findings, ...mine("red-findings")),
  ];
}

function planWriter(labels: Labels): string[] {
  const mine = (...names: string[]): string[] => own("plan-writer", ...names);
  // A message to a writer at work holds the added lines alone: it has the rules of its step.
  const rounds = ["fix", "review", "answers", "split"].filter((label) => labels.has(label));
  // A round of a plan with tasks may reach the sections too: their rules go along, not the word to leave them.
  const tasks = rounds.length === 0 ? mine("tasks-first", "tasks") : mine("tasks", "requirements");
  const step = !labels.has("intent") ? [] : labels.has("code-map") ? tasks : mine("requirements-first", "requirements");
  return [...step, ...rounds.flatMap((label) => mine(label))];
}

/** The parts of the prompts of a dispatch, as plugin-relative paths; none for an agent whose prompt is whole. */
export function partsOf(agent: string, lines: string[], port: PromptsPort, checks: boolean): string[] {
  const labels: Labels = new Map(lines.flatMap((line): [string, string][] => {
    const label = /^([a-z][a-z -]*):[ \t]*(.*)$/.exec(line);
    return label === null ? [] : [[label[1], label[2]]];
  }));
  switch (agent.replace(/^viber:/, "")) {
    case "task-coder":
      return taskCoder(labels, port, checks);
    case "simple-coder":
      return simpleCoder(labels, port, checks);
    case "task-reviewer":
      return taskReviewer(labels, port);
    case "final-reviewer":
      return when(labels.has("proven"), ...own("final-reviewer", "proven"), TESTING, INTEGRATION);
    case "final-tester":
      return [...when(checks, ...own("final-tester", "checks")), TEST_RUN];
    case "check-writer":
      return checkWriter(labels, port);
    case "plan-writer":
      return planWriter(labels);
    case "full-plan-reviewer":
      return [labels.has("last") ? "last" : "changed", "answers"].filter((label) => labels.has(label)).flatMap((label) => own("full-plan-reviewer", label));
    default:
      return [];
  }
}

/** A reference opens on a `# ` title: put among the `## ` parts, its headings go one level down, a line of a code block left as it is. */
function lowered(text: string): string {
  if (!text.startsWith("# ")) return text;
  let fenced = false;
  return text
    .split("\n")
    .map((line) => {
      if (line.startsWith("```")) fenced = !fenced;
      return !fenced && /^#+ /.test(line) ? `#${line}` : line;
    })
    .join("\n");
}

const partText = (part: string): string => lowered(readFileSync(`${PLUGIN}/${part}`, "utf8").replaceAll("{{plugin}}", PLUGIN).trim());

/**
 * The body lines of a dispatch with its `prompts:` line first, the file written to `file`; the lines as they are for an
 * agent with no prompts. `root` is the host project's: with the runner of the checks installed there, the rules on checks hold.
 */
export function withPrompts(agent: string, lines: string[], file: string, root: string, port: PromptsPort): string[] {
  const parts = partsOf(agent, lines, port, port.exists(`${root}/${RUNNER}`));
  if (parts.length === 0) return lines;
  if (!port.writeText(file, `${parts.map(partText).join("\n\n")}\n`)) throw new Error(`cannot write ${file}`);
  return [`prompts: ${file}`, ...lines];
}
