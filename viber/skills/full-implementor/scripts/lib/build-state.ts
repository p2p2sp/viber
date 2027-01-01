/*
 * build-state.ts - what one run remembers between two calls (state.json), the
 * context one call works in, outcome.md as a function of that state, the
 * commit that carries both, and the state read back from those commits.
 */

import { fileEntries } from "../../../full-planner/scripts/lib/plan-order.ts";
import type { Task } from "../../../full-planner/scripts/lib/plan-parse.ts";
import type { Tree } from "../../../full-planner/scripts/lib/ports.ts";
import { inTemp, leftLines, runDirty } from "../../../simple-implementor/scripts/lib/simple-commit.ts";
import { outdatedNotes, RUNNER, withOutdated, type Outdated } from "../../../../scripts/lib/checks.ts";
import { findingCandidates, judgedTests, reportedIn, withCandidates, type Candidate, type FindingState } from "../../../../scripts/lib/log-candidates.ts";
import { logFile, logReport, type LogStep } from "../../../../scripts/lib/findings-log.ts";
import { withFindings, type Finding } from "../../../../scripts/lib/review-findings.ts";
import { blocksOf, BUILT, headingsOf, mockupFileOf, PHASE_HEADING_RE, phaseDirOf } from "../../../../scripts/lib/phase-dir.ts";
import type { Block } from "../../../../scripts/lib/build-call.ts";
import type { Problem } from "../../../../scripts/lib/unresolved-phase.ts";
import { relativeTo } from "../../../../scripts/lib/session-record.ts";
import { tidyPaths, type Tidy } from "../../../../scripts/lib/spec-years.ts";
import { checksOn, configPath } from "./build-config.ts";
import type { Committed, Fs, Gh, Git, Runner } from "./ports.ts";

export type TaskState = "todo" | "coder" | "review" | "done" | "held" | "skipped";

export interface TaskRun {
  state: TaskState;
  /** The coder returns that failed (BLOCKED, the tree check; never LOST) since the last one that passed. */
  attempt: number;
  /** The fix rounds a failed review or a refused commit opened. */
  round: number;
  /** The reviews that returned no usable report, those of a lost reviewer not counted. */
  lost: number;
  /** The DISPUTE lines its notes held at its last failed review or refused commit: a review answered them already. Kept over a resumed `start`. Absent: none, or a state saved before it. */
  disputes?: number;
  /** True while the last return of its agents was LOST: a second one in a row holds it. Absent: it was not, or a state saved before it. */
  justLost?: true;
  /** The dispatches so far, kept over a restart so no id is ever issued twice. */
  seq: number;
  /** The id of the dispatch awaited. */
  open: string | null;
  /** The tasks this one runs after. */
  after: number[];
  /** The tasks at work on a file its coder needs: it is sent again once none of them is. Absent: it waits for none, or a state saved before it. */
  waits?: number[];
  /** The paths its coders waited for, once each: a second wait for one is a failed return. Absent: none, or a state saved before it. */
  waited?: string[];
  /** The paths its coder reported in `FILES:` beside the literal ones of `Files`, and the glob matches of `Files` settled as the task's when its coder returned DONE. */
  extra: string[];
  /** The paths the tree check sent back once each: glob matches of its `Files` named by nothing, `shared:` files that lost lines, files its coder may have written and did not name. Absent: none, or a state saved before it. */
  asked?: string[];
  /** The task's half-done work, never committed for it: the paths a coder of it whose return failed or was stopped named in `FILES`, and those its coders may have written, taken on that return or when it was held or interrupted in review. Absent: none. */
  claimed?: string[];
  /** The files the coders of an interrupted run left half-done, set by the `start` that resumes the task: its next coder continues from them and its commit takes them. Each leaves with the commit that takes it. Absent: none, or a state saved before it. */
  half?: string[];
  /** The paths the task changed and its commit did not take: in conflict, or not reported when its coder returned DONE with no other coder at work, also one in the `Files` of a task stopped before. Each leaves with the commit that takes it. Absent: none, or a state saved before it. */
  untaken?: string[];
  /** True once the task's coder was asked for files no task's `Files` hold: a run that leaves a new one each time would else be asked without end. */
  askedStray?: true;
  sha: string | null;
  /** The fix file the coder is handed. This path and the two below are relative to the work directory: the state is committed and read on another machine. */
  fix: string | null;
  /** The fix file of the last failed review or refused commit: what the next review rechecks. */
  previous: string | null;
  /** The report the review awaited writes. */
  report: string | null;
  /** True once the task went to its commit with no review, its tests proving it. Absent: reviewed, `no-runtime`, not decided yet, or a state saved before it. */
  proven?: boolean;
  /** Why it is held or skipped; on done its marks: no-change, unreviewed. */
  why: string;
  /** Its lines of outcome.md. */
  notes: string[];
  /** The time its first coder was sent, ISO 8601. Absent: never sent, or a state saved before it. */
  started?: string;
  /** The time it was done or held, its review and fix rounds included, ISO 8601. Absent: at work, never sent, or a state saved before it. */
  ended?: string;
}

