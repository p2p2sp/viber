/*
 * plan-check.ts - every rule a script can hold a plan draft to. Each break is
 * one `FIX:` line naming the task and what to change.
 */

import { blockers, fileEntries, globRegex, isIntegration, isPlaceholder, ownedFiles } from "./plan-order.ts";
import { FIELDS, type Plan, testField } from "./plan-parse.ts";

// Past this many tasks one plan is too much for one build: the user decides whether to split the spec.
export const LARGE_PLAN = 20;

const TDD_NONE = ["no-runtime", "refactor", "shape", "repro"];
const TESTS = ["none", "unit", "composite", "integration"];
// A directory named integration, integration-tests and the like, or a file name holding `.integration.`.
const INTEGRATION_RE = /(^|\/)integration([-_.]?tests?)?(\/|$)|\.integration\./i;
// The design references a `UI` line may name: files of the ui-designer skill's references/, the `.md` cut. They are the Build group of its references/index.md. The ones that choose a look (anti-slop, concepting, distinctiveness, process, qa, ux-psychology) stay out: a coder builds in the host's look.
export const UI_REFS = ["accessibility", "app-shell", "cards", "color", "data-display", "forms", "icons", "landing", "layout-spacing", "mobile", "motion", "motion-patterns", "overlays", "states", "tokens", "typography"];
// A Verify result (the text after " => ") that describes a failing command: `exit` with a number is tested apart.
const FAILING_EXIT = /exit code 1|exits 1|non-zero|nonzero/i;
// The fields every task carries; `Hard` and `UI` are optional and the script writes `Model`.
const REQUIRED = FIELDS.filter((name) => name !== "Hard" && name !== "UI" && name !== "Model");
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
 * With nothing staged, a task writes the record the spec asks for.
 */
function isStaged(path: string, records: string[], held: string[]): boolean {
  if (records.length === 0) return false;
  const key = same(path);
  if (records.some((record) => same(record) === key)) return true;
  return RECORD_RE.test(key) && !held.some((file) => same(file) === key);
}

/**
 * The test files of a `Seam` field value: the part after the one `|`, several
 * files separated by commas, each with an optional ` (<note>)` behind it (a path
 * holds no blank, so the note is never part of one), a leading `./` cut. `none`
 * and a value with no `|` hold none; an empty entry stays as `""` so a caller
 * can tell a malformed list from a short one.
 */
