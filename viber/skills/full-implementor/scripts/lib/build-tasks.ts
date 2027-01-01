/*
 * build-tasks.ts - the task loop: which tasks start, what a coder's and a
 * reviewer's return leads to, when a task is committed and when it is held.
 * Every decision is a rule over the state, the tree and the report file.
 */

import { addedFiles, fileEntries, globRegex, isIntegration, modelOf, orderOf, ownedFiles, sharedFiles } from "../../../full-planner/scripts/lib/plan-order.ts";
import { specSections, type Task } from "../../../full-planner/scripts/lib/plan-parse.ts";
import { isGuarded, restoreNotes, restoreToHead } from "../../../../scripts/lib/checks.ts";
import { findingCandidates, isFinding } from "../../../../scripts/lib/log-candidates.ts";
import { isAbsolutePath, relativeTo } from "../../../../scripts/lib/session-record.ts";
import { inTemp, isProjectDoc } from "../../../simple-implementor/scripts/lib/simple-commit.ts";
import { fixResults } from "../../../simple-implementor/scripts/lib/simple-report.ts";
import { configPath, parallelOf } from "./build-config.ts";
import { fixText, kindsOf, readFindings } from "./build-findings.ts";
import { failedIn, standsIn } from "./build-proof.ts";
import { markRecord, recordedSince } from "./build-record.ts";
import { commitRun, decisionsOf, keepCandidates, keepFindings, keepOutdated, keepReported, leftOf, namedOf, ownCommit, ownDirty, runLeftOf, runOf, under, wasSent, type Ctx, type OwnTree, type TaskRun } from "./build-state.ts";

// Coder returns that may fail in a row: the second runs on the strongest model, a third would repeat it.
const MAX_ATTEMPTS = 2;
// Fix rounds after a failed review or a refused commit: findings standing after two are not the coder's to settle.
const MAX_ROUNDS = 2;
// Reviews that may say nothing, their agent not lost, before the task is committed unreviewed.
const MAX_LOST = 2;
// The highest `Verify` log of one coder looked for: a gap in its numbers must hide no later log.
const MAX_LOGS = 50;

// The reason a task is held when the user stopped its coder.
const STOPPED_WHY = "stopped by the user";
// The reasons a task is held when its agent was lost twice in a row.
export const CODER_LOST = "coder lost";
export const REVIEWER_LOST = "reviewer lost";

/** The file every coder reads before it edits outside its `Files`: beside the lock, so no commit and no tree check meets it. */
const busyPath = (ctx: Ctx): string => `${ctx.root}/.temp/viber/${ctx.name}/busy.md`;

const flying = (ctx: Ctx): Task[] => ctx.tasks.filter((task) => ["coder", "review"].includes(runOf(ctx, task.num).state));

/** A task that changes no runtime behaviour has nothing a review could prove. */
const reviewed = (task: Task): boolean => task.fields.get("TDD")?.value !== "none (no-runtime)";

/** The logs of the task's coder: its red run, and its `n`th `Verify` run since its last dispatch. */
const redLog = (ctx: Ctx, task: Task): string => `${ctx.work}/blocked/T${task.num}.md.red.log`;
const verifyLog = (ctx: Ctx, task: Task, n: number): string => `${ctx.work}/blocked/T${task.num}.md.${n}.log`;
const LOG_NUMBERS = Array.from({ length: MAX_LOGS }, (_, i) => i + 1);

/** The code of the `exit=` line a log ends with; null when it ends with none. */
function exitOf(log: string): number | null {
  const code = /(?:^|\n)exit=(\d+)\s*$/.exec(log)?.[1];
  return code === undefined ? null : Number(code);
}

/** A task of types, registrations and mappings: no decision in it for a test to prove. */
const isShape = (task: Task): boolean => task.fields.get("TDD")?.value === "none (shape)";

/** Why the last `Verify` run proves nothing; null when it passed and a passing exit code is all `Verify` declares: any other result needs a reader. */
function missingRun(ctx: Ctx, task: Task): string | null {
  const last = LOG_NUMBERS.map((n) => ctx.fs.readText(verifyLog(ctx, task, n))).findLast((log) => log !== null) ?? null;
  if (last === null) return "no Verify log";
  if (exitOf(last) !== 0) return "the last Verify run did not pass";
  const declared = task.fields.get("Verify")?.value.trim() ?? "";
  if (/=> all tests pass\.?$/i.test(declared)) return null;
  if (!isShape(task)) return "the Verify result is not `all tests pass`";
  return /=> the build passes\.?$/i.test(declared) ? null : "the Verify result is neither `all tests pass` nor `the build passes`";
}

/** What a notes text names for the `DoD` clauses: tests, `after` for one written after the code, and the file that makes true a clause no test can prove. */
function pairsIn(text: string): { tests: Array<{ clause: number; test: string; after: boolean }>; files: Array<{ clause: number; path: string }> } {
  const tests = [];
  const files = [];
  for (const line of text.split(/\r?\n/)) {
    const [, k, after, value] = /^\s*(?:-\s*)?DoD\.(\d+)(\s+after)?\s*->\s*(.*\S)/.exec(line) ?? [];
    if (k === undefined) continue;
    const path = /^no test\s*\|\s*([^|]*[^|\s])/.exec(value)?.[1];
    if (path === undefined) tests.push({ clause: Number(k), test: value, after: after !== undefined });
    else files.push({ clause: Number(k), path: path.replaceAll("`", "") });
  }
  return { tests, files };
}

/** Why the task is reviewed although tests may prove it; null with no such reason. */
function exceptionOf(ctx: Ctx, task: Task): string | null {
  const tdd = task.fields.get("TDD")?.value ?? "";
  if (tdd.startsWith("none") && !isShape(task)) return `TDD: ${tdd}`;
  // Of an earlier round, or of a run a session left: the reports are gone by then, the state keeps the findings.
  if ((ctx.state.findings ?? []).some((finding) => finding.review === `T${task.num}`)) return "an earlier review found a Critical";
  for (const name of ["UI", "Hard"]) if (task.fields.has(name)) return `a ${name}: line`;
  const cut = ctx.fs.readText(`${ctx.work}/tasks/T${task.num}.md`);
  if (cut === null) return "the task file cannot be read";
  const sections = specSections(cut);
  for (const name of ["Mockup", "Contracts"]) if (sections.has(name)) return `a ## ${name} section`;
  if (isIntegration(task)) return "Tests: integration";
  return null;
}

/**
 * The first proof missing of a task that may go without a review; null when all hold. Every clause names a test or, where none can
 * prove it, its file, and one at least a test. Each test was seen failing without the code: one written after it is judged by a
 * reviewer. Whether a clause really needs no test the final reviewer reads. A shape has its `Verify` run alone.
 */
