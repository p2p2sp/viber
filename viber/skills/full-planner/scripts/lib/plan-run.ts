/*
 * plan-run.ts - the plan core: the subcommands of plan.ts. The contract
 * lives in the header of ../plan.ts.
 */

import { isIssueLink } from "../../../../scripts/lib/issue-link.ts";
import { adrLines, dropRecords } from "./plan-adr.ts";
import { LARGE_PLAN, checkPlaces, checkPlan, entryFiles, mapEntries } from "./plan-check.ts";
import { SECTIONS, checkHead, phasesFix } from "./plan-head.ts";
import { blockers, isIntegration, modelOf, orderOf, wavesOf } from "./plan-order.ts";
import { parsePlan, specIds, specPlaces, type Plan, type Section, type Task } from "./plan-parse.ts";
import { heaviest, sizeLines, splitDraft, type Heaviest } from "./plan-split.ts";
import type { Clock, Fs, Tree } from "./ports.ts";
import { phaseDirOf, phaseSlice } from "../../../../scripts/lib/phase-dir.ts";
import { PLANNED_KINDS } from "../../../../scripts/lib/prompts.ts";
import { isAbsolutePath, relativeTo } from "../../../../scripts/lib/session-record.ts";
import { VERIFICATION_RUNNER, configPath, gatesOf, verificationKinds } from "../../../full-implementor/scripts/lib/build-config.ts";

// A map is an index the writer reads whole: past these it fills the context it was meant to spare.
const MAX_CODE_MAP = 90;
const MAX_TESTS_MAP = 30;
// The files a writer may open on top of the maps.
const MAX_READ = 8;
// The files a code map names, a glob counted as the tree files it matches: a glob shortens the map, not the build.
const MAX_MAP_FILES = 100;
// Up to a quarter past a limit is planned whole, with no question.
const past = (value: number, limit: number): boolean => value > Math.floor(limit * 1.25);

const USAGE = [
  "usage: plan.sh paths <intent>",
  "       plan.sh head <draft> <intent>",
  "       plan.sh maps <code map> <tests map>",
  "       plan.sh sizes <code map> <draft> <intent>",
  "       plan.sh split <draft> <intent> <code map> <tests map>",
  "       plan.sh check <draft> <intent>",
  "       plan.sh land <draft> <intent> <plan> [<issue>]",
  "       plan.sh order <plan>",
  "       plan.sh adr <adr dir>",
  "       plan.sh drop <adr dir> <file>...",
].join("\n");

export interface Result {
  stdout: string;
  stderr: string;
  exit: number;
}

export interface Ports {
  fs: Fs;
  tree: Tree;
  clock: Clock;
}

const ok = (lines: string[], exit = 0): Result => ({ stdout: `${lines.join("\n")}\n`, stderr: "", exit });
const refuse = (text: string): Result => ({ stdout: "", stderr: `${text}\n`, exit: 2 });

/** A path of argv as an absolute one: a relative path lies under the cwd, or, when no file is there, under the work tree root if one is there (a session whose cwd moved into the tree). */
function absolute(path: string, cwd: string, ports: Ports): string {
  const slashed = path.replaceAll("\\", "/");
  if (isAbsolutePath(slashed)) return slashed;
  const below = (dir: string): string => `${dir}/${slashed.replace(/^\.\//, "")}`;
  if (ports.fs.readText(below(cwd)) !== null) return below(cwd);
  const root = ports.tree.root(cwd);
  return root !== cwd && ports.fs.readText(below(root)) !== null ? below(root) : below(cwd);
}

/**
 * The work directory of a run, by its `intent.md`, its key the temp key of the phase: `<change>-<P dir>`
 * for a file in a phase directory (`<change>/P<n>[-<k>]/intent.md`), else the name of the directory holding the file.
 */
function workDir(file: string, root: string): string {
  const parts = file.split("/");
  const dir = parts[parts.length - 2];
  const key = dir !== undefined && phaseDirOf(dir) !== null && parts.length >= 3 ? `${parts[parts.length - 3]}-${dir}` : (dir ?? "plan");
  return `${root}/.temp/viber/${key}`;
}

/** The draft as `sizes` saw it, before the writer split it. */
function beforeOf(intent: string, root: string): string {
  return `${workDir(intent, root)}/split-before.md`;
}

/** The phases file as `sizes` saw it, before the writer split the draft; absent when the change had none. */
function phasesBeforeOf(intent: string, root: string): string {
  return `${workDir(intent, root)}/split-before-phases.md`;
}