export function seamTestFiles(seam: string): string[] {
  const parts = seam.split("|").map((part) => part.trim());
  if (parts.length < 2) return [];
  return parts[1].replace(/\s+\([^()]*\)(?=\s*(,|$))/g, "").split(",").map((part) => part.trim().replace(/^\.\//, ""));
}

export interface Checked {
  fix: string[];
  open: string[];
  /** One `UNMAPPED:` line per `Unmapped:` line of the draft: the mapper's to answer, never the writer's. */
  unmapped: string[];
}

/** Checks a parsed draft against its spec ids, the files of the tree and the decision records the adr agent staged (`docs/adr/<name>`). */
export function checkPlan(plan: Plan, ids: Set<string>, tree: string[], records: string[] = []): Checked {
  const fix: string[] = [];
  const open = plan.open.map((entry) => `OPEN: line ${entry.line}: ${entry.value}`);
  const held = new Set(tree);

  if (plan.title === null) fix.push("FIX: line 1: the first line must be the title: '# <title>'");
  if (plan.tasksLine === 0) fix.push("FIX: no '## Tasks' heading: put every task under it");
  for (const line of plan.above) fix.push(`FIX: line ${line}: only the title, OPEN: lines, Dropped: lines, Unmapped: lines and tasks belong in a draft: move it into a task or drop it`);
  for (const heading of plan.headings) fix.push(`FIX: line ${heading.line}: heading '${heading.value}' opens no task: a task is '### T<n> - <title>', and the script writes every other section`);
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
    for (const name of ["Delivers", "Covers", "Files", "Blocked-by", "TDD", "Tests", "Seam", "Hard", "UI", "Verify"]) {
      if (task.fields.has(name) && value(name) === "") say(`${name} is empty`);
    }
    for (const token of value("UI").split(",").map((part) => part.trim()).filter((part) => part !== "")) {
      if (!UI_REFS.includes(token)) say(`UI names '${token}': it takes only ${UI_REFS.join(", ")}`);
    }
    if (task.fields.has("Model")) say("drop the Model line: the script assigns the model");
    if (task.block.some((line) => line.includes("{{") || line.includes("}}"))) say("a template placeholder is left: fill it");

    for (const token of value("Covers").split(",").map((part) => part.trim()).filter((part) => part !== "")) {
      if (!/^[RD]\d+$/.test(token)) say(`Covers token '${token}' is no R<n> or D<n>`);
      else if (!ids.has(token)) say(`Covers names ${token}, which the spec does not hold`);
      else covered.add(token);
    }

    const tdd = value("TDD");
    const none = /^none \(([a-z-]+)\)$/.exec(tdd);
    const reason = none ? none[1] : "";
    const required = tdd === "required";
    if (task.fields.has("TDD") && tdd !== "" && !required && !TDD_NONE.includes(reason)) {
      say(`TDD must be 'required' or 'none (<reason>)' with one of: ${TDD_NONE.join(", ")}`);
    }

    const files = fileEntries(value("Files"));
    if (task.fields.has("Files") && value("Files") !== "") {
      for (const raw of files.bad) say(`Files entry '${raw}' is no repo-relative path: no blank, quote, leading '/' or '..', and no '+' or '-' on a glob`);
      for (const entry of files.entries) {
        if (isPlaceholder(entry.path)) {
          say(`Files entry '${entry.path}' holds a placeholder ('<', '>', '{', '}', 'yyyy'), a name known only when the file is made: drop the entry and let a DoD clause say where the file goes (Files: none when it was the task's only file); the coder reports that file in FILES`);
        } else if (entry.kind !== "glob" && isStaged(entry.path, records, tree)) {
          say(`Files names '${entry.path}', a decision record the planner's adr agent writes: the build lands it in docs/adr/ from the plan's ADR: line, so drop the entry and any DoD clause on the record, and keep the R in Covers`);
        } else if (entry.kind === "glob") {
          const pattern = globRegex(entry.path);
          if (!tree.some((file) => pattern.test(file))) say(`Files glob '${entry.path}' matches no file of the tree`);
        } else if (entry.kind === "create") {
          if (held.has(entry.path)) say(`Files marks '${entry.path}' with '+', but the tree holds it: drop the '+'`);
        } else if (!held.has(entry.path) && !created.has(entry.path)) {
          say(`Files names '${entry.path}', which the tree does not hold and no earlier task creates: correct the path or mark it '+'`);
        }
      }
    }

    const tests = value("Tests");
    if (task.fields.has("Tests") && tests !== "" && !TESTS.includes(tests)) say(`Tests must be one of: ${TESTS.join(", ")}`);
    if (required && tests === "none") say("TDD required needs a test layer: set Tests");
    const matched = files.entries.find((entry) => INTEGRATION_RE.test(entry.path));
    if (matched && TESTS.includes(tests) && !isIntegration(task)) say(`Files holds the integration test path '${matched.path}': set Tests to integration`);

    const seam = value("Seam");
    if (seam === "none") {
      if (required || reason === "repro") say("Seam is none: name the public entry and the test file as '<entry> | <test file>'");
    } else if (seam !== "") {
      const parts = seam.split("|").map((part) => part.trim());
      const testFiles = seamTestFiles(seam);
      const listed = (file: string): boolean => files.entries.some((entry) => entry.kind !== "glob" && entry.path === file);
      // A test the task only runs is no Files entry: the tree holds it or an earlier task creates it.
      const unlisted = testFiles.filter((file) => !listed(file) && !held.has(file) && !created.has(file));
      if (parts.length > 2) say(`Seam holds ${parts.length - 1} '|': write every public entry before one '|' and every test file after it, each separated by commas`);
      else if (parts.length !== 2 || parts[0] === "" || testFiles.includes("")) say("Seam must be '<public entry> | <test file>' or 'none'");
      else if (unlisted.length > 0) for (const file of unlisted) say(`Seam names the test file '${file}', which Files does not list and the tree does not hold: add it to Files as '+${file}' or correct the path`);
      else if (required && !testFiles.some(listed)) say("TDD required writes a test, and Files lists no test file of Seam: add the one this task writes or changes");
      else if (reason === "repro" && !testFiles.some((file) => held.has(file))) say(`TDD none (repro) needs the failing test in the tree, and '${testFiles.join(", ")}' is not there`);
    }

    for (const num of blockers(task)) {
      if (num >= task.num) say(`Blocked-by names T${num}: a task is blocked only by a lower-numbered task, so reorder the tasks`);
    }
    if (task.fields.has("Blocked-by") && !/^(none|T\d+(\s*,\s*T\d+)*)$/.test(value("Blocked-by"))) say("Blocked-by must be 'none' or task ids separated by commas");

    if (task.fields.has("DoD")) {
      if (value("DoD") !== "") say("DoD takes its clauses on the lines below it, each as '- <clause>'");
      if (task.dod.length === 0) say("DoD holds no '- <clause>' line");
      if (task.dod.some((clause) => clause === "")) say("DoD holds an empty clause");
      for (const clause of task.dod) {
        if (clause === "") continue;
        const field = testField(clause);
        if (field !== null && !required) say(`DoD clause '${clause}' holds a test field, which only a TDD required task takes: drop ' | test: ...'`);
        else if (field !== null && field.name === "") say(`DoD clause '${clause}' holds an empty test name: write the title of the test after 'test:'`);
        else if (field !== null && field.integration && !isIntegration(task)) say(`DoD clause '${clause}' is marked (integration), but Tests is not integration: drop the mark and name a unit or composite test, or set Tests to integration`);
        else if (field === null && required && !clause.endsWith(" (no test)")) say(`DoD clause '${clause}' must end in ' (no test)' or in ' | test: <test name>' (' | test: <test name> (integration)' for a clause only an integration test proves)`);
      }
    }
    if (/^`.*`$/.test(value("Verify"))) say("Verify is wrapped in backticks: write the command bare");
    const verifyResult = value("Verify").includes(" => ") ? value("Verify").slice(value("Verify").indexOf(" => ") + 4) : "";
    if (FAILING_EXIT.test(verifyResult) || [...verifyResult.matchAll(/exit\s*[=:]?\s*(\d+)/gi)].some((hit) => !/^0+$/.test(hit[1]))) {
      say("Verify names a failing exit in its result: a Verify is green on exit 0, so pick a command that exits 0 when the work is right");
    }

    for (const entry of files.entries) if (entry.kind === "create") created.add(entry.path);
  });

  for (const id of [...ids].filter((each) => each.startsWith("R"))) {
    if (!covered.has(id)) fix.push(`FIX: ${id} is covered by no task: add it to the Covers of the task that delivers it, or add that task`);
  }
  return { fix, open, unmapped: plan.unmapped.map((entry) => `UNMAPPED: ${entry.value}`) };
}