function missingProof(ctx: Ctx, task: Task): string | null {
  if (isShape(task)) return missingRun(ctx, task);
  const { tests, files } = pairsIn(ctx.fs.readText(`${ctx.work}/notes/T${task.num}.md`) ?? "");
  const unpaired = task.dod.findIndex((_, i) => ![...tests, ...files].some((pair) => pair.clause === i + 1));
  if (unpaired >= 0) return `no test named for DoD.${unpaired + 1}`;
  if (tests.length === 0) return "no clause names a test";
  const unseen = tests.find((pair) => pair.after);
  if (unseen !== undefined) return `nobody saw the test of DoD.${unseen.clause} fail`;
  const red = ctx.fs.readText(redLog(ctx, task));
  if (red === null) return "no red log";
  const changed = ctx.git.dirty(ctx.root, taskPaths(ctx, task));
  for (const { clause, path } of files) if (!changed.includes(path)) return `the file named for DoD.${clause} is not in the diff`;
  const texts = changed.map((path) => ctx.fs.readText(`${ctx.root}/${path}`) ?? "");
  for (const { clause, test } of tests) {
    if (!texts.some((text) => standsIn(text, test))) return `the test of DoD.${clause} is in no file of the diff`;
    if (!failedIn(red, test)) return `the red log does not show the test of DoD.${clause} failing`;
  }
  const failed = exitOf(red);
  if (failed === null) return "the red log has no exit code";
  if (failed === 0) return "the red run did not fail";
  return missingRun(ctx, task);
}

const halfOf = (ctx: Ctx, task: Task): string[] => runOf(ctx, task.num).half ?? [];

/** The files other tasks may add to at once: those the task and another one mark `~`, and those its coder reported or left half-done that another one marks so. */
function sharedPaths(ctx: Ctx, task: Task): string[] {
  const reported = [...runOf(ctx, task.num).extra, ...halfOf(ctx, task)].filter((path) => ctx.tasks.some((each) => each.num !== task.num && addedFiles(each).has(path)));
  return [...new Set([...sharedFiles(task, ctx.tasks), ...reported])];
}

/** The `shared:` line of a task's coder and reviewer. None without such a file. */
function sharedLine(ctx: Ctx, task: Task): string[] {
  const paths = sharedPaths(ctx, task);
  return paths.length === 0 ? [] : [`shared: ${paths.join(", ")}`];
}

/** The `ran:` line of the reviewer of an integration task: the last `Verify` log of its coder, when it passed. A second run would start the whole stack again. */
function ranLine(ctx: Ctx, task: Task): string[] {
  if (!isIntegration(task)) return [];
  const last = LOG_NUMBERS.map((n) => verifyLog(ctx, task, n)).findLast((log) => ctx.fs.exists(log));
  return last !== undefined && exitOf(ctx.fs.readText(last) ?? "") === 0 ? [`ran: ${last}`] : [];
}

/** The files that are the task's alone to change while it is at work: those of its `Files` it does not mark `~`, those its coder reported and those left half-done. */
const heldFiles = (ctx: Ctx, task: Task): string[] => [...new Set([...[...ownedFiles(task, ctx.files()), ...halfOf(ctx, task)].filter((path) => !addedFiles(task).has(path)), ...runOf(ctx, task.num).extra])];

/** Whether a task not started yet has a file another one at work changed outside its own `Files`: a second coder would work on a half-made change. */
function takenNow(ctx: Ctx, task: Task): boolean {
  if (runOf(ctx, task.num).seq > 0 || flying(ctx).length === 0) return false;
  const recorded = new Set(ctx.recorded);
  const met = heldFiles(ctx, task).filter((path) => recorded.has(path));
  return met.length > 0 && ownDirty(ctx, met).length > 0;
}

/** Whether a task at work holds a file the task left half-done, or left half-done one of the task's: two coders would continue in one file. */
function halfTaken(ctx: Ctx, task: Task): boolean {
  const mine = heldFiles(ctx, task);
  return flying(ctx).some((each) => {
    const half = new Set([...halfOf(ctx, task), ...halfOf(ctx, each)]);
    const theirs = half.size === 0 ? [] : heldFiles(ctx, each);
    return mine.some((path) => half.has(path) && theirs.includes(path));
  });
}

/** Writes which task at work holds which files, one line a task. */
function writeBusy(ctx: Ctx): void {
  ctx.fs.writeText(busyPath(ctx), flying(ctx).map((task) => `T${task.num} | ${heldFiles(ctx, task).join(", ")}\n`).join(""));
}

/**
 * Puts a blocked task back in the queue when its reason holds a `WAIT | <path>` line for a file of another task, once a path:
 * it is sent again when no task that was at work on such a file is any more, and the return counts as no failed one.
 */
function waitsFor(ctx: Ctx, task: Task): boolean {
  const run = runOf(ctx, task.num);
  const text = ctx.fs.readText(`${ctx.work}/blocked/T${task.num}.md`) ?? "";
  const named = [...text.matchAll(/^\s*(?:-\s*)?WAIT\s*\|\s*(.*\S)/gm)].map((match) => reportedPath(ctx, match[1]));
  const others = ctx.tasks.filter((each) => each.num !== task.num);
  const fresh = [...new Set(named)].filter((path) => !run.waited?.includes(path) && others.some((each) => heldFiles(ctx, each).includes(path)));
  if (fresh.length === 0) return false;
  run.waited = [...(run.waited ?? []), ...fresh];
  run.waits = flying(ctx).filter((each) => each.num !== task.num && heldFiles(ctx, each).some((path) => fresh.includes(path))).map((each) => each.num);
  run.state = "todo";
  run.open = null;
  return true;
}

/** The paths of the task's `Files` that are no glob, as written: the task's by the plan alone. */
const literalFiles = (task: Task): Set<string> =>
  new Set(fileEntries(task.fields.get("Files")?.value ?? "").entries.filter((entry) => entry.kind !== "glob").map((entry) => entry.path));

/** The checks every coder may change: those a task of the plan, any of them, names literally (coders run at once in one tree) and those that differed from HEAD before the build. */
const exemptChecks = (ctx: Ctx): string[] => [...(ctx.state.before ?? []), ...ctx.tasks.flatMap((task) => [...literalFiles(task)])];

/** The paths without the checks no coder may change, one git could not restore reaching no commit, and without the project documents. */
export function withoutChecks(ctx: Ctx, paths: string[]): string[] {
  const exempt = exemptChecks(ctx);
  return paths.filter((path) => !isGuarded(path, exempt) && !isProjectDoc(path));
}

/**
 * Restores the checks the session record holds or `files` names to HEAD and adds a note per file to `notes`, each once. Returns the coder's
 * `FILES:` value without them: a new check is gone by now and would read as no file of the repository.
 */
