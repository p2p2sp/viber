/*
 * simple-state.ts - the run of the simple flow between two calls, kept in
 * state.json of its work directory, <phase directory>/work/, beside plan.md, and
 * committed with each coder step. The closing commit takes the removal of that
 * directory, that of an abandoned run too: from the closing one on the state lies in <dir>, <root>/.temp/viber/<session-id>/simple/.
 * A state that is lost is read back from those commits.
 */

import type { Outdated } from "../../../../scripts/lib/checks.ts";
import { findingCandidates, judgedTests, withCandidates, type Candidate, type FindingState } from "../../../../scripts/lib/log-candidates.ts";
import type { Finding } from "../../../../scripts/lib/review-findings.ts";
import type { Tidy } from "../../../../scripts/lib/spec-years.ts";
import type { Block } from "../../../../scripts/lib/build-call.ts";
import type { KnownLog } from "../../../full-implementor/scripts/lib/build-state.ts";
import type { Fs, Git, Runner } from "../../../full-implementor/scripts/lib/ports.ts";
import { findingTexts, reviewFindings } from "./simple-review.ts";
import type { Stage } from "./simple-stages.ts";

/** The step in flight; `writers` the place after the last coder step, saved there by an interruption or, with the memory and rules writers and the check-writer awaited, by an earlier version, `checks` the check-writer on the checks reported as outdated, `extensions` the host's agents of `build.extensions`, `memory` the writer of the findings log, `finalize` the finalizer of the outcome, `commit` the commit of the check-writer's and extensions' files, the findings log and the outcome, `end` once END was printed. */
type Step = (typeof STEPS)[number];
const STEPS = ["stage", "tests", "review", "fix", "writers", "checks", "extensions", "memory", "finalize", "commit", "end"] as const;

/** The check-writer, from its first dispatch on. */
interface ChecksStep {
  /** True once the check-writer was sent back after a red run: a second one undoes its changes. */
  red: boolean;
  /** Written by earlier versions only (the checks red before its work): no longer read or written, kept for a state saved then. */
  failing?: string[];
  /** Its return that came while a memory or rules writer of an earlier version was at work, judged after the last of them, a resume between included. Absent: none waits. */
  back?: { word: string; files: string };
  /** The files under .claude/checks/ its returns named. */
  files: string[];
  /** The entries of the session record when it was first sent: a later one can be its own. 0 after a resume, whose record begins anew. */
  record: number;
  /** Written by earlier versions only (the checks the writer changed with no ruling, put back): no longer read or written, kept for a state saved then. */
  reverted?: string[];
  /** The files of its proven work, none of `before`: the commit after the finalizer takes those that differ from HEAD. */
  accepted?: string[];
  /** The files put back after the second red run. */
  undone?: string[];
}

