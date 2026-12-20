/*
 * build-state.ts - what one run remembers between two calls (state.json), the
 * context one call works in, outcome.md as a function of that state, and the
 * commit that carries both.
 */

import { fileEntries } from "../../../planner/scripts/lib/plan-order.ts";
import type { Task } from "../../../planner/scripts/lib/plan-parse.ts";
import type { Tree } from "../../../planner/scripts/lib/ports.ts";
import { leftLines, runDirty } from "../../../simple-implementor/scripts/lib/simple-commit.ts";
import { MISSING_COMMANDS } from "../../../../scripts/lib/final-test-run.ts";
import { relativeTo } from "../../../../scripts/lib/session-record.ts";
import type { Committed, Fs, Gh, Git } from "./ports.ts";

export type TaskState = "todo" | "coder" | "review" | "done" | "held" | "skipped";

export interface TaskRun {
  state: TaskState;
  /** The coder returns that failed (BLOCKED, LOST, the tree check) since the last one that passed. */
  attempt: number;
  /** The fix rounds a failed review or a refused commit opened. */
  round: number;
  /** The reviews that returned no usable report. */
  lost: number;
  /** The dispatches so far, kept over a restart so no id is ever issued twice. */
  seq: number;
  /** The id of the dispatch awaited. */
  open: string | null;
  /** The tasks this one runs after. */
  after: number[];
  /** The paths outside `Files` its coder reported in `FILES:`. */
  extra: string[];
  /** The glob matches of its `Files` the tree check sent back as named by nothing: asked once each. Absent: none, or a state saved before it. */
  asked?: string[];
  sha: string | null;
  /** The fix file the coder is handed. This path and the two below are relative to the work directory: the state is committed and read on another machine. */
  fix: string | null;
  /** The fix file of the last failed review or refused commit: what the next review rechecks. */
  previous: string | null;
  /** The report the review awaited writes. */
  report: string | null;
  /** Why it is held or skipped; on done its marks: no-change, unreviewed. */
  why: string;
  /** Its lines of outcome.md. */
  notes: string[];
}

// `writers` sends the memory, rules and QA writers together. `memory` and `rules` are the steps of a state written before it: resumed as `writers`.
export type Step = "tasks" | "final-review" | "final-fix" | "tests" | "test-fix" | "test-judge" | "writers" | "memory" | "rules" | "extensions" | "finalize" | "end";

export interface Close {
  step: Step;
  /** The ids of the dispatches awaited. */
  open: string[];
  seq: number;
  /** The repair rounds the failing tests opened. */
  round: number;
  /** The overrun dispatches of the memory and of the rules writer in a row, each its own: a second one restores that writer's files outside `before` from HEAD. A state written before it holds `overrun` instead. */
  overruns: { memory: number; rules: number };
  /** The extension steps finished. */
  ext: number;
  /** PASS, FAIL, SKIP, UNKNOWN, STOPPED (the user stopped the Final test run), or `not run`. */
  tests: string;
  /** The test commands (`unit`, `integration`) the root CLAUDE.md lacks, by the last final test run's report. Absent: none, or a state saved before it. */
  missing?: string[];
  /** The integration tests the last final test run could not start, each `<module or command> | <reason>`. Absent: none, or a state saved before it. */
  notStarted?: string[];
  /** The failures the repair coder judged old, parallel or unstable, each `<test> | <kind> | <reason>`, once each over the rounds. Absent: none, or a state saved before it. */
  judged?: string[];
  /** The tests every final test run reported failing, as `<test>` (the text before the `:` of a finding's fourth field), once each. Absent: none, or a state saved before it. */
  seen?: string[];
  /** Kept while the judgement of the run after the last repair round is awaited (step `test-judge`): `unseen` the failures sent to judge, `failing` every unjudged Critical line of that run, so a resume, whose start removes the work files, still has them. Absent: none awaited, or a state saved before it. */
  judging?: { unseen: string[]; failing: string[] };
  /** True when a task is held or skipped: the run is summed up, never archived. */
  partial: boolean;
  /** The Critical findings of the final review, kept until its fix returns. */
  found: string[];
  /** What leftOf gave when a fix coder was sent: a file it gives after the return and did not then is that coder's change only when the record holds an entry of it since that dispatch (R13). */
  left: string[];
  notes: string[];
  /** The lines under END. */
  end: string[];
}