// `writers` sends the QA writer and the check-writer together, `checks` judges the work of the second after both, `log` sends the writer of the findings log under the id `memory.<n>`. `memory` and `rules` are read only, the steps of a state an earlier version saved: resumed as `writers`.
export type Step = "tasks" | "final-review" | "final-fix" | "tests" | "test-fix" | "test-judge" | "writers" | "memory" | "rules" | "checks" | "extensions" | "log" | "finalize" | "end";

/** `known`: the number of candidates its writer was briefed on; a later one is at a higher place. Absent: a state saved before it, all of them taken as known. */
export type KnownLog = LogStep & { known?: number };

export interface Close {
  step: Step;
  /** The ids of the dispatches awaited. */
  open: string[];
  seq: number;
  /** The agents whose last return was LOST, as their ids without the number: a second one in a row interrupts the run. Absent: none, or a state saved before it. */
  justLost?: string[];
  /** The repair rounds the failing tests opened. */
  round: number;
  /** Written by earlier versions only (the overruns of their memory and rules writers): no longer read or written, kept for a state saved then. */
  overruns?: { memory: number; rules: number };
  /** The extension steps finished. */
  ext: number;
  /** PASS, FAIL, SKIP, UNKNOWN, STOPPED (the user stopped the Final test run), or `not run`. */
  tests: string;
  /** Written by v1.14 only (the test commands the root CLAUDE.md lacked): no longer read or written, kept for a state saved then. */
  missing?: string[];
  /** The `Verify` commands whose integration tests the last final test run could not start, each `<command> | <reason>`. Absent: none, or a state saved before it. */
  notStarted?: string[];
  /** The failures the repair coder judged old, parallel or unstable, each `<test> | <kind> | <reason>`, once each over the rounds. Absent: none, or a state saved before it. */
  judged?: string[];
  /** The tests every final test run reported failing, as `<test>` (the text before the `:` of a finding's fourth field), once each. Absent: none, or a state saved before it. */
  seen?: string[];
  /** Kept while the judgement of the run after the last repair round is awaited (step `test-judge`): `unseen` the failures sent to judge, `failing` every unjudged Critical line of that run, so a resume, whose start removes the work files, still has them. Absent: none awaited, or a state saved before it. */
  judging?: { unseen: string[]; failing: string[] };
  /** The check-writer, from its first dispatch on. Absent: never sent, or a state saved before it. */
  checks?: ChecksStep;
  /** The findings log: set when its writer is sent, then the step each judged return of it gives. Absent: never sent, ended before any return was judged, or a state saved before it. */
  log?: KnownLog;
  /** Its phase is left unbuilt: a run being abandoned, never saved, or one an earlier version closed with a held or skipped task, still read for a state saved then. */
  partial: boolean;
  /** What the final review step hands its fix coder, kept until that returns: the Critical and Minor findings of final-reviewer, then the `important` ones of code-review, each gathered as its review returns, then the Minor ones the task reviews left. */
  found: string[];
  /** What leftOf gave when a fix coder was sent: a file it gives after the return and did not then is that coder's change only when the record holds an entry of it since that dispatch (R13). */
  left: string[];
  notes: string[];
  /** What the steps of the close left unresolved, for the next phase, where the end records it. Absent: nothing, or a state saved before it. */
  problems?: Problem[];
  /** The number of the run's phase in its phases file, kept on entering `finalize`: an end run again after an interruption marks no other. Null: none. Absent: not entered yet, or a state saved before it. */
  phase?: number | null;
  /** The changes the end moves to the directory of their year and the files it corrects for that, saved before the first move: an end run again after an interruption finishes them. Kept over a resumed `start`. Absent: nothing to move, the end not reached, or a state saved before it. */
  tidy?: Tidy;
  /** The commit of a returned agent's files, saved while git makes it: a call killed in it leaves the next return or `start` to make it. Absent: none under way, or a state saved before it. */
  commit?: CloseCommit;
  /** The dispatches an interruption broke off, whose results count for nothing: the next `start` sends their agents again. Absent: none, or a state saved before it. */
  cut?: string[];
  /** The half-done files of the agents of `cut`, by the name of the agent: a fix coder, or the `memory` or `rules` writer of an earlier version, whose files are only named at the end. Absent: none, or a state saved before it. */
  half?: Record<string, string[]>;
  /** The step a resumed run goes on at and the names of its agents to send again, kept while the final test run is repeated first. Absent: the run was not resumed, went on already, or a state saved before it. */
  resume?: { step: Step; names: string[] };
  /** The code the last final test run was sent on: HEAD, and a hash of each file that differed from it. Absent: never sent, or a state saved before it. */
  tested?: { head: string; dirty: Record<string, string> };
  /** The failures handed to the repair coder, kept until it returns: a resume, whose start removes the work files, sends them again. Absent: none awaited, or a state saved before it. */
  failing?: string[];
  /** The lines under END. */
  end: string[];
}