export interface State {
  step: Step;
  /** The index of the stage in flight; the stage count once every stage is done. */
  stage: number;
  /** The id awaited; a return of any other id changes nothing. Empty at `extensions` and at `writers`, which await `waiting`. */
  open: string;
  /** The sequence number of the last id issued. */
  seq: number;
  /** The returns of the coder step in flight that were no `DONE`, never `LOST`; at `commit`, those of the closing commit that made none. */
  tries: number;
  /** The agents whose last return was `LOST`, as their ids without the number: a second one in a row interrupts the run. Absent or empty: none, or a state saved by an earlier version. */
  justLost?: string[];
  /** The repo-relative paths that differed from HEAD at `start`: the user's own files. A resume drops those that no longer do; one from a stage commit alone takes what differs then. */
  before: string[];
  /** HEAD at `start`: the review reads the change from it, the change list too. */
  base: string;
  /** True once the final test run returned `DONE`. */
  tested: boolean;
  /** The numbers the review gave, `lost` when it gave none, null before it returned. `notNit` in place of `important`: a state saved by an earlier version. */
  review: { count: number; important: number; notNit?: undefined } | { count: number; notNit: number; important?: undefined } | "lost" | null;
  /** True once the fix of the findings returned `DONE`. */
  fixed: boolean;
  /** The ids of the extensions of the step in flight awaited, in any order; at `writers`, those of the writers an earlier version sent. */
  waiting: string[];
  /** The agents of `waiting` an interruption broke off, as their ids without the number: a resume sends these alone. Absent: none, or a state saved by an earlier version. */
  cut?: string[];
  /** The step a resumed run goes on at after the final test run it repeats, itself at `tests` meanwhile. Absent: no test run is repeated, or a state saved by an earlier version. */
  resume?: Step;
  /** The code the last final test run or fix that returned `DONE` left: HEAD then and a hash of each file that differed from it, empty for a deleted one. Absent: none did, the last test run did not finish, or a state saved by an earlier version, which tells no change. */
  testedOn?: { head: string; dirty: Record<string, string> };
  /** The index of the `build.extensions` step in flight, the step count once all ran. */
  ext: number;
  /** The paths the extensions reported with `WRITTEN`, none of `before`: the commit after the finalizer takes those that differ from HEAD. */
  written: string[];
  /**
   * The entries of the session record and the lines of changed.md once the last coder step was over: a later entry or line is
   * no coder's. Absent before and in a state saved by an earlier version. Moved on by an interruption and a resume, `updated`
   * then holding what came before.
   */
  mark?: { record: number; changed: number };
  /** The memory and rule files the record held since `mark` at an interruption, and the files a memory or rules writer of an earlier version named: in no commit of a repeated final test run. Absent: none. */
  updated?: string[];
  /** Written by earlier versions only: the memory and rule files a coder of the run left uncommitted when their writers step was entered, none of `before`. A resume still keeps them out of `before`. Absent: none. */
  kept?: string[];
  /** Written by earlier versions only (the paths of `kept` absent from disk then): no longer read or written, kept for a state saved then. */
  gone?: string[];
  /** Written by earlier versions only (the overrun dispatches of their memory and rules writers): no longer read or written, kept for a state saved then. */
  overruns?: { memory: number; rules: number };
  /** The change list of the run handed to the finalizer, `<status>\t<path>` lines, taken once the last coder step was over. */
  listed: string[];
  /** The check-writer's and extensions' lines under END. */
  notes: string[];
  /** The paths of the commit awaited: that of the step in flight, a coder's or `commit`. Absent while none is awaited. */
  commit?: string[];
  /** HEAD when the commit awaited was sent: a commit is made once HEAD moved off it. */
  head?: string;
  /** The full sha of the commit of each completed stage, by the index of the stage: HEAD when it returned, on a recovery the commit that carries it. Absent: none was made, or a state saved by an earlier version. */
  shas?: Record<string, string>;
  /** The commits' lines under END, one for each commit block sent. */
  committed: string[];
  /** Every path a commit block named. */
  handed: string[];
  /** The repo-relative phase directory of the run, `<change>/P<n>[-<k>]`, chosen on `start`: the outcome goes there. Absent in a state saved by an earlier version. */
  phaseDir?: string;
  /** The repo-relative phases file of the change, chosen on `start`; null for a change with none. Absent in a state saved by an earlier version. */
  phases?: string | null;
  /** The repo-relative intent.md of the run, in its phase directory: committed with the outcome. Absent with none. */
  understanding?: string;
  /** The repo-relative mockup of the change, `<change>/prototype.html`: committed with the first stage, a later change of it with the next commit. Absent with none. */
  mockup?: string;
  /** The repo-relative path of the outcome, set when it is written: before the first extension sent, else on entering `finalize`. */
  outcome?: string;
  /** True once the end left a phase unbuilt, one added for what the run left included, or with `failed`: END names the command that goes on from the outcome. */
  next?: boolean;
  /** With `next`: the line END prints before that command, saying why the run ends on it. */
  lead?: string;
  /** The line of END naming the phase whose start holds what the run left, a second one counting what it does not hold. Absent: nothing recorded, or a state saved by an earlier version. */
  recorded?: string;
  /** Why the run is interrupted, as lines of its `END`: nothing more is dispatched. Absent: the run goes on, or a state saved by an earlier version. */
  interrupted?: string[];
  /** True once an interrupted run asked for the commit of `untaken`: asked for once an interruption. Absent: not asked for. */
  settled?: true;
  /** The paths of the last commit of a coder step that still differed from HEAD on its return: the next commit takes them, or that of an interruption. Absent: no such commit returned, or a state saved by an earlier version. */
  untaken?: string[];
  /** The hash of each path of `untaken` on that return: one a repair of the final test run or the findings changed since is half-done work, handed to no commit of an interruption. Absent: as `untaken`. */
  untakenAs?: Record<string, string>;
  /** The files an interrupted coder of the step in flight left differing from HEAD, taken when the run is interrupted and on its resume: each coder of that step is told them, its commit takes them. Dropped once the step is closed. Absent: none, or a state saved by an earlier version. */
  half?: string[];
  /** The lines of changed.md, for a resume that finds nothing under .temp/. Absent in a state saved by an earlier version: `handed` stands in. */
  changed?: string[];
  /** The lines deviations.md held on each return of a coder, once each, for a resume as `changed`. Absent: none, or a state saved by an earlier version. */
  deviations?: string[];
  /** Set by earlier versions only, still read for a run they were closing: the lines of a stage, the final test run or the fix that did not finish, what did not, then its reason. They head END and the outcome's `## Unfinished`. */
  failed?: string[];
  /** The lines of a final test run that did not finish, what did not, then its reason: a `test` problem of the next phase. A fix that returns `DONE` drops them, it ran the tests again. */
  testsFailed?: string[];
  /** The lines of a fix of the findings that did not finish, as `testsFailed`. */
  fixFailed?: string[];
  /** The text of the review's file, which a resume writes into its own session. Absent: the review left none, or a state saved by an earlier version. */
  reviewText?: string;
  /** The outcome's `- code review | ...` lines, the findings indented under each. Absent: none, or a state saved by an earlier version. */
  reviewed?: string[];
  /** The `important` findings left unfixed, for the next phase. Absent: none, or a state saved by an earlier version. */
  unfixed?: string[];
  /** The lines of the steps the user stopped and the run went on from (`- tests | stopped by the user`): END names them and the outcome's `## Notes` holds them. Absent in a state saved by an earlier version. */
  stops?: string[];
  /** Written by v1.14 only (the test commands the root CLAUDE.md lacked): no longer read or written, kept for a state saved then. */
  missing?: string[];
  /** Written by v1.14 only (the integration tests that did not run): no longer read or written, kept for a state saved then. */
  notStarted?: string[];
  /** The failures judged not repaired, `<test> | <kind> | <reason>`, from every report, a test once. Absent in a state saved by an earlier version. */
  judged?: string[];
  /** The checks a coder reported as outdated, each once. Absent: none, or a state saved by an earlier version. */
  outdated?: Outdated[];
  /** The findings of the review other than `nit`, each once. Absent: none, or a state saved by an earlier version. */
  findings?: Finding[];
  /** What the build's log may take: every finding of the review with its state, the tests judged old or unstable, the causes, traps and contradicted instructions the coders and the plan report. Absent: none, or a state saved by an earlier version, whose own findings and judged tests `withHeld` then puts here. */
  candidates?: Candidate[];
  /** The findings log, from the dispatch of its writer on; `sentBack` once a return was judged, as the file then stands. Absent: the writer was not sent, or it ended before any return was judged, or a state saved by an earlier version. */
  log?: KnownLog;
  /** Absent: the check-writer was not sent, or a state saved by an earlier version. */
  checks?: ChecksStep;
  /** The changes the close moves to the directory of their year and the files it corrects for that, saved before the first move: the finalizer's return taken again after an interruption finishes them. Absent: nothing to move, the close not reached, or a state saved by an earlier version. */
  tidy?: Tidy;
  /** The lines under END. */
  end: string[];
  /** The repo-relative directory under .temp/viber/ keyed by the run, not the session: the copy the check-writer is judged against, which another session resumes with. Absent in a state saved by an earlier version: they lie in <dir>. */
  store?: string;
  /** The time of `start`, ISO 8601. */
  started?: string;
  /** The times of the stages, by their index: `started` when its first coder was sent, `ended` once the stage was closed, its second try and its commit included, both ISO 8601. Absent: a state saved by an earlier version. */
  times?: { started: string; ended?: string }[];
  /** The session id keying the record of written files (`${CLAUDE_SESSION_ID}`), that of the last start or resume. Absent in a state of an older version: no record. */
  record?: string;
}

