/*
 * plan-run.ts - the plan core: the subcommands of plan.ts. The contract
 * lives in the header of ../plan.ts.
 */

import { adrLines, dropRecords } from "./plan-adr.ts";
import { LARGE_PLAN, checkMap, checkPlaces, checkPlan, entryFiles, goneFix, goneNames, mapEntries, mapFix, placeFix } from "./plan-check.ts";
import { blockers, isIntegration, modelOf, orderOf, wavesOf } from "./plan-order.ts";
import { parsePlan, specIds, specPlaces, type Plan, type Task } from "./plan-parse.ts";
import { heaviest, phasesLine, sizeLines, splitSpec, type Heaviest } from "./plan-split.ts";
import type { Clock, Fs, Tree } from "./ports.ts";
import { phaseDirOf } from "../../../../scripts/lib/phase-dir.ts";
import { relativeTo } from "../../../../scripts/lib/session-record.ts";

// A map is an index the writer reads whole: past these it fills the context it was meant to spare.
const MAX_CODE_MAP = 60;
const MAX_TESTS_MAP = 20;
// The files a writer may open on top of the maps.
const MAX_READ = 8;
// The files a code map names, a glob counted as the tree files it matches: a glob shortens the map, not the build.
const MAX_MAP_FILES = 100;
// Up to a quarter past a limit is planned whole, with no question.
const past = (value: number, limit: number): boolean => value > Math.floor(limit * 1.25);

const USAGE = [
  "usage: plan.sh paths <spec>",
  "       plan.sh maps <code map> <tests map> [<spec>]",
  "       plan.sh sizes <code map> <spec>",
  "       plan.sh split <spec> <code map> <tests map>",
  "       plan.sh check <draft> <spec> <code map>",
  "       plan.sh land <draft> <spec> <code map> <plan> [<issue>]",
  "       plan.sh order <plan>",
  "       plan.sh adr <adr dir>",
  "       plan.sh drop <adr dir> <file>...",
].join("\n");

export interface Result {
  stdout: string;
  stderr: string;
  exit: number;
}

interface Ports {
  fs: Fs;
  tree: Tree;
  clock: Clock;
}

const ok = (lines: string[], exit = 0): Result => ({ stdout: `${lines.join("\n")}\n`, stderr: "", exit });
const refuse = (text: string): Result => ({ stdout: "", stderr: `${text}\n`, exit: 2 });

/** A path of argv as an absolute one: a relative path lies under the cwd, or, when no file is there, under the work tree root if one is there (a session whose cwd moved into the tree). */
function absolute(path: string, cwd: string, ports: Ports): string {
  const slashed = path.replaceAll("\\", "/");
  if (slashed.startsWith("/") || /^[A-Za-z]:/.test(slashed)) return slashed;
  const below = (dir: string): string => `${dir}/${slashed.replace(/^\.\//, "")}`;
  if (ports.fs.readText(below(cwd)) !== null) return below(cwd);
  const root = ports.tree.root(cwd);
  return root !== cwd && ports.fs.readText(below(root)) !== null ? below(root) : below(cwd);
}

/**
 * The work directory of a spec's run, its key the temp key of the phase: `<change>-<P dir>` for a spec in a phase
 * directory (`<change>/P<n>[-<k>]/spec.md`), else the name of the directory holding the spec.
 */
function workDir(spec: string, root: string): string {
  const parts = spec.split("/");
  const dir = parts[parts.length - 2];
  const key = dir !== undefined && phaseDirOf(dir) !== null && parts.length >= 3 ? `${parts[parts.length - 3]}-${dir}` : (dir ?? "plan");
  return `${root}/.temp/viber/${key}`;
}

/** The spec as `sizes` saw it, before the writer split it. */
function beforeOf(spec: string, root: string): string {
  return `${workDir(spec, root)}/split-before.md`;
}

/** The phases file as `sizes` saw it, before the writer split the spec; absent when the spec named none or it was unreadable. */
function phasesBeforeOf(spec: string, root: string): string {
  return `${workDir(spec, root)}/split-before-phases.md`;
}

/** The phases file of a spec: the path of its `Phases:` line (a relative one under the tree root); none: `phases.md` of the change, beside the spec's phase directory. */
function phasesPath(spec: string, specText: string, root: string): { path: string; named: boolean } {
  const line = phasesLine(specText);
  if (line === null) return { path: `${spec.split("/").slice(0, -2).join("/")}/phases.md`, named: false };
  const slashed = line.replaceAll("\\", "/");
  return { path: slashed.startsWith("/") || /^[A-Za-z]:/.test(slashed) ? slashed : `${root}/${slashed.replace(/^\.\//, "")}`, named: true };
}