/** A commit of the close. */
export interface CloseCommit {
  /** The step as its notes name it. */
  label: string;
  message: string;
  paths: string[];
  /** The work files it takes, relative to the work directory, each with every path below it. */
  own: string[];
}

export interface ChecksStep {
  /** True once the writer was sent back after a red run: a second one undoes its changes. */
  red: boolean;
  /** Written by earlier versions only (the checks red before the writer's work): no longer read or written, kept for a state saved then. */
  failing?: string[];
  /** Its return that came while another writer was at work, judged after the last of them. Absent: none waits, or a state saved before it. */
  back?: { word: string; files: string };
  /** The files its returns named, repo-relative. */
  files: string[];
  /** Written by earlier versions only (the checks the writer changed with no ruling, put back): no longer read or written, kept for a state saved then. */
  reverted?: string[];
  /** The files of its proven work, to commit: a call killed in that commit makes it on the resume. */
  accepted?: string[];
  /** The files put back after the second red run. */
  undone?: string[];
}

export interface State {
  /** HEAD at the first start. */
  base: string;
  /** The files that differed from HEAD at the first start: the user's own, which the run never reports and the steps of the close never restore, remove or commit. A state written before this field has none. */
  before?: string[];
  tasks: Record<string, TaskRun>;
  close: Close;
  /** The checks a coder reported as outdated, each once. Beside the tasks and the close, which a resumed `start` begins anew. Absent: none, or a state saved before it. */
  outdated?: Outdated[];
  /** The Critical findings of the task reviews and the final review and the `important` and `pre_existing` ones of code-review. Kept over a resumed `start` as `outdated` is, which removes the reports. Absent: none, or a state saved before it. */
  findings?: Finding[];
  /** What the build's log may take: every finding of its reviews with its state, the tests judged old or unstable, the causes, traps and contradicted instructions its coders and the plan report. Kept over a resumed `start` as `outdated` is. Absent: none, or a state saved before it, whose own findings and judged tests `readState` then puts here. */
  candidates?: Candidate[];
  /** The Minor findings of the task reviews no coder was sent, until the final fix coder returns. Kept over a resumed `start` as `outdated` is. Absent: none, or a state saved before it. */
  minor?: string[];
  /** Set by a recovery, whose lost state may have issued any number of ids: no dispatch of a task takes a number up to this one. Absent: the state was never recovered. */
  issued?: number;
  /** Why the run is interrupted, as lines of its `END`: it dispatches nothing until the next `start`. Absent: the run goes on, or a state saved before it. */
  interrupted?: string[];
  /** The time of the last `start`, ISO 8601: a resumed run is timed from its resume. A state written before this field has none. */
  started?: string;
}

/** A span of whole seconds as `1 h 2 min 5 s`. */
function spanText(s: number): string {
  const [h, min, sec] = [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60];
  return [h > 0 ? `${h} h` : "", h > 0 || min > 0 ? `${min} min` : "", `${sec} s`].filter((part) => part !== "").join(" ");
}

/** The whole seconds from `started` to `ended`, both ISO 8601; null when either cannot be read. */
function secondsOf(started: string | undefined, ended: string | undefined): number | null {
  const [from, to] = [Date.parse(started ?? ""), Date.parse(ended ?? "")];
  return Number.isNaN(from) || Number.isNaN(to) ? null : Math.max(0, Math.round((to - from) / 1000));
}

/** The time from `started` (ISO 8601) to `now`, as `Build time: 1 h 2 min 5 s.`; none with no readable `started`. */
export function buildTimeLine(started: string | undefined, now: Date): string[] {
  const s = secondsOf(started, now.toISOString());
  return s === null ? [] : [`Build time: ${spanText(s)}.`];
}

/** One row of the table of times: a task or a stage, with the time it started and ended. */
export interface Timed {
  name: string;
  started?: string;
  ended?: string;
}

/**
 * The lines of END on the time the run took, before the line of the next phase: the table of `rows`, each with the time
 * from its start to its end, `-` for one with no readable pair, closed by the row of the build time (none with no
 * readable `started`). With no row timed, a state saved before the times were kept: buildTimeLine alone.
 */
export function timeLines(head: string, started: string | undefined, now: Date, rows: Timed[]): string[] {
  const spans = rows.map((row) => secondsOf(row.started, row.ended));
  if (spans.every((span) => span === null)) return buildTimeLine(started, now);
  const cells = rows.map((row, index) => `| ${row.name.replaceAll("|", "\\|")} | ${spans[index] === null ? "-" : spanText(spans[index])} |`);
  const total = secondsOf(started, now.toISOString());
  return [`| ${head} | Time |`, "| --- | --- |", ...cells, ...(total === null ? [] : [`| Total time | ${spanText(total)} |`])];
}