export const freshState = (before: string[], base: string, started: string): State => ({
  started,
  step: "stage",
  stage: 0,
  open: "",
  seq: 0,
  tries: 0,
  before,
  base,
  tested: false,
  review: null,
  fixed: false,
  waiting: [],
  ext: 0,
  written: [],
  listed: [],
  notes: [],
  committed: [],
  handed: [],
  end: [],
});

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

const allFindings = (text: string): string[] => findingTexts(reviewFindings(text), "important", "pre_existing", "nit");

/** The findings the outcome's lines of the review list, in the state the result above them says. */
function notedFindings(reviewed: string[]): Candidate[] {
  const listed: Record<FindingState, string[]> = { open: [], fixed: [], refuted: [] };
  let state: FindingState = "open";
  for (const line of reviewed) {
    const result = /^- code review \| (.*):$/.exec(line)?.[1];
    if (result !== undefined) state = result.startsWith("fixed") ? "fixed" : result.includes("disputed") ? "refuted" : "open";
    else listed[state].push(line.replace(/^ {2}/, ""));
  }
  return (["open", "fixed", "refuted"] as const).flatMap((each) => findingCandidates("review", allFindings(listed[each].join("\n")), each));
}

/** The state with the candidates for the log one saved before `candidates` still holds: its findings, open unless its notes tell what became of them, and its judged tests. */
export function withHeld(state: State): State {
  if (state.candidates !== undefined) return state;
  const held = withCandidates([], [
    ...findingCandidates("review", allFindings(state.reviewText ?? "")),
    ...findingCandidates("review", findingsOf(state).map(({ text }) => text)),
    ...notedFindings(state.reviewed ?? []),
    ...judgedTests(state.judged ?? []),
  ]);
  return held.length === 0 ? state : { ...state, candidates: held };
}