export function restoreCoderChecks(ctx: Ctx, notes: string[], files: string): string {
  const exempt = exemptChecks(ctx);
  const written = [...ctx.recorded, ...files.split(",").map((raw) => reportedPath(ctx, raw))];
  notes.push(...restoreNotes(restoreToHead(ctx.git, ctx.root, exempt, written)).filter((note) => !notes.includes(note)));
  return files.split(",").filter((raw) => !isGuarded(reportedPath(ctx, raw), exempt)).join(",");
}

/**
 * What the task commits: its literal `Files`, the paths its coder reported,
 * those an interrupted coder of it left half-done, and
 * of the tree files only a glob of its `Files` matches those the session record
 * of the call holds: a parallel edit of any other match stays out, and so do
 * a check no coder may change and, unless its coder reported it, what another
 * task not done has as its own or, at work, matches by a glob too.
 */
function taskPaths(ctx: Ctx, task: Task): string[] {
  const literal = literalFiles(task);
  const recorded = new Set(ctx.recorded);
  const others = otherUnfinished(ctx, task);
  const theirs = new Set(others.flatMap((each) => [...runOf(ctx, each.num).extra, ...claimedBy(ctx, [each])]));
  const globs = others.filter((each) => runOf(ctx, each.num).state === "coder").flatMap(globsOf);
  const globbed = [...ownedFiles(task, ctx.files())].filter((path) => literal.has(path) || (recorded.has(path) && !theirs.has(path) && !globs.some((glob) => glob.test(path))));
  return withoutChecks(ctx, [...new Set([...literal, ...globbed, ...runOf(ctx, task.num).extra, ...halfOf(ctx, task)])]);
}