export interface Ctx {
  root: string;
  /** The run's key (runKey): `<change>-P<n>[-<k>]` for a run directory that is a phase directory, else its name. */
  name: string;
  /** `work/` in the run directory: the state, the plan as started and every work file of the build. */
  work: string;
  /** The run directory: the one holding `intent.md` (`spec.md` of an older plan), the phase directory `P<n>[-<k>]` of its change. */
  specDir: string;
  /** The document of the requirements, the `spec:` line of the close agents: the plan as started, or the `spec.md` a plan of an older version names in its `Spec:` line. */
  spec: string;
  /** The phases file the `Phases:` line of the plan (of an older plan's spec) names, absolute; null or absent for a change never split. */
  phases?: string | null;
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
  /** The clock of the tasks' times and of the build time. */
  now: () => Date;
  fs: Fs;
  git: Git;
  gh: Gh;
  runner: Runner;
  tree: Tree;
}

/** The part of the context that tells and measures the run's own files: what the Simple flow, which has no Ctx of a build, hands the modules it shares. */
export interface OwnTree {
  root: string;
  fs: Fs;
  git: Git;
  state: Pick<State, "before">;
}

export const freshTask = (after: number[], seq: number): TaskRun => ({ state: "todo", attempt: 0, round: 0, lost: 0, seq, open: null, after, extra: [], sha: null, fix: null, previous: null, report: null, why: "", notes: [] });

export const freshClose = (seq: number): Close => ({ step: "tasks", open: [], seq, round: 0, ext: 0, tests: "not run", partial: false, found: [], left: [], notes: [], end: [] });

export const runOf = (ctx: Ctx, num: number): TaskRun => ctx.state.tasks[String(num)];

const TASK_STATES = ["todo", "coder", "review", "done", "held", "skipped"] satisfies TaskState[];

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

const isTaskRun = (value: unknown): boolean =>
  isObject(value) && TASK_STATES.some((state) => state === value.state) && Number.isInteger(value.seq) && (value.sha === null || typeof value.sha === "string") && typeof value.why === "string" && Array.isArray(value.extra) && Array.isArray(value.notes);

/** The top-level list items of outcome notes, each with the lines indented under it. */
const itemsOf = (notes: string[]): string[] => notes.join("\n").split(/\n(?=- )/);

/** The findings the notes of a close hold: each Nit of the final reviewer, and those listed under the results of both reviews in the state the result says. */
const notedFindings = (notes: string[]): Candidate[] =>
  itemsOf(notes).flatMap((item) => {
    const nit = /^- final review \| (Nit\b[\s\S]*)$/.exec(item)?.[1];
    if (nit !== undefined) return findingCandidates("final", [`- ${nit}`]);
    const [, result, listed] = /^- (?:final|code) review \| (.*):\n([\s\S]*)$/.exec(item) ?? [];
    if (listed === undefined) return [];
    const state: FindingState = result.startsWith("fixed") ? "fixed" : result.includes("disputed") ? "refuted" : "open";
    return findingCandidates("final", itemsOf(listed.replace(/^ {2}/gm, "").split("\n")), state);
  });

/** The candidates for the log a state saved before `candidates` still holds: its kept findings, those of its notes and its judged tests, a finding open unless the state tells what became of it. */
function heldCandidates({ tasks, close, findings = [], minor = [] }: State): Candidate[] {
  const problems = close.problems ?? [];
  const isOpen = ({ review, text }: Finding): boolean => {
    if (review !== "final") return tasks[review.slice(1)]?.state !== "done" || tasks[review.slice(1)].why.includes("unreviewed");
    return /^- pre_existing\b/.test(text) || ["tasks", "final-review", "final-fix"].includes(close.step) || problems.some(({ kind, detail }) => text.startsWith(`- ${kind} `) && text.endsWith(detail));
  };
  // No field tells the task a Minor finding is of.
  const ofTasks = findingCandidates("tasks", minor);
  const known = new Set([...minor, ...findings.map(({ text }) => text)]);
  const ofFinal = [...(close.found ?? []), ...problems.filter(({ kind }) => kind === "Minor").map(({ detail }) => `- Minor | ${detail}`)].filter((text) => !known.has(text));
  return withCandidates([], [
    ...findings.flatMap((finding) => findingCandidates(finding.review, [finding.text], isOpen(finding) ? "open" : "fixed")),
    ...ofTasks,
    ...findingCandidates("final", ofFinal),
    ...Object.entries(tasks).flatMap(([num, run]) => findingCandidates(`T${num}`, itemsOf(run.notes).filter((item) => /^- (?:Minor|Nit)\b/.test(item)))),
    ...notedFindings(close.notes),
    ...judgedTests(close.judged ?? []),
  ]);
}