export interface State {
  /** HEAD at the first start. */
  base: string;
  /** The files that differed from HEAD at the first start: the user's own, which the run never reports and the memory and rules steps of the close never measure, restore, remove or commit. A state written before this field has none. */
  before?: string[];
  tasks: Record<string, TaskRun>;
  close: Close;
  /** The time of the last `start`, ISO 8601: a resumed run is timed from its resume. A state written before this field has none. */
  started?: string;
}

/** The line END opens with: the time from `started` (ISO 8601) to `now`, as `Build time: 1 h 2 min 5 s.`; none with no readable `started`. */
export function buildTimeLine(started: string | undefined, now: Date): string[] {
  const from = Date.parse(started ?? "");
  if (Number.isNaN(from)) return [];
  const s = Math.max(0, Math.round((now.getTime() - from) / 1000));
  const [h, min, sec] = [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60];
  const parts = [h > 0 ? `${h} h` : "", h > 0 || min > 0 ? `${min} min` : "", `${sec} s`].filter((part) => part !== "");
  return [`Build time: ${parts.join(" ")}.`];
}

export interface Block {
  agent: string;
  id: string;
  /** Empty: the agent's own model. */
  model: string;
  lines: string[];
}

export interface Ctx {
  root: string;
  /** The name of the directory holding the spec. */
  name: string;
  /** `work/` in the run directory: the state and every work file of the build. */
  work: string;
  /** The run directory: the one holding the spec. */
  specDir: string;
  title: string;
  /** The run's issue from the plan's `Issue:` line, as gh takes it (a number or an issue link); null with none. */
  issue: string | null;
  tasks: Task[];
  state: State;
  /** The id of the session record this call works on (the kept id with a record file); null with none. */
  record: string | null;
  /** The repo-relative paths that record holds, each once; none with no record. */
  recorded: string[];
  /** The docs/adr/ paths of the decision records the plan's `ADR:` lines name: the run's own, as a literal `Files` path is. */
  adr: string[];
  /** The dispatches this call prints. */
  out: Block[];
  /** The files of the tree, listed once a call. */
  files(): string[];
  fs: Fs;
  git: Git;
  gh: Gh;
  tree: Tree;
}

export const freshTask = (after: number[], seq: number): TaskRun => ({ state: "todo", attempt: 0, round: 0, lost: 0, seq, open: null, after, extra: [], sha: null, fix: null, previous: null, report: null, why: "", notes: [] });

export const freshClose = (seq: number): Close => ({ step: "tasks", open: [], seq, round: 0, overruns: { memory: 0, rules: 0 }, ext: 0, tests: "not run", partial: false, found: [], left: [], notes: [], end: [] });

export const runOf = (ctx: Ctx, num: number): TaskRun => ctx.state.tasks[String(num)];

/** A path of the tree as repo-relative, a drive letter compared ignoring case; any other path as it is. */
export const rel = (ctx: Ctx, path: string): string => relativeTo(ctx.root, path) ?? path;

/** True when the run directory lies in the repository: only then is it committed, and cleaned and archived at the close. */
export const inRepo = (ctx: Ctx): boolean => relativeTo(ctx.root, ctx.specDir) !== null;

/** The paths under `paths` that differ from HEAD, none of `before`, the user's own, which the close neither measures, lists, restores, commits nor removes. A state with no `before` has none. */
export function ownDirty(ctx: Ctx, paths: string[]): string[] {
  const before = new Set(ctx.state.before ?? []);
  return ctx.git.dirty(ctx.root, paths).filter((path) => !before.has(path));
}

/** The files that differ from HEAD and are the run's to answer for: none under the run directory or .temp/, none that differed at the first start. */
export function leftOf(ctx: Ctx): string[] {
  const own = `${rel(ctx, ctx.specDir)}/`;
  return ownDirty(ctx, ["."]).filter((path) => !path.startsWith(own) && !path.startsWith(".temp/"));
}