/** A path relative to the root, as a committed `Phases:` line names it; as given outside the root. */
const inRoot = (path: string, root: string): string => relativeTo(root, path) ?? path;

/** The decision records the adr agent staged for a spec, as paths: every `.md` file of the run's `adr` directory. */
function staged(spec: string, root: string, fs: Fs): string[] {
  const dir = `${workDir(spec, root)}/adr`;
  return fs.list(dir).filter((name) => name.endsWith(".md")).map((name) => `${dir}/${name}`);
}

/** The time as `yyyyMMddHHmmss`, local. */
function stampOf(at: Date): string {
  const two = (value: number): string => String(value).padStart(2, "0");
  return [at.getFullYear(), two(at.getMonth() + 1), two(at.getDate()), two(at.getHours()), two(at.getMinutes()), two(at.getSeconds())].join("");
}

/** A task block without its `Model:` line: what the writer wrote. */
function written(task: Task): string {
  return task.block.filter((line) => !/^Model:/.test(line)).join("\n");
}

/**
 * The landed plan text: the hand-off line, the title, the spec, the plan's own
 * path, the run's issue when it has one, the staged decision records, the
 * draft's `Dropped:` lines, the waves, then each task with its model.
 * Accepting a plan clears the context, so its text alone tells the build which
 * file to run and which records to move. A `Dropped:` line switches the map
 * check off for one entry: it stays in the plan, where the reviewer and the
 * user read it.
 */