/** The state a state.json holds; null for a text that is none, as one cut off or in a merge conflict. */
export function readState(text: string | null): State | null {
  try {
    const read: unknown = JSON.parse(text ?? "null");
    if (!isObject(read) || typeof read.base !== "string" || read.base === "" || !isObject(read.tasks) || !isObject(read.close)) return null;
    const { step, seq, open, notes } = read.close;
    if (typeof step !== "string" || !Number.isInteger(seq) || !Array.isArray(open) || !Array.isArray(notes)) return null;
    if (!Object.values(read.tasks).every(isTaskRun)) return null;
    const state = read as unknown as State;
    const held = state.candidates === undefined ? heldCandidates(state) : [];
    return held.length === 0 ? state : { ...state, candidates: held };
  } catch {
    return null;
  }
}

/** The part of a run its commits are read by. */
type Committing = Pick<Ctx, "root" | "work" | "tasks" | "git">;

/** The full shas of the commits on the branch that carry a state of a run in this work directory, the newest first: a commit of any other run may have the same subject. None for a run outside the repository; null when git cannot read them. */
function runCommits({ root, work, git }: Pick<Ctx, "root" | "work" | "git">): string[] | null {
  const file = relativeTo(root, `${work}/state.json`);
  return file === null ? [] : git.history(root, file);
}

/** The commit of the task among `shas`, by its subject; `log` the lines `<short sha> <subject>` of the branch. */
const commitOf = (task: Task, shas: string[], log: string[]): string | undefined => {
  const made = log.filter((line) => line.slice(line.indexOf(" ") + 1) === `T${task.num} - ${task.title}`).map((line) => line.slice(0, line.indexOf(" ")));
  return shas.find((sha) => made.some((short) => sha.startsWith(short)));
};

/** The sha of the task's commit of this run on the branch; null with none. For a run outside the repository, whose commits carry no state, the subject alone tells. */
export function ownCommit(ctx: Ctx, task: Task, log: string[]): string | null {
  const shas = inRepo(ctx) ? (runCommits(ctx) ?? []) : log.map((line) => line.slice(0, line.indexOf(" ")));
  return commitOf(task, shas, log) ?? null;
}

/** The states this run's commits carry, the newest first: up to the end of an earlier run in the same directory, whose commit removed the plan too, and none of a run with another base. Null when git cannot read them. */
function committedStates(run: Committing): Array<{ sha: string; state: State }> | null {
  const shas = runCommits(run);
  if (shas === null) return null;
  const { root, work, git } = run;
  const [file, plan] = [`${work}/state.json`, `${work}/plan.md`].map((path) => relativeTo(root, path) ?? path);
  const found: Array<{ sha: string; state: State }> = [];
  for (const sha of shas) {
    const state = readState(git.textAt(root, sha, file));
    if (state === null && git.textAt(root, sha, plan) === null) break;
    if (state !== null && (found.length === 0 || state.base === found[0].state.base)) found.push({ sha, state });
  }
  return found;
}

/**
 * The state of a run whose state file cannot be used, from its commits on the branch: the newest one they carry, each task
 * with a commit of this run done, one done with neither a commit nor `no-change` begun anew. A state with no base when no
 * commit carries one. `issued`: a number above any the lost state can have issued. Null when git cannot read the commits.
 */
export function recoverState(run: Committing, issued: number): State | null {
  const { root, tasks, git } = run;
  const commits = committedStates(run);
  if (commits === null) return null;
  const state: State = commits[0]?.state ?? { base: "", tasks: {}, close: freshClose(0) };
  // With the base gone git reads no log: goneCommits names it.
  const log = git.onBranch(root, state.base) ? git.log(root, state.base) : "";
  if (commits.length > 0 && log === null) return null;
  const doneIn = (each: State, num: number): boolean => each.tasks[String(num)]?.state === "done";
  for (const task of tasks) {
    const key = String(task.num);
    const sha = commitOf(task, commits.filter((each) => doneIn(each.state, task.num)).map((each) => each.sha), (log ?? "").split("\n"));
    const last = state.tasks[key] ?? freshTask([], 0);
    if (sha !== undefined) {
      const done = last.state === "done" ? last : (commits.find((each) => each.sha === sha)?.state.tasks[key] ?? last);
      // The state in the commit of a task lacks its sha: finishCommits takes it, with what else that commit settles.
      state.tasks[key] = { ...done, sha: done.sha === null ? null : sha };
    } else state.tasks[key] = last.state === "done" && last.sha === null && !last.why.includes("no-change") ? { ...last, state: "todo" } : last;
  }
  // The commit that carries it was made: what differs in its files came later.
  delete state.close.commit;
  state.issued = Math.max(state.issued ?? 0, issued);
  state.close.seq = Math.max(state.close.seq, issued);
  return state;
}

/** The commits the state records that are not on the branch, in words: the base, then those of the completed tasks. */
export function goneCommits({ root, tasks, git }: Pick<Ctx, "root" | "tasks" | "git">, state: State): string[] {
  const gone = state.base === "" || git.onBranch(root, state.base) ? [] : [`the commit ${state.base.slice(0, 7)} the run began at`];
  for (const [num, { state: at, sha }] of Object.entries(state.tasks)) {
    if (at !== "done" || sha === null || git.onBranch(root, sha)) continue;
    const task = tasks.find((each) => String(each.num) === num);
    gone.push(`the commit ${sha.slice(0, 7)} of T${num}${task === undefined ? "" : ` - ${task.title}`}`);
  }
  return gone;
}

