/*
 * plan-check.ts - every rule a script can hold the tasks of a plan draft to
 * (plan-head.ts: what stands above them). Each break is one
 * `FIX:` line naming the task and what to change.
 */

import { blockers, definitionKinds, fileEntries, globRegex, isIntegration, isPlaceholder, ownedFiles } from "./plan-order.ts";
import { FIELDS, type Plan } from "./plan-parse.ts";

// Past this many tasks one plan is too much for one build: the user decides whether to split the plan.
export const LARGE_PLAN = 25;
// Past this many files, a glob counted as the tree files it matches, a coder does not finish a task in one context.
const MAX_TASK_FILES = 30;

const TDD_NONE = ["no-runtime", "refactor", "shape", "integration"];
// The reason of a task writing a verification test, known only to a plan that may hold one.
const VERIFY = "verify";
const TESTS = ["none", "unit", "composite", "integration"];
// A directory named integration-tests and the like, one named integration below a directory of tests, one ending in `.IntegrationTests` (.NET), or a path holding `.integration.`. A bare `src/integration/` holds production code.
const INTEGRATION_RE = /(^|\/)integration[-_.]?tests?(\/|$)|(^|\/)(tests?|__tests__|specs?)\/(.*\/)?integration(\/|$)|\.integration[-_]?tests?(\/|$)|\.integration\./i;
// A test file or directory by the names the common runners look for: `a.test.ts`, `test_a.py`, `a_spec.rb`, `tests/`, `ATests.cs`, `App.UnitTests/`.
const TEST_RE = /(^|[/._-])(tests?|specs?|__tests__)([/._-]|$)|(Tests?|Specs?)(\.\w+)?(\/|$)/;
// Rust writes its unit tests into the file they test.
const INLINE_TESTS_RE = /\.rs$/;
// A command that runs tests; one that only builds or type-checks a test project starts no stack.
const RUNS_TESTS_RE = /(^|[\s:])(test|tests|vitest|jest|mocha|pytest|rspec|phpunit|playwright|tap|ava)(:\S+)?(\s|$)|--test\b/;
const LEAVES_OUT_RE = /^!|^--?\S*(exclude|ignore|deselect)/i;
// An option with which a test command only lists its tests, or builds them and runs none. A bare `list` is a test name to every runner but vitest.
const LISTS_RE = /(^|\s)(--?list\S*|--collect-only|--co|--dry-run|--no-run)(\s|$)|(^|[\s:])vitest\s+list(\s|$)/;
// A clause an integration test proves ends with the two answers of references/integration-gate.md.
const ANSWERS_RE = /\|\s*mistake:\s*[^|\s][^|]*\|\s*why real:\s*\S/i;
const ANSWERS = "' | mistake: <the wrong change of own logic that turns the test red> | why real: <why no unit or composite test shows it>'";
// The fields a task may leave out; the script writes `Model`.
const OPTIONAL = ["Consumes", "Produces", "Hard", "UI", "Model"];
const REQUIRED = FIELDS.filter((name) => !OPTIONAL.includes(name));
// A decision record of docs/adr/ as the adr agent names a new one: `<stamp>-<slug>.md`.
const RECORD_RE = /^docs\/adr\/\d+-[^/]+\.md$/;