/** One entry of a `FILES:` value without its quotes. */
const unquoted = (raw: string): string => raw.trim().replace(/^[`'"]+|[`'"]+$/g, "");

/** One entry of a `FILES:` value as a repo-relative path, when it lies in the repository. */
function reportedPath(ctx: Pick<OwnTree, "root">, raw: string): string {
  const path = unquoted(raw).replaceAll("\\", "/").replace(/^\.\//, "").replace(/\/$/, "");
  return relativeTo(ctx.root, path) ?? path;
}

/** The paths of a `FILES:` value as repo-relative ones; `bad` holds, as written, each that is no file of the repository (a directory included) or lies under .temp/. */
export function readFiles(ctx: OwnTree, value: string): { paths: string[]; bad: string[] } {
  const paths: string[] = [];
  const bad: string[] = [];
  for (const raw of value.split(",").map(unquoted)) {
    if (raw === "" || raw === "none") continue;
    const path = reportedPath(ctx, raw);
    const inside = path !== "" && !isAbsolutePath(path) && !path.split("/").includes("..") && !inTemp(path);
    // A directory reads as no text and has no size at HEAD; a deleted file has one.
    const file = ctx.fs.exists(`${ctx.root}/${path}`) ? ctx.fs.readText(`${ctx.root}/${path}`) !== null : ctx.git.sizeAtHead(ctx.root, path) !== null;
    if (inside && file) paths.push(path);
    else bad.push(raw);
  }
  return { paths, bad };
}

/** Whether `line` is `old` with something put in at one place: `{ a, b, c }` of `{ a, b }`. By whole words and quoted texts, so a changed value is none. */
function grownFrom(old: string, line: string): boolean {
  const words = (text: string): string[] => text.match(/"[^"]*"|'[^']*'|`[^`]*`|[\p{L}\p{N}_$]+|\S/gu) ?? [];
  const [from, to] = [words(old), words(line)];
  if (to.length <= from.length) return false;
  let head = 0;
  while (head < from.length && from[head] === to[head]) head++;
  return from.slice(head).every((word, at) => word === to[to.length - from.length + head + at]);
}

/** True when a file of the patch lost a line, by lostLines, or was renamed or copied: git then shows only the lines that differ from the other file. */
const mayLoseLines = (patch: string): boolean => patch.split(/^(?=diff --git )/m).some((file) => /^(?:rename|copy) from /m.test(file) || lostLines(file).length > 0);

/**
 * The lines the patch of one file takes out and does not put back in the same place, the changed lines with no unchanged
 * one between them: the same text elsewhere is another entry. Blank ones do not count, nor does a comma or semicolon added at the end of one, nor one that only grew.
 */
export function lostLines(patch: string): string[] {
  const bare = (line: string): string => line.slice(1).trim().replace(/[,;]$/, "");
  const body = patch.split(/\r?\n/);
  const places: string[][] = [[]];
  for (const line of body.slice(body.findIndex((each) => each.startsWith("@@")))) {
    if (/^[-+]/.test(line)) places[places.length - 1].push(line);
    // `\ No newline at end of file` stands between a last line and its new form.
    else if (!line.startsWith("\\")) places.push([]);
  }
  return places.flatMap((place) => {
    const back = place.filter((line) => line.startsWith("+")).map(bare);
    const missing = (lines: string[], stands: (old: string, line: string) => boolean): string[] =>
      lines.filter((line) => {
        const at = back.findIndex((each) => stands(bare(line), each));
        if (at >= 0) back.splice(at, 1);
        return at < 0;
      });
    const gone = place.filter((line) => line.startsWith("-") && bare(line) !== "");
    // The unchanged ones first: a grown line must not take the match of one.
    return missing(missing(gone, (old, line) => old === line), grownFrom).map((line) => line.slice(1));
  });
}

/** Whether a task of this run committed the path: HEAD then holds what the user had changed there before the build. */
export const committedHere = (ctx: Ctx, path: string): boolean => ctx.tasks.some((each) => runOf(ctx, each.num).sha !== null && taskPaths(ctx, each).includes(path));

/** Keeps the paths as taken by a commit: no task has them left. One that differs from HEAD again stays half-done: a coder changed it since. */
function taken(ctx: Ctx, paths: string[]): void {
  const dirty = new Set(ctx.git.dirty(ctx.root, paths));
  const left = (path: string): boolean => dirty.has(path) || !paths.includes(path);
  for (const task of ctx.tasks) {
    const run = runOf(ctx, task.num);
    if (run?.untaken !== undefined) run.untaken = run.untaken.filter((path) => !paths.includes(path));
    if (run?.claimed !== undefined) run.claimed = run.claimed.filter(left);
    if (run?.half !== undefined) run.half = run.half.filter(left);
  }
}

const globsOf = (task: Task): RegExp[] => fileEntries(task.fields.get("Files")?.value ?? "").entries.filter((entry) => entry.kind === "glob").map((entry) => globRegex(entry.path));

/** The tasks a coder was sent for that are not done. */
const unfinished = (ctx: Ctx): Task[] => ctx.tasks.filter((task) => runOf(ctx, task.num).state !== "done" && wasSent(runOf(ctx, task.num)));

const otherUnfinished = (ctx: Ctx, task: Task): Task[] => unfinished(ctx).filter((each) => each.num !== task.num);

/** Whether the `Files` of one of the tasks, or a return of its coder, hold the path. */
function heldBy(ctx: Ctx, tasks: Task[]): (path: string) => boolean {
  const named = new Set(tasks.flatMap((task) => [...literalFiles(task), ...runOf(ctx, task.num).extra]));
  const globs = tasks.flatMap(globsOf);
  return (path) => named.has(path) || globs.some((glob) => glob.test(path));
}

const claimedBy = (ctx: Ctx, tasks: Task[]): Set<string> => new Set(tasks.flatMap((task) => [...(runOf(ctx, task.num).claimed ?? []), ...halfOf(ctx, task)]));

const untakenOf = (ctx: Ctx): Set<string> => new Set(ctx.tasks.flatMap((task) => runOf(ctx, task.num).untaken ?? []));

/** The run's own paths that differ from HEAD and that no task explains: one sent and not done by its `Files` or a return, any by its `untaken`. */
function strays(ctx: Ctx): string[] {
  const tasks = unfinished(ctx);
  const held = heldBy(ctx, tasks);
  const [claimed, untaken] = [claimedBy(ctx, tasks), untakenOf(ctx)];
  return withoutChecks(ctx, runLeftOf(ctx)).filter((path) => !claimed.has(path) && !untaken.has(path) && !held(path));
}

/** The paths that differ from HEAD and that an agent wrote since the task's first coder was sent, bar those kept in `untaken`: the task's coders may have written each. */
function writtenSince(ctx: Ctx, task: Task): string[] {
  const since = new Set(recordedSince(ctx.fs, ctx.root, ctx.name, `T${task.num}`));
  const untaken = untakenOf(ctx);
  return withoutChecks(ctx, leftOf(ctx)).filter((path) => since.has(path) && !untaken.has(path));
}

/** Whether a coder of another task is at work: it may have written what nobody named, and names its files only on its return. */
const othersAtWork = (ctx: Ctx, task: Task): boolean => ctx.tasks.some((each) => each.num !== task.num && runOf(ctx, each.num).state === "coder");

/**
 * What nothing explains when the task's coder returns DONE, bar what the task commits: the strays, what an earlier coder of the
 * task left, and what was written since its first coder in the `Files` of a task then no longer at work. None that another task
 * claims: it may be that one's half-done work.
 */
function unnamed(ctx: Ctx, task: Task): string[] {
  const own = new Set(taskPaths(ctx, task));
  const others = otherUnfinished(ctx, task);
  const theirs = claimedBy(ctx, others);
  const mine = claimedBy(ctx, [task]);
  const busy = heldBy(ctx, flying(ctx).filter((each) => each.num !== task.num));
  const idle = heldBy(ctx, others.filter((each) => !flying(ctx).includes(each)));
  const paths = [...strays(ctx), ...withoutChecks(ctx, leftOf(ctx)).filter((path) => mine.has(path)), ...writtenSince(ctx, task).filter((path) => idle(path) && !busy(path))];
  return [...new Set(paths)].filter((path) => !own.has(path) && !theirs.has(path));
}

/**
 * The paths of an agent of the run that the returning coder may have written and did not name: what nothing explains while another
 * coder is at work, and of what was written since its first coder that which another task claims (one not held has its own `Files`
 * for certain) or a glob of both matches.
 */
function doubtful(ctx: Ctx, task: Task): string[] {
  const own = new Set(taskPaths(ctx, task));
  const others = otherUnfinished(ctx, task);
  const claimed = claimedBy(ctx, others);
  const certain = heldBy(ctx, others.filter((each) => runOf(ctx, each.num).state !== "held"));
  const globs = globsOf(task);
  const shared = writtenSince(ctx, task).filter((path) => globs.some((glob) => glob.test(path)) || (claimed.has(path) && !certain(path)));
  const paths = [...(othersAtWork(ctx, task) ? unnamed(ctx, task) : []), ...shared];
  return [...new Set(paths)].filter((path) => !own.has(path) && !ctx.adr.includes(path) && readFiles(ctx, path).paths.includes(path));
}

/**
 * Counts as the half-done work of a task not completed what its coders may have written, as a stopped one names no files: what
 * nothing explains, what its `Files` name (one of `before` only when an agent wrote it since), and what was written since its
 * first coder, bar what only another task holds that is at work or left it half-done itself.
 */
export function claimStrays(ctx: Ctx, task: Task): void {
  const run = runOf(ctx, task.num);
  const named = new Set([...literalFiles(task), ...run.extra]);
  const own = heldBy(ctx, [task]);
  const busy = heldBy(ctx, flying(ctx).filter((each) => each.num !== task.num));
  const left = otherUnfinished(ctx, task).map((each) => ({ holds: heldBy(ctx, [each]), claimed: claimedBy(ctx, [each]) }));
  const theirs = (path: string): boolean => busy(path) || left.some(({ holds, claimed }) => claimed.has(path) && holds(path));
  const written = writtenSince(ctx, task).filter((path) => own(path) || !theirs(path));
  const since = new Set(recordedSince(ctx.fs, ctx.root, ctx.name, `T${task.num}`));
  const literal = withoutChecks(ctx, ctx.git.dirty(ctx.root, [...literalFiles(task)])).filter((path) => since.has(path));
  const claimed = [...new Set([...(run.claimed ?? []), ...strays(ctx), ...withoutChecks(ctx, leftOf(ctx)).filter((path) => named.has(path)), ...written, ...literal])];
  if (claimed.length > 0) run.claimed = claimed;
}

/**
 * Takes as left at work each task a lost state may have had there: every task it runs after is done, and a literal path of its
 * `Files`, none of `before`, or one an agent wrote since its coder was sent differs from HEAD.
 */
export function assumeSent(ctx: Ctx): void {
  const { after } = orderOf(ctx.tasks, ctx.files());
  for (const task of ctx.tasks) {
    const run = runOf(ctx, task.num);
    if (run.state === "done" || !(after.get(task.num) ?? []).every((num) => runOf(ctx, num)?.state === "done")) continue;
    if (ownDirty(ctx, [...literalFiles(task)]).length === 0 && writtenSince(ctx, task).length === 0) continue;
    if (run.state !== "review") run.state = "coder";
    run.seq = Math.max(run.seq, 1);
  }
}

/** Claims the half-done work of the tasks a session that died left at work; false with none. Read from its record, so before the next one opens. */
export function claimAbandoned(ctx: Ctx): boolean {
  const known = { ...ctx, tasks: ctx.tasks.filter((task) => runOf(ctx, task.num) !== undefined) };
  const left = flying(known);
  for (const task of left) claimStrays(known, task);
  return left.length > 0;
}

/** The files the coders of a task not completed left and that still differ from HEAD: none of `before`, the user's own, unless its `Files` name it, and no decision record. */
export function halfDone(ctx: Ctx, task: Task): string[] {
  const run = runOf(ctx, task.num);
  const left = new Set([...(run?.half ?? []), ...(run?.claimed ?? []), ...(run?.untaken ?? [])]);
  if (left.size === 0) return [];
  const dirty = [...ctx.git.dirty(ctx.root, [...literalFiles(task)]), ...leftOf(ctx)];
  return withoutChecks(ctx, [...new Set(dirty)]).filter((path) => left.has(path) && !ctx.adr.includes(path));
}

/** What the done tasks changed and their commits did not take: the paths kept in `untaken`, those of a commit a call died in, and those no unfinished task explains. */
export function untakenPaths(ctx: Ctx): string[] {
  const named = new Set(strays(ctx));
  for (const task of ctx.tasks) {
    const run = runOf(ctx, task.num);
    if (run.state !== "done") continue;
    for (const path of [...(run.untaken ?? []), ...(run.sha === null && !run.why.includes("no-change") ? taskPaths(ctx, task) : [])]) named.add(path);
  }
  return withoutChecks(ctx, leftOf(ctx)).filter((path) => named.has(path));
}

/** The files that differ from HEAD, that `FILES` could name (no submodule, no directory), that lead to no task, by its `Files`, the session record or a return, and that no task was asked for yet. None while another coder is at work, nor for a task asked before. */
function unclaimed(ctx: Ctx, task: Task): string[] {
  if (runOf(ctx, task.num).askedStray || othersAtWork(ctx, task)) return [];
  const { reported, own } = namedOf(ctx);
  // `own` leaves out the Files of a skipped task: they still tell whose the file is.
  const known = new Set([...reported, ...own, ...ctx.tasks.flatMap((each) => [...literalFiles(each), ...(runOf(ctx, each.num).asked ?? []), ...claimedBy(ctx, [each])])]);
  const globs = ctx.tasks.flatMap(globsOf);
  return withoutChecks(ctx, leftOf(ctx)).filter((path) => !known.has(path) && !globs.some((glob) => glob.test(path)) && readFiles(ctx, path).paths.includes(path));
}

/**
 * Holds the tree to the task's `Files` and reads the coder's `FILES:`. Returns
 * the fix lines of what is wrong and, apart, of what is asked once a path, which
 * is no failed return; none of both when the tree passes. A reported path a
 * glob of the task's own `Files` matches is taken as named; one another
 * task at work owns or reported is that task's to commit: noted, never taken,
 * unless the tasks owning it only add to it (`~`): then this one adds to it too.
 * A glob match of `Files` that differs from HEAD, none of `before`, which neither
 * the session record nor `FILES` names is a change the hook did not see (a
 * command's) or a parallel edit: it is sent back once, and one the coder leaves
 * out again stays out of the commit. So is a file that differs from HEAD, none of
 * `before`, which no task's `Files` hold and nothing names, asked of one task
 * alone, once a task, and only when no other coder is at work, who may still name it. One an agent of the run wrote and
 * nobody named is asked of each task whose coder may have written it, once a path. A `shared:` file that lost lines of HEAD is
 * sent back once too, whatever tool changed it: its tasks only add to it. One of
 * `before` is not, until a task of the run committed it. Lines still gone after
 * that are noted.
 */
function treeCheck(ctx: Ctx, task: Task, value: string): { wrong: string[]; asks: string[] } {
  const run = runOf(ctx, task.num);
  const wrong: string[] = [];
  const asks: string[] = [];
  const item = (where: string, what: string, fix: string, to = wrong) => to.push(`- Critical | ${where} | Files | ${what} | ${fix}`);
  for (const entry of fileEntries(task.fields.get("Files")?.value ?? "").entries) {
    if (entry.kind === "glob") continue;
    const there = ctx.fs.exists(`${ctx.root}/${entry.path}`);
    if (entry.kind === "create" && !there) item(entry.path, "Files marks it '+' and the tree does not hold it", "create it");
    if (entry.kind === "delete" && there) item(entry.path, "Files marks it '-' and the tree still holds it", "delete it");
    if ((entry.kind === "modify" || entry.kind === "add") && !there) item(entry.path, "Files names it and the tree does not hold it", "restore it and make the task's change in it");
  }
  const files = readFiles(ctx, value);
  for (const raw of files.bad) item("-", `FILES names '${raw}', which is no file of this repository outside .temp/`, "return in FILES only repo-relative paths of files this task changed");
  const literal = literalFiles(task);
  const own = ownedFiles(task, ctx.files());
  // Each task's globs are matched against the whole tree once, and only when a path asks for it.
  const owned = new Map<number, Set<string>>();
  const ownedBy = (each: Task): Set<string> => {
    const known = owned.get(each.num) ?? ownedFiles(each, ctx.files());
    owned.set(each.num, known);
    return known;
  };
  for (const path of files.paths) {
    if (literal.has(path) || run.extra.includes(path)) continue;
    // A path a glob of the task's own Files matches is named by the coder: the task's, whatever the record holds.
    if (own.has(path)) {
      run.extra.push(path);
      continue;
    }
    const added = ctx.tasks.some((each) => addedFiles(each).has(path));
    const owner = ctx.tasks.find((each) => each.num !== task.num && ["coder", "review"].includes(runOf(ctx, each.num).state) && !addedFiles(each).has(path) && (ownedBy(each).has(path) || (!added && runOf(ctx, each.num).extra.includes(path))));
    if (owner === undefined) run.extra.push(path);
    else {
      const where = ownedBy(owner).has(path) ? "in Files of" : "reported by";
      const note = `- conflict | ${path} | ${where} T${owner.num}, left out of the commit of T${task.num}`;
      if (!run.notes.includes(note)) run.notes.push(note);
      run.untaken = [...new Set([...(run.untaken ?? []), path])];
    }
  }
  const shared = sharedPaths(ctx, task);
  // What the user had changed there before the build is no loss of the build.
  const held = shared.filter((path) => !(ctx.state.before ?? []).includes(path) || committedHere(ctx, path));
  // Each diff costs several git processes: one of all the files tells whether any lost a line, and only then is each asked alone.
  const asking = held.length > 1 && !mayLoseLines(ctx.git.diff(ctx.root, held)) ? [] : held;
  for (const path of shared) {
    run.notes = run.notes.filter((note) => !note.startsWith(`- lines gone | ${path} |`));
    const lost = !asking.includes(path) ? [] : lostLines(ctx.git.diff(ctx.root, [path]));
    if (lost.length === 0) continue;
    if (run.asked?.includes(path)) {
      run.notes.push(`- lines gone | ${path} | ${lost.length} of the last commit, still gone when the coder of T${task.num} returned`);
      continue;
    }
    (run.asked ??= []).push(path);
    item(path, "tasks only add to this file, and these lines of the last commit are gone from it", "put back each one the file still lacks, keeping every other line of it; leave out only a line that still stands there with an entry of this task added in it", asks);
    asks.push(...under(lost.join("\n")));
  }
  const globs = globsOf(task);
  const recorded = new Set(ctx.recorded);
  const half = new Set(ctx.tasks.flatMap((each) => halfOf(ctx, each)));
  const asked = run.asked ?? [];
  // The dirty paths, not the tree: a file a command deleted or moved away is a match too.
  for (const path of withoutChecks(ctx, leftOf(ctx))) {
    if (!globs.some((glob) => glob.test(path)) || literal.has(path) || recorded.has(path) || half.has(path) || run.extra.includes(path) || asked.includes(path)) continue;
    if (run.notes.some((note) => note.startsWith(`- conflict | ${path} |`))) continue;
    asked.push(path);
    item(path, "a glob of Files matches it, it differs from HEAD and neither the session record nor FILES names it", "name it in FILES when this task changed it, by a command too; leave it out when it did not; in doubt name it", asks);
  }
  for (const path of unclaimed(ctx, task)) {
    asked.push(path);
    run.askedStray = true;
    // Nothing ties it to this task, and the user may be at work in the tree: a wrong claim would commit another's change.
    item(path, "no task's Files hold it, it differs from HEAD and neither the session record nor FILES names it", "name it in FILES only when this task changed it, by a command too; in doubt leave it out", asks);
  }
  for (const path of doubtful(ctx, task)) {
    if (asked.includes(path) || run.notes.some((note) => note.startsWith(`- conflict | ${path} |`))) continue;
    asked.push(path);
    item(path, "an agent of this build wrote it while the coder of this task was at work, and FILES does not name it", "name it in FILES when this task changed it; leave it out when it did not: what changed in it tells", asks);
  }
  if (asked.length > 0) run.asked = asked;
  return { wrong, asks };
}

/** Sends the task's coder: on the plan's model the first time, at high effort only with a `Hard:` line; on the strongest at high effort every time after. */
function sendCoder(ctx: Ctx, task: Task): void {
  const run = runOf(ctx, task.num);
  const model = run.seq === 0 ? task.fields.get("Model")?.value || modelOf(task) : "opus";
  const heavy = run.seq > 0 || task.fields.has("Hard");
  // Until a coder returns DONE, which alone hands a fix file on: from then on the files are the work of the resumed run.
  const half = run.fix === null ? halfOf(ctx, task) : [];
  run.state = "coder";
  delete run.waits;
  // Not at a later coder: what the one before it wrote and nobody named is the task's to answer for too.
  if (run.started === undefined) markRecord(ctx.fs, ctx.root, ctx.name, `T${task.num}`);
  // Timed from its first coder to the commit or the hold: a fix round goes on with the same start.
  run.started ??= ctx.now().toISOString();
  delete run.ended;
  run.seq = Math.max(run.seq, ctx.state.issued ?? 0) + 1;
  run.open = `T${task.num}.coder.${run.seq}`;
  // A log of an earlier dispatch says nothing of the tree this coder leaves.
  for (const n of LOG_NUMBERS) if (ctx.fs.exists(verifyLog(ctx, task, n))) ctx.fs.remove(verifyLog(ctx, task, n));
  ctx.out.push({
    agent: "viber:task-coder",
    id: run.open,
    model,
    ...(heavy ? { effort: "high" as const } : {}),
    lines: [
      `task: ${ctx.work}/tasks/T${task.num}.md`,
      ...(run.fix === null ? [] : [`fix: ${ctx.work}/${run.fix}`]),
      `notes: ${ctx.work}/notes/T${task.num}.md`,
      `blocked: ${ctx.work}/blocked/T${task.num}.md`,
      `busy: ${busyPath(ctx)}`,
      ...(half.length === 0 ? [] : [`half-done: ${half.join(", ")}`]),
      ...sharedLine(ctx, task),
    ],
  });
}

/** Sends the task's reviewer; after a failed round it rechecks that round's findings against the coder's notes. */
function sendReviewer(ctx: Ctx, task: Task): void {
  const run = runOf(ctx, task.num);
  run.state = "review";
  run.seq++;
  run.open = `T${task.num}.review.${run.seq}`;
  run.report = `review/T${task.num}-${run.seq}.md`;
  ctx.fs.remove(`${ctx.work}/${run.report}`);
  ctx.out.push({
    agent: "viber:task-reviewer",
    id: run.open,
    model: "",
    lines: [
      `task: ${ctx.work}/tasks/T${task.num}.md`,
      `diff: ${ctx.work}/diff/T${task.num}.diff`,
      `report: ${ctx.work}/${run.report}`,
      ...ranLine(ctx, task),
      ...sharedLine(ctx, task),
      ...(run.previous === null ? [] : [`previous: ${ctx.work}/${run.previous}`, `notes: ${ctx.work}/notes/T${task.num}.md`]),
    ],
  });
}

/** Holds the task with what is left of it, and skips every task that runs after a held or skipped one. */
function hold(ctx: Ctx, task: Task, why: string, standing: string): void {
  const run = runOf(ctx, task.num);
  run.state = "held";
  run.ended = ctx.now().toISOString();
  run.open = null;
  run.why = why;
  run.notes.push(`- held | ${why}`, ...standing.split("\n").filter((line) => line.trim() !== ""));
  if (why === "coder blocked") run.notes.push("- blocked | the coder's reason:", ...under(ctx.fs.readText(`${ctx.work}/blocked/T${task.num}.md`) ?? "none written"));
  const left = ctx.git.dirty(ctx.root, taskPaths(ctx, task));
  if (left.length > 0) run.notes.push(`- left in the tree | ${left.join(", ")}`);
  // `after` names lower numbers only, so one pass in plan order reaches every dependant.
  for (const each of ctx.tasks) {
    const theirs = runOf(ctx, each.num);
    const cause = theirs.after.find((num) => ["held", "skipped"].includes(runOf(ctx, num).state));
    if (theirs.state === "todo" && cause !== undefined) {
      theirs.state = "skipped";
      theirs.why = `after T${cause}`;
    }
  }
}

/** Holds the task after its coder, with what that one was handed to fix. */
function holdCoder(ctx: Ctx, task: Task, why: string): void {
  const { fix } = runOf(ctx, task.num);
  hold(ctx, task, why, fix === null ? "" : (ctx.fs.readText(`${ctx.work}/${fix}`) ?? ""));
}

/** One more failed coder return: the coder again, or the task held at the limit. */
function retry(ctx: Ctx, task: Task, why: string): void {
  const run = runOf(ctx, task.num);
  run.attempt++;
  if (run.attempt >= MAX_ATTEMPTS) holdCoder(ctx, task, why);
  else sendCoder(ctx, task);
}

/** Whether this return makes two lost agents of the task in a row; keeps it for the next one. */
function lostAgain(run: TaskRun, word: string): boolean {
  const before = run.justLost;
  delete run.justLost;
  if (word === "LOST" && !before) run.justLost = true;
  return word === "LOST" && before === true;
}

export const disputesOf = (ctx: Ctx, task: Task): string[] => (ctx.fs.readText(`${ctx.work}/notes/T${task.num}.md`) ?? "").split(/\r?\n/).filter((line) => /^\s*(?:-\s*)?DISPUTE\s*\|/.test(line));

/**
 * Keeps the findings of a review as candidates for the log and settles those an earlier review of the task left open: one it
 * does not repeat is fixed, or refuted when the coder disputed it since. A Nit no coder got and a Minor left to the final
 * fix stay open: the review after a fix round looks at neither.
 */
function settleFindings(ctx: Ctx, task: Task, reported: string[]): void {
  const review = `T${task.num}`;
  const handed = (ctx.state.candidates ?? []).flatMap((each) => (isFinding(each) && each.review === review && each.state === "open" && each.kind !== "nit" && !ctx.state.minor?.includes(each.text) ? [each.text] : []));
  const { fixed, disputed } = fixResults(handed, disputesOf(ctx, task).slice(runOf(ctx, task.num).disputes ?? 0).join("\n"));
  keepCandidates(ctx, [...findingCandidates(review, fixed, "fixed"), ...findingCandidates(review, disputed, "refuted"), ...findingCandidates(review, reported)]);
}

/** Opens a fix round on the findings, or holds the task when its rounds are spent. */
function fixRound(ctx: Ctx, task: Task, why: string, findings: string): void {
  const run = runOf(ctx, task.num);
  const disputes = disputesOf(ctx, task).length;
  if (disputes > 0) run.disputes = disputes;
  if (run.round >= MAX_ROUNDS) {
    claimStrays(ctx, task);
    return hold(ctx, task, why, findings);
  }
  run.round++;
  run.fix = `fix/T${task.num}-${run.round}.md`;
  run.previous = run.fix;
  ctx.fs.writeText(`${ctx.work}/${run.fix}`, findings);
  sendCoder(ctx, task);
}

/** Commits a done task's paths with the run's own files and its work files (notes, blocked, diff, reports, fix files). A hook that refuses the commit opens a fix round on what it printed. */
function commitDone(ctx: Ctx, task: Task, paths: string[]): void {
  const run = runOf(ctx, task.num);
  const done = commitRun(ctx, `T${task.num} - ${task.title}`, paths, (file) => new RegExp(`^(notes|blocked|diff|review|fix)/T${task.num}[.-]`).test(file));
  if (done.kind === "refused") {
    run.why = "";
    const item = "- Critical | - | Commit | git refused the commit of this task, its output is on the lines below | run the check that refused it by hand and change the code until it passes: never `git commit`, never the hook or its configuration";
    return fixRound(ctx, task, "commit refused", `${[item, ...under(done.output)].join("\n")}\n`);
  }
  run.sha = done.kind === "done" ? done.sha : null;
  taken(ctx, paths);
}

/**
 * Commits the task's paths, the state carrying the task as done. A task that
 * changed nothing is done with no commit: the run's files alone would make one.
 */
function commitTask(ctx: Ctx, task: Task, mark: string): void {
  const run = runOf(ctx, task.num);
  const paths = taskPaths(ctx, task);
  const changed = ctx.git.dirty(ctx.root, paths).length > 0;
  run.state = "done";
  run.ended = ctx.now().toISOString();
  run.open = null;
  run.why = [changed ? "" : "no-change", mark].filter((part) => part !== "").join(", ");
  if (changed) commitDone(ctx, task, paths);
}

/**
 * The commit of a done task the state holds no sha of, `log` being `git log
 * --oneline <base>..HEAD` as lines: its sha is read from the line of its subject
 * that is a commit of this run (a run resumed from its commits, a commit whose call died after git made it).
 * With none and its paths still differing from HEAD, the call that committed it
 * died first: they are committed now. A task done with no change, or whose
 * paths are clean, is left as it is. Returns the numbers of the tasks it gave a
 * sha or a commit try: the call that died in their commit printed no entry.
 */
export function finishCommits(ctx: Ctx, log: string[]): number[] {
  const finished: number[] = [];
  for (const task of ctx.tasks) {
    const run = runOf(ctx, task.num);
    if (run.state !== "done" || run.sha !== null || run.why.includes("no-change")) continue;
    run.sha = ownCommit(ctx, task, log);
    if (run.sha !== null) {
      taken(ctx, taskPaths(ctx, task));
      finished.push(task.num);
      continue;
    }
    const paths = taskPaths(ctx, task);
    if (ctx.git.dirty(ctx.root, paths).length === 0) continue;
    commitDone(ctx, task, paths);
    finished.push(task.num);
  }
  return finished;
}

/** Sends the task to its reviewer, or commits it when its tests prove it, and notes which and why: one line a task, of the last decision. */
function settleReview(ctx: Ctx, task: Task): void {
  const run = runOf(ctx, task.num);
  const why = exceptionOf(ctx, task) ?? missingProof(ctx, task);
  run.notes = run.notes.filter((note) => !/^- review \| (?:skipped, (?:proven|shape)$|sent \| )/.test(note));
  if (why === null) {
    run.notes.push(`- review | skipped, ${isShape(task) ? "shape" : "proven"}`);
    run.proven = true;
    return commitTask(ctx, task, "");
  }
  run.notes.push(`- review | sent | ${why}`);
  if (run.proven) {
    // Its commit was refused after the skip: no review saw the task yet, and one handed `previous:` would check the refusal alone.
    delete run.proven;
    run.previous = null;
  }
  sendReviewer(ctx, task);
}

function coderBack(ctx: Ctx, task: Task, word: string, value: string): void {
  const run = runOf(ctx, task.num);
  const again = lostAgain(run, word);
  // Whatever the word: a held task's change to a check would stay in the tree of the others.
  const files = restoreCoderChecks(ctx, run.notes, value);
  // Whatever the word too: the report outlives a held task.
  keepOutdated(ctx, `notes/T${task.num}.md`);
  keepReported(ctx, `notes/T${task.num}.md`);
  if (word !== "DONE") {
    run.claimed = [...new Set([...(run.claimed ?? []), ...readFiles(ctx, files).paths])];
    claimStrays(ctx, task);
  }
  // The user stopped the coder: its task is held at once, with no second try.
  if (word === "STOPPED") return hold(ctx, task, STOPPED_WHY, "");
  if (word === "BLOCKED" && waitsFor(ctx, task)) return;
  if (word === "LOST") return again ? holdCoder(ctx, task, CODER_LOST) : sendCoder(ctx, task);
  if (word !== "DONE") return retry(ctx, task, word === "BLOCKED" ? "coder blocked" : `coder returned ${word}`);
  const { wrong, asks } = treeCheck(ctx, task, files);
  if (wrong.length + asks.length > 0) {
    // The findings of the round stand until a review clears them: the coder gets them with the tree's.
    const standing = run.previous === null ? "" : (ctx.fs.readText(`${ctx.work}/${run.previous}`) ?? "");
    run.fix = `fix/T${task.num}-check.md`;
    ctx.fs.writeText(`${ctx.work}/${run.fix}`, `${[...wrong, ...asks].join("\n")}\n${standing}`);
    if (wrong.length > 0) claimStrays(ctx, task);
    // An ask alone is no failure: after a blocked coder it would hold the task unasked.
    return wrong.length > 0 ? retry(ctx, task, "tree check") : sendCoder(ctx, task);
  }
  run.attempt = 0;
  // Settled before the next dispatch: from then on a path nobody named may be the next coder's half-done work.
  const left = othersAtWork(ctx, task) ? [] : unnamed(ctx, task);
  if (left.length > 0) run.untaken = [...new Set([...(run.untaken ?? []), ...left])];
  // So are the glob matches it commits: a coder sent before that commit may have a glob matching one too.
  const [dirty, literal] = [new Set(leftOf(ctx)), literalFiles(task)];
  run.extra = [...new Set([...run.extra, ...taskPaths(ctx, task).filter((path) => dirty.has(path) && !literal.has(path))])];
  // The work directory is removed at the end: what the coder settled reaches the outcome here.
  run.notes.push(...decisionsOf(ctx, `notes/T${task.num}.md`, run.notes));
  ctx.fs.remove(`${ctx.work}/blocked/T${task.num}.md`);
  ctx.fs.writeText(`${ctx.work}/diff/T${task.num}.diff`, ctx.git.diff(ctx.root, taskPaths(ctx, task)));
  if (reviewed(task)) settleReview(ctx, task);
  else commitTask(ctx, task, "");
}

function reviewBack(ctx: Ctx, task: Task, word: string): void {
  const run = runOf(ctx, task.num);
  // The user stopped the reviewer: the task is committed unreviewed at once, whatever a report holds, with no second review.
  if (word === "STOPPED") return commitTask(ctx, task, "unreviewed");
  const again = lostAgain(run, word);
  if (word === "LOST") {
    // Its report may be half-written: never read.
    if (!again) return sendReviewer(ctx, task);
    claimStrays(ctx, task);
    return hold(ctx, task, REVIEWER_LOST, "");
  }
  const report = run.report === null ? null : ctx.fs.readText(`${ctx.work}/${run.report}`);
  const found = readFindings(report ?? "");
  // The report is the verdict. With none, or one with nothing to fix under no VERDICT line, the review said nothing.
  const silent = report === null ? word !== "PASS" : found.critical.length === 0 && word !== "PASS" && word !== "FAIL";
  if (silent) {
    run.lost++;
    if (run.lost >= MAX_LOST) commitTask(ctx, task, "unreviewed");
    else sendReviewer(ctx, task);
    return;
  }
  keepFindings(ctx, `T${task.num}`, found.critical);
  settleFindings(ctx, task, [...found.critical, ...found.minor, ...found.nit]);
  run.notes.push(...found.nit, ...found.malformed.map((line) => `- malformed | ${line.replace(/^- /, "")}`));
  if (found.critical.length > 0) {
    // What the review caught reaches the outcome by kind: the fix files are removed at the end. A finding standing from the last round was counted then.
    const standing = run.previous === null ? "" : (ctx.fs.readText(`${ctx.work}/${run.previous}`) ?? "");
    const kinds = kindsOf(found.critical.filter((finding) => !standing.includes(finding.split("\n")[0])));
    if (kinds !== "") run.notes.push(`- review | Critical by kind | ${kinds}`);
    // The coder is sent anyway: it fixes the Minor findings too. One it leaves, the next review reports again.
    return fixRound(ctx, task, "review", fixText([...found.critical, ...found.minor]));
  }
  // A Minor finding alone costs the task no round: the final fix coder gets it.
  if (found.minor.length > 0) ctx.state.minor = [...new Set([...(ctx.state.minor ?? []), ...found.minor])];
  if (word === "FAIL" && found.minor.length === 0) run.notes.push("- review | returned FAIL with no finding a coder can act on");
  commitTask(ctx, task, "");
}

/** Starts every task whose turn has come and writes who is at work. */
export function dispatchReady(ctx: Ctx): void {
  startReady(ctx);
  writeBusy(ctx);
}

/** The tasks whose turn has come: all they run after are done, none they wait for is at work, nor one that shares a half-done file with them, fewer than `build.parallel` coders at work (a task in review takes no place), one integration task at a time. */
function startReady(ctx: Ctx): void {
  const limit = parallelOf(ctx.fs.readText(configPath(ctx.root)));
  for (const task of ctx.tasks) {
    const run = runOf(ctx, task.num);
    if (run.state !== "todo" || !run.after.every((num) => runOf(ctx, num)?.state === "done")) continue;
    const inFlight = flying(ctx);
    if (inFlight.filter((each) => runOf(ctx, each.num).state === "coder").length >= limit) return;
    // Each run of integration tests starts the whole stack, and two at once break each other on it.
    if (isIntegration(task) && inFlight.some(isIntegration)) continue;
    if (inFlight.some((each) => run.waits?.includes(each.num)) || takenNow(ctx, task) || halfTaken(ctx, task)) continue;
    sendCoder(ctx, task);
  }
}

export const tasksInFlight = (ctx: Ctx): boolean => flying(ctx).length > 0;

/** The return of the dispatch `id`. One the task does not await (a repeat, a stale agent) changes nothing: a done task its call left uncommitted is finishCommits' to commit. */
export function taskEvent(ctx: Ctx, num: number, id: string, word: string, files: string): void {
  const task = ctx.tasks.find((each) => each.num === num);
  if (task === undefined || runOf(ctx, num).open !== id) return;
  if (runOf(ctx, num).state === "coder") coderBack(ctx, task, word, files);
  else reviewBack(ctx, task, word);
}