/** A path of the tree as repo-relative, a drive letter compared ignoring case; any other path as it is. */
export const rel = (ctx: Ctx, path: string): string => relativeTo(ctx.root, path) ?? path;

/**
 * The run's key, the name of its .temp/viber/ directory and of its session record's owner: `<change>-<P dir>` for a
 * run directory that is a phase directory (`P<n>` or `P<n>-<k>`) of a change, else the run directory's own name.
 */
export function runKey(specDir: string): string {
  const parts = specDir.split("/");
  const dir = parts[parts.length - 1];
  return parts.length >= 2 && phaseDirOf(dir) !== null ? `${parts[parts.length - 2]}-${dir}` : dir;
}

/** The run as commit subjects name it: `<change>/<P dir>` for a phase directory of a change, else the run directory's name. */
export function runLabel(specDir: string): string {
  const parts = specDir.split("/");
  const dir = parts[parts.length - 1];
  return parts.length >= 2 && phaseDirOf(dir) !== null ? `${parts[parts.length - 2]}/${dir}` : dir;
}

/** The repo-relative path of the run's phases file when it lies in the repository; null with none. */
export const phasesRel = (ctx: Ctx): string | null => (ctx.phases == null ? null : relativeTo(ctx.root, ctx.phases));

/** The repo-relative path of the mockup of the run's change when there is one in the repository; null with none. */
export const mockupRel = (ctx: Ctx): string | null => (ctx.fs.exists(mockupFileOf(ctx.specDir)) ? relativeTo(ctx.root, mockupFileOf(ctx.specDir)) : null);

/** True for a path the build answers for itself, never a file of the run's agents: one under the run directory, its phases file, the mockup of its change, its findings log, or one an interrupted end moved or corrected (`close.tidy`). */
export const buildOwn = (ctx: Ctx, path: string): boolean => path.startsWith(`${rel(ctx, ctx.specDir)}/`) || path === phasesRel(ctx) || path === rel(ctx, mockupFileOf(ctx.specDir)) || path === logFile(ctx.specDir) || (ctx.state.close.tidy !== undefined && tidyPaths(ctx.state.close.tidy).some((own) => path === own || path.startsWith(`${own}/`)));

/** True when the run directory lies in the repository: only then is it committed, and cleaned and committed at the close. */
export const inRepo = (ctx: Ctx): boolean => relativeTo(ctx.root, ctx.specDir) !== null;

/** The paths under `paths` that differ from HEAD, none of `before`, the user's own, which the close neither lists, restores, commits nor removes. A state with no `before` has none. */
export function ownDirty(ctx: Pick<OwnTree, "root" | "git" | "state">, paths: string[]): string[] {
  const before = new Set(ctx.state.before ?? []);
  return ctx.git.dirty(ctx.root, paths).filter((path) => !before.has(path));
}

/** The files that differ from HEAD and are the run's to answer for: none under the run directory or .temp/, not its phases file or mockup, none that differed at the first start. */
export function leftOf(ctx: Ctx): string[] {
  return ownDirty(ctx, ["."]).filter((path) => !buildOwn(ctx, path) && !inTemp(path));
}

/** True for a task a coder of this run was sent for, before a resume too. */
export const wasSent = (run: TaskRun): boolean => run.state !== "skipped" && (run.state !== "todo" || run.started !== undefined || run.seq > 0);

/**
 * What names a path as the run's own (R10): `reported` the paths the session record holds, a task's coder reported outside
 * its `Files` or noted as `- conflict | <path> | ...` and those kept in `untaken`; `own` the literal `Files` paths of a task
 * whose coder was sent and the decision records the plan names, which `start` moves
 * with no agent (a refused records commit leaves them to the close). A glob match of `Files` is no literal path.
 */