/** The state a state.json holds; null for a text that is none, as one cut off or in a merge conflict. */
export function readState(text: string | null): State | null {
  try {
    const read: unknown = JSON.parse(text ?? "null");
    if (!isObject(read) || !STEPS.some((step) => step === read.step) || typeof read.base !== "string" || read.base === "" || typeof read.open !== "string") return null;
    const whole = [read.stage, read.seq, read.tries].every((count) => Number.isInteger(count) && Number(count) >= 0);
    const lists = [read.before, read.waiting, read.written, read.listed, read.notes, read.committed, read.handed, read.end];
    return whole && lists.every(Array.isArray) ? withHeld(read as unknown as State) : null;
  } catch {
    return null;
  }
}

/** A commit on the branch and the state of the run it carries. */
interface Carried {
  sha: string;
  state: State;
}

/** The index of the stage whose commit carries this state; null for any other commit: of a later step, of what an interruption settled, of the user's. */
const completes = ({ step, stage, commit, settled, failed }: State): number | null => (step === "stage" && commit !== undefined && settled !== true && failed === undefined ? stage : null);

/** The commits on the branch that carry a state of this run, the newest first: up to the end of an earlier run in the same directory, whose commit removed the plan too, and none of a run with another base. Null when git cannot read them. */
function carriedStates(root: string, work: string, git: Git): Carried[] | null {
  const file = `${work}/state.json`;
  const shas = git.history(root, file);
  if (shas === null) return null;
  const found: Carried[] = [];
  for (const sha of shas) {
    const state = readState(git.textAt(root, sha, file));
    if (state === null && git.textAt(root, sha, `${work}/plan.md`) === null) break;
    if (state !== null && (found.length === 0 || state.base === found[0].state.base)) found.push({ sha, state });
  }
  return found;
}