/** Where the phases file of a change stands: `phases.md` beside the phase directory holding the file. */
const phasesBeside = (file: string): string => `${file.split("/").slice(0, -2).join("/")}/phases.md`;

/** What the writer and the reviewer read of that file: its slice of the current phase (phaseSlice). */
const sliceOf = (intent: string, root: string): string => `${workDir(intent, root)}/phase.md`;

/** Cuts the slice anew, removes it for a change with no phases file; the refusal when it cannot be written, else null. */
function cutSlice(intent: string, root: string, fs: Fs): Result | null {
  const [slice, phases] = [sliceOf(intent, root), fs.readText(phasesBeside(intent))];
  if (phases === null) fs.remove(slice);
  else if (!fs.writeText(slice, phaseSlice(phases))) return refuse(`plan.sh: cannot write ${slice}`);
  return null;
}

/** A path relative to the root, as a committed line names it; as given outside the root. */
const inRoot = (path: string, root: string): string => relativeTo(root, path) ?? path;

/** The decision records the adr agent staged for a run, as paths: every `.md` file of its `adr` directory. */
function staged(intent: string, root: string, fs: Fs): string[] {
  const dir = `${workDir(intent, root)}/adr`;
  return fs.list(dir).filter((name) => name.endsWith(".md")).map((name) => `${dir}/${name}`);
}

/** The time as `yyyyMMddHHmmss`, local. */
function stampOf(at: Date): string {
  const two = (value: number): string => String(value).padStart(2, "0");
  return [at.getFullYear(), two(at.getMonth() + 1), two(at.getDate()), two(at.getHours()), two(at.getMinutes()), two(at.getSeconds())].join("");
}

/**
 * The kinds of verification a plan of the project at `root` may hold a task of: those `build.verification` of its viber.yml
 * lists that the planner has a task for, with the runner of the nightly job installed. Without it they are `missing` and
 * the plan holds none.
 */
export function verification(root: string, fs: Fs): { kinds: string[]; missing: string[] } {
  const listed = verificationKinds(fs.readText(configPath(root))).filter((kind) => PLANNED_KINDS.includes(kind));
  return fs.readText(`${root}/${VERIFICATION_RUNNER}`) === null ? { kinds: [], missing: listed } : { kinds: listed, missing: [] };
}

/** A task block without its `Model:` line: what the writer wrote. */
function written(task: Task): string {
  return task.block.filter((line) => !/^Model:/.test(line)).join("\n");
}

/** A section as the writer wrote it, blank lines at its ends cut. */
function bodyOf(section: Section): string {
  return section.lines.map((entry) => entry.value.trimEnd()).join("\n").replace(/^\n+|\n+$/g, "");
}

/** The sections of a plan by name, those the script writes left out. */
function sectionTexts(plan: Plan): Map<string, string> {
  return new Map(plan.sections.filter((section) => SECTIONS.includes(section.name)).map((section) => [section.name, bodyOf(section)]));
}

/**
 * The landed plan text: the hand-off line, the title, the paths of the run
 * (`facts`), the draft's sections, the waves, then each task with its model.
 * Accepting a plan clears the context, so its text alone tells the build what
 * to deliver, which directory the run has and which records to move.
 */
function landedText(plan: Plan, facts: string[], tree: string[]): string {
  const waves = wavesOf(orderOf(plan.tasks, tree));
  const out = ["Invoke the viber:full-implementor skill to implement this plan.", "", `# ${plan.title}`, "", ...facts];
  for (const section of plan.sections) out.push("", `## ${section.name}`, "", bodyOf(section));
  out.push("", "## Order", "");
  for (const [index, wave] of waves.entries()) out.push(`- Wave ${index + 1}: ${wave.map((num) => `T${num}`).join(", ")}`);
  out.push("", "## Tasks");
  for (const task of plan.tasks) {
    const block = written(task).split("\n");
    const dod = block.findIndex((line) => /^DoD:/.test(line));
    block.splice(dod, 0, `Model: ${modelOf(task)}`);
    out.push("", ...block);
  }
  return `${out.join("\n")}\n`;
}