export function namedOf(ctx: Ctx): { reported: string[]; own: string[] } {
  const reported = new Set(ctx.recorded);
  const own = new Set<string>(ctx.adr);
  for (const task of ctx.tasks) {
    const run = runOf(ctx, task.num);
    if (run === undefined) continue;
    for (const path of [...run.extra, ...(run.untaken ?? [])]) reported.add(path);
    for (const note of run.notes) {
      const conflict = /^- conflict \| ([^|]*?) \|/.exec(note);
      if (conflict !== null) reported.add(conflict[1]);
    }
    if (!wasSent(run)) continue;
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
 * the record holds or a `FILES:` line named, and every other dirty file. None names a file of the run directory, its phases
 * file or a file of .temp/. `half`: the half-done files of a run that ends unfinished, of a completed one those a memory or rules writer of an earlier version left, the run's own too. Nothing is restored, committed or removed.
 */
export function endLeftLines(ctx: Ctx, half: string[] = []): string[] {
  const dirty = runDirty(ctx.git.dirty(ctx.root, ["."])).filter((path) => !buildOwn(ctx, path));
  const { reported, own } = namedOf(ctx);
  return leftLines(dirty, ctx.state.before ?? [], [...reported, ...half], own);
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

/** Keeps the checks a coder's notes file under <work> reports as outdated. */
export function keepOutdated(ctx: Ctx, file: string): void {
  const reported = withOutdated(ctx.state.outdated ?? [], ctx.fs.readText(`${ctx.work}/${file}`) ?? "");
  if (reported.length > 0) ctx.state.outdated = reported;
}

/** Keeps candidates for the log, each once. */
export function keepCandidates(ctx: Ctx, more: Candidate[]): void {
  if (more.length > 0) ctx.state.candidates = withCandidates(ctx.state.candidates ?? [], more);
}

/** Keeps the causes, traps and contradicted instructions a coder's notes file under <work> reports. */
export const keepReported = (ctx: Ctx, file: string): void =>
  keepCandidates(ctx, reportedIn(ctx.fs.readText(`${ctx.work}/${file}`) ?? "").map((each) => ("path" in each ? { ...each, path: rel(ctx, each.path) } : each)));

/** Keeps the findings of one round of a review (`T<n>`, or `final` for both reviews of the final step). */
export function keepFindings(ctx: Ctx, review: string, texts: string[]): void {
  if (texts.length > 0) ctx.state.findings = withFindings(ctx.state.findings ?? [], review, texts);
}

/** True when the check-writer has work at the end of this run: a report of an outdated check, the runner installed and `build.checks` on. */
export const settlesChecks = (ctx: Ctx): boolean => (ctx.state.outdated ?? []).length > 0 && ctx.fs.exists(`${ctx.root}/${RUNNER}`) && checksOn(ctx.fs.readText(configPath(ctx.root)));

/** The outcome's `- tests | ...` lines of the lists a final test run leaves: `notStarted` entries `<command> | <reason>`, `judged` entries `<test> | <kind> | <reason>`. */
export const testLines = (lists: { notStarted?: string[]; judged?: string[] }): string[] => [
  ...(lists.notStarted ?? []).map((each) => `- tests | integration tests did not run | ${each}`),
  ...(lists.judged ?? []).map((each) => `- tests | not repaired | ${each}`),
];

/** The outcome's `- instruction | ...` lines of the contradicted instructions; `step` as in logReport. */
export const instructionNotes = (candidates: Candidate[], step: LogStep | null): string[] =>
  logReport(candidates, step).instructions.map((each) =>
    each.checked ? `- instruction | ${each.path} | ${each.quote} | correction: ${each.correction}` : `- instruction | not verified, reported by a coder | ${each.path} | ${each.quote} | actual state: ${each.actual}`,
  );

/** The sentences of END on the contradicted instructions and, with `memory` (`build.memory`) on, on the findings the log lacks, those its writer never got included; `step` as in logReport. */
export function logSentences(candidates: Candidate[], step: KnownLog | null, memory: boolean): string[] {
  const { instructions, missed: unsaved } = logReport(candidates, step);
  const missed = unsaved + (step === null ? 0 : logReport(candidates.slice(step.known ?? candidates.length), null).missed);
  return [
    ...instructions.map((each) =>
      each.checked
        ? `The instruction "${each.quote}" in ${each.path} no longer holds. Proposed correction: ${each.correction}`
        : `Reported by a coder, not verified: the instruction "${each.quote}" in ${each.path} no longer holds. Actual state: ${each.actual}`,
    ),
    ...(memory && missed > 0 ? [`Findings that did not get into the findings log: ${missed}.`] : []),
  ];
}

export function renderOutcome(ctx: Ctx): string {
  // The issue travels in the outcome: the agent of the next phase reads it from there.
  const issue = ctx.issue === null ? [] : [`Issue: ${/^\d+$/.test(ctx.issue) ? `#${ctx.issue}` : ctx.issue}`];
  // The phases file travels in the outcome: the next phase's intent run reads it from there.
  // Repo-relative: the outcome is committed and read in other clones.
  const head = [...issue, ...(ctx.phases == null ? [] : [`Phases: ${phasesRel(ctx) ?? ctx.phases}`])];
  const out = [`# Outcome: ${ctx.title}`, ...(head.length === 0 ? [] : ["", ...head]), "", "## Tasks", ""];
  for (const task of ctx.tasks) out.push(`- T${task.num} - ${task.title}: ${statusOf(runOf(ctx, task.num))}`);
  const noted = ctx.tasks.filter((task) => runOf(ctx, task.num).notes.length > 0);
  // Still there only while no final fix coder got them.
  const minor = (ctx.state.minor ?? []).flatMap(under);
  const closing = [...ctx.state.close.notes, ...testLines(ctx.state.close), ...outdatedNotes(ctx.state.outdated ?? []), ...instructionNotes(ctx.state.candidates ?? [], ctx.state.close.log ?? null), ...(minor.length > 0 ? ["- task reviews | not fixed:", ...minor] : [])];
  if (noted.length > 0 || closing.length > 0) out.push("", "## Notes");
  for (const task of noted) out.push("", `### T${task.num}`, "", ...runOf(ctx, task.num).notes);
  if (closing.length > 0) out.push("", "### Close", "", ...closing);
  return `${out.join("\n")}\n`;
}

const PHASES_RE = /^## Phases[ \t]*$/;

/**
 * The lines of the `## Phases` section of a plan (`start`, its heading, up to `stop`, the
 * next `## ` heading or the end), headings inside a code block skipped, with a
 * flag per line telling whether it lies inside a code block; null with none.
 */
function sectionRange(lines: string[]): { start: number; stop: number; fenced: boolean[] } | null {
  const { inside: fenced } = blocksOf(lines);
  let start = -1;
  for (const [i, raw] of lines.entries()) {
    const line = raw.replace(/\r$/, "");
    if (fenced[i]) continue;
    if (start < 0 && PHASES_RE.test(line)) start = i;
    else if (start >= 0 && line.startsWith("## ")) return { start, stop: i, fenced };
  }
  return start < 0 ? null : { start, stop: lines.length, fenced };
}

/** The lines of the `## Phases` section of `text` verbatim, its heading first, up to the next `## ` heading outside a code block, trailing blank lines cut; null with none. */
export function phasesOf(text: string): string[] | null {
  const lines = text.split(/\r?\n/);
  const range = sectionRange(lines);
  if (range === null) return null;
  let stop = range.stop;
  while (stop > range.start + 1 && lines[stop - 1].trim() === "") stop--;
  return lines.slice(range.start, stop);
}

const unbuilt = (line: string): boolean => PHASE_HEADING_RE.test(line) && !line.trimEnd().endsWith(BUILT);

/**
 * Marks a phase built: ` (built)` appended to a `### P<n> - <title>` heading
 * outside a code block of a phases file: the heading of phase
 * `number` lacking it when one is given (the phase of a run directory `P<n>` or
 * `P<n>-<k>`), else the first heading lacking it. Null when no such heading is
 * there; `phase` is that heading's `P<n>`, `next` is true when an unbuilt phase
 * is left after the marking.
 */
export function markBuilt(text: string, number?: number): { text: string; phase: string; next: boolean } | null {
  const lines = text.split("\n");
  const { inside: fenced } = blocksOf(lines);
  const open = (i: number): boolean => !fenced[i] && unbuilt(lines[i].replace(/\r$/, ""));
  const at = lines.findIndex((line, i) => open(i) && (number === undefined || line.startsWith(`### P${number} - `)));
  if (at < 0) return null;
  const phase = /^### (P\d+)/.exec(lines[at])?.[1] ?? "";
  const cr = lines[at].endsWith("\r") ? "\r" : "";
  lines[at] = `${lines[at].replace(/\r$/, "").trimEnd()}${BUILT}${cr}`;
  const next = lines.some((_, i) => i !== at && open(i));
  return { text: lines.join("\n"), phase, next };
}

/** The phases file's text with the headings of phase `number` unbuilt again. */
export function unmarkBuilt(text: string, number: number): string {
  const lines = text.split("\n");
  for (const { phase, built, line } of headingsOf(text)) {
    if (!built || phase !== number) continue;
    const cr = lines[line].endsWith("\r") ? "\r" : "";
    lines[line] = `${lines[line].trimEnd().slice(0, -BUILT.length)}${cr}`;
  }
  return lines.join("\n");
}

/** The first `### P<n> - <title>` heading outside a code block of a phases file that lacks ` (built)`, as `P<n> - <title>`; empty with none. */
export function nextPhase(text: string): string {
  const lines = text.split("\n").map((line) => line.replace(/\r$/, ""));
  const { inside: fenced } = blocksOf(lines);
  const at = lines.findIndex((line, i) => !fenced[i] && unbuilt(line));
  return at < 0 ? "" : lines[at].slice("### ".length).trim();
}

/** The number of `### P<n> - <title>` headings outside a code block of a phases file, built or not; 0 with none. */
export function phaseCount(text: string): number {
  const lines = text.split("\n").map((line) => line.replace(/\r$/, ""));
  const { inside: fenced } = blocksOf(lines);
  return lines.filter((line, i) => !fenced[i] && PHASE_HEADING_RE.test(line)).length;
}

/** The line END prints before `/viber:intent` for an abandoned run, and for one an earlier version was closing unfinished. */
export const UNFINISHED_LINE = "The build did not finish. To go on from its outcome, run:";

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

// The files of the run directory every commit takes: those the script writes and another machine resumes from; intent.md (or spec.md) and the mockup of the change ride only in the start commit.
const RUN_FILES = ["work/plan.md", "outcome.md", "work/state.json", "work/tasks"];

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