function landedText(plan: Plan, spec: string, path: string, issue: string | null, records: string[], tree: string[]): string {
  const waves = wavesOf(orderOf(plan.tasks, tree));
  const out = ["Invoke the viber:spec-implementor skill to implement this plan.", "", `# ${plan.title}`, "", `Spec: ${spec}`, `Plan: ${path}`, ...(issue === null ? [] : [`Issue: ${issue}`]), ...records.map((record) => `ADR: ${record}`), ...plan.dropped.map((entry) => `Dropped: ${entry.value}`), "", "## Order", ""];
  waves.forEach((wave, index) => out.push(`- Wave ${index + 1}: ${wave.map((num) => `T${num}`).join(", ")}`));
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
function checked(draft: string, spec: string, map: string, cwd: string, ports: Ports): { plan: Plan; tree: string[]; lines: string[] } | Result {
  const text = ports.fs.readText(draft);
  if (text === null) return refuse(`plan.sh: cannot read ${draft}`);
  const specText = ports.fs.readText(spec);
  if (specText === null) return refuse(`plan.sh: cannot read ${spec}`);
  const mapText = ports.fs.readText(map);
  if (mapText === null) return refuse(`plan.sh: cannot read ${map}`);
  const ids = specIds(specText);
  if (![...ids].some((id) => id.startsWith("R"))) return refuse(`plan.sh: ${spec} holds no '- R<n>: ' item`);
  const tree = ports.tree.files(ports.tree.root(cwd));
  const plan = parsePlan(text);
  // The records the adr agent staged, as the build lands them: no task and no map entry holds one.
  const records = staged(spec, ports.tree.root(cwd), ports.fs).map((path) => `docs/adr/${path.split("/").pop()}`);
  const result = checkPlan(plan, ids, tree, records, mapText);
  return { plan, tree, lines: [...result.open, ...result.unmapped, ...result.fix, ...checkMap(plan, mapText, tree, records), ...checkPlaces(plan, specPlaces(specText), mapText)] };
}

/**
 * What each map past its limit says, in the order of the limits. `lone` marks a limit of the code map that one R
 * breaks alone: no split of the spec brings the map under it, so it never holds a split.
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
    over.push({ text: `${text}, the limit is ${limit}${lone ? `; ${most.id} alone ${verb} ${most.count}, which no split of the spec brings under` : ""}`, lone });
  };
  say(entries.length, MAX_CODE_MAP, `the code map holds ${entries.length} entries`, top?.entries ?? null, "holds");
  say(files, MAX_MAP_FILES, `the code map names ${files} files, a glob counted as the files it matches`, top?.files ?? null, "names");
  say(read, MAX_READ, `the code map marks ${read} files 'read'`, top?.read ?? null, "marks");
  say(mapEntries(tests).length, MAX_TESTS_MAP, `the tests map holds ${mapEntries(tests).length} entries`, null, "");
  return over;
}

/**
 * The `FIX:` lines of the `gone` names of a code map (`maps <code map> <tests map> [<spec>]`), searched in every file of
 * the tree but the maps, the files beside the spec and its phases file, which restate the names and are no code.
 */
function goneLines(code: string, args: string[], cwd: string, ports: Ports): string[] {
  if (goneNames(code).length === 0) return [];
  const root = ports.tree.root(cwd);
  const inTree = (path: string): string => (path.startsWith(`${root}/`) ? path.slice(root.length + 1) : path);
  const own = [inTree(args[0]), inTree(args[1])];
  const specDir = args.length === 3 ? `${inTree(args[2]).split("/").slice(0, -1).join("/")}/` : null;
  // The phases file restates the names of the later phases: no code either.
  const specText = args.length === 3 ? ports.fs.readText(args[2]) : null;
  if (specText !== null) own.push(inTree(phasesPath(args[2], specText, root).path));
  const files = ports.tree.files(root).filter((file) => !own.includes(file) && (specDir === null || !file.startsWith(specDir)));
  return goneFix(code, files, (file) => ports.fs.readText(`${root}/${file}`));
}

/** The entries of a code map opening with `<kind> | `, as `<LABEL>: <the rest>` lines. */
function marked(code: string, kind: string, label: string): string[] {
  const head = new RegExp(`^\\s*${kind}\\s*\\|\\s*`);
  return mapEntries(code).filter((line) => head.test(line)).map((line) => `${label}: ${line.replace(head, "").trim()}`);
}

// A GitHub issue: `#<n>`, `<n>` or the link of an issue; a pull request link is none.
const ISSUE_RE = /^(?:#?\d+|https:\/\/github\.com\/[^/\s]+\/[^/\s]+\/issues\/\d+)$/;

/** One call of plan.ts. Never throws. */
export function runPlan(argv: string[], rawCwd: string, ports: Ports): Result {
  const cwd = rawCwd.replaceAll("\\", "/").replace(/\/$/, "");
  const [command, ...rest] = argv;
  const args = rest.map((arg) => absolute(arg, cwd, ports));

  if (command === "paths" && args.length === 1) {
    const spec = ports.fs.readText(args[0]);
    if (spec === null) return refuse(`plan.sh: cannot read ${args[0]}`);
    const dir = workDir(args[0], ports.tree.root(cwd));
    const lines = [`draft: ${dir}/plan-draft.md`, `code-map: ${dir}/map-code.md`, `tests-map: ${dir}/map-tests.md`, `review: ${dir}/plan-review.md`, `phases: ${inRoot(phasesPath(args[0], spec, ports.tree.root(cwd)).path, ports.tree.root(cwd))}`];
    // The records an earlier run of this spec staged would land beside the ones of this run.
    ports.fs.remove(`${dir}/adr`);
    // A draft written before this call is void (an earlier run, a reworded or split spec): the writer starts from the template, not from its ids.
    ports.fs.remove(`${dir}/plan-draft.md`);
    // A spec with no decision has nothing to record: no `adr:` line, no agent.
    if ([...specIds(spec)].some((id) => id.startsWith("D"))) lines.push(`adr: ${dir}/adr`, `stamp: ${stampOf(ports.clock.now())}`);
    return ok(lines);
  }

  if (command === "maps" && (args.length === 2 || args.length === 3)) {
    const code = ports.fs.readText(args[0]);
    if (code === null) return refuse(`plan.sh: cannot read ${args[0]}`);
    const tests = ports.fs.readText(args[1]);
    if (tests === null) return refuse(`plan.sh: cannot read ${args[1]}`);
    // A `conflict` entry is the mapper's proof that the code contradicts an R: the user's to settle before any task is cut.
    // A `met` entry is its proof that the code already does an R: nothing to settle, the user is only told.
    // An entry that is no path is the mapper's to rewrite, before the user is asked anything.
    const spec = args.length === 3 ? ports.fs.readText(args[2]) : "";
    if (spec === null) return refuse(`plan.sh: cannot read ${args[2]}`);
    // A sub-item of an R the map names in no line is the mapper's too.
    const fix = [...mapFix(code), ...placeFix(specPlaces(spec), code), ...goneLines(code, args, cwd, ports)];
    if (fix.length > 0) return ok(fix, 1);
    const held = [...marked(code, "conflict", "CONFLICT"), ...overLines(code, tests, ports.tree.files(ports.tree.root(cwd))).map((line) => `OVER: ${line.text}`)];
    const met = marked(code, "met", "MET");
    return held.length > 0 ? ok([...held, ...met], 1) : ok(["PASS", ...met]);
  }

  if (command === "sizes" && args.length === 2) {
    const code = ports.fs.readText(args[0]);
    if (code === null) return refuse(`plan.sh: cannot read ${args[0]}`);
    const spec = ports.fs.readText(args[1]);
    if (spec === null) return refuse(`plan.sh: cannot read ${args[1]}`);
    // The spec and its phases file before the writer splits it: `split` holds the phases file to that copy.
    const root = ports.tree.root(cwd);
    if (!ports.fs.writeText(beforeOf(args[1], root), spec)) return refuse(`plan.sh: cannot write ${beforeOf(args[1], root)}`);
    const named = phasesPath(args[1], spec, root);
    const phases = named.named ? ports.fs.readText(named.path) : null;
    if (phases === null) ports.fs.remove(phasesBeforeOf(args[1], root));
    else if (!ports.fs.writeText(phasesBeforeOf(args[1], root), phases)) return refuse(`plan.sh: cannot write ${phasesBeforeOf(args[1], root)}`);
    const lines = sizeLines(code, ports.tree.files(ports.tree.root(cwd)), MAX_CODE_MAP, MAX_READ, MAX_MAP_FILES);
    return lines.length === 0 ? { stdout: "", stderr: "", exit: 0 } : ok(lines);
  }

  if (command === "split" && args.length === 3) {
    const [spec, code, tests] = args.map((path) => ports.fs.readText(path));
    const missing = args.find((_, index) => [spec, code, tests][index] === null);
    if (spec === null || code === null || tests === null) return refuse(`plan.sh: cannot read ${missing}`);
    const root = ports.tree.root(cwd);
    if (ports.fs.readText(beforeOf(args[0], root)) === null) return refuse(`plan.sh: no spec saved by 'plan.sh sizes' for ${args[0]}: run it before the split`);
    const named = phasesPath(args[0], spec, root);
    if (!named.named) return ok(["FIX: the spec holds no 'Phases: <path>' line: add it under the title, naming the phases file the R's taken out of Requirements went to"], 1);
    const phases = ports.fs.readText(named.path);
    if (phases === null) return ok([`FIX: cannot read the phases file ${named.path}: write the phases there, the R's taken out of Requirements in a new phase`], 1);
    const split = splitSpec(spec, code, phases, ports.fs.readText(phasesBeforeOf(args[0], root)));
    if ("fix" in split) return ok(split.fix, 1);
    if (split.spec !== spec && !ports.fs.writeText(args[0], split.spec)) return refuse(`plan.sh: cannot write ${args[0]}`);
    if (split.map !== code && !ports.fs.writeText(args[1], split.map)) return refuse(`plan.sh: cannot write ${args[1]}`);
    const over = overLines(split.map, tests, ports.tree.files(ports.tree.root(cwd)));
    const held = over.filter((line) => !line.lone);
    if (held.length > 0) return ok(over.map((line) => `OVER: ${line.text}`), 1);
    return ok(["PASS", `NOW: ${split.now}`, ...split.later.map((phase) => `LATER: ${phase}`), ...over.map((line) => `WHOLE: ${line.text}`)]);
  }

  if (command === "check" && args.length === 3) {
    const result = checked(args[0], args[1], args[2], cwd, ports);
    if ("exit" in result) return result;
    if (result.lines.length > 0) return ok(result.lines, 1);
    const count = result.plan.tasks.length;
    return ok(past(count, LARGE_PLAN) ? ["PASS", `LARGE: ${count} tasks, past ${LARGE_PLAN}`] : ["PASS"]);
  }

  if (command === "land" && (args.length === 4 || args.length === 5)) {
    // The issue is no path: taken as given, a bare number written as `#<n>`.
    const issue = args.length === 5 ? rest[4].trim() : null;
    if (issue !== null && !ISSUE_RE.test(issue)) return refuse(`plan.sh: ${issue} is no issue number or issue link`);
    const result = checked(args[0], args[1], args[2], cwd, ports);
    if ("exit" in result) return result;
    if (result.lines.length > 0) return ok(result.lines, 1);

    const before = new Map(parsePlan(ports.fs.readText(args[3]) ?? "").tasks.map((task) => [task.num, written(task)]));
    const changed = result.plan.tasks.filter((task) => before.get(task.num) !== written(task)).map((task) => `T${task.num}`);
    const root = ports.tree.root(cwd);
    const inTree = (path: string): string => relativeTo(root, path) ?? path;
    const records = staged(args[1], root, ports.fs).map(inTree);
    if (!ports.fs.writeText(args[3], landedText(result.plan, inTree(args[1]), inTree(args[3]), issue === null ? null : issue.replace(/^(\d)/, "#$1"), records, result.tree))) return refuse(`plan.sh: cannot write ${args[3]}`);
    return ok([`LANDED: ${args[3]}`, `changed: ${before.size === 0 ? "all" : changed.length === 0 ? "none" : changed.join(",")}`]);
  }

  if (command === "order" && args.length === 1) {
    const text = ports.fs.readText(args[0]);
    if (text === null) return refuse(`plan.sh: cannot read ${args[0]}`);
    const plan = parsePlan(text);
    if (plan.tasks.length === 0) return refuse(`plan.sh: ${args[0]} holds no task`);
    const order = orderOf(plan.tasks, ports.tree.files(ports.tree.root(cwd)));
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