/**
 * What names a path as the run's own (R10): `reported` the paths the session record holds, a task's coder reported outside
 * its `Files` or noted as `- conflict | <path> | ...`; `own` the literal `Files` paths of a task whose coder was sent (on
 * entering the close: `done` or `held`, never `skipped`) and the decision records the plan names, which `start` moves
 * with no agent (a refused records commit leaves them to the close). A glob match of `Files` is no literal path.
 */
function namedOf(ctx: Ctx): { reported: string[]; own: string[] } {
  const reported = new Set(ctx.recorded);
  const own = new Set<string>(ctx.adr);
  for (const task of ctx.tasks) {
    const run = runOf(ctx, task.num);
    if (run === undefined) continue;
    for (const path of run.extra) reported.add(path);
    for (const note of run.notes) {
      const conflict = /^- conflict \| ([^|]*?) \|/.exec(note);
      if (conflict !== null) reported.add(conflict[1]);
    }
    if (run.state === "skipped") continue;
    for (const entry of fileEntries(task.fields.get("Files")?.value ?? "").entries) if (entry.kind !== "glob") own.add(entry.path);
  }
  return { reported: [...reported], own: [...own] };
}

/** The files of leftOf that are the run's own (R10), by namedOf. */
export function runLeftOf(ctx: Ctx): string[] {
  const { reported, own } = namedOf(ctx);
  const named = new Set([...reported, ...own]);
  return leftOf(ctx).filter((path) => named.has(path));
}

/**
 * The lines END names the files left in the tree in (R15), worded by leftLines: the run's own paths, the files of `before`
 * the record holds or a `FILES:` line named, and every other dirty file. None names a file of the run directory or of .temp/.
 * Nothing is restored, committed or removed.
 */
export function endLeftLines(ctx: Ctx): string[] {
  const dir = `${rel(ctx, ctx.specDir)}/`;
  const dirty = runDirty(ctx.git.dirty(ctx.root, ["."])).filter((path) => !path.startsWith(dir));
  const { reported, own } = namedOf(ctx);
  return leftLines(dirty, ctx.state.before ?? [], reported, own);
}

/** A task's state in words: `done 1a2b3c4, unreviewed`, `held (review)`. */
export function statusOf(run: TaskRun): string {
  if (run.state === "done") return ["done", run.sha === null ? "" : ` ${run.sha.slice(0, 7)}`, run.why === "" ? "" : `, ${run.why}`].join("");
  return run.why === "" ? run.state : `${run.state} (${run.why})`;
}

/** Text as lines indented under a list item, the blank ones dropped. */
export const under = (text: string): string[] => text.split(/\r?\n/).filter((line) => line.trim() !== "").map((line) => `  ${line}`);

/** The `DECISION | ...` lines of a coder's notes file under <work> as outcome notes, each once and none that `known` holds. */
export const decisionsOf = (ctx: Ctx, file: string, known: string[]): string[] => [
  ...new Set(
    (ctx.fs.readText(`${ctx.work}/${file}`) ?? "")
      .split(/\r?\n/)
      .flatMap((line) => /^\s*(?:-\s*)?DECISION\s*\|\s*(.*\S)/.exec(line)?.[1] ?? [])
      .map((rest) => `- decision | ${rest}`)
      .filter((note) => !known.includes(note)),
  ),
];

/** The `JUDGED | <test> | <old|parallel|unstable> | <reason>` lines of a notes text as `<test> | <kind> | <reason>`, each once. */
export const judgedIn = (text: string): string[] => [
  ...new Set(text.split(/\r?\n/).flatMap((line) => /^\s*(?:-\s*)?JUDGED\s*\|\s*(.*?)\s*\|\s*(old|parallel|unstable)\s*\|\s*(.*\S)/.exec(line)?.slice(1).join(" | ") ?? [])),
];

/** The JUDGED lines of a repair coder's notes file under <work>. */
export const judgedOf = (ctx: Ctx, file: string): string[] => judgedIn(ctx.fs.readText(`${ctx.work}/${file}`) ?? "");