/**
 * One `FIX:` line per code-map entry no task's Files holds: the writer sees no
 * file the map leaves out, so a dropped entry is a file the build never touches.
 * A glob entry counts as the tree files it matches. An entry that is not one
 * path (`notOnePath`) is named as `mapFix` names it, never skipped. An entry naming a decision
 * record the adr agent writes is skipped, whatever its mark: `checkPlan`
 * refuses a task holding it. So is an entry holding a placeholder (`<`, `>`,
 * `{`, `}`, `yyyy`), a name known only when the file is made, which `checkPlan`
 * refuses too. So is an entry whose path a `Dropped:` line of the draft names:
 * the spec puts its change out of scope, and the plan reviewer judges that
 * claim on the landed line. So is an entry of a later phase only (`phaseOnly`).
 */
export function checkMap(plan: Plan, map: string, tree: string[], records: string[] = []): string[] {
  const owned = new Set<string>();
  for (const task of plan.tasks) for (const file of ownedFiles(task, tree)) owned.add(file);
  const dropped = new Set(plan.dropped.map((entry) => mapPath(entry.value.split("|")[0])));
  const fix: string[] = [];
  map.split(/\r?\n/).forEach((line, index) => {
    if (line.trim() === "" || line.trimStart().startsWith("#") || phaseOnly(line)) return;
    const path = mapPath(line.split("|")[0]);
    if (path === "none" || path === "conflict" || path === "met" || dropped.has(path)) return;
    const problem = notOnePath(line);
    if (problem !== null) return void fix.push(`FIX: map line ${index + 1}: ${problem}`);
    if (isPlaceholder(path)) return;
    if (!/[*?]/.test(path) && isStaged(path, records, tree)) return;
    const files = /[*?]/.test(path) ? tree.filter((file) => globRegex(path).test(file)) : [path];
    if (files.some((file) => !owned.has(file))) fix.push(`FIX: map line ${index + 1}: no task's Files holds '${path}': add it to the task whose DoD changes it`);
  });
  return fix;
}

