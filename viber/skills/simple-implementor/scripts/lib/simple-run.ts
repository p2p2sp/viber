/*
 * simple-run.ts - one call of simple.ts: reads argv, routes the return to the
 * step that awaits it, sends the next step and prints the blocks. The contract
 * lives in the header of ../simple.ts.
 */

import { createHash } from "node:crypto";
import { isCheckPath } from "../../../../scripts/lib/check-judgement.ts";
import { CHECKS_DIR, isGuarded, keptSentences, outdatedNotes, outdatedSentences, restoreNotes, restoreSentences, restoreToHead, undoneSentence } from "../../../../scripts/lib/checks.ts";
import { withFindings } from "../../../../scripts/lib/review-findings.ts";
import { blocksOf, headingsOf, MOCKUP, mockupFileOf, phaseDirOf, phasesFileOf, type PhaseFs } from "../../../../scripts/lib/phase-dir.ts";
import { aside, givePrompts, printed, refuse, said, type Result } from "../../../../scripts/lib/build-call.ts";
import { interruptedLines } from "../../../../scripts/lib/run-interruption.ts";
import { stopsRun } from "../../../../scripts/lib/stop.ts";
import { isIssueLink } from "../../../../scripts/lib/issue-link.ts";
import { closeRecord, isAbsolutePath, isSafeId, openRecord, recordedPaths, recordFile, recordLength, relativeTo } from "../../../../scripts/lib/session-record.ts";
import { applyTidy, changeDir, planTidy, tidyLines, tidyPaths } from "../../../../scripts/lib/spec-years.ts";
import { withPhasesLine, withUnresolved, type Problem } from "../../../../scripts/lib/unresolved-phase.ts";
import type { Tree } from "../../../full-planner/scripts/lib/ports.ts";
import { finishClose, removeEmptied } from "../../../full-implementor/scripts/lib/build-close.ts";
import { configPath, extensionSteps, gatesLine, nextExtensions, rulesOn, specificationsOf } from "../../../full-implementor/scripts/lib/build-config.ts";
import { hintLines } from "../../../full-implementor/scripts/lib/build-hint.ts";
import { growthOf, memoryPaths, overLines, rulesPaths } from "../../../full-implementor/scripts/lib/build-growth.ts";
import { isMemoryFile } from "../../../memory/scripts/lib/memory-file.ts";
import { isStepRule, matchingRules } from "../../../full-implementor/scripts/lib/build-rules.ts";
import { MEMORY_WRITER, RULES_WRITER, withinLimit, type LimitedWriter } from "../../../full-implementor/scripts/lib/build-writers.ts";
import { markBuilt, nextPhase, phaseCount, phaseLeftLine, timeLines, under, unmarkBuilt, UNFINISHED_LINE, type OwnTree } from "../../../full-implementor/scripts/lib/build-state.ts";
import { readFiles } from "../../../full-implementor/scripts/lib/build-tasks.ts";
import type { Fs, Git, Runner } from "../../../full-implementor/scripts/lib/ports.ts";
import { changePaths, commitLine, covers, inTemp, isProjectDoc, leftLines, listable, pathsOf, repoPath, runDirty } from "./simple-commit.ts";
import { FIXED_AND_RAN, FIXED_IN_PART, FIX_RUN_GOAL, resultSentences, TESTS_COMMIT, TESTS_DONE, TESTS_FAILED, TEST_RUN_GOAL } from "../../../../scripts/lib/final-test-run.ts";
import { applyOutdated, applyReport, fixResults, outcomeLines, type Lists } from "./simple-report.ts";
import { listOf, REVIEW_STOP, TESTS_STOP } from "./simple-list.ts";
import { CHECKS_NOTE, CHECKS_STOP, checksBack, hasChecksCopy, keepChecksReturn, restoreChecksReturn, sendCheckWriter, settlesChecks, startChecks } from "./simple-checks.ts";
import { changeName, phasePlace } from "./simple-phases.ts";
import { findingProblems, findingTexts, REVIEW_FORMAT, REVIEW_KINDS, reviewFindings, reviewNotes } from "./simple-review.ts";
import { cutStage, parseStages, unclosedBlock, type Stage } from "./simple-stages.ts";
import { findingsOf, freshState, goneCommits, isClosing, nameWork, planCopyOf, readState, recoverState, stateFileOf, storeOf, workOf, type Ctx, type State } from "./simple-state.ts";

const CODER = "viber:simple-coder";
const TESTS_GOAL = `goal: ${TEST_RUN_GOAL}`;
const FIX_GOAL = `goal: ${FIX_RUN_GOAL}`;
// Returns of one coder step that may be no `DONE` in a row, a lost one not counted: the second try reads the first one's reason and settles it.
const MAX_TRIES = 2;

const USAGE = ["usage: simple.sh <plan> <session-id> start <record-id>", "       simple.sh <plan> <session-id> <id> <WORD> [<FILES>]", "       simple.sh <plan> <session-id> stop <names>", "       simple.sh <plan> <session-id> abandon"].join("\n");

interface Ports {
  fs: Fs;
  git: Git;
  runner: Runner;
  tree: Tree;
  /** The clock of the outcome's stamp; the system clock when left out. */
  now?: () => Date;
}

/** The level of the review: the first argument of code-review, else it reuses the level the user typed last. */
const REVIEW_LEVEL = "high";

const changedFile = (ctx: Ctx): string => `${ctx.dir}/changed.md`;
/** The paths that differed from HEAD at `start`, one a line: the `before:` of the final test run and the fix. */
const beforeFile = (ctx: Ctx): string => `${ctx.dir}/before.md`;
const deviationsFile = (ctx: Ctx): string => `${ctx.dir}/deviations.md`;
/** The mockup of the change when the plan names one, else null. */
const mockupOfRun = (ctx: Ctx): string | null => (ctx.state.mockup === undefined ? null : `${ctx.root}/${ctx.state.mockup}`);
const lines = (text: string | null): string[] => (text ?? "").split(/\r?\n/).filter((line) => line.trim() !== "");

const inWork = (ctx: Ctx, path: string): boolean => ctx.work !== null && path.startsWith(`${ctx.work}/`);

/** The files of the work directory a commit takes; none the commit skill cannot read in a list. */
const workFiles = (ctx: Ctx): string[] => (ctx.work === null ? [] : [`${ctx.work}/state.json`, `${ctx.work}/plan.md`].filter(listable));

/** What differs from HEAD, the work directory left out: a commit takes its files by workFiles alone. */
const treeDirty = (ctx: Ctx): string[] => runDirty(ctx.git.dirty(ctx.root, ["."])).filter((path) => !inWork(ctx, path));

/** The files of the work directory HEAD still holds once the run is closing: the closing commit did not take their removal. Never told by the disk, where a killed call leaves them. */
const removalsLeft = (ctx: Ctx): string[] => (isClosing(ctx.state) ? workFiles(ctx).filter((path) => ctx.git.sizeAtHead(ctx.root, path) !== null) : []);

/** The hash of a file of the tree; empty for one that is gone. */
function hashOf(ctx: Ctx, path: string): string {
  const text = ctx.fs.readText(`${ctx.root}/${path}`);
  return text === null ? "" : createHash("sha1").update(text).digest("hex");
}

const hashesOf = (ctx: Ctx, paths: string[]): Record<string, string> => Object.fromEntries(paths.map((path) => [path, hashOf(ctx, path)]));

/** True for a path whose change calls for the final test run again: none of the run's own files, nor one of the kinds the memory, the rules and the check-writer write. */
function isCode(ctx: Ctx, path: string): boolean {
  const { phases, mockup, tidy } = ctx.state;
  const dir = phaseDirOfRun(ctx);
  // The close may have created a phases file the plan does not name, and have moved changes when it was cut off.
  const own = [dir, phases ?? phasesFileOf(dir), ...(mockup === undefined ? [] : [mockup]), ...(tidy === undefined ? [] : tidyPaths(tidy))];
  return !inTemp(path) && !covers(own, path) && !isMemoryFile(path) && !isStepRule(path) && !isCheckPath(path);
}

const dirtyCode = (ctx: Ctx): string[] => treeDirty(ctx).filter((path) => isCode(ctx, path));

/** Whether the code differs from `testedOn`; false under a state without it. A file of then committed as it stood is no change. */
function codeChanged(ctx: Ctx): boolean {
  const { testedOn } = ctx.state;
  if (testedOn === undefined) return false;
  const committed = ctx.git.changes(ctx.root, testedOn.head);
  if (committed === null) return true;
  const since = [...lines(committed).flatMap((line) => line.split("\t").slice(1)), ...dirtyCode(ctx)];
  return since.some((path) => isCode(ctx, path) && !Object.hasOwn(testedOn.dirty, path)) || Object.entries(testedOn.dirty).some(([path, hash]) => hashOf(ctx, path) !== hash);
}

/** The files of the steps after the review, which wait for the closing commit: a final test run repeated on a resume neither commits them nor counts them as its own. */
const closingFiles = ({ updated, written, checks, outcome }: State): string[] => [...(updated ?? []), ...written, ...(checks?.files ?? []), ...(checks?.accepted ?? []), ...(outcome === undefined ? [] : [outcome])];

/** The report file of a coder's dispatch: its own, named by its id. */
const reportFile = (ctx: Ctx, id: string): string => `${ctx.dir}/report/${id}.md`;

/** The lists of the final test run and the fix, as the reports gathered them so far. */
const listsOf = (state: State): Lists => ({ judged: state.judged ?? [] });

/** True at a step a coder works on. */
const isCoderStep = ({ step }: State): boolean => step === "stage" || step === "tests" || step === "fix";

/** The blocked file of the step in flight: each dispatch of one step shares it, so the second coder reads the first one's reason. */
function blockedFile(ctx: Ctx): string {
  const { step, stage } = ctx.state;
  return `${ctx.dir}/blocked/${step === "stage" ? `stage${ctx.stages[stage].num}` : step}.md`;
}

/** Prints the block of the step in flight under a new id and awaits that id. */
function send(ctx: Ctx): void {
  const { state } = ctx;
  state.seq += 1;
  const stage = ctx.stages[state.stage];
  state.open = `${state.step === "stage" ? `stage${stage.num}` : state.step}.${state.seq}`;
  // A stage is timed from its first coder: a second try goes on with the same start.
  if (state.step === "stage") (state.times ??= [])[state.stage] ??= { started: ctx.now().toISOString() };
  if (state.step === "review") {
    const drawn = mockupOfRun(ctx);
    const own = ctx.work === null ? "" : `, without the files of the run itself under ${ctx.work}/`;
    const against = drawn === null ? "" : `, check the diff against the mockup ${drawn} (that file itself is not under review), its viber:notes comment first when it has one: every element without data-mock binds its structure, order, texts, states, interactions, layout, proportions and visual hierarchy, not its exact sizes and colours; a Keep: item of the notes binds as shown, a Free: item nothing; the plan wins over the notes, the notes over the markup`;
    ctx.out.push({
      kind: "skill",
      agent: "code-review",
      id: state.open,
      model: "",
      // The stages are committed by now: the review is told where the change starts.
      lines: [`${REVIEW_LEVEL} ${REVIEW_KINDS} review the diff that git diff ${state.base} prints (the commits of the run and the work tree${own}), write the result to one markdown file at ${ctx.review}, ${REVIEW_FORMAT}${against}, and return only the number of findings and the number of them that are important`],
    });
    return;
  }
  const common = [`changed: ${changedFile(ctx)}`, `blocked: ${blockedFile(ctx)}`, `deviations: ${deviationsFile(ctx)}`];
  // A stage's coder reads its cut of the plan alone, the later ones the whole plan.
  const cut = state.step === "stage" ? cutStage(ctx.text, state.stage) : null;
  const order = cut === null ? `plan: ${ctx.plan}` : `stage: ${ctx.dir}/stages/stage${stage.num}.md`;
  if (cut !== null) ctx.fs.writeText(`${ctx.dir}/stages/stage${stage.num}.md`, cut.text);
  // The coders of the fix and of the stages that draw it build against the mockup; the final test run does not.
  const drawn = mockupOfRun(ctx);
  const mockup = drawn === null || cut?.mockup === false ? [] : [`mockup: ${drawn}`];
  // The test run and the fix judge a failure old or parallel from the commit the run started from and the files that differed then.
  // Both also run the gates of the project, in place of the type check and the analysis the root CLAUDE.md names.
  const since = [`base: ${state.base}`, `before: ${beforeFile(ctx)}`, ...gatesLine(ctx.root, ctx.fs.readText(configPath(ctx.root)))];
  const body =
    state.step === "stage"
      ? [...common, ...mockup]
      : state.step === "tests"
        ? [...common, TESTS_GOAL, ...since]
        : [...common, ...mockup, `findings: ${ctx.review}`, FIX_GOAL, ...since];
  // Every coder reads what was ordered in the plan, and which checks an earlier one reported: a later one never repairs the ordered code to please them.
  const outdated = (state.outdated ?? []).map((each) => each.check);
  const known = outdated.length === 0 ? [] : [`outdated: ${outdated.join(", ")}`];
  const half = (state.half ?? []).length === 0 ? [] : [`half-done: ${state.half?.join(", ")}`];
  ctx.out.push({ agent: CODER, id: state.open, model: "", ...(isBugfix(ctx.text) ? { effort: "high" as const } : {}), lines: [order, ...body, ...known, ...half, `report: ${reportFile(ctx, state.open)}`] });
}