/** The outcome's `- tests | ...` lines of the lists a final test run leaves: `missing` kinds of MISSING_COMMANDS, `notStarted` entries `<what> | <reason>`, `judged` entries `<test> | <kind> | <reason>`. */
export const testLines = (lists: { missing?: string[]; notStarted?: string[]; judged?: string[] }): string[] => [
  ...MISSING_COMMANDS.filter(([kind]) => (lists.missing ?? []).includes(kind)).map(([, what]) => `- tests | no command in the root CLAUDE.md | ${what}`),
  ...(lists.notStarted ?? []).map((each) => `- tests | integration tests did not run | ${each}`),
  ...(lists.judged ?? []).map((each) => `- tests | not repaired | ${each}`),
];

export function renderOutcome(ctx: Ctx): string {
  // The issue travels in the outcome: the agent of the next phase reads it from there.
  const issue = ctx.issue === null ? [] : ["", `Issue: ${/^\d+$/.test(ctx.issue) ? `#${ctx.issue}` : ctx.issue}`];
  const out = [`# Outcome: ${ctx.title}`, ...issue, "", "## Tasks", ""];
  for (const task of ctx.tasks) out.push(`- T${task.num} - ${task.title}: ${statusOf(runOf(ctx, task.num))}`);
  const noted = ctx.tasks.filter((task) => runOf(ctx, task.num).notes.length > 0);
  const closing = [...ctx.state.close.notes, ...testLines(ctx.state.close)];
  if (noted.length > 0 || closing.length > 0) out.push("", "## Notes");
  for (const task of noted) out.push("", `### T${task.num}`, "", ...runOf(ctx, task.num).notes);
  if (closing.length > 0) out.push("", "### Close", "", ...closing);
  // The phase list travels in the outcome: the next phase's intent run reads it from there.
  const phases = phasesOf(ctx.fs.readText(`${ctx.specDir}/spec.md`) ?? "");
  if (phases !== null) out.push("", ...phases);
  return `${out.join("\n")}\n`;
}

const PHASES_RE = /^## Phases[ \t]*$/;
const PHASE_RE = /^### P\d+ - \S/;
const BUILT = " (built)";

/**
 * The lines of the `## Phases` section (`start`, its heading, up to `stop`, the
 * next `## ` heading or the end), headings inside a code block skipped, with a
 * flag per line telling whether it lies inside a code block; null with none.
 */
function phasesRange(lines: string[]): { start: number; stop: number; fenced: boolean[] } | null {
  const fenced: boolean[] = [];
  let inFence = false;
  let start = -1;
  for (const [i, raw] of lines.entries()) {
    const line = raw.replace(/\r$/, "");
    const fence = /^\s*```/.test(line);
    fenced.push(inFence || fence);
    if (fence) inFence = !inFence;
    if (fenced[i]) continue;
    if (start < 0 && PHASES_RE.test(line)) start = i;
    else if (start >= 0 && line.startsWith("## ")) return { start, stop: i, fenced };
  }
  return start < 0 ? null : { start, stop: lines.length, fenced };
}

/** The lines of the `## Phases` section of `text` verbatim, its heading first, up to the next `## ` heading outside a code block, trailing blank lines cut; null with none. */
export function phasesOf(text: string): string[] | null {
  const lines = text.split(/\r?\n/);
  const range = phasesRange(lines);
  if (range === null) return null;
  let stop = range.stop;
  while (stop > range.start + 1 && lines[stop - 1].trim() === "") stop--;
  return lines.slice(range.start, stop);
}

const unbuilt = (line: string): boolean => PHASE_RE.test(line) && !line.trimEnd().endsWith(BUILT);

/**
 * Marks the current phase of an outcome built: ` (built)` appended to the first
 * `### P<n> - <title>` heading outside a code block of its `## Phases` section
 * that lacks it. Null when the outcome has no such section or no unbuilt phase;
 * `phase` is that heading's `P<n>`, `next` is true when an unbuilt phase is left
 * after it.
 */
export function markBuilt(text: string): { text: string; phase: string; next: boolean } | null {
  const lines = text.split("\n");
  const range = phasesRange(lines);
  if (range === null) return null;
  const open = (i: number): boolean => i > range.start && i < range.stop && !range.fenced[i] && unbuilt(lines[i].replace(/\r$/, ""));
  const at = lines.findIndex((_, i) => open(i));
  if (at < 0) return null;
  const phase = /^### (P\d+)/.exec(lines[at])?.[1] ?? "";
  const cr = lines[at].endsWith("\r") ? "\r" : "";
  lines[at] = `${lines[at].replace(/\r$/, "").trimEnd()}${BUILT}${cr}`;
  const next = lines.some((_, i) => i > at && open(i));
  return { text: lines.join("\n"), phase, next };
}

/** The first `### P<n> - <title>` heading outside a code block of the `## Phases` section of `text` that lacks ` (built)`, as `P<n> - <title>`; empty with none. */
export function nextPhase(text: string): string {
  const lines = text.split("\n").map((line) => line.replace(/\r$/, ""));
  const range = phasesRange(lines);
  if (range === null) return "";
  const at = lines.findIndex((line, i) => i > range.start && i < range.stop && !range.fenced[i] && unbuilt(line));
  return at < 0 ? "" : lines[at].slice("### ".length).trim();
}

/** The number of `### P<n> - <title>` headings outside a code block of the `## Phases` section of `text`, built or not; 0 with none. */
export function phaseCount(text: string): number {
  const lines = text.split("\n").map((line) => line.replace(/\r$/, ""));
  const range = phasesRange(lines);
  if (range === null) return 0;
  return lines.filter((line, i) => i > range.start && i < range.stop && !range.fenced[i] && PHASE_RE.test(line)).length;
}

/** The line END prints before `/viber:intent` for a run that did not close in full. */
export const UNFINISHED_LINE = "The build did not finish. To go on from its outcome, run:";

/** The line END prints before `/viber:intent` for a run closed in full with no phase left whose outcome notes a gap: a stopped step or a `- tests | ...` line. */
export const GAPS_LINE = "The build is done, with gaps its outcome notes. To go on from its outcome, run:";

/**
 * The line END prints before `/viber:intent` for a run closed in full with a
 * phase left: `phase` the `P<n>` it marked built, `next` the `P<m> - <title>`
 * left, `total` the number of phases, written after each as `P<n>/P<total>`. A
 * phase or next value off those shapes gives the line naming neither; a total
 * below 1 leaves the counts out.
 */
export function phaseLeftLine(phase: string, next: string, total: number): string {
  if (!/^P\d+$/.test(phase) || !/^P\d+ - \S/.test(next)) return "A phase is left to build. Run:";
  const of = total >= 1 ? `/P${total}` : "";
  return `Phase ${phase}${of} is built. Left to build: ${next.replace(/^(P\d+)/, `$1${of}`)}. Run:`;
}

/** Writes outcome.md, until the finalizer returned and its text stands, then state.json. False when the state could not be written. */
export function save(ctx: Ctx): boolean {
  if (ctx.state.close.step !== "end") ctx.fs.writeText(`${ctx.specDir}/outcome.md`, renderOutcome(ctx));
  return ctx.fs.writeText(`${ctx.work}/state.json`, `${JSON.stringify(ctx.state, null, 2)}\n`);
}

// The files of the run directory every commit takes: those the script writes and another machine resumes from; spec.md and prototype.html ride only in the start commit.
const RUN_FILES = ["plan.md", "outcome.md", "work/state.json", "work/tasks"];

/** A test of a work-relative path: true for each of the names and for every path below one. */
export const named =
  (...names: string[]) =>
  (file: string): boolean =>
    names.some((name) => file === name || file.startsWith(`${name}/`));

/**
 * Commits the paths with the run's own files as they stand now, so every commit
 * of a run carries the state another machine resumes from (saved first: a call
 * killed in the commit leaves that state with no commit), and of the work
 * files that differ from HEAD those `own` lets through (it gets them relative to
 * the work directory): another agent's work in flight never rides along.
 */
export function commitRun(ctx: Ctx, message: string, paths: string[], own: (file: string) => boolean): Committed {
  save(ctx);
  if (!inRepo(ctx)) return ctx.git.commit(ctx.root, message, paths);
  const dir = rel(ctx, ctx.specDir);
  const work = rel(ctx, ctx.work);
  const mine = ctx.git.dirty(ctx.root, [work]).filter((path) => own(path.slice(work.length + 1)));
  return ctx.git.commit(ctx.root, message, [...paths, ...RUN_FILES.map((file) => `${dir}/${file}`), ...mine]);
}