/** Reads and checks a draft; `lines` is empty when it passes. */
function checked(draft: string, intent: string, cwd: string, ports: Ports): { plan: Plan; tree: string[]; lines: string[] } | Result {
  const text = ports.fs.readText(draft);
  if (text === null) return refuse(`plan.sh: cannot read ${draft}`);
  if (ports.fs.readText(intent) === null) return refuse(`plan.sh: cannot read ${intent}`);
  const root = ports.tree.root(cwd);
  const tree = ports.tree.files(root);
  const plan = parsePlan(text);
  // The records the adr agent staged, as the build lands them: no task holds one.
  const records = staged(intent, root, ports.fs).map((path) => `docs/adr/${path.split("/").pop()}`);
  const head = checkHead(plan);
  return { plan, tree, lines: [...head.open, ...head.fix, ...checkPlan(plan, specIds(text), tree, records, verification(root, ports.fs).kinds, gatesOf(ports.fs.readText(configPath(root)))), ...checkPlaces(plan, specPlaces(text))] };
}

/**
 * What each map past its limit says, in the order of the limits. `lone` marks a limit of the code map that one R
 * breaks alone: no split brings the map under it, so it never holds a split.
 */
function overLines(code: string, tests: string, tree: string[]): { text: string; lone: boolean }[] {
  const entries = mapEntries(code);
  const read = entries.filter((line) => /\|\s*read\s*$/.test(line)).length;
  const files = new Set(entries.flatMap((line) => entryFiles(line, tree))).size;
  const top = heaviest(code, tree);
  const over: { text: string; lone: boolean }[] = [];
  const say = (count: number, limit: number, text: string, most: Heaviest | null, verb: string): void => {
    if (!past(count, limit)) return;
    const lone = most !== null && past(most.count, limit);
    over.push({ text: `${text}, the limit is ${limit}${lone ? `; ${most.id} alone ${verb} ${most.count}, which no split brings under` : ""}`, lone });
  };
  say(entries.length, MAX_CODE_MAP, `the code map holds ${entries.length} entries`, top?.entries ?? null, "holds");
  say(files, MAX_MAP_FILES, `the code map names ${files} files, a glob counted as the files it matches`, top?.files ?? null, "names");
  say(read, MAX_READ, `the code map marks ${read} files 'read'`, top?.read ?? null, "marks");
  say(mapEntries(tests).length, MAX_TESTS_MAP, `the tests map holds ${mapEntries(tests).length} entries`, null, "");
  return over;
}

/** The `conflict | ...` entries of a code map as `CONFLICT: <the rest>` lines. */
const conflictsIn = (code: string): string[] => mapEntries(code).flatMap((line) => /^\s*conflict\s*\|\s*(.*\S)\s*$/.exec(line)?.[1] ?? []).map((rest) => `CONFLICT: ${rest}`);

// A GitHub issue: `#<n>`, `<n>` or the link of an issue; a pull request link is none.
export const isIssue = (text: string): boolean => /^#?\d+$/.test(text) || isIssueLink(text);