/** A path as the file system of Windows or macOS sees it: `\` read as `/`, repeated `/` collapsed, case ignored. */
function same(path: string): string {
  return path.replaceAll("\\", "/").replace(/\/{2,}/g, "/").replace(/^\.\//, "").toLowerCase();
}

/**
 * Whether a path is a decision record this run's adr agent writes: one it
 * staged (`records` holds `docs/adr/<name>` per staged file, an existing record
 * it rewrites included), or, once it staged any, a new record named as it
 * names one. The build lands those, so no task and no map entry holds one.
 * With nothing staged, a task writes the record the plan asks for.
 */
function isStaged(path: string, records: string[], held: string[]): boolean {
  if (records.length === 0) return false;
  const key = same(path);
  if (records.some((record) => same(record) === key)) return true;
  return RECORD_RE.test(key) && !held.some((file) => same(file) === key);
}

/** The integration path a command line runs the tests of, undefined with none: an option leaving a path out names it too. */
function integrationRun(command: string): string | undefined {
  for (const part of command.split(/&&|\|\||;/)) {
    if (!RUNS_TESTS_RE.test(part)) continue;
    const words = part.trim().split(/\s+/).map((word) => word.replace(/^["']|["']$/g, ""));
    const found = words.find((word, index) => INTEGRATION_RE.test(word) && !LEAVES_OUT_RE.test(word) && !(LEAVES_OUT_RE.test(words[index - 1] ?? "") && !words[index - 1].includes("=")));
    if (found !== undefined) return found;
  }
  return undefined;
}

/** The gate a command line runs, undefined with none: a part that is the gate's command, alone or with arguments after it. */
function gateRun(command: string, gates: string[]): string | undefined {
  const parts = command.split(/&&|\|\||;/).map((part) => part.trim().replace(/\s+/g, " "));
  return gates.find((gate) => {
    const words = gate.trim().replace(/\s+/g, " ");
    return parts.some((part) => part === words || part.startsWith(`${words} `));
  });
}

/** Whether a command line runs tests: a part that only lists them, or builds them, runs none. */
const runsTests = (command: string): boolean => command.split(/&&|\|\||;/).some((part) => RUNS_TESTS_RE.test(part) && !LISTS_RE.test(part));

/**
 * The `FIX:` lines of the tasks of a parsed draft against the ids it declares, the files of the tree, the decision records the adr
 * agent staged (`docs/adr/<name>`), the kinds of verification the plan may hold a task of: with none, no rule and no line knows of one,
 * and the gates of the project (`build.gates`), the commands of the whole repository no `Verify` runs.
 */
export function checkPlan(plan: Plan, ids: Set<string>, tree: string[], records: string[] = [], kinds: string[] = [], gates: string[] = []): string[] {
  const fix: string[] = [];
  const held = new Set(tree);
  const reasons = kinds.length > 0 ? [...TDD_NONE, VERIFY] : TDD_NONE;
  // Per kind, the task that writes its verification test.
  const verified = new Map<string, number>();

  if (plan.tasksLine === 0) fix.push("FIX: no '## Tasks' heading: put every task under it");
  for (const heading of plan.headings) fix.push(`FIX: line ${heading.line}: heading '${heading.value}' opens no task: a task is '### T<n> - <title>', and every section stands above '## Tasks'`);
  if (plan.tasksLine > 0 && plan.tasks.length === 0) fix.push("FIX: '## Tasks' holds no task");

  const created = new Set<string>();
  const covered = new Set<string>();

  plan.tasks.forEach((task, index) => {
    const id = `T${task.num}`;
    const say = (text: string) => fix.push(`FIX: ${id}: ${text}`);
    const value = (name: string) => task.fields.get(name)?.value ?? "";

    if (task.num !== index + 1) say(`id must be T${index + 1}, the task's place in the plan: renumber the tasks and every Blocked-by`);
    for (const line of task.stray) fix.push(`FIX: line ${line}: ${id} holds a line that is no field and no DoD clause: fold it into Delivers or a DoD clause, or drop it`);
    for (const name of task.repeated) say(`${name} is written twice: keep one`);
    for (const name of REQUIRED) if (!task.fields.has(name)) say(`${name} is missing`);
    for (const name of ["Delivers", "Covers", "Files", "Blocked-by", "Consumes", "Produces", "TDD", "Tests", "Hard", "UI", "Verify"]) {
      if (task.fields.has(name) && value(name) === "") say(`${name} is empty`);
    }
    if (value("UI") !== "" && value("UI") !== "yes") say(`UI is '${value("UI")}': write yes, or drop the line`);
    if (task.fields.has("Model")) say("drop the Model line: the script assigns the model");
    if (task.block.some((line) => line.includes("{{") || line.includes("}}"))) say("a template placeholder is left: fill it");

    for (const token of value("Covers").split(",").map((part) => part.trim()).filter((part) => part !== "")) {
      if (!/^[RD]\d+$/.test(token)) say(`Covers token '${token}' is no R<n> or D<n>`);
      else if (!ids.has(token)) say(`Covers names ${token}, which Requirements and Decisions do not declare`);
      else covered.add(token);
    }

    const tdd = value("TDD");
    const none = /^none \(([a-z-]+)\)$/.exec(tdd);
    const reason = none ? none[1] : "";
    if (task.fields.has("TDD") && tdd !== "" && tdd !== "optional" && !reasons.includes(reason)) {
      say(`TDD must be 'optional' or 'none (<reason>)' with one of: ${reasons.join(", ")}`);
    }

    const files = fileEntries(value("Files"));
    if (task.fields.has("Files") && value("Files") !== "") {
      for (const raw of files.bad) say(`Files entry '${raw}' is no repo-relative path: no blank, quote, leading '/' or '..', and no '+', '-' or '~' on a glob`);
      for (const entry of files.entries) {
        if (isPlaceholder(entry.path)) {
          say(`Files entry '${entry.path}' holds a placeholder ('<', '>', '{', '}', 'yyyy'), a name known only when the file is made: drop the entry and let a DoD clause say where the file goes (Files: none when it was the task's only file); the coder reports that file in FILES`);
        } else if (entry.kind !== "glob" && isStaged(entry.path, records, tree)) {
          say(`Files names '${entry.path}', a decision record the full-planner's adr agent writes: the build lands it in docs/adr/ from the plan's ADR: line, so drop the entry and any DoD clause on the record, and keep the R in Covers`);
        } else if (entry.kind === "glob") {
          const pattern = globRegex(entry.path);
          if (!tree.some((file) => pattern.test(file))) say(`Files glob '${entry.path}' matches no file of the tree`);
        } else if (entry.kind === "create") {
          if (held.has(entry.path)) say(`Files marks '${entry.path}' with '+', but the tree holds it: drop the '+'`);
        } else if (!held.has(entry.path) && !created.has(entry.path)) {
          say(`Files names '${entry.path}', which the tree does not hold and no earlier task creates: correct the path or mark it '+'`);
        }
      }
      const count = ownedFiles(task, tree).size;
      if (count > MAX_TASK_FILES) say(`Files holds ${count} files, a glob counted as the files it matches, and the limit is ${MAX_TASK_FILES}: split the task by behaviour, one behaviour by place or case, and a change of a key, an owner or a shape, or a mechanical one, into a task adding the new form beside the old, one task per group of its files moving them over (a narrower glob each) and a last task deleting the old form`);
    }

    const tests = value("Tests");
    if (task.fields.has("Tests") && tests !== "" && !TESTS.includes(tests)) say(`Tests must be one of: ${TESTS.join(", ")}`);
    if (tdd === "optional" && tests === "none") say("TDD optional needs a test layer: set Tests");
    if (reason === "integration" && tests !== "integration") say("TDD none (integration) writes integration tests: set Tests to integration");
    // The run of an integration test starts the whole stack and locks out every other: ordinary tasks stay free of it.
    if (isIntegration(task) && reason !== "integration" && reason !== "refactor" && !task.fields.has("Hard")) {
      say("Tests is integration on a task that is no refactor and has no Hard line: set the layer of its own tests, and move the integration tests to a task of TDD none (integration) at the end of the plan");
    }
    if (TESTS.includes(tests) && !isIntegration(task)) {
      const added = files.entries.find((entry) => entry.kind === "create" && INTEGRATION_RE.test(entry.path));
      if (added) say(`Files creates the integration test '${added.path}': it belongs to a task of TDD none (integration)`);
      const run = integrationRun(value("Verify").split("=>")[0]);
      if (run) say(`Verify runs the integration tests of '${run}': only a task with Tests integration does`);
    }

    // A verification test runs in the nightly job alone: the build proves its task with no test run.
    if (reason === VERIFY && kinds.length > 0) {
      if (TESTS.includes(tests) && tests !== "none") say("TDD none (verify) writes a test only the nightly job runs: set Tests to none");
      const defined = definitionKinds(value("Files"));
      const [kind] = defined;
      if (defined.length !== 1) say("TDD none (verify) writes one definition: name it in Files as '+.claude/verification/defs/<kind>-<slug>.mts', the slug in lowercase letters, digits and hyphens");
      else if (!kinds.includes(kind)) say(`Files names a definition of the kind '${kind}', and this plan may hold a task of: ${kinds.join(", ")}: drop the task`);
      else if (verified.has(kind)) say(`a second task of the kind '${kind}', beside T${verified.get(kind)}: one task a kind, so fold it into that task`);
      else verified.set(kind, task.num);
      if (runsTests(value("Verify").split("=>")[0])) say("Verify runs tests on TDD none (verify): write a command that only builds, type-checks or lists them");
    }

    // A test file no Files line names is no edge: two tasks would write it at once.
    if (tdd === "optional" && files.entries.length > 0 && !files.entries.some((entry) => TEST_RE.test(entry.path) || INLINE_TESTS_RE.test(entry.path))) {
      say("TDD optional writes tests, and Files names no test file: add each one this task writes or changes");
    }

    for (const num of blockers(task)) {
      if (num >= task.num) say(`Blocked-by names T${num}: a task is blocked only by a lower-numbered task, so reorder the tasks`);
    }
    if (task.fields.has("Blocked-by") && !/^(none|T\d+(\s*,\s*T\d+)*)$/.test(value("Blocked-by"))) say("Blocked-by must be 'none' or task ids separated by commas");

    const consumes = value("Consumes");
    if (consumes !== "" && !/^T\d+(\s*,\s*T\d+)*$/.test(consumes)) say("Consumes must be task ids separated by commas: drop the line for none");
    else {
      for (const num of new Set([...consumes.matchAll(/T(\d+)/g)].map((match) => Number(match[1])))) {
        const other = plan.tasks.find((each) => each.num === num);
        if (other === undefined || num === task.num) say(`Consumes names T${num}, which is no other task of the plan`);
        else if (blockers(task).includes(num)) say(`Consumes names T${num}, which Blocked-by names too: keep it in Blocked-by alone`);
        else if (!other.fields.has("Produces")) say(`Consumes names T${num}, which has no Produces line: write there what this task builds against`);
      }
    }

    if (task.fields.has("DoD")) {
      if (value("DoD") !== "") say("DoD takes its clauses on the lines below it, each as '- <clause>'");
      if (task.dod.length === 0) say("DoD holds no '- <clause>' line");
      if (task.dod.some((clause) => clause === "")) say("DoD holds an empty clause");
      // The gate is answered where the test is planned: the reviewer, the coder and its reviewer check that claim, none judges anew.
      if (reason === "integration" && isIntegration(task)) {
        task.dod.forEach((clause, at) => {
          if (clause !== "" && !ANSWERS_RE.test(clause)) say(`DoD clause ${at + 1} of an integration task answers no gate: end it ${ANSWERS}, or drop the clause`);
        });
      } else if (isIntegration(task) && reason !== "refactor" && task.fields.has("Hard") && !task.dod.some((clause) => ANSWERS_RE.test(clause))) {
        say(`Tests is integration and no DoD clause answers the gate: end the clause the real dependency proves ${ANSWERS}, or set Tests to the layer of the task's own tests`);
      }
    }
    if (/^`.*`$/.test(value("Verify"))) say("Verify is wrapped in backticks: write the command bare");
    // A gate depends on the whole tree, other tasks' files and half-made changes included: a task cannot make it pass alone.
    const gate = gateRun(value("Verify").split("=>")[0], gates);
    if (gate !== undefined) say(`Verify runs the gate '${gate}': the final test run runs it on the whole repository, take it out and keep the command of this task's own tests or package`);

    for (const entry of files.entries) if (entry.kind === "create") created.add(entry.path);
  });

  // A failing test written before the build is dirty at its start, and the build commits such a file only for a task that names it.
  if (plan.sections.some((section) => section.name === "Root cause")) {
    const owned = new Set(plan.tasks.flatMap((task) => [...ownedFiles(task, tree)]));
    for (const { value, line } of plan.sections.find((section) => section.name === "Code")?.lines ?? []) {
      const path = /^- ([^|]+?)(?::[\d,\s-]+)?\s*\|/.exec(value)?.[1];
      if (path !== undefined && TEST_RE.test(path) && !owned.has(path)) fix.push(`FIX: line ${line}: no task's Files names the test '${path}' of the bug: add it to the task that turns it green, changed or not`);
    }
  }
  for (const id of [...ids].filter((each) => each.startsWith("R"))) {
    if (!covered.has(id)) fix.push(`FIX: ${id} is covered by no task: add it to the Covers of the task that delivers it, or add that task`);
  }
  return fix;
}

/** The path of a map entry's first field: `+` with its blanks, a ` (<n> files)` tail and a leading `./` cut, `\` read as `/`. */
function mapPath(raw: string): string {
  return raw.trim().replace(/\\/g, "/").replace(/^\+\s*/, "").replace(/\s*\(\d+ files?\)$/, "").replace(/^\.\//, "");
}

/** The lines of a map file that carry an entry: written, no `#` comment. */
export function mapEntries(text: string): string[] {
  return text.split(/\r?\n/).filter((line) => line.trim() !== "" && !line.trimStart().startsWith("#"));
}

/** The files a code-map entry names: its path, a glob as the tree files it matches; none for a `conflict` line. */
export function entryFiles(line: string, tree: string[]): string[] {
  const path = mapPath(line.split("|")[0]);
  if (path === "conflict") return [];
  if (!/[*?]/.test(path)) return [path];
  const pattern = globRegex(path);
  return tree.filter((file) => pattern.test(file));
}

const IDS_RE = /^R\d+(?:\.\d+)?(?:[\s,]+R\d+(?:\.\d+)?)*$/;

/** The R of an id: `R<n>` of a sub-item `R<n>.<k>`, the id itself otherwise. */
export const baseOf = (id: string): string => id.replace(/\.\d+$/, "");

/** The field of a code-map entry that holds its ids: the last one that is nothing but `R<n>` and `R<n>.<k>` ids, -1 when it has none. */
export function idsField(fields: string[]): number {
  return fields.findLastIndex((field) => IDS_RE.test(field.trim()));
}

/** The ids a code-map entry carries. */
export function idsOf(line: string): string[] {
  const fields = line.split("|");
  const at = idsField(fields);
  return at < 0 ? [] : fields[at].trim().split(/[\s,]+/);
}

/** One `FIX:` line per sub-item of the plan that no DoD clause of a task covering its R names. */
export function checkPlaces(plan: Plan, places: string[]): string[] {
  return places.flatMap((place) => {
    const named = new RegExp(`(?<![\\w.])${place.replace(".", "\\.")}(?!\\d)`);
    const covering = plan.tasks.filter((task) => (task.fields.get("Covers")?.value ?? "").split(",").some((token) => token.trim() === baseOf(place)));
    return covering.some((task) => task.dod.some((clause) => named.test(clause))) ? [] : [`FIX: ${place} is named in no DoD clause of a task covering ${baseOf(place)}: name it in the clause that delivers it`];
  });
}