/** Adds the paths of a return's FILES to the changed file: repo-relative, once each, none under .temp/. */
function addChanged(ctx: Ctx, files: string): void {
  const known = lines(ctx.fs.readText(changedFile(ctx)));
  for (const path of pathsOf(ctx.root, files)) if (!known.includes(path)) known.push(path);
  writeChanged(ctx, known);
}

/** Writes the changed file; the state keeps its lines, for a resume where .temp/ holds nothing. */
function writeChanged(ctx: Ctx, paths: string[]): void {
  ctx.state.changed = paths;
  ctx.fs.writeText(changedFile(ctx), paths.map((path) => `${path}\n`).join(""));
}

/** The paths the session record holds; none for a state saved with no record id. */
const recordedOf = (ctx: Ctx): string[] => (ctx.state.record === undefined ? [] : recordedPaths(ctx.fs, ctx.root, ctx.state.record));

/** The run's paths an entry naming a directory covers: those a FILES: line named and those the hook recorded. */
const writtenOf = (ctx: Ctx): string[] => [...lines(ctx.fs.readText(changedFile(ctx))), ...recordedOf(ctx)];

/** The paths an agent of the run wrote: recorded by the hook, or named by a FILES: line (changed.md, the extensions' `WRITTEN`). */
const reportedOf = (ctx: Ctx): string[] => [...writtenOf(ctx), ...ctx.state.written];

/**
 * The paths an agent wrote since entering the writers step: recorded by the hook or named in changed.md after the mark, named
 * by a writer's `UPDATED` or an extension's `WRITTEN`. With no mark (a state of an earlier version), every path of `reportedOf`.
 */
function sinceWritersOf(ctx: Ctx): string[] {
  const { state } = ctx;
  if (state.mark === undefined) return reportedOf(ctx);
  const changed = lines(ctx.fs.readText(changedFile(ctx))).slice(state.mark.changed);
  const recorded = state.record === undefined ? [] : recordedPaths(ctx.fs, ctx.root, state.record, state.mark.record);
  return [...changed, ...recorded, ...(state.updated ?? []), ...state.written];
}

/** The plan's own paths among `dirty`: a `Files:` entry of a stage sent so far, or the `Test:` path, equal to the path; a directory or glob entry names none. */
function plannedOf(ctx: Ctx, dirty: string[]): string[] {
  const test = testOf(ctx.text);
  // The phases file `start` wrote, or the close marks, and the mockup it kept are the run's too: a resume elsewhere has only what the commits hold.
  const own = [ctx.state.phases, ctx.state.mockup].filter((path) => path != null);
  const entries = [...ctx.stages.slice(0, ctx.state.stage + 1).flatMap((stage) => stage.files), ...(test === null ? [] : [test]), ...own];
  return pathsOf(ctx.root, entries.join(",")).filter((path) => dirty.includes(path));
}

/**
 * The checks a coder may change: those that differed from HEAD at `start` and those the plan names by their full path,
 * in a `Files:` line or anywhere in its text (a stage has a `Files:` line only when its files were settled). A glob or a
 * directory names none. Markdown around the path and a line reference after it (`:12`, `:12-14`, `#L3`) are cut.
 */