/**
 * One `FIX:` line per code-map entry whose first field is not one repo-relative
 * path, as `Files` takes one: no task could hold it. `none`, `conflict` and
 * `met` are no path.
 */
export function mapFix(map: string): string[] {
  const fix: string[] = [];
  map.split(/\r?\n/).forEach((line, index) => {
    if (line.trim() === "" || line.trimStart().startsWith("#") || phaseOnly(line)) return;
    const problem = notOnePath(line);
    if (problem !== null) fix.push(`FIX: map line ${index + 1}: ${problem}`);
  });
  return fix;
}

/** The problem of a map entry whose first field is not one path Files takes (a created glob included), `null` for one that is or for `none`, `conflict`, `met`. */
function notOnePath(line: string): string | null {
  const raw = line.split("|")[0];
  const path = mapPath(raw);
  if (path === "none" || path === "conflict" || path === "met") return null;
  const { entries, bad } = fileEntries(/^\s*\+/.test(raw) ? `+${path}` : path);
  return entries.length !== 1 || bad.length > 0 ? `'${path}' is not one repo-relative path: one entry per file, no blank, comma, quote, leading '/' or '..', no glob on a created file` : null;
}

/** The path of a map entry's first field: `+` with its blanks, a ` (<n> files)` tail and a leading `./` cut, `\` read as `/`. */
function mapPath(raw: string): string {
  return raw.trim().replace(/\\/g, "/").replace(/^\+\s*/, "").replace(/\s*\(\d+ files?\)$/, "").replace(/^\.\//, "");
}

/**
 * A map entry whose ids field (the last one, ` | read` left out) names a phase
 * (`P<n>`) and no `R<n>`: work of a later phase of the spec's `## Phases`, which
 * this plan does not hold.
 */
function phaseOnly(line: string): boolean {
  const fields = line.split("|").map((field) => field.trim());
  if (fields[fields.length - 1] === "read") fields.pop();
  if (fields.length < 3) return false;
  const ids = fields[fields.length - 1];
  return /\bP\d+\b/.test(ids) && !/\bR\d+\b/.test(ids);
}

/** The lines of a map file that carry an entry: written, no `#` comment and no entry of a later phase only. */
export function mapEntries(text: string): string[] {
  return text.split(/\r?\n/).filter((line) => line.trim() !== "" && !line.trimStart().startsWith("#") && !phaseOnly(line));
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

/** One `FIX:` line per sub-item of the spec that no line of the code map names: the mapper accounts for every place an R lists. */
export function placeFix(places: string[], map: string): string[] {
  const named = new Set(mapEntries(map).flatMap(idsOf));
  return places.filter((place) => !named.has(place)).map((place) => `FIX: ${place} has no map line: add the entry it earns, or a 'met' or 'none' line naming it`);
}

/**
 * One `FIX:` line per sub-item of the spec that no DoD clause of a task
 * covering its R names. A sub-item the map settles with `met` or `none` lines
 * or with entries a `Dropped:` line of the draft names, alone, needs no clause.
 */
export function checkPlaces(plan: Plan, places: string[], map: string): string[] {
  const plain = new Set<string>();
  const settled = new Set<string>();
  const dropped = new Set(plan.dropped.map((entry) => mapPath(entry.value.split("|")[0])));
  for (const line of mapEntries(map)) {
    const kind = mapPath(line.split("|")[0]);
    for (const id of idsOf(line)) (kind === "met" || kind === "none" || dropped.has(kind) ? settled : plain).add(id);
  }
  return places.filter((place) => plain.has(place) || !settled.has(place)).flatMap((place) => {
    const named = new RegExp(`(?<![\\w.])${place.replace(".", "\\.")}(?!\\d)`);
    const covering = plan.tasks.filter((task) => (task.fields.get("Covers")?.value ?? "").split(",").some((token) => token.trim() === baseOf(place)));
    return covering.some((task) => task.dod.some((clause) => named.test(clause))) ? [] : [`FIX: ${place} is named in no DoD clause of a task covering ${baseOf(place)}: name it in the clause that delivers it`];
  });
}
