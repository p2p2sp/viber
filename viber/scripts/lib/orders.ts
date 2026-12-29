/*
 * orders.ts - the orders of one dispatch: the parts of an agent's instructions
 * that hold for it, put together in one file its prompt names on `orders:`. The
 * agent's own prompt keeps what holds on every dispatch, so no agent reads a
 * rule of a mode it is not in, nor decides which mode that is.
 *
 * The parts are markdown files of the plugin, orders/<agent>/<part>.md, and the
 * references of the plugin an agent would else open one by one. `{{plugin}}`
 * in a part is the plugin's directory.
 */

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { RUNNER } from "./checks.ts";

export const PLUGIN = fileURLToPath(new URL("../..", import.meta.url)).replaceAll("\\", "/").replace(/\/$/, "");

/** What the orders read of the run and where they are written. */
export interface OrdersPort {
  readText(path: string): string | null;
  writeText(path: string, text: string): boolean;
  exists(path: string): boolean;
}

type Labels = Map<string, string>;

const TESTING = "references/testing-strategy.md";
const INTEGRATION = "references/integration-tests.md";
const TEST_RUN = "references/test-run.md";
const own = (agent: string, ...names: string[]): string[] => names.map((name) => `orders/${agent}/${name}.md`);
const shared = (...names: string[]): string[] => own("shared", ...names);
const when = (holds: boolean, ...parts: string[]): string[] => (holds ? parts : []);

/** The value of a `<field>:` line of a task file; empty with none. */
const fieldOf = (text: string, field: string): string => new RegExp(`^${field}:[ \\t]*(.*?)[ \\t]*$`, "m").exec(text)?.[1] ?? "";
const uiRefs = (task: string): string[] => fieldOf(task, "UI").split(",").map((name) => name.trim()).filter((name) => /^[a-z-]+$/.test(name)).map((name) => `skills/ui-designer/references/${name}.md`);

/** What of a task file decides on the parts of its coder and its reviewer. */
function traits(task: string): { tdd: string; proving: boolean; tested: boolean; integration: boolean; mockup: boolean; ui: string[] } {
  const tdd = fieldOf(task, "TDD");
  const tests = fieldOf(task, "Tests");
  // `proving`: each clause gets its test. A refactor, a shape or a repro may still write or adapt tests: `tested` alone.
  const proving = tdd === "required" || tdd === "optional";
  return { tdd, proving, tested: proving || (tests !== "" && tests !== "none"), integration: tests === "integration", mockup: /^## Mockup$/m.test(task), ui: uiRefs(task) };
}

function taskCoder(labels: Labels, port: OrdersPort, checks: boolean): string[] {
  const mine = (...names: string[]): string[] => own("task-coder", ...names);
  const fixing = labels.has("fix");
  const judging = labels.has("judge");
  const { tdd, proving, tested, integration, mockup, ui } = traits(port.readText(labels.get("task") ?? "") ?? "");
  // A fix of the close may touch a test of any layer.
  const testing = tested || (!labels.has("task") && !judging);
  return [
    ...when(!fixing, ...mine("build")),
    ...when(fixing && !judging, ...mine("fix", labels.has("task") ? "fix-task" : "fix-spec")),
    ...when(labels.has("base") && !judging, ...mine("repair", "judgement")),
    ...when(judging, ...mine("judge", "judgement")),
    ...when(labels.has("task") && proving, ...mine("pairs")),
    ...when(!fixing && tdd === "required", ...mine("tdd-required"), "references/tdd.md"),
    ...when(!fixing && tdd === "optional", ...mine("tdd-optional"), "references/tdd.md"),
    ...when(mockup, ...shared("mockup")),
    ...when(ui.length > 0, ...mine("ui"), ...ui),
    ...when(checks, ...mine("checks"), ...shared("check-pair")),
    ...when(testing, TESTING),
    ...when(integration || (testing && !labels.has("task")), INTEGRATION),
    ...mine(labels.has("task") ? "runs-task" : "runs-spec"),
    TEST_RUN,
  ];
}

function simpleCoder(labels: Labels, port: OrdersPort, checks: boolean): string[] {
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
    ...when(final && checks, ...mine("run-checks")),
    ...when(checks, ...mine("checks", reported ? "outdated-report" : "outdated-return"), ...shared("check-pair")),
    ...mine("tests"),
    TESTING,
    ...when(/integration/i.test(stage ?? labels.get("goal") ?? ""), INTEGRATION),
    ...mine(labels.has("blocked") ? "runs-blocked" : "runs"),
    TEST_RUN,
  ];
}

function taskReviewer(labels: Labels, port: OrdersPort): string[] {
  const mine = (...names: string[]): string[] => own("task-reviewer", ...names);
  const { tdd, proving, tested, integration, mockup, ui } = traits(port.readText(labels.get("task") ?? "") ?? "");
  if (labels.has("previous")) return [...mine("again", "verify"), TEST_RUN];
  return [
    ...mine("first", "verify"),
    ...when(proving, ...mine("tests")),
    ...when(integration && tdd === "none (shape)", ...mine("shape-tests")),
    ...when(tested, ...mine("test-quality")),
    ...when(labels.has("red"), ...mine("red")),
    ...when(tested, TESTING),
    ...when(integration, ...mine("integration"), INTEGRATION),
    ...when(mockup, ...mine("mockup"), ...shared("mockup-binds")),
    ...when(ui.length > 0, ...mine("ui"), ...ui),
    TEST_RUN,
  ];
}

function checkWriter(labels: Labels, port: OrdersPort): string[] {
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

/** The parts of the orders of a dispatch, as plugin-relative paths; none for an agent whose prompt is whole. */
export function partsOf(agent: string, lines: string[], port: OrdersPort, checks: boolean): string[] {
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
    case "plan-reviewer":
      return [labels.has("last") ? "last" : "changed", "answers"].filter((label) => labels.has(label)).flatMap((label) => own("plan-reviewer", label));
    default:
      return [];
  }
}

const partText = (part: string): string => readFileSync(`${PLUGIN}/${part}`, "utf8").replaceAll("{{plugin}}", PLUGIN).trim();

/**
 * The body lines of a dispatch with its `orders:` line first, the file written to `file`; the lines as they are for an
 * agent with no orders. `root` is the host project's: with the runner of the checks installed there, the rules on checks hold.
 */
export function withOrders(agent: string, lines: string[], file: string, root: string, port: OrdersPort): string[] {
  const parts = partsOf(agent, lines, port, port.exists(`${root}/${RUNNER}`));
  if (parts.length === 0) return lines;
  if (!port.writeText(file, `${parts.map(partText).join("\n\n")}\n`)) throw new Error(`cannot write ${file}`);
  return [`orders: ${file}`, ...lines];
}