/**
 * The state of a run whose state file cannot be used: the newest one its commits on the branch carry, `none` when no commit
 * does, null when git cannot read them. The subjects of those commits are free text and tell nothing. The newest alone counts:
 * an older one may hold a stage a revert took back. A stage a rebase gave a new commit is recorded with that one.
 */
export function recoverState(root: string, work: string, git: Git): State | "none" | null {
  const commits = carriedStates(root, work, git);
  if (commits === null) return null;
  if (commits.length === 0) return "none";
  const [{ sha, state }] = commits;
  const shas = { ...state.shas };
  const last = completes(state);
  if (last !== null) shas[last] = sha;
  for (const [index, old] of Object.entries(shas)) {
    if (!git.onBranch(root, old)) shas[index] = commits.find((each) => completes(each.state) === Number(index))?.sha ?? old;
  }
  return { ...state, shas };
}

/** The commits the state records that are not on the branch, in words: the base, then those of the completed stages. */
export function goneCommits(root: string, git: Git, stages: Stage[], { base, shas = {} }: State): string[] {
  const gone = git.onBranch(root, base) ? [] : [`the commit ${base.slice(0, 7)} the run began at`];
  for (const [index, sha] of Object.entries(shas)) {
    const stage = stages[Number(index)];
    if (!git.onBranch(root, sha)) gone.push(`the commit ${sha.slice(0, 7)} of ${stage === undefined ? "a stage the plan lacks" : `T${stage.num} - ${stage.goal}`}`);
  }
  return gone;
}

/** The copy of the plan of a resumed run: its calls name the one in the work directory, which the closing commit removes. */
export const planCopyOf = (dir: string): string => `${dir}/plan.md`;

const pointerOf = (dir: string): string => `${dir}/work.md`;

/** Names the run's work directory, repo-relative, to every later call of the session and to the check hook. */
export const nameWork = (dir: string, work: string, fs: Pick<Fs, "writeText">): boolean => fs.writeText(pointerOf(dir), `${work}\n`);

/** The repo-relative work directory of the run whose files lie in `dir`; null for a run started by an earlier version. */
export const workOf = (dir: string, readText: Fs["readText"]): string | null => readText(pointerOf(dir))?.trim() || null;

/** The state file of the run whose files lie in `dir`: the one there, of a run being closed or of an earlier version, wins over that of the work directory. */
export function stateFileOf(root: string, dir: string, readText: Fs["readText"]): string {
  const own = `${dir}/state.json`;
  const work = workOf(dir, readText);
  return work === null || readText(own) !== null ? own : `${root}/${work}/state.json`;
}

/** True once every step is over and the closing commit is asked for or made: the work directory goes. An interrupted run never gets there. */
export const isClosing = (state: State): boolean => state.step === "commit" || state.step === "end";

/** The absolute directory of what must outlive the session's own: see `store`. */
export const storeOf = ({ root, dir, state }: Pick<Ctx, "root" | "dir" | "state">): string => (state.store === undefined ? dir : `${root}/${state.store}`);

/** The context one call works in. */
export interface Ctx {
  root: string;
  plan: string;
  /** The plan's text, read on this call. */
  text: string;
  stages: Stage[];
  /** <root>/.temp/viber/<session-id>/simple */
  dir: string;
  /** The run's work directory, repo-relative; null for a run an earlier version closed. */
  work: string | null;
  /** The review file under <root>/.temp/viber/<session-id>/code-review/. */
  review: string;
  state: State;
  fs: Fs;
  git: Git;
  runner: Runner;
  /** The files of the tree. */
  files: () => string[];
  now: () => Date;
  out: Block[];
}

export const findingsOf = (state: State): Finding[] => state.findings ?? [];