function exemptChecks(ctx: Ctx): string[] {
  const words = ctx.text
    .replaceAll("\\", "/")
    .split(/[\s,;|()<>"'`*[\]]+/)
    .map((word) => word.replace(/^_+|[_.:!?]+$/g, "").replace(/(?:(?::\d+(?:-\d+)?)+|#L\d+(?:-L?\d+)?)$/, ""));
  return [...ctx.state.before, ...pathsOf(ctx.root, [...ctx.stages.flatMap((stage) => stage.files), ...words].join(","))];
}

/** The paths without the checks no coder may change. */
function withoutChecks(ctx: Ctx, paths: string[]): string[] {
  const exempt = exemptChecks(ctx);
  return paths.filter((path) => !isGuarded(path, exempt));
}

/** Restores the checks the session record holds or `files` names to HEAD, each noted once, and returns the coder's `FILES:` value without them. */
function restoreCoderChecks(ctx: Ctx, files: string): string {
  const { notes } = ctx.state;
  notes.push(...restoreNotes(restoreToHead(ctx.git, ctx.root, exemptChecks(ctx), [...recordedOf(ctx), ...pathsOf(ctx.root, files)])).filter((note) => !notes.includes(note)));
  return withoutChecks(ctx, pathsOf(ctx.root, files)).join(",");
}

/** The END lines of a run that closed, before those of the commits: what ran and what it gave. */
function summary(ctx: Ctx): string[] {
  const { state } = ctx;
  const out = [`Stages done: ${state.stage} of ${ctx.stages.length}.`];
  const broken = lines(ctx.fs.readText(deviationsFile(ctx)));
  if (broken.length > 0) out.push("Settled by the build, off the plan:", ...broken.map((line) => `  ${line.trim()}`));
  if (state.tested) out.push(TESTS_DONE);
  out.push(...(state.testsFailed ?? []));
  out.push(...resultSentences(listsOf(state)));
  out.push(...restoreSentences(state.notes, ctx.git.dirty(ctx.root, [CHECKS_DIR])));
  if ((state.stops ?? []).includes(CHECKS_STOP)) out.push(CHECKS_STOP);
  if (state.checks?.undone !== undefined) out.push(undoneSentence(state.checks.undone));
  out.push(...keptSentences(state.outdated ?? []), ...outdatedSentences(state.outdated ?? []));
  if (state.review === "lost") out.push(`The review gave no numbers, so no finding was fixed. Review file: ${ctx.review}`);
  else if (state.review !== null) {
    const { count, important, notNit } = state.review;
    out.push(`Review findings: ${count}, ${important === undefined ? `not nit: ${notNit}` : `important: ${important}`}. Review file: ${ctx.review}`);
    if (state.fixed) out.push((state.reviewed ?? []).some((line) => LEFT_RESULTS.some((result) => line === reviewLine(result))) ? FIXED_IN_PART : FIXED_AND_RAN);
    else if ((important ?? notNit) === 0 && importantOf(ctx).length === 0) out.push("No finding needed a fix.");
    else out.push("The findings were not fixed.");
  }
  out.push(...(state.fixFailed ?? []));
  out.push(...state.notes.filter((note) => !note.startsWith(CHECKS_NOTE)));
  return out;
}

/** The value of the plan's `Issue:` line, as factOf reads it, `#n` for a bare number; null with none. */
function issueOf(text: string): string | null {
  const issue = factOf(text, "Issue");
  return issue !== null && /^\d+$/.test(issue) ? `#${issue}` : issue;
}

/** The plan's `Issue:` value when the whole of it is one issue reference (`#<n>` or a link to a GitHub issue), else null: several issues and free text are no issue for the hint. */
function hintIssueOf(text: string): string | null {
  const issue = issueOf(text);
  return issue !== null && (/^#\d+$/.test(issue) || isIssueLink(issue)) ? issue : null;
}

/** The value of the plan's `<key>:` line among its facts (above the first `## ` heading, outside a code block), the line optionally bulleted (`- `, `* `), one surrounding pair of backticks, quotes or angle brackets taken off, `\` turned to `/`; null with none. */
function factOf(text: string, key: string): string | null {
  const lines = text.split(/\r?\n/);
  const { inside } = blocksOf(lines);
  for (const [index, line] of lines.entries()) {
    if (inside[index]) continue;
    if (line.startsWith("## ")) break;
    const fact = new RegExp(`^\\s*(?:[-*]\\s+)?${key}:\\s*(\\S.*?)\\s*$`).exec(line);
    if (fact === null) continue;
    const bare = /^(?:`(.+)`|"(.+)"|'(.+)'|<(.+)>)$/.exec(fact[1]);
    const value = bare === null ? fact[1] : (bare[1] ?? bare[2] ?? bare[3] ?? bare[4]).trim();
    return value.replaceAll("\\", "/");
  }
  return null;
}

/** The plan's `Mockup:` line, as factOf reads it. */
export const mockupOf = (text: string): string | null => factOf(text, "Mockup");

/** True for the plan of a bug fix: it holds a `Root cause:` line. */
const isBugfix = (text: string): boolean => factOf(text, "Root cause") !== null;

/** The plan's `Phases:` line (the phases file of a later phase or a run of gaps), as factOf reads it. */
const phasesLineOf = (text: string): string | null => factOf(text, "Phases");

/** The plan's `Understanding:` line (the intent.md the interview wrote), as factOf reads it. */
const understandingOf = (text: string): string | null => factOf(text, "Understanding");

/** The plan's `Gaps of:` line (the title of the outcome a run of gaps started from), as factOf reads it. */
const gapsOf = (text: string): string | null => factOf(text, "Gaps of");

/** The repo-relative path of the plan's `Test:` line (the fixer's failing test), a leading `./` cut; null with none. */
const testOf = (text: string): string | null => factOf(text, "Test")?.replace(/^\.\//, "") ?? null;

/** The paths a mockup is looked for at, in order: the path itself (a relative one against the root), then, for a Git Bash drive path `/x/...`, its drive form `X:/...`. */
export function mockupPaths(mockup: string, root: string): string[] {
  if (!isAbsolutePath(mockup)) return [`${root}/${mockup}`];
  const drive = /^\/([A-Za-z])\/(.*)$/.exec(mockup);
  return drive === null ? [mockup] : [mockup, `${drive[1].toUpperCase()}:/${drive[2]}`];
}

/** The outcome before the finalizer's summary: the title, the `Issue:` line, the `Phases:` line naming `phases` (repo-relative) when the change has a phases file, the stages with their state (`states`, by their index), `## Unfinished` with the lines of a stage that did not finish, `## Notes`. */
function renderOutcome(name: string, text: string, stages: Stage[], states: string[], failed: string[] = [], notes: string[] = [], phases: string | null = null): string {
  const issue = issueOf(text);
  const head = [...(issue === null ? [] : [`Issue: ${issue}`]), ...(phases === null ? [] : [`Phases: ${phases}`])];
  const out = [`# Outcome: ${name}`, ...(head.length === 0 ? [] : ["", ...head]), "", "## Stages", ""];
  for (const [index, stage] of stages.entries()) out.push(`- T${stage.num} - ${stage.goal}: ${states[index]}`);
  if (failed.length > 0) out.push("", "## Unfinished", "", ...failed);
  if (notes.length > 0) out.push("", "## Notes", "", ...notes);
  return `${out.join("\n")}\n`;
}

/** The name of the directory under docs/ holding the changes. */
const specsOf = (ctx: Ctx): string => specificationsOf(ctx.fs.readText(configPath(ctx.root)));

/** The run's phase directory, repo-relative, chosen on `start`; for a state saved without it, `P1` of a change named now. */
const phaseDirOfRun = (ctx: Ctx): string =>
  ctx.state.phaseDir ?? `${changeDir(specsOf(ctx), changeName(ctx.stages[0].goal, ctx.now()))}/P1`;

/** Writes the outcome unless it is written: before the first extension sent, which reads it, else on entering the finalize step. */
function writeOutcome(ctx: Ctx): void {
  if (ctx.state.outcome === undefined) renewOutcome(ctx);
}

/** A stage's state in words. */
const stageState = ({ stage, times }: State, index: number): string => (index < stage ? "done" : times?.[index] === undefined ? "todo" : "not completed");

/** Writes the outcome into the run's phase directory as the state has it now, `first` heading its notes. */
function renewOutcome(ctx: Ctx, first: string[] = []): void {
  const { state } = ctx;
  const dir = phaseDirOfRun(ctx);
  state.outcome = `${dir}/outcome.md`;
  // Named as commit subjects name a phase of a change: `<change>/<P dir>`.
  const name = dir.split("/").slice(-2).join("/");
  // A final test run or a fix that did not finish: what did not, its reason indented below.
  const unfinished = [state.testsFailed ?? [], state.fixFailed ?? []].flatMap(([what, ...reason]) => (what === undefined ? [] : [`- tests | ${what}`, ...reason.flatMap((line) => under(line))]));
  const notes = [...first, ...(state.stops ?? []), ...unfinished, ...outcomeLines(listsOf(state)), ...(state.reviewed ?? []), ...state.notes.filter((note) => note.startsWith(CHECKS_NOTE)), ...outdatedNotes(state.outdated ?? [])];
  ctx.fs.writeText(`${ctx.root}/${state.outcome}`, renderOutcome(name, ctx.text, ctx.stages, ctx.stages.map((_, index) => stageState(state, index)), state.failed, notes, state.phases ?? null));
}

/** The run's own files of the close that exist: the outcome, the understanding and the mockup of the change when they differ from HEAD, then the phases file when it differs from HEAD and is none of `before`. */
function outcomeFiles(ctx: Ctx, dirty: string[]): string[] {
  const { outcome, phases, before, understanding, mockup } = ctx.state;
  if (outcome === undefined) return [];
  const shared = phases !== undefined && phases !== null && dirty.includes(phases) && !before.includes(phases) ? [phases] : [];
  const own = [understanding, mockup].filter((path) => path !== undefined).filter((path) => dirty.includes(path));
  return [...[outcome].filter((path) => ctx.fs.exists(`${ctx.root}/${path}`)), ...own, ...shared];
}

/**
 * The place after the check-writer: the host's agents of `build.extensions`, one step at a time, the agents of one step
 * together. An entry that is no agent name or has no file under .claude/agents/ is noted and not run. No step left: the finalizer.
 */
function extensions(ctx: Ctx): void {
  const { state } = ctx;
  state.step = "extensions";
  state.open = "";
  const next = nextExtensions(ctx.fs.readText(configPath(ctx.root)), state.ext, (name) => ctx.fs.exists(`${ctx.root}/.claude/agents/${name}.md`));
  state.ext = next.ext;
  state.notes.push(...next.notes);
  if (next.names.length === 0) return finalize(ctx);
  sendExtensions(ctx, next.names);
}

/** Sends the extensions `names` of the step in flight, their change list written before. */
function sendExtensions(ctx: Ctx, names: string[]): void {
  const { state } = ctx;
  writeOutcome(ctx);
  // Made anew for each step: what the writers and the steps before it wrote is listed, the outcome, the mockup and the phases file, the run's own files, are not.
  const own = [state.outcome, ...(state.mockup === undefined ? [] : [state.mockup]), ...(state.phases == null ? [] : [state.phases])];
  const listed = changeList(ctx).filter((line) => !own.some((path) => line.endsWith(`\t${path}`)));
  ctx.fs.writeText(`${ctx.dir}/ext-changes.md`, listed.map((line) => `${line}\n`).join(""));
  for (const name of names) sendExtension(ctx, name);
}

function sendExtension(ctx: Ctx, name: string): void {
  const { state } = ctx;
  state.seq += 1;
  const id = `ext.${name}.${state.seq}`;
  state.waiting.push(id);
  ctx.out.push({
    agent: name,
    id,
    model: "",
    lines: [`spec: ${ctx.plan}`, `plan: ${ctx.plan}`, `outcome: ${ctx.root}/${state.outcome}`, `notes: ${deviationsFile(ctx)}`, `changes: ${ctx.dir}/ext-changes.md`, `out: ${ctx.dir}/ext/${name}`],
  });
}

/** Adds a line to the `## Notes` section of an outcome's text: the section is made at the end when it has none. A heading inside a code block is none. */
function addNote(text: string, note: string): string {
  const lines = text.split("\n");
  const { inside } = blocksOf(lines);
  const heading = lines.findIndex((line, i) => !inside[i] && /^## Notes\s*$/.test(line));
  if (heading >= 0) {
    let stop = lines.findIndex((line, i) => i > heading && !inside[i] && line.startsWith("## "));
    if (stop < 0) stop = lines.length;
    while (stop > heading + 1 && lines[stop - 1].trim() === "") stop--;
    lines.splice(stop, 0, note);
    return lines.join("\n");
  }
  return `${text.replace(/\n*$/, "")}\n\n## Notes\n\n${note}\n`;
}

/** An extension's return: with `WRITTEN` its reported files, none of `before`, wait for the commit after the finalizer; `STOPPED` (the user stopped it) removes its out: directory and nothing else, notes it in END and in the outcome already written, and takes none of its reported files into the commit; any other word but `NONE` is noted. Once none of the step is awaited, the next step. */
function extensionEvent(ctx: Ctx, id: string, word: string, value: string): void {
  const { state } = ctx;
  state.waiting = state.waiting.filter((each) => each !== id);
  const name = id.slice("ext.".length, id.lastIndexOf("."));
  if (word === "STOPPED") {
    const stop = `- extension ${name} | stopped by the user`;
    state.notes.push(stop);
    state.stops = [...(state.stops ?? []), stop];
    ctx.fs.remove(`${ctx.dir}/ext/${name}`);
    const outcome = `${ctx.root}/${state.outcome}`;
    const written = state.outcome === undefined ? null : ctx.fs.readText(outcome);
    if (written !== null) ctx.fs.writeText(outcome, addNote(written, stop));
  } else if (word === "WRITTEN") {
    const files = readFiles(treeOf(ctx), value);
    const own = files.paths.filter((path) => !state.before.includes(path));
    const user = files.paths.filter((path) => state.before.includes(path));
    state.written.push(...own.filter((path) => !state.written.includes(path)));
    if (own.length > 0) state.notes.push(`- extension ${name} | written | ${own.join(", ")}`);
    if (user.length > 0) state.notes.push(`- extension ${name} | not committed, the user's file before the run | ${user.join(", ")}`);
    if (files.bad.length > 0) state.notes.push(`- extension ${name} | left in the tree, outside what this step may write | ${files.bad.join(", ")}`);
  } else if (word !== "NONE") state.notes.push(`- extension ${name} | returned ${word}`);
  if (state.waiting.length > 0) return;
  state.ext += 1;
  extensions(ctx);
}

/** The place after the extensions, or, in a state of an earlier version, after a stage that did not finish: the outcome is written, unless an extension had it written, and the finalizer sent to sum it up. */
function finalize(ctx: Ctx): void {
  const { state } = ctx;
  // No writer ran on a run that did not finish: the change list is made here.
  if (state.failed !== undefined) state.listed = changeList(ctx);
  state.step = "finalize";
  writeOutcome(ctx);
  ctx.fs.writeText(`${ctx.dir}/outcome-changes.md`, state.listed.map((line) => `${line}\n`).join(""));
  state.seq += 1;
  state.open = `finalize.${state.seq}`;
  ctx.out.push({
    agent: "viber:finalizer",
    id: state.open,
    model: "",
    lines: [`plan: ${ctx.plan}`, `outcome: ${ctx.root}/${state.outcome}`, `changes: ${ctx.dir}/outcome-changes.md`, `deviations: ${deviationsFile(ctx)}`],
  });
}

/** What the run leaves unresolved: the findings left unfixed, a final test run and a fix that did not finish, each step the user stopped but the fix, whose findings are named. */
function unresolved(state: State): Problem[] {
  const failed = [state.testsFailed, state.fixFailed].flatMap((lines): Problem[] => (lines === undefined ? [] : [{ kind: "test", detail: lines.join(" ") }]));
  const stopped = (state.stops ?? []).filter((stop) => stop !== FIX_STOP).flatMap((stop): Problem[] => {
    const step = /^- (.+) \| stopped by the user$/.exec(stop)?.[1];
    return step === undefined ? [] : [{ kind: "stopped", detail: step }];
  });
  return [...findingProblems(state.unfixed ?? []), ...failed, ...stopped];
}

/**
 * The finalizer's return, whatever it says. A run with every stage done has its phase (the `P<n>` of its phase directory)
 * marked built in the phases file, one with a stage that did not finish leaves it; then what the run leaves unresolved is
 * recorded there (unresolved-phase.ts), a file created where there is none, the outcome then naming it. A phase left or a
 * stage that did not finish sets the `/viber:intent` line. Then the commit of the writers' and extensions' files, the
 * outcome and the phases file. Twice in a row it writes nothing more.
 */
function finalizeEvent(ctx: Ctx): void {
  const { state } = ctx;
  const dir = phaseDirOfRun(ctx);
  const from = dir.split("/").pop() ?? "";
  const number = phaseDirOf(from)?.phase;
  const finished = state.failed === undefined;
  const phases = state.phases ?? phasesFileOf(dir);
  const old = ctx.fs.readText(`${ctx.root}/${phases}`);
  const outcome = state.outcome === undefined ? null : ctx.fs.readText(`${ctx.root}/${state.outcome}`);
  const marked = old === null || !finished ? old : (markBuilt(old, number)?.text ?? old);
  const text = withUnresolved(marked, unresolved(state), { from, outcome: outcome ?? "", finished }) ?? marked;
  if (text !== null) {
    // From here on a file the end creates is the run's own, taken by its commit.
    state.phases = phases;
    if (text !== old) ctx.fs.writeText(`${ctx.root}/${phases}`, text);
    const named = outcome === null ? null : withPhasesLine(outcome, phases);
    if (named !== null && named !== outcome) ctx.fs.writeText(`${ctx.root}/${state.outcome}`, named);
  }
  const next = text === null ? "" : nextPhase(text);
  const built = headingsOf(text ?? "").some((heading) => heading.built && heading.phase === number);
  state.next = !finished || next !== "";
  if (!finished) state.lead = UNFINISHED_LINE;
  else if (next !== "") state.lead = phaseLeftLine(built ? `P${number}` : "", next, phaseCount(text ?? ""));
  commitWriters(ctx);
}

/** The lines under END, `dirty` what differs from HEAD then: `before` those of a stage that did not finish, then what ran, `after` what is left uncommitted, the table of the stages' times closed by the build time, last the line of the next intent run or the pull request hint of a run closed in full. The commits stand between. */
function endLines(ctx: Ctx, dirty: string[]): { before: string[]; after: string[] } {
  const { state } = ctx;
  const left = leftLines(dirty, state.before, writtenOf(ctx), [...state.handed, ...plannedOf(ctx, dirty)]);
  // A phase left, or a stage that did not finish: the line saying why, then the command that goes on from the outcome, last.
  // A state saved without `lead` (by a version before it): the line follows `failed`, never the unfinished one for a run closed in full.
  const lead = state.lead ?? (state.failed !== undefined ? UNFINISHED_LINE : phaseLeftLine("", "", 0));
  const next = state.next === true ? [lead, `/viber:intent ${state.outcome}`] : [];
  // A run closed in full with no phase left: the hint of the branch, after every other line (a file left uncommitted holds nothing back).
  const issue = hintIssueOf(ctx.text);
  const hint = state.failed === undefined && state.next !== true ? hintLines(ctx.fs.readText(configPath(ctx.root)), ctx.git.branch(ctx.root), issue === null ? [] : [issue]) : [];
  const times = timeLines("Stage", state.started, ctx.now(), ctx.stages.map((stage, index) => ({ name: `${stage.num}. ${stage.goal}`, ...state.times?.[index] })));
  return { before: [...(state.failed ?? []), ...summary(ctx), ...tidyLines(state.tidy)], after: [...left, ...times, ...next, ...hint] };
}

/** Ends the run: its lines under END and nothing left under .temp/ for another session. */
function finish(ctx: Ctx): void {
  const { state } = ctx;
  const made = state.committed.length === 0 ? ["Nothing to commit."] : state.committed;
  const { before, after } = endLines(ctx, [...treeDirty(ctx), ...removalsLeft(ctx)]);
  if (state.store !== undefined) ctx.fs.remove(storeOf(ctx));
  if (ctx.work !== null) ctx.fs.remove(owedPath(ctx.root, ctx.work));
  // Every END closes the record: the hook then records nothing more for the session.
  if (state.record !== undefined) closeRecord(ctx.fs, ctx.root, state.record);
  state.end = [...before, ...made, ...after];
  state.step = "end";
  state.open = "";
}

/** A limited writer as this flow runs it. */
interface Writer extends LimitedWriter {
  /** The paths it may write that differ from HEAD, none of `before`. */
  paths: (tree: OwnTree) => string[];
  brief: (ctx: Ctx) => string[];
}

const MEMORY: Writer = {
  ...MEMORY_WRITER,
  paths: memoryPaths,
  brief: (ctx) => [`spec: ${ctx.plan}`, `changes: ${ctx.dir}/memory-changes.md`, `deviations: ${deviationsFile(ctx)}`, `suggest: ${ctx.dir}/suggest.md`, ...overLines(treeOf(ctx), ctx.state.listed.flatMap((line) => line.split("\t").slice(1)))],
};

const RULES: Writer = {
  ...RULES_WRITER,
  paths: rulesPaths,
  brief: (ctx) => [`spec: ${ctx.plan}`, `changes: ${ctx.dir}/rules-changes.md`, `rules notes: ${ctx.dir}/rules.md`],
};

/** The run as the reused build modules read it, `state.before` among it, so ownDirty leaves the user's files out of every measure, `W` list and restore. */
const treeOf = (ctx: Ctx): OwnTree => ({ root: ctx.root, fs: ctx.fs, git: ctx.git, state: { before: ctx.state.before } });

const snapshotOf = (ctx: Ctx, path: string): string => `${storeOf(ctx)}/kept/${path}`;
const goneAtEntry = (ctx: Ctx, path: string): boolean => (ctx.state.gone ?? []).includes(path);

/** A `kept` path's text on entering the writers step, null when it was absent. */
const entryText = (ctx: Ctx, path: string): string | null => (goneAtEntry(ctx, path) ? null : ctx.fs.readText(snapshotOf(ctx, path)));

/** True when a writer changed the path: a `kept` one against its entry snapshot, any other against HEAD. */
const touched = (ctx: Ctx, path: string): boolean => !ctx.state.kept.includes(path) || ctx.fs.readText(`${ctx.root}/${path}`) !== entryText(ctx, path);

/**
 * The writer's files that changed since entering the writers step, none of `before`, and that an agent wrote since then:
 * the hook recorded it or a FILES: line named it (a writer's `UPDATED`, an extension's `WRITTEN`). A file the user edits
 * in parallel and no agent writes after that entry is never measured, listed as `W`, restored or committed, even when a
 * coder of the run wrote it earlier.
 */
function writtenBy(ctx: Ctx, writer: Writer): string[] {
  const dirty = writer.paths(treeOf(ctx)).map((path) => path.replaceAll("\\", "/"));
  const run = sinceWritersOf(ctx);
  return [...new Set([...dirty, ...ctx.state.kept.filter(writer.owns)])].filter((path) => !ctx.state.before.includes(path) && covers(run, path) && touched(ctx, path));
}

/** The net growth of the paths since entering the writers step: against HEAD, less what each `kept` one had grown from HEAD by then. */
function growthSinceEntry(ctx: Ctx, paths: string[]): number {
  let atEntry = 0;
  for (const path of paths.filter((each) => ctx.state.kept.includes(each))) {
    atEntry += Buffer.byteLength(entryText(ctx, path) ?? "", "utf8") - (ctx.git.sizeAtHead(ctx.root, path) ?? 0);
  }
  return growthOf(treeOf(ctx), paths) - atEntry;
}

/** Sends a writer; `over`, the bytes of a first overrun, makes it the retry, `written` its earlier writes, listed as `W`. Its own list file, so a retry never rewrites the other's input. */
function sendWriter(ctx: Ctx, writer: Writer, over = 0, written: string[] = []): void {
  const { state } = ctx;
  ctx.fs.writeText(`${ctx.dir}/${writer.name}-changes.md`, [...state.listed, ...written.map((path) => `W\t${path}`)].map((line) => `${line}\n`).join(""));
  ctx.fs.remove(`${ctx.dir}/${writer.notes}`);
  state.seq += 1;
  const id = `${writer.name}.${state.seq}`;
  state.waiting.push(id);
  ctx.out.push({ agent: writer.agent, id, model: "", lines: [...writer.brief(ctx), ...(over > 0 ? [`take off: ${over} bytes`] : [])] });
}

/** Sends a lost writer again, what it and an earlier try wrote listed as `W`; one lost on its retry is told anew what to take off. */
function resendWriter(ctx: Ctx, writer: Writer): void {
  const written = writtenBy(ctx, writer);
  const over = ctx.state.overruns[writer.name] > 0 ? Math.max(0, growthSinceEntry(ctx, written) - writer.limit) : 0;
  sendWriter(ctx, writer, over, written);
}

/**
 * The change list of the run, `<status>\t<path>` lines: what its commits hold, then the run's paths that still differ
 * from HEAD: none of `before` and recorded by the hook, named by a FILES: line, named by the plan or handed to a commit;
 * of `before`, only those the hook recorded or a FILES: line named. No other dirty path, and none of the work directory.
 */
function changeList(ctx: Ctx): string[] {
  const { state } = ctx;
  const status = (path: string): string => (!ctx.fs.exists(`${ctx.root}/${path}`) ? "D" : ctx.git.sizeAtHead(ctx.root, path) === null ? "A" : "M");
  const committed = lines(ctx.git.changes(ctx.root, state.base)).filter((line) => !line.split("\t").slice(1).every((path) => inWork(ctx, path)));
  const held = committed.flatMap((line) => line.split("\t").slice(1));
  const dirty = treeDirty(ctx).filter((path) => !held.includes(path));
  const reported = reportedOf(ctx);
  const own = [...state.handed, ...plannedOf(ctx, dirty)];
  const run = dirty.filter((path) => covers(reported, path) || (!state.before.includes(path) && covers(own, path)));
  return [...committed, ...run.map((path) => `${status(path)}\t${path}`)];
}

/** The entries of the session record and the lines of changed.md so far. */
const markNow = (ctx: Ctx): { record: number; changed: number } => ({
  record: ctx.state.record === undefined ? 0 : recordLength(ctx.fs, ctx.root, ctx.state.record),
  changed: lines(ctx.fs.readText(changedFile(ctx))).length,
});

/**
 * The place between the last code-changing step and the end: sends the memory writer when the change list is not
 * empty and the rules writer when `build.rules` is not `false` and a changed path matches a rule; without a rules writer
 * the check-writer beside them.
 */
function writers(ctx: Ctx): void {
  const { state } = ctx;
  state.step = "writers";
  state.open = "";
  // What a coder of this run changed and no commit took is still dirty: snapshotted, so each writer is measured and restored from here.
  const tree = treeOf(ctx);
  state.kept = [...new Set([...memoryPaths(tree), ...rulesPaths(tree)].map((path) => path.replaceAll("\\", "/")))];
  state.gone = [];
  for (const path of state.kept) {
    const text = ctx.fs.readText(`${ctx.root}/${path}`);
    if (text === null) state.gone.push(path);
    else ctx.fs.writeText(snapshotOf(ctx, path), text);
  }
  state.listed = changeList(ctx);
  state.mark = markNow(ctx);
  if (state.listed.length > 0) sendWriter(ctx, MEMORY);
  if (rulesOn(ctx.fs.readText(configPath(ctx.root))) && matchingRules(ctx, state.listed.join("\n")).length > 0) sendWriter(ctx, RULES);
  if (!isAwaited(ctx, "rules.")) startChecks(ctx, () => changeList(ctx));
  writersOver(ctx);
}

/** Goes on with the writers a resume found broken off, `names`; what the others returned stands, a return of the check-writer still to be judged only with the copy of the checks. */
function resumeWriters(ctx: Ctx, names: string[]): void {
  const { state, fs } = ctx;
  const dirty = treeDirty(ctx);
  // On another computer no snapshot is left: what the tree holds there is the state before the writers.
  state.kept = state.kept.filter((path) => {
    if (goneAtEntry(ctx, path) || fs.exists(snapshotOf(ctx, path))) return true;
    const text = dirty.includes(path) ? fs.readText(`${ctx.root}/${path}`) : null;
    return text !== null && fs.writeText(snapshotOf(ctx, path), text);
  });
  for (const writer of [MEMORY, RULES]) if (names.includes(writer.name)) resendWriter(ctx, writer);
  const unjudged = state.checks?.back !== undefined && !hasChecksCopy(ctx);
  if (unjudged) delete state.checks?.back;
  if (unjudged || names.includes("checks")) startChecks(ctx, () => changeList(ctx));
  writersOver(ctx);
}

const isAwaited = (ctx: Ctx, prefix: string): boolean => ctx.state.waiting.some((id) => id.startsWith(prefix));

/** The step `checks` once no writer but the check-writer is awaited: the runner, which judges its work, must see no other writer at work. */
function writersOver(ctx: Ctx): void {
  if (ctx.state.waiting.every((id) => id.startsWith("checks."))) checks(ctx);
}

/** The return of a writer of the step, the check-writer's kept until the others are done. The last return of the rules writer, which shares .claude/rules/viber/ with it, starts the check-writer. */
function writersEvent(ctx: Ctx, id: string, word: string, value: string): void {
  const { state } = ctx;
  state.waiting = state.waiting.filter((each) => each !== id);
  if (id.startsWith("checks.")) {
    (state.checks ??= { red: false, files: [], record: 0 }).back = { word, files: value };
    keepChecksReturn(ctx);
  } else {
    writerEvent(ctx, id, word, value);
    if (id.startsWith("rules.") && !isAwaited(ctx, "rules.")) startChecks(ctx, () => changeList(ctx));
  }
  writersOver(ctx);
}

/** Puts the writer's files back: a `kept` one to its entry snapshot (removed when `gone`), any other to HEAD; a failure is noted. */
function restoreWriter(ctx: Ctx, writer: Writer, paths: string[]): void {
  const { state } = ctx;
  const kept = paths.filter((path) => state.kept.includes(path));
  const head = paths.filter((path) => !state.kept.includes(path));
  if (head.length > 0 && !ctx.git.restore(ctx.root, head)) state.notes.push(`- ${writer.name} | restore to HEAD failed, the ${writer.what} are left in the tree`);
  let failed = false;
  for (const path of kept) {
    const text = entryText(ctx, path);
    if (goneAtEntry(ctx, path)) ctx.fs.remove(`${ctx.root}/${path}`);
    else if (text === null || !ctx.fs.writeText(`${ctx.root}/${path}`, text)) failed = true;
  }
  if (failed) state.notes.push(`- ${writer.name} | restore to the state before the writers failed, the ${writer.what} are left in the tree`);
}

/** The return of the memory or the rules writer. Over its limit, it is sent back once, on its own counter; a second overrun restores its files, a `kept` one to its entry snapshot, any other to HEAD. */
function writerEvent(ctx: Ctx, id: string, word: string, value: string): void {
  const { state } = ctx;
  const writer = id.startsWith("memory.") ? MEMORY : RULES;
  const name = writer.name;
  const note = (...noted: string[]): void => void state.notes.push(...noted);
  if (word === "STOPPED") {
    // The user stopped it: its notes are not read, its files go back, the note stands in END and in the outcome, the run goes on.
    const stop = `- ${name} | stopped by the user`;
    state.stops = [...(state.stops ?? []), stop];
    note(stop);
    restoreWriter(ctx, writer, writtenBy(ctx, writer));
    return;
  }
  const noted = under(ctx.fs.readText(`${ctx.dir}/${writer.notes}`) ?? "");
  if (noted.length > 0) note(writer.header, ...noted);
  // The files it reported are the run's, as a coder's: measured, restored and committed even when the hook recorded none.
  if (word === "UPDATED") {
    addChanged(ctx, value);
    state.updated = [...new Set([...(state.updated ?? []), ...pathsOf(ctx.root, value)])];
  }
  const paths = writtenBy(ctx, writer);
  const within = withinLimit(writer, growthSinceEntry(ctx, paths), state.overruns, {
    note,
    retry: (over) => sendWriter(ctx, writer, over, paths),
    restore: (over) => {
      note(
        paths.some((path) => state.kept.includes(path))
          ? `- ${name} | ${over} bytes over the limit after the retry, the ${writer.what} are restored to HEAD, those a coder of this run changed to their state before the writers, any changed before the run left as they are`
          : `- ${name} | ${over} bytes over the limit after the retry, the ${writer.what} are restored to HEAD, any changed before the writers ran left as they are`,
      );
      restoreWriter(ctx, writer, paths);
    },
  });
  if (within) readWriter(ctx, writer, word, value);
}

/** The word of a writer within its limit: what it wrote is noted for the commit after the finalizer. */
function readWriter(ctx: Ctx, writer: Writer, word: string, value: string): void {
  const { state } = ctx;
  const name = writer.name;
  const note = (line: string): void => void state.notes.push(line);
  if (word === "UPDATED") {
    const tree = treeOf(ctx);
    const files = readFiles(tree, value);
    const own = files.paths.filter((path) => !state.before.includes(path));
    removeEmptied(tree, own);
    const mine = own.filter((path) => writer.may(tree, path));
    const left = [...files.bad, ...own.filter((path) => !writer.may(tree, path))];
    if (mine.length > 0) note(`- ${name} | updated | ${mine.join(", ")}`);
    if (left.length > 0) note(`- ${name} | left in the tree, outside what this step may write | ${left.join(", ")}`);
  } else if (word === "NONE") note(`- ${name} | nothing to update`);
  else note(`- ${name} | the writer returned ${word}`);
}

/** The name of the run: `<change>-<P dir>`, as a Full build. */
const buildName = (ctx: Ctx): string => phaseDirOfRun(ctx).split("/").slice(-2).join("-");

/** The place after the memory and rules writers: the check-writer's return is judged, one still at work awaited alone, one not sent yet sent; without one, the extensions. */
function checks(ctx: Ctx): void {
  const { state } = ctx;
  state.step = "checks";
  state.open = state.waiting[0] ?? "";
  state.waiting = [];
  const back = state.checks?.back;
  if (state.checks !== undefined && back !== undefined) {
    delete state.checks.back;
    return checksEvent(ctx, back.word, back.files);
  }
  if (state.open !== "" || startChecks(ctx, () => changeList(ctx))) return;
  // Broken off with nothing left to rule on, as an earlier version sent it for findings: what it wrote goes back.
  if (state.checks !== undefined && hasChecksCopy(ctx)) checksBack(ctx, "DONE", "", []);
  extensions(ctx);
}

/** The return of the check-writer, judged by simple-checks.ts: awaited once more after a red run, else the extensions follow. */
function checksEvent(ctx: Ctx, word: string, value: string): void {
  const files = checksBack(ctx, word, value);
  if (files === null) return;
  // The run's paths from here on, one removed through Bash too: END names one left uncommitted.
  if (files.length > 0) addChanged(ctx, files.join(","));
  extensions(ctx);
}

const FIX_STOP = "- fix | stopped by the user";
/** The results of the findings a fix that returned `DONE` left. */
const LEFT_RESULTS = ["not fixed, left by the coder", "not fixed, disputed by the coder"];
/** The outcome's line over the findings of one result, as the Full flow words it. */
const reviewLine = (result: string): string => `- code review | ${result}:`;

const SUBJECT = { tests: TESTS_COMMIT, fix: "The fix of the findings is", commit: "The writers' files are", settled: "The files the completed steps left are" };

/**
 * Writes the state for the next call; false when it could not be written. It lies in one place at a time: in the work
 * directory, from the closing commit on in `dir`. The other place goes after the write, so a call killed between leaves
 * both, `dir` read first, and the next call removes what is left.
 */
function saveState(ctx: Ctx): boolean {
  const { root, dir, work, state } = ctx;
  const own = `${dir}/state.json`;
  const text = `${JSON.stringify(state, null, 2)}\n`;
  if (work === null) return ctx.fs.writeText(own, text);
  const closing = isClosing(state);
  if (!ctx.fs.writeText(closing ? own : `${root}/${work}/state.json`, text)) return false;
  ctx.fs.remove(closing ? `${root}/${work}` : own);
  return true;
}

/** Asks the commit skill for the commit of the step in flight, the paths as the skill's arguments. */
function sendCommit(ctx: Ctx, paths: string[]): void {
  const { state } = ctx;
  state.seq += 1;
  state.open = `commit.${state.seq}`;
  state.head = ctx.git.head(ctx.root) ?? "";
  state.commit = paths;
  state.handed.push(...paths.filter((path) => !state.handed.includes(path)));
  askCommit(ctx);
}

/** Prints the block of the commit awaited: one asked for again keeps its id, whether git made it is told by HEAD. */
const askCommit = (ctx: Ctx): void => void ctx.out.push({ kind: "skill", agent: "viber:commit", id: ctx.state.open, model: "", lines: [(ctx.state.commit ?? []).join(" ")] });

/**
 * A coder step is over, a stage by its `DONE` alone: the commit of the run's paths left in the tree, none of `before`:
 * those the hook recorded, a FILES: line named or the plan names, never a check git could not restore, and with them the
 * run's state and plan. No such path: the next step at once.
 */
function commitStep(ctx: Ctx): void {
  const dirty = treeDirty(ctx);
  const others = ctx.state.resume === undefined ? [] : closingFiles(ctx.state);
  const paths = withoutChecks(ctx, changePaths(dirty, ctx.state.before, [...writtenOf(ctx), ...plannedOf(ctx, dirty)])).filter((path) => !others.includes(path));
  if (paths.length === 0) advance(ctx);
  else sendCommit(ctx, [...paths, ...workFiles(ctx)]);
}

/**
 * Moves the finished changes to the directory of their year (spec-years.ts) and returns the commit's paths with them:
 * docs/<specifications> as one path, since the commit skill copies the list word for word, so nothing is moved while a
 * file below it differs from HEAD that `written`, the paths of this commit, does not name. The next build moves them then.
 */
function tidy(ctx: Ctx, written: string[], dirty: string[]): string[] {
  const { state } = ctx;
  const specs = specsOf(ctx);
  const top = `docs/${specs}`;
  if (state.tidy === undefined) {
    if (!listable(top) || dirty.some((path) => path.startsWith(`${top}/`) && !written.includes(path))) return written;
    const plan = planTidy(ctx.root, specs, phaseDirOfRun(ctx), ctx.files(), ctx);
    if (plan.moves.length === 0) return written;
    state.tidy = { ...plan, files: plan.files.filter((path) => path.startsWith(`${top}/`) || listable(path)) };
    // Saved with the finalizer's return still awaited: taken again after an interruption, it comes back here.
    if (!saveState(ctx)) {
      delete state.tidy;
      return written;
    }
  }
  state.tidy = applyTidy(ctx.root, state.tidy, ctx);
  if (state.tidy.moves.length === 0) return written;
  return [...new Set([...written, ...state.tidy.files].filter((path) => !path.startsWith(`${top}/`))), top];
}

/** The place between the finalizer and the end: the commit of the files the writers wrote and may write, of those the extensions reported that differ from HEAD, of the check-writer's proven work, of the outcome with the mockup and intent.md, of the changes moved to the directory of their year, and of the removal of the work directory. No such file: the end. */
function commitWriters(ctx: Ctx): void {
  const dirty = treeDirty(ctx);
  const outcome = outcomeFiles(ctx, dirty);
  const extended = ctx.state.written.filter((path) => dirty.includes(path) && !isProjectDoc(path));
  const settled = (ctx.state.checks?.accepted ?? []).filter((path) => dirty.includes(path));
  // Gone from disk once the state is saved, so before the block is printed.
  const removed = workFiles(ctx).filter((path) => ctx.git.sizeAtHead(ctx.root, path) !== null);
  const written = [...new Set([...writtenBy(ctx, MEMORY), ...writtenBy(ctx, RULES).filter((path) => RULES.may(ctx, path)), ...settled, ...extended, ...outcome, ...removed])].filter(listable);
  const paths = tidy(ctx, written, dirty);
  ctx.state.step = "commit";
  if (paths.length === 0) return finish(ctx);
  oweClose(ctx, paths, dirty);
  sendCommit(ctx, paths);
}

/** Keeps the closing commit and its END for a session that finds the work directory gone, this one having ended before the commit was made. */
function oweClose(ctx: Ctx, paths: string[], dirty: string[]): void {
  const { root, dir, work, state, fs } = ctx;
  if (work === null) return;
  const { before, after } = endLines(ctx, dirty.filter((path) => !covers(paths, path)));
  const owed: Owed = {
    message: `chore(viber): close ${labelOf(work)}`,
    paths,
    before: [...before, ...state.committed],
    refused: `Git refused the commit: ${phaseDirOfRun(ctx)} is left uncommitted.`,
    after,
    session: { dir: relativeTo(root, dir) ?? dir, ...(state.record === undefined ? {} : { record: state.record }) },
  };
  fs.writeText(owedPath(root, work), `${JSON.stringify(owed)}\n`);
}

/** The commit skill's return, whatever it says: the commit is made when HEAD moved. Then the step after the one it closes, the end, or the END of an interrupted run. A closing commit that did not take the removal of the work directory is asked for once more. */
function commitEvent(ctx: Ctx): void {
  const { state } = ctx;
  const closing = state.step === "commit";
  if (closing && state.tries === 0 && removalsLeft(ctx).length > 0) {
    state.tries = 1;
    return askCommit(ctx);
  }
  const subject = closing ? SUBJECT.commit : state.settled === true ? SUBJECT.settled : state.failed !== undefined ? "The step that did not finish is" : state.step === "stage" ? `Stage ${ctx.stages[state.stage].num} is` : SUBJECT[state.step as keyof typeof SUBJECT];
  const head = ctx.git.head(ctx.root);
  let made = head;
  if (!closing && state.step === "stage" && state.settled !== true && state.failed === undefined && head !== null && head !== state.head) {
    // A recovery named the commit already: HEAD may be a later one.
    state.shas ??= {};
    made = state.shas[state.stage] ??= head;
  }
  state.committed.push(commitLine(subject, state.head ?? "", made));
  const left = treeDirty(ctx).filter((path) => state.commit?.includes(path));
  delete state.commit;
  if (closing) return finish(ctx);
  state.untaken = left;
  state.untakenAs = hashesOf(ctx, left);
  if (state.settled === true) state.open = "";
  else advance(ctx);
}

/** A coder step is closed, its commit returned or not needed: the next stage, the final test run, the review, after the fix the writers, or after a repeated final test run the step the run was interrupted at; on an interrupted run none is sent. */
function advance(ctx: Ctx): void {
  const { state } = ctx;
  const timed = state.step === "stage" ? state.times?.[state.stage] : undefined;
  if (timed !== undefined) timed.ended ??= ctx.now().toISOString();
  if (state.failed === undefined) closeCoderStep(ctx);
  if (state.interrupted !== undefined) state.open = "";
  else if (state.failed !== undefined) finalize(ctx);
  else goOn(ctx);
}

/** Sends the step in flight: whole, or on a resume the agents of it that were broken off. */
function goOn(ctx: Ctx): void {
  const { state } = ctx;
  if (isCoderStep(state) || state.step === "review") return send(ctx);
  const names = state.cut ?? [];
  delete state.cut;
  if (state.step === "checks") checks(ctx);
  else if (state.step === "extensions" && names.length > 0) sendExtensions(ctx, names.map((name) => name.slice("ext.".length)));
  else if (state.step === "extensions") extensions(ctx);
  else if (state.step === "finalize") finalize(ctx);
  else if (names.length > 0) resumeWriters(ctx, names);
  else writers(ctx);
}

/** Records the coder step as done and moves the run to the one after it. */
function closeCoderStep(ctx: Ctx): void {
  const { state, stages } = ctx;
  delete state.half;
  if (state.step === "fix") {
    state.fixed = !(state.stops ?? []).includes(FIX_STOP) && state.fixFailed === undefined;
    state.step = "writers";
  } else if (state.step === "tests") {
    state.tested = !(state.stops ?? []).includes(TESTS_STOP) && state.testsFailed === undefined;
    state.step = state.resume ?? "review";
    if (state.resume !== undefined && state.mark !== undefined) {
      // What the repeated run changed is a coder's, no writer's, and the agents after it are told of it.
      state.mark = markNow(ctx);
      const known = state.listed.flatMap((line) => line.split("\t").slice(1));
      const own = closingFiles(state);
      state.listed.push(...changeList(ctx).filter((line) => line.split("\t").slice(1).every((path) => !known.includes(path) && !own.includes(path) && isCode(ctx, path))));
    }
    if (state.resume !== undefined && state.outcome !== undefined) renewOutcome(ctx);
    delete state.resume;
  } else {
    state.stage += 1;
    if (state.stage === stages.length) state.step = "tests";
  }
}

/** The findings of the review the fix is about, as list items: the `important` ones kept on its return. */
const importantOf = (ctx: Ctx): string[] => findingsOf(ctx.state).map(({ text }) => text).filter((text) => text.startsWith("- important |"));

/** Notes findings for the outcome under one result; none, no line. */
function noteReview(state: State, result: string, findings: string[]): void {
  if (findings.length > 0) (state.reviewed ??= []).push(reviewLine(result), ...findings.flatMap((finding) => under(finding)));
}

/** Leaves every `important` finding unfixed, `result` saying why; those the review counted and its file does not hold readable are named by their number. */
function leaveFindings(ctx: Ctx, result: string): void {
  const { state } = ctx;
  const found = importantOf(ctx);
  noteReview(state, result, found);
  const told = state.review === null || state.review === "lost" ? 0 : (state.review.important ?? 0);
  const lost = told - found.length;
  state.unfixed = [...found, ...(lost > 0 ? [`- important | - | findings the review counted and its file does not hold readable: ${lost}`] : [])];
}

/** The fix returned `DONE`: its report names the findings it left standing, for the supplementary phase, and those it proved wrong, which are not kept. It ran the tests again: a final test run that did not finish counts no more. */
function closeFix(ctx: Ctx, report: string | null): void {
  const { state } = ctx;
  const { fixed, unfixed, disputed, notes } = fixResults(importantOf(ctx), report);
  noteReview(state, "fixed, not reviewed again", fixed);
  noteReview(state, LEFT_RESULTS[0], unfixed);
  noteReview(state, LEFT_RESULTS[1], disputed);
  if (notes.length > 0) (state.reviewed ??= []).push(...notes);
  if (unfixed.length > 0) state.unfixed = unfixed;
  if (disputed.length > 0) state.findings = findingsOf(ctx.state).filter(({ text }) => !disputed.includes(text));
  if (state.testsFailed === undefined) return;
  delete state.testsFailed;
  state.tested = !(state.stops ?? []).includes(TESTS_STOP);
}

/**
 * A coder step returned no `DONE` twice, a lost return not counted: no user is asked. A stage interrupts the run. What the final test run or
 * the fix left in the tree is committed and the next step follows, its lines a `test` problem.
 */
function fail(ctx: Ctx, word: string): void {
  const { state } = ctx;
  const reason = lines(ctx.fs.readText(blockedFile(ctx)));
  const why = reason.length === 0 ? ["No reason was written."] : reason;
  // The next step has tries of its own.
  state.tries = 0;
  if (state.step === "stage") return interrupt(state, [`Stage ${ctx.stages[state.stage].num} did not finish after a second try.`, ...why]);
  if (state.step === "tests") {
    state.testsFailed = [TESTS_FAILED, ...why];
    delete state.testedOn;
  } else {
    state.fixFailed = ["The fix of the findings did not finish after a second try.", ...why];
    leaveFindings(ctx, `not fixed, the coder returned ${word}`);
  }
  commitStep(ctx);
}

/** Interrupts the run at the step whose agent came back: what that left in the tree is handed to no commit. */
function interrupt(state: State, reason: string[]): void {
  state.interrupted = reason;
  state.open = "";
}

/** The return of an agent of an interrupted run, whatever its word: it was stopped, and a result that came in meanwhile would call for a commit or another agent. The run stays at its step, what the agent changed in the tree. */
function interruptedEvent(ctx: Ctx, id: string, value: string): void {
  const { state } = ctx;
  if (isCoderStep(state)) takeCoder(ctx, id, value);
  cutOff(state, id);
  state.open = "";
}

/** The step's name of a dispatch: its id without the number. */
const nameOf = (id: string): string => id.slice(0, id.lastIndexOf("."));

/** Takes an agent of `waiting` that did not complete its work off the awaited ones: a resume sends it again. */
function cutOff(state: State, id: string): void {
  if (!state.waiting.includes(id)) return;
  state.waiting = state.waiting.filter((each) => each !== id);
  state.cut = [...new Set([...(state.cut ?? []), nameOf(id)])];
}

/** Keeps what the writers and the check-writer wrote, read from the session record before it closes: a resume measures, restores, commits and judges by it. */
function keepWritten(ctx: Ctx): void {
  const { state, fs, root } = ctx;
  if (state.mark === undefined || isCoderStep(state)) return;
  const written = [...(state.changed ?? []).slice(state.mark.changed), ...(state.record === undefined ? [] : recordedPaths(fs, root, state.record, state.mark.record))];
  state.updated = [...new Set([...(state.updated ?? []), ...written.filter((path) => isMemoryFile(path) || isStepRule(path))])];
  if (state.checks !== undefined && state.record !== undefined) state.checks.files = [...new Set([...state.checks.files, ...recordedPaths(fs, root, state.record, state.checks.record).filter(isCheckPath)])];
}

/** The ids awaited. */
const awaitedIds = (state: State): string[] => [state.open, ...state.waiting].filter((id) => id !== "");

/** The paths a completed step left out of its commit, none that an interrupted repair of the final test run or the findings changed since: such a file is half-done. */
const untakenOf = ({ state }: Ctx, now: Record<string, string>): string[] => (state.untaken ?? []).filter((path) => state.step === "stage" || state.untakenAs?.[path] === undefined || state.untakenAs[path] === now[path]);

/** Asks, once an interruption, for the commit of what the commits of the completed steps did not take. Commits go per file: a change the interrupted coder of a stage made in one rides along. */
function settle(ctx: Ctx): void {
  const { state } = ctx;
  const dirty = treeDirty(ctx);
  const left = untakenOf(ctx, hashesOf(ctx, state.untaken ?? [])).filter((path) => dirty.includes(path));
  if (state.settled === true || left.length === 0) return;
  state.settled = true;
  sendCommit(ctx, [...left, ...workFiles(ctx)]);
}

/**
 * What the coder of the step in flight left differing from HEAD, that step not completed: the paths it named, the hook recorded
 * or the stage's own `Files:` name, and those told to it as half-done. None of `before`, none a completed step left, and none of the writers beside a repeated final test run. None for a
 * step never sent.
 */
function halfDone(ctx: Ctx): string[] {
  const { state, root, stages } = ctx;
  if (!isCoderStep(state) || (state.step === "stage" && state.times?.[state.stage] === undefined)) return [];
  const planned = state.step === "stage" ? pathsOf(root, stages[state.stage].files.join(",")) : [];
  const written = [...writtenOf(ctx), ...(state.half ?? [])];
  const others = [...state.before, ...untakenOf(ctx, hashesOf(ctx, state.untaken ?? [])), ...(state.resume === undefined ? [] : closingFiles(state))];
  return withoutChecks(ctx, treeDirty(ctx)).filter((path) => !others.includes(path) && !isProjectDoc(path) && (planned.includes(path) || covers(written, path)));
}

/** A line for each stage with its state, as the END of a run that did not finish names them. */
const stageLines = ({ stages, state }: Ctx): string[] => stages.map((stage, index) => `T${stage.num} - ${stage.goal}: ${stageState(state, index)}`);

/** The answer to a call on an interrupted run: the agents to stop, `WAIT` until each came back, the commit of settle, then END. The run stays open: no step follows, its work directory and its phase are left as they are. */
function interruptedAnswer(ctx: Ctx, reason: string[], stopping: boolean): Result {
  const { root, dir, state, fs } = ctx;
  const open = awaitedIds(state);
  // A resumed run counts the losses anew.
  delete state.justLost;
  if (open.length === 0) {
    // Taken before END closes the record: a stopped coder names no files.
    state.half = halfDone(ctx);
    keepWritten(ctx);
    settle(ctx);
  }
  if (!saveState(ctx)) return refuse(`simple.sh: cannot write ${stateFileOf(root, dir, fs.readText)}`);
  if (ctx.out.length > 0) return printed(ctx.out, []);
  if (open.length > 0) return said(stopping ? ["STOP", ...open] : ["WAIT"]);
  if (state.record !== undefined) closeRecord(fs, root, state.record);
  return said(["END", ...interruptedLines({ flow: "simple", plan: `${phaseDirOfRun(ctx)}/work/plan.md`, reason, states: stageLines(ctx) })]);
}

/** Notes a step the user stopped for END and the outcome. */
function noteStop(state: State, stop: string): void {
  state.stops = [...(state.stops ?? []), stop];
  state.notes.push(stop);
}

/** The final test run or the fix the user stopped: no second try, a note for END and the outcome, then what it left in the tree is committed and the next step follows; the run is not unfinished. */
function stoppedAndGoOn(ctx: Ctx): void {
  const { state } = ctx;
  const note = state.step === "tests" ? TESTS_STOP : FIX_STOP;
  // What a first try could not settle stays known, though the user stopped the second.
  const reason = state.tries > 0 ? lines(ctx.fs.readText(blockedFile(ctx))) : [];
  if (state.step === "fix") {
    if (reason.length > 0) state.fixFailed = ["The first try of the fix of the findings did not finish.", ...reason];
    leaveFindings(ctx, "not fixed, stopped by the user");
  } else if (reason.length > 0) state.testsFailed = ["The first try of the final test run did not finish.", ...reason];
  if (state.step === "tests") delete state.testedOn;
  noteStop(state, note);
  state.tries = 0;
  commitStep(ctx);
}

/** The finalizer's return taken again: the call that asked for the closing commit was killed. Made meanwhile, it is not asked for a second time. */
function closeAgain(ctx: Ctx): void {
  if ((ctx.git.head(ctx.root) ?? "") !== ctx.state.head && removalsLeft(ctx).length === 0) commitEvent(ctx);
  else askCommit(ctx);
}

/** What every return of a coder leaves, whatever its word: its changes to checks are gone before a commit, a second try or the next step, and its report is read, the outdated checks of any coder, the judged failures of the final test run and the fix. Returns the report. */
function takeCoder(ctx: Ctx, id: string, value: string): string | null {
  const { state } = ctx;
  addChanged(ctx, restoreCoderChecks(ctx, value));
  const report = ctx.fs.readText(reportFile(ctx, id));
  const broken = lines(ctx.fs.readText(deviationsFile(ctx)));
  if (broken.length > 0) state.deviations = [...new Set([...(state.deviations ?? []), ...broken])];
  const outdated = applyOutdated(state.outdated ?? [], report);
  if (outdated.length > 0) state.outdated = outdated;
  if (state.step === "tests" || state.step === "fix") state.judged = applyReport(listsOf(state), report).judged;
  return report;
}

/** A step past the stages in words, from its name or the one its dispatch carries. */
const subjectOf = (name: string): string => (name === "review" ? "code review" : name === "finalize" ? "finalizer" : name.replace(/^ext\./, "extension "));

/** A step as the reason of an interruption names it, from the name its dispatch carries. */
function stepName(ctx: Ctx, name: string): string {
  const { step, stage } = ctx.state;
  return step === "stage" ? `Stage ${ctx.stages[stage].num}` : `The step "${subjectOf(name)}"`;
}

/** Sends the lost agent `name`, its id without the number, once more, the others of its step left alone. */
function resend(ctx: Ctx, name: string): void {
  if (name === "memory") resendWriter(ctx, MEMORY);
  else if (name === "rules") resendWriter(ctx, RULES);
  else if (name === "checks") sendCheckWriter(ctx);
  else if (name === "finalize") finalize(ctx);
  else if (name.startsWith("ext.")) sendExtension(ctx, name.slice("ext.".length));
  else {
    // What a lost review wrote may be half of its findings.
    if (name === "review") ctx.fs.remove(ctx.review);
    send(ctx);
  }
}

/** True when the return was a lost agent's, handled here: sent again at the cost of no attempt, a second loss in a row interrupting the run at its step. Any other return starts its count anew. */
function lostEvent(ctx: Ctx, id: string, word: string, value: string): boolean {
  const { state } = ctx;
  const name = nameOf(id);
  const lost = state.justLost ?? [];
  const others = lost.filter((each) => each !== name);
  state.justLost = word === "LOST" ? [...others, name] : others;
  if (word !== "LOST") return false;
  if (isCoderStep(state)) takeCoder(ctx, id, value);
  if (lost.includes(name)) {
    cutOff(state, id);
    interrupt(state, [`${stepName(ctx, name)} was not completed: its agent was lost twice in a row.`]);
  } else {
    state.waiting = state.waiting.filter((each) => each !== id);
    resend(ctx, name);
  }
  return true;
}

/** The awaited return: its word moves the run on. */
function event(ctx: Ctx, id: string, word: string, value: string): void {
  const { state } = ctx;
  if (state.commit !== undefined) return commitEvent(ctx);
  if (state.interrupted !== undefined) return interruptedEvent(ctx, id, value);
  if (lostEvent(ctx, id, word, value)) return;
  if (state.step === "writers") return writersEvent(ctx, id, word, value);
  if (state.step === "checks") return checksEvent(ctx, word, value);
  if (state.step === "extensions") return extensionEvent(ctx, id, word, value);
  if (state.step === "finalize") return finalizeEvent(ctx);
  if (state.step === "review") {
    if (word === "STOPPED") {
      // Whatever its file holds may be half of its findings.
      noteStop(state, REVIEW_STOP);
      return writers(ctx);
    }
    const read = word === "FOUND" ? /^(\d+)\s+(\d+)$/.exec(value.trim()) : null;
    const numbers = read === null ? null : { count: Number(read[1]), important: Number(read[2]) };
    // Kept now: the coder of the fix works on the file next.
    const report = ctx.fs.readText(ctx.review);
    if (report !== null) state.reviewText = report;
    const found = reviewFindings(report);
    const kept = findingTexts(found, "important", "pre_existing");
    if (kept.length > 0) state.findings = withFindings(findingsOf(ctx.state), "review", kept);
    const notes = [...(numbers === null && found.length === 0 ? ["- code review | returned no result"] : []), ...reviewNotes(report, numbers)];
    if (notes.length > 0) state.reviewed = notes;
    state.review = numbers ?? "lost";
    // A finding the file holds is fixed though the numbers do not count it.
    if (numbers !== null && (numbers.important > 0 || importantOf(ctx).length > 0)) {
      state.step = "fix";
      send(ctx);
      return;
    }
    if (numbers === null) leaveFindings(ctx, "not fixed, the review returned no numbers");
    writers(ctx);
    return;
  }
  const report = takeCoder(ctx, id, value);
  if (word === "STOPPED" && state.step === "stage") return interrupt(state, [`Stage ${ctx.stages[state.stage].num} was stopped by the user.`]);
  if (word === "STOPPED") return stoppedAndGoOn(ctx);
  if (word !== "DONE") {
    // The same block once more, whose coder reads the first one's reason.
    state.tries += 1;
    if (state.tries < MAX_TRIES) send(ctx);
    else fail(ctx, word);
    return;
  }
  state.tries = 0;
  state.testedOn = { head: ctx.git.head(ctx.root) ?? "", dirty: hashesOf(ctx, dirtyCode(ctx)) };
  if (state.step === "fix") closeFix(ctx, report);
  commitStep(ctx);
}

/** Where a run of a session keeps its files. */
interface Place {
  root: string;
  dir: string;
  review: string;
}

/** The run's own files, repo-relative; null for each it has none of. */
interface OwnFiles {
  phaseDir: string;
  phases: string | null;
  understanding: string | null;
  mockup: string | null;
  test: string | null;
}

/** The state of a run at its first stage, nothing sent. */
function newState({ phaseDir, phases, understanding, mockup, test }: OwnFiles, before: string[], base: string, record: string | undefined, at: Date): State {
  const state = freshState(before, base, at.toISOString());
  if (record !== undefined) state.record = record;
  state.phaseDir = phaseDir;
  state.store = `.temp/viber/${phaseDir.split("/").slice(-2).join("-")}`;
  state.phases = phases;
  if (understanding !== null) state.understanding = understanding;
  if (mockup !== null) state.mockup = mockup;
  // The plan's failing test heads the changed list: the final test run runs it whether or not a stage edits it.
  if (test !== null) state.changed = [test];
  return state;
}

/** Begins a run: chooses its phase directory, clears what an earlier run of the session left under .temp/, opens the record and puts the plan into the work directory. The refusal of a start that cannot, a choice refused leaving everything as it was. */
function begin({ root, dir, review }: Place, text: string, stages: Stage[], record: string, at: Date, { fs, git, tree }: Ports): State | Result {
  const base = git.head(root);
  if (base === null) return refuse(`simple.sh: ${root} is no git repository with a commit`);
  // The plan's mockup, read before the clearing below, so one under <dir> is read too; a relative path resolves against the root, a Git Bash drive path `/x/...` is read as `X:/...` too.
  const mockup = mockupOf(text);
  const mockupText = mockup === null ? null : (mockupPaths(mockup, root).map((path) => fs.readText(path)).find((read) => read !== null) ?? null);
  if (mockup !== null && mockupText === null) return refuse(`cannot read the mockup: ${mockup}`);
  // The change and phase directory the run writes into, chosen now: a refusal leaves everything as it was.
  const phaseFs: PhaseFs = {
    readText: (path) => fs.readText(path),
    exists: (path) => fs.exists(path),
    list: (dir) => {
      const inside = relativeTo(root, dir);
      if (inside === null) return [];
      const names = tree.files(root).filter((path) => path.startsWith(`${inside}/`)).map((path) => path.slice(inside.length + 1).split("/")[0]);
      return [...new Set(names)];
    },
  };
  const specifications = specificationsOf(fs.readText(configPath(root)));
  const place = phasePlace({ phases: phasesLineOf(text), gapsOf: gapsOf(text), understanding: understandingOf(text), text, goals: stages.map((stage) => stage.goal) }, root, specifications, changeName(stages[0].goal, at), phaseFs);
  if (place.kind === "refused") return refuse(place.message);
  // A new run: it clears what an earlier one of this session left.
  fs.remove(dir);
  fs.remove(review);
  // One mockup a change, beside its phase directories: a later phase naming it finds it there, another one replaces it.
  const drawn = mockupText === null ? null : `${place.change}/${MOCKUP}`;
  if (drawn !== null && fs.readText(`${root}/${drawn}`) !== mockupText && !fs.writeText(`${root}/${drawn}`, mockupText ?? "")) return refuse(`simple.sh: cannot write ${root}/${drawn}`);
  // The plan's failing test, understanding and mockup are the run's own: left out of `before`, the commit of the test's stage takes the test, that of the first stage the mockup, that of the outcome the understanding.
  const test = testOf(text);
  const before = runDirty(git.dirty(root, ["."])).filter((path) => path !== test && path !== place.understanding && path !== drawn);
  const state = newState({ phaseDir: `${place.change}/${place.dir}`, phases: place.phases, understanding: place.understanding, mockup: drawn, test }, before, base, record, at);
  // Written after `before` is read: the phases file the run writes is the run's, taken by the commit of the first stage.
  if (place.write !== null && place.phases !== null && !fs.writeText(`${root}/${place.phases}`, place.write)) return refuse(`simple.sh: cannot write ${root}/${place.phases}`);
  if (!fs.writeText(`${dir}/changed.md`, test === null ? "" : `${test}\n`)) return refuse(`simple.sh: cannot write ${dir}/changed.md`);
  if (!fs.writeText(`${dir}/before.md`, state.before.map((path) => `${path}\n`).join(""))) return refuse(`simple.sh: cannot write ${dir}/before.md`);
  // Begun anew: a record a run left open with no END counts for nothing.
  if (!openRecord(fs, root, record)) return refuse(`simple.sh: cannot write ${recordFile(root, record)}`);
  // Last: from here on the phase directory holds an open run.
  const work = `${state.phaseDir}/work`;
  if (!nameWork(dir, work, fs) || !fs.writeText(`${root}/${work}/plan.md`, text)) return refuse(`simple.sh: cannot write ${root}/${work}/plan.md`);
  return state;
}

/** The repo-relative work directory whose plan.md the path names, that of a run in a phase directory; null for any other plan. */
function workOfPlan(root: string, plan: string): string | null {
  const [, phaseDir] = /^(.+)\/work\/plan\.md$/.exec(relativeTo(root, plan) ?? "") ?? [];
  return phaseDir === undefined || phaseDirOf(phaseDir.split("/").pop() ?? "") === null ? null : `${phaseDir}/work`;
}

/** A run no commit holds, begun anew in its work directory from HEAD: what differs from it is the user's, bar the run's own files and those of the first stage. The session that lost the state still has the user's files listed. */
function beginAgain({ root, dir }: Place, work: string, text: string, stages: Stage[], base: string, record: string | undefined, at: Date, { fs, git }: Ports): State {
  const phaseDir = work.slice(0, -"/work".length);
  const present = (path: string | null): string | null => (path !== null && fs.exists(`${root}/${path}`) ? path : null);
  const understanding = present(repoPath(root, understandingOf(text) ?? ""));
  const own: OwnFiles = {
    phaseDir,
    phases: present(repoPath(root, phasesLineOf(text) ?? phasesFileOf(phaseDir))),
    understanding: understanding !== null && covers([phaseDir], understanding) ? understanding : null,
    mockup: mockupOf(text) === null ? null : present(mockupFileOf(phaseDir)),
    test: testOf(text),
  };
  const mine = [phaseDir, own.phases, own.mockup, own.test, ...pathsOf(root, stages[0].files.join(","))].filter((path) => path !== null);
  const told = workOf(dir, fs.readText) === work ? fs.readText(`${dir}/before.md`) : null;
  return newState(own, told === null ? runDirty(git.dirty(root, ["."])).filter((path) => !covers(mine, path)) : lines(told), base, record, at);
}

/** The state of the run whose work directory a start or `abandon` names, `lost` when its file held none and its commits gave it, `gone` its commits not on the branch, in words; the refusal of one git cannot read. Nothing is written. */
function openedState(place: Place, work: string, text: string, stages: Stage[], record: string | undefined, at: Date, ports: Ports): { state: State; lost: boolean; gone: string[] } | Result {
  const { root } = place;
  const { fs, git } = ports;
  const file = `${root}/${work}/state.json`;
  const head = git.head(root);
  if (head === null) return refuse(`simple.sh: ${root} is no git repository with a commit`);
  let state = readState(fs.readText(file));
  const lost = state === null;
  if (state === null) {
    const recovered = recoverState(root, work, git);
    if (recovered === null) return refuse(`simple.sh: cannot read ${file}, nor the commits of the run in git to recover it from`);
    state = recovered === "none" ? beginAgain(place, work, text, stages, head, record, at, ports) : recovered;
    // The clock is past every number counted up from an earlier start: the lost state issued none as high.
    state.seq = Math.max(state.seq, at.getTime());
  }
  return { state, lost, gone: goneCommits(root, git, stages, state) };
}

/** What a start says of a run whose state came from its commits. */
function recoveredSentence(stages: Stage[], { stage }: State): string {
  if (stage === 0) return "The state file of the run could not be used, and its commits hold no completed stage. Every stage is built anew.";
  const next = stage >= stages.length ? "The run goes on at its final steps." : "The other stages are built anew.";
  return `The state file of the run could not be used. Recovered from its commits: ${stages.slice(0, stage).map((each) => `T${each.num} - ${each.goal}`).join(", ")}. ${next}`;
}

/** True once an interrupted run printed its END: what its agents left is in the state, and its record is closed. */
const endedInterrupted = (state: State): boolean => state.interrupted !== undefined && state.half !== undefined && (state.settled === true || awaitedIds(state).length === 0);

/**
 * Takes the run of a work directory on in this session, whose <dir> and record begin anew: a commit awaited is settled, so
 * its step is completed; what the interrupted coder left is kept in `half`; the step not completed is sent with two new
 * tries, of agents sent together only those that had not returned. Past the final test run it is repeated first when the
 * code changed since; not before the fix, which runs the tests itself. A `lost` state ends at the last commit: the coder sent
 * after it is taken as one left at work. Returns the refusal of a file that cannot be written, else null.
 */
function resume(ctx: Ctx, work: string, record: string, lost: boolean): Result | null {
  const { root, dir, state, fs, git } = ctx;
  const cannot = (path: string): Result => refuse(`simple.sh: cannot write ${path}`);
  state.phaseDir = work.slice(0, -"/work".length);
  // An earlier run of this session left its reports and deviations there.
  const foreign = workOf(dir, fs.readText) !== work;
  if (foreign) fs.remove(dir);
  else if (lost) {
    // The session that lost the state: its own files tell what came after the last commit.
    state.record = record;
    state.changed = [...new Set([...(state.changed ?? []), ...lines(fs.readText(changedFile(ctx)))])];
  }
  state.store ??= `.temp/viber/${buildName(ctx)}`;
  // Later changes are the user's.
  const told = !lost && endedInterrupted(state);
  // Its END closed the record: the session may have begun another run on it since.
  if (told) delete state.record;
  // Before the commits' paths join changed.md, where they would pass for the writers'.
  if (!told) keepWritten(ctx);
  const own = [state.mockup, state.phases, state.understanding, testOf(ctx.text)];
  writeChanged(ctx, [...new Set([...(state.changed ?? []), ...state.handed.filter((path) => !inWork(ctx, path) && !own.includes(path))])]);
  // The commit of a completed step was awaited: nothing was sent since, and once it is made all that differs from HEAD is the user's.
  const between = state.commit !== undefined && state.settled !== true;
  const committed = between && git.head(root) !== state.head;
  const awaited = state.commit !== undefined;
  if (awaited) {
    // Held, so that closing the step sends nothing yet.
    state.interrupted ??= [];
    commitEvent(ctx);
  }
  if (lost) {
    // That commit is on the branch: what differs in its files came after it.
    if (awaited) state.untaken = [];
    if (state.step === "stage") (state.times ??= [])[state.stage] ??= { started: ctx.now().toISOString() };
  }
  if (isCoderStep(state) && (lost || (!awaited && state.open !== ""))) takeCoder(ctx, state.open, "");
  const dirty = treeDirty(ctx);
  state.half = told ? (state.half ?? []).filter((path) => dirty.includes(path)) : between && !lost ? [] : halfDone(ctx);
  state.before = committed && !lost ? dirty.filter((path) => ![...own, ...(state.untaken ?? []), ...closingFiles(state), ...state.kept].includes(path)) : state.before.filter((path) => dirty.includes(path));
  const changed = [...new Set([...(state.changed ?? []), ...state.half])];
  state.changed = changed;
  if (state.mark !== undefined) state.mark = { record: 0, changed: changed.length };
  if (state.checks !== undefined) state.checks.record = 0;
  if (state.outcome !== undefined && !fs.exists(`${root}/${state.outcome}`)) delete state.outcome;
  state.open = "";
  for (const id of state.waiting) cutOff(state, id);
  state.tries = 0;
  delete state.justLost;
  if (!isCoderStep(state) && codeChanged(ctx)) {
    state.resume = state.step;
    state.step = "tests";
  }
  // Saved before the record of the earlier session goes: only that held what a coder with no return wrote.
  if (!saveState(ctx)) return cannot(`${root}/${work}/state.json`);
  fs.remove(dir);
  const review = state.reviewText ?? (findingsOf(state).length > 0 ? findingsOf(state).map(({ text }) => `${text}\n`).join("") : null);
  if (state.review === null || (review === null && foreign)) fs.remove(ctx.review);
  else if (review !== null && !fs.writeText(ctx.review, review)) return cannot(ctx.review);
  if (!nameWork(dir, work, fs) || !fs.writeText(planCopyOf(dir), ctx.text)) return cannot(planCopyOf(dir));
  writeChanged(ctx, changed);
  if (!fs.writeText(beforeFile(ctx), state.before.map((path) => `${path}\n`).join(""))) return cannot(beforeFile(ctx));
  if (state.deviations !== undefined) fs.writeText(deviationsFile(ctx), state.deviations.map((line) => `${line}\n`).join(""));
  restoreChecksReturn(ctx);
  if (state.record !== undefined) closeRecord(fs, root, state.record);
  if (!openRecord(fs, root, record)) return cannot(recordFile(root, record) ?? record);
  state.record = record;
  delete state.interrupted;
  delete state.settled;
  goOn(ctx);
  return null;
}

/** What the end or the abandoning of a run still owes once its work directory is gone: its commit and the lines of its END. `session`: the one that closed the run and has not printed them, by its <dir>, repo-relative, and its record. */
type Owed = Parameters<typeof finishClose>[3] & { session?: { dir: string; record?: string } };

/** The run of a work directory as its commits name it: `<change>/<P dir>`. */
const labelOf = (work: string): string => work.split("/").slice(-3, -1).join("/");
const owedPath = (root: string, work: string): string => `${root}/.temp/viber/${labelOf(work).replace("/", "-")}/close.json`;

/** What the end or a killed abandoning of the run left to do; null with none, and for an end whose work directory is still whole: that run goes on from there. */
function owedOf(fs: Fs, root: string, work: string): Owed | null {
  try {
    const owed: Owed | null = JSON.parse(fs.readText(owedPath(root, work)) ?? "null");
    const whole = ["state.json", "plan.md"].every((file) => fs.exists(`${root}/${work}/${file}`));
    return owed?.session !== undefined && whole ? null : owed;
  } catch {
    return null;
  }
}

/** Removes the work directory and the run's files under .temp/, commits what the end or the abandoning owes and returns the lines under END. */
function finishOwed({ root, dir }: Place, work: string, owed: Owed, { fs, git }: Pick<Ports, "fs" | "git">): string[] {
  const { session } = owed;
  // That session may have begun another run on its record since.
  if (session?.record !== undefined && workOf(`${root}/${session.dir}`, fs.readText) === work) closeRecord(fs, root, session.record);
  if (workOf(dir, fs.readText) === work) fs.remove(dir);
  return finishClose({ root, fs, git }, labelOf(work).replace("/", "-"), `${root}/${work}`, owed);
}

/**
 * Abandons a run with no agent: the outcome tells what was done and what was not, the phase stays unbuilt in the phases
 * file, and one commit takes both with the removal of the work directory. Every other file stays as it is. The state is not
 * saved: a call killed before what it owes is written abandons the run anew. Returns the lines under END.
 */
function abandonRun(ctx: Ctx, place: Place, work: string, lost: boolean, gone: string[]): string[] {
  const { root, dir, state, fs, git } = ctx;
  const phaseDir = work.slice(0, -"/work".length);
  state.phaseDir = phaseDir;
  // The session may have begun another run on that record since.
  if (!lost && endedInterrupted(state)) delete state.record;
  if (state.commit !== undefined && state.settled !== true && git.head(root) !== state.head) {
    // Made, so its step is completed; held, so that closing the step sends nothing.
    state.interrupted ??= [];
    commitEvent(ctx);
  }
  if (lost && state.step === "stage") (state.times ??= [])[state.stage] ??= { started: ctx.now().toISOString() };
  // With its commit awaited the fix is over, its results noted.
  if (state.step === "fix" && (state.commit === undefined || state.settled === true)) leaveFindings(ctx, "not fixed, the run was abandoned");

  const phases = (state.phases ??= phasesFileOf(phaseDir));
  const told = [...(lost ? ["The state file of the run could not be used: the completed stages were read from its commits."] : []), ...(gone.length > 0 ? [`Not on this branch: ${gone.join(", ")}.`] : [])];
  const from = state.stage < ctx.stages.length ? [] : [`- run | not completed from the step "${subjectOf(state.step)}" on`];
  renewOutcome(ctx, ["- run | abandoned by the user, its phase is not built", ...told.map((sentence) => `- run | ${sentence}`), ...from]);

  // A close cut off may have marked the phase built and begun to move the finished changes.
  const moved = state.tidy === undefined ? [] : tidyPaths(applyTidy(root, state.tidy, ctx));
  const name = phaseDir.split("/").pop() ?? "";
  const number = phaseDirOf(name)?.phase;
  const old = fs.readText(`${root}/${phases}`);
  const unbuilt = old === null || number === undefined ? old : unmarkBuilt(old, number);
  const text = withUnresolved(unbuilt, unresolved(state), { from: name, outcome: fs.readText(`${root}/${state.outcome}`) ?? "", finished: false }) ?? unbuilt;
  if (text !== null && text !== old) fs.writeText(`${root}/${phases}`, text);

  const dirty = treeDirty(ctx);
  const paths = [...new Set([work, ...outcomeFiles(ctx, dirty), ...moved])];
  // changed.md of the session may be that of another run.
  const listed = workOf(dir, fs.readText) === work ? lines(fs.readText(changedFile(ctx))) : [];
  const reported = [...(state.changed ?? []), ...listed, ...recordedOf(ctx), ...(state.half ?? []), ...(state.updated ?? []), ...state.written];
  const left = leftLines(dirty.filter((path) => !covers(paths, path)), state.before, reported, [...state.handed, ...plannedOf(ctx, dirty)]);
  const owed: Owed = {
    message: `chore(viber): abandon ${labelOf(work)}`,
    paths,
    before: ["The run is abandoned. Its code stays and its phase counts as not built.", ...told, ...stageLines(ctx), ...left],
    refused: `Git refused the commit: ${phaseDir} is left uncommitted.`,
    after: [`Outcome: ${state.outcome}`, UNFINISHED_LINE, `/viber:intent ${state.outcome}`],
  };
  fs.writeText(owedPath(root, work), `${JSON.stringify(owed)}\n`);
  if (state.record !== undefined) closeRecord(fs, root, state.record);
  return finishOwed(place, work, owed, ctx);
}

/** The state of the session's run; the refusal of one that cannot be read or was never started. */
function savedState({ root, dir }: Place, fs: Fs): State | Result {
  const stateFile = stateFileOf(root, dir, fs.readText);
  let state: State | null = null;
  try {
    state = JSON.parse(fs.readText(stateFile) ?? "null");
  } catch {
    return refuse(`simple.sh: cannot read ${stateFile}`);
  }
  if (state === null) return refuse(`simple.sh: no run of this session: call 'simple.sh <plan> <session-id> start <record-id>' first`);
  // A run started by an earlier version keeps its mockup under <dir>: moved to the change, where every later step reads it.
  const old = state.mockup === undefined && state.phaseDir !== undefined ? fs.readText(`${dir}/${MOCKUP}`) : null;
  if (old !== null) {
    state.mockup = `${(state.phaseDir ?? "").split("/").slice(0, -1).join("/")}/${MOCKUP}`;
    fs.writeText(`${root}/${state.mockup}`, old);
  }
  return state;
}

/** A run an earlier version left in flight under .temp/ goes on from a work directory, where the save of this call puts its state. */
function moveToWork(ctx: Ctx): void {
  ctx.state.phaseDir = phaseDirOfRun(ctx);
  const work = `${ctx.state.phaseDir}/work`;
  if (ctx.fs.writeText(`${ctx.root}/${work}/plan.md`, ctx.text) && nameWork(ctx.dir, work, ctx.fs)) ctx.work = work;
}

/** One call of simple.ts. Never throws. */
export function runSimple(argv: string[], rawCwd: string, ports: Ports): Result {
  const { fs, git, runner, tree, now = () => new Date() } = ports;
  const starting = argv[2] === "start";
  if (starting && argv.length === 3) return refuse("simple.sh: start takes the record id: simple.sh <plan> <session-id> start <record-id>");
  const abandoning = argv[2] === "abandon";
  if (abandoning ? argv.length !== 3 : starting ? argv.length !== 4 : argv.length !== 4 && argv.length !== 5) return refuse(USAGE);
  const session = argv[1].trim();
  if (!isSafeId(session)) return refuse(`simple.sh: ${argv[1]} is no session id`);
  const record = starting ? argv[3].trim() : "";
  if (starting && recordFile("/", record) === null) return refuse(`simple.sh: ${argv[3]} is no record id`);
  const cwd = rawCwd.replaceAll("\\", "/").replace(/\/$/, "");
  const root = tree.root(cwd);

  const slashed = argv[0].replaceAll("\\", "/");
  const places = isAbsolutePath(slashed) ? [slashed] : [`${cwd}/${slashed}`, `${root}/${slashed}`];
  const plan = places.find((path) => fs.readText(path) !== null) ?? places[places.length - 1];
  const dir = `${root}/.temp/viber/${session}/simple`;
  const place: Place = { root, dir, review: `${root}/.temp/viber/${session}/code-review/review.md` };
  const named = workOfPlan(root, plan);
  const opening = starting || abandoning;
  // A close or an abandoning that ended before its commit: the run is over, whatever of it is left.
  const owed = opening && named !== null ? owedOf(fs, root, named) : null;
  if (named !== null && owed !== null) return said(["END", ...finishOwed(place, named, owed, ports)]);
  // The calls of a resumed run name the plan its closing commit removes.
  const text = fs.readText(plan) ?? (!opening && named !== null && named === workOf(dir, fs.readText) ? fs.readText(planCopyOf(dir)) : null);
  if (text === null) return refuse(`simple.sh: cannot read the plan ${argv[0]}`);
  if (abandoning && named === null) return refuse(`simple.sh: ${argv[0]} is no work/plan.md of a run`);
  if (starting && unclosedBlock(text)) return refuse(`simple.sh: ${argv[0]} holds a code block that is never closed`);
  const stages = parseStages(text);
  if (stages.length === 0) return refuse(`simple.sh: ${argv[0]} holds no stage heading '## <n>. <goal>'`);

  const opened = opening ? named : null;
  const found = opened === null ? null : openedState(place, opened, text, stages, starting ? record : undefined, now(), ports);
  if (found !== null && "exit" in found) return found;
  const gone = found?.gone ?? [];
  // Later stages would be built on code that is not there.
  if (starting && gone.length > 0) return refuse(`simple.sh: not on this branch: ${gone.join(", ")}. Check out the branch of the run or fetch its commits (git fetch --unshallow in a shallow clone), then start it again`);
  const lost = found?.lost === true;
  const state = found?.state ?? (starting ? begin(place, text, stages, record, now(), ports) : savedState(place, fs));
  if ("exit" in state) return state;

  const ctx: Ctx = { root, plan, text, stages, dir, work: opened ?? workOf(dir, fs.readText), review: place.review, state, fs, git, runner, files: () => tree.files(root), now, out: [] };
  if (abandoning && opened !== null) return said(["END", ...abandonRun(ctx, place, opened, lost, gone)]);
  // A start lists every entry: the session holds none of them.
  const yaml = fs.readText(configPath(root));
  const rules = rulesOn(yaml);
  const extended = extensionSteps(yaml).steps.length > 0;
  const before = starting ? [] : listOf(state, stages, rules, settlesChecks(ctx), extended);
  // Once the closing commit is asked for every step is over: there is nothing left to interrupt.
  const stopping = argv[2] === "stop" && stopsRun(argv[3]) && state.step !== "commit" && state.step !== "end";
  if (stopping) state.interrupted ??= ["The user stopped the run."];
  const answer = stopping ? null : aside(argv.slice(2), awaitedIds(state), before);
  if (answer !== null) return answer;
  if (ctx.work === null && state.step !== "commit" && state.step !== "end") moveToWork(ctx);
  if (opened !== null) {
    const refused = resume(ctx, opened, record, lost);
    if (refused !== null) return refused;
  } else if (starting) send(ctx);
  const running = state.interrupted === undefined;
  if (!starting && !stopping) {
    const id = argv[2].trim();
    if (state.step === "writers" || state.step === "extensions" ? state.waiting.includes(id) : state.step !== "end" && id === state.open) event(ctx, id, argv[3].trim().toUpperCase(), argv[4] ?? "");
    else if (state.step === "commit" && id.startsWith("finalize.")) closeAgain(ctx);
  }

  if (state.interrupted !== undefined) return interruptedAnswer(ctx, state.interrupted, stopping || running);
  givePrompts(ctx.out, `${dir}/prompts`, root, fs);
  if (!saveState(ctx)) return refuse(`simple.sh: cannot write ${stateFileOf(root, dir, fs.readText)}`);
  if (state.step === "end") return said(["END", ...state.end]);
  const blocks = printed(ctx.out, listOf(state, stages, rules, settlesChecks(ctx), extended).filter((line) => !before.includes(line)));
  return lost ? { ...blocks, stdout: `SAY: ${recoveredSentence(stages, state)}\n\n${blocks.stdout}` } : blocks;
}