/** One call of plan.ts. Never throws. */
export function runPlan(argv: string[], rawCwd: string, ports: Ports): Result {
  const cwd = rawCwd.replaceAll("\\", "/").replace(/\/$/, "");
  const [command, ...rest] = argv;
  const args = rest.map((arg) => absolute(arg, cwd, ports));

  // `at` names the paths of a run at work: what `paths` prints, nothing removed.
  if ((command === "paths" || command === "at") && args.length === 1) {
    if (ports.fs.readText(args[0]) === null) return refuse(`plan.sh: cannot read ${args[0]}`);
    // A spec or an understanding of an older version with no plan yet is not planned on.
    if (!args[0].endsWith("/intent.md")) return refuse(`plan.sh: ${args[0]} is no intent.md: start again from viber:intent`);
    const root = ports.tree.root(cwd);
    const dir = workDir(args[0], root);
    // What an earlier run of this phase staged and drafted is void.
    if (command === "paths") {
      ports.fs.remove(`${dir}/adr`);
      ports.fs.remove(`${dir}/plan-draft.md`);
      const failed = cutSlice(args[0], root, ports.fs);
      if (failed !== null) return failed;
    }
    return ok([...(command === "at" ? [`intent: ${args[0]}`] : []), `draft: ${dir}/plan-draft.md`, `code-map: ${dir}/map-code.md`, `tests-map: ${dir}/map-tests.md`, `review: ${dir}/plan-review.md`, `phases: ${sliceOf(args[0], root)}`]);
  }

  if (command === "head" && args.length === 2) {
    const text = ports.fs.readText(args[0]);
    if (text === null) return refuse(`plan.sh: cannot read ${args[0]}`);
    if (ports.fs.readText(args[1]) === null) return refuse(`plan.sh: cannot read ${args[1]}`);
    const root = ports.tree.root(cwd);
    const phases = ports.fs.readText(phasesBeside(args[1]));
    // A split or a corrected heading changed the file since the slice was cut.
    const failed = cutSlice(args[1], root, ports.fs);
    if (failed !== null) return failed;
    const head = checkHead(parsePlan(text));
    const lines = [...head.open, ...head.fix, ...(phases === null ? [] : phasesFix(phases, inRoot(phasesBeside(args[1]), root)))];
    if (lines.length > 0) return ok(lines, 1);
    // The records staged for the decisions before a rework would land beside the ones of the reworded draft.
    const adr = `${workDir(args[1], root)}/adr`;
    ports.fs.remove(adr);
    // A plan with no decision has nothing to record: no `adr:` line, no agent.
    return ok(["PASS", ...([...specIds(text)].some((id) => id.startsWith("D")) ? [`adr: ${adr}`, `stamp: ${stampOf(ports.clock.now())}`] : [])]);
  }

  if (command === "maps" && args.length === 2) {
    const code = ports.fs.readText(args[0]);
    if (code === null) return refuse(`plan.sh: cannot read ${args[0]}`);
    const tests = ports.fs.readText(args[1]);
    if (tests === null) return refuse(`plan.sh: cannot read ${args[1]}`);
    // A `conflict` entry is the mapper's proof that the code contradicts an R: the user's to settle before any task is cut.
    const held = [...conflictsIn(code), ...overLines(code, tests, ports.tree.files(ports.tree.root(cwd))).map((line) => `OVER: ${line.text}`)];
    return held.length > 0 ? ok(held, 1) : ok(["PASS"]);
  }

  if (command === "sizes" && args.length === 3) {
    const [code, draft, intent] = args.map((path) => ports.fs.readText(path));
    if (code === null || draft === null || intent === null) return refuse(`plan.sh: cannot read ${args.find((_, index) => [code, draft, intent][index] === null)}`);
    // The draft and the phases file before the writer splits it: `split` writes the new phase into that copy, so a second call writes the same.
    const root = ports.tree.root(cwd);
    const saved = beforeOf(args[2], root);
    if (!ports.fs.writeText(saved, draft)) return refuse(`plan.sh: cannot write ${saved}`);
    const savedPhases = phasesBeforeOf(args[2], root);
    const phases = ports.fs.readText(phasesBeside(args[2]));
    if (phases === null) ports.fs.remove(savedPhases);
    else if (!ports.fs.writeText(savedPhases, phases)) return refuse(`plan.sh: cannot write ${savedPhases}`);
    const failed = cutSlice(args[2], root, ports.fs);
    if (failed !== null) return failed;
    const lines = sizeLines(code, ports.tree.files(root), MAX_CODE_MAP, MAX_READ, MAX_MAP_FILES);
    return lines.length === 0 ? { stdout: "", stderr: "", exit: 0 } : ok(lines);
  }

  if (command === "split" && args.length === 4) {
    const [draft, intent, code, tests] = args.map((path) => ports.fs.readText(path));
    if (draft === null || intent === null || code === null || tests === null) return refuse(`plan.sh: cannot read ${args.find((_, index) => [draft, intent, code, tests][index] === null)}`);
    const root = ports.tree.root(cwd);
    if (ports.fs.readText(beforeOf(args[1], root)) === null) return refuse(`plan.sh: no draft saved by 'plan.sh sizes' for ${args[1]}: run it before the split`);
    const slicePath = sliceOf(args[1], root);
    const slice = ports.fs.readText(slicePath);
    if (slice === null) return ok([`FIX: cannot read the phases file ${slicePath}: write the phases there, the R's taken out of Requirements in a new phase`], 1);
    const split = splitDraft(draft, code, slice, ports.fs.readText(phasesBeforeOf(args[1], root)));
    if ("fix" in split) return ok(split.fix, 1);
    if (split.draft !== draft && !ports.fs.writeText(args[0], split.draft)) return refuse(`plan.sh: cannot write ${args[0]}`);
    if (split.map !== code && !ports.fs.writeText(args[2], split.map)) return refuse(`plan.sh: cannot write ${args[2]}`);
    const phasesPath = phasesBeside(args[1]);
    if (split.phases !== ports.fs.readText(phasesPath) && !ports.fs.writeText(phasesPath, split.phases)) return refuse(`plan.sh: cannot write ${phasesPath}`);
    const over = overLines(split.map, tests, ports.tree.files(root));
    const held = over.filter((line) => !line.lone);
    if (held.length > 0) return ok(over.map((line) => `OVER: ${line.text}`), 1);
    return ok(["PASS", `NOW: ${split.now}`, ...split.later.map((phase) => `LATER: ${phase}`), ...over.map((line) => `WHOLE: ${line.text}`)]);
  }

  if (command === "check" && args.length === 2) {
    const result = checked(args[0], args[1], cwd, ports);
    if ("exit" in result) return result;
    if (result.lines.length > 0) return ok(result.lines, 1);
    const count = result.plan.tasks.length;
    return ok(past(count, LARGE_PLAN) ? ["PASS", `LARGE: ${count} tasks, past ${LARGE_PLAN}`] : ["PASS"]);
  }

  if (command === "land" && (args.length === 3 || args.length === 4)) {
    // The issue is no path: taken as given, a bare number written as `#<n>`.
    const issue = args.length === 4 ? rest[3].trim() : null;
    if (issue !== null && !isIssue(issue)) return refuse(`plan.sh: ${issue} is no issue number or issue link`);
    const result = checked(args[0], args[1], cwd, ports);
    if ("exit" in result) return result;
    if (result.lines.length > 0) return ok(result.lines, 1);

    const old = parsePlan(ports.fs.readText(args[2]) ?? "");
    const before = new Map(old.tasks.map((task) => [task.num, written(task)]));
    const [oldSections, newSections] = [sectionTexts(old), sectionTexts(result.plan)];
    const tasks = result.plan.tasks.filter((task) => before.get(task.num) !== written(task)).map((task) => `T${task.num}`);
    const root = ports.tree.root(cwd);
    // A round may change the requirements alone: the reviewer reads those sections again.
    const changed = [...SECTIONS.filter((name) => oldSections.get(name) !== newSections.get(name)), ...tasks];
    const phases = phasesBeside(args[1]);
    const facts = [
      `Intent: ${inRoot(args[1], root)}`,
      `Plan: ${inRoot(args[2], root)}`,
      ...(ports.fs.readText(phases) === null ? [] : [`Phases: ${inRoot(phases, root)}`]),
      ...(issue === null ? [] : [`Issue: ${issue.replace(/^(\d)/, "#$1")}`]),
      ...staged(args[1], root, ports.fs).map((record) => `ADR: ${inRoot(record, root)}`),
    ];
    if (!ports.fs.writeText(args[2], landedText(result.plan, facts, result.tree))) return refuse(`plan.sh: cannot write ${args[2]}`);
    return ok([`LANDED: ${args[2]}`, `changed: ${before.size === 0 ? "all" : changed.length === 0 ? "none" : changed.join(",")}`]);
  }

  if (command === "order" && args.length === 1) {
    const text = ports.fs.readText(args[0]);
    if (text === null) return refuse(`plan.sh: cannot read ${args[0]}`);
    const plan = parsePlan(text);
    if (plan.tasks.length === 0) return refuse(`plan.sh: ${args[0]} holds no task`);
    const root = ports.tree.root(cwd);
    const order = orderOf(plan.tasks, ports.tree.files(root));
    const lines = wavesOf(order).map((wave, index) => `wave ${index + 1}: ${wave.map((num) => `T${num}`).join(" ")}`);
    for (const task of plan.tasks) {
      const after = order.after.get(task.num) ?? [];
      const declared = new Set(blockers(task));
      lines.push(
        [
          `T${task.num}`,
          `model: ${task.fields.get("Model")?.value || modelOf(task)}`,
          `tdd: ${task.fields.get("TDD")?.value ?? ""}`,
          `integration: ${isIntegration(task)}`,
          `after: ${after.length === 0 ? "none" : after.map((num) => `T${num}${declared.has(num) ? "" : " (file)"}`).join(", ")}`,
        ].join(" | "),
      );
    }
    return ok(lines);
  }

  if (command === "adr" && args.length === 1) {
    const lines = adrLines(args[0], ports.fs);
    return lines.length === 0 ? { stdout: "", stderr: "", exit: 0 } : ok(lines);
  }

  if (command === "drop" && args.length >= 2) {
    const lines = dropRecords(args[0], rest.slice(1), ports.fs);
    return ok(lines);
  }

  return refuse(USAGE);
}
