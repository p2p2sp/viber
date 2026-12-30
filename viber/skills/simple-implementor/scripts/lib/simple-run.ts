/*
 * simple-run.ts - one call of simple.ts: reads argv, routes the return to the
 * step that awaits it, sends the next step and prints the blocks. The contract
 * lives in the header of ../simple.ts.
 */

import { checkFile, checkIdOf, checkRule, CHECKS_DIR, failingChecks, failingWithout, isCheckRule, isGuarded, isProven, keptCheckFile, keptSentences, outdatedNotes, outdatedSentences, restoreNotes, restoreSentences, restoreToHead, rulingsIn, RUNNER, undoneNote, undoneSentence, type Outdated } from "../../../../scripts/lib/checks.ts";
import { classesIn, MAX_NEW_CHECKS, recurrencesIn, REGISTER, withClasses, withFindings, withoutClasses, type Finding } from "../../../../scripts/lib/findings-register.ts";
import { blocksOf, headingsOf, MOCKUP, phaseDirOf, phasesFileOf, type PhaseFs } from "../../../../scripts/lib/phase-dir.ts";
import { aside, givePrompts, printed, refuse, said, type Block, type Result } from "../../../../scripts/lib/build-call.ts";
import { closeRecord, isAbsolutePath, openRecord, recordedPaths, recordFile, recordLength, relativeTo } from "../../../../scripts/lib/session-record.ts";
import { applyTidy, changeDir, planTidy, tidyLines } from "../../../../scripts/lib/spec-years.ts";
import { withPhasesLine, withUnresolved, type Problem } from "../../../../scripts/lib/unresolved-phase.ts";
import type { Tree } from "../../../full-planner/scripts/lib/ports.ts";
import { removeEmptied } from "../../../full-implementor/scripts/lib/build-close.ts";
import { checksOn, configPath, extensionSteps, rulesOn, specificationsOf } from "../../../full-implementor/scripts/lib/build-config.ts";
import { hintLines } from "../../../full-implementor/scripts/lib/build-hint.ts";
import { growthOf, memoryPaths, rulesPaths } from "../../../full-implementor/scripts/lib/build-growth.ts";
import { fixText } from "../../../full-implementor/scripts/lib/build-findings.ts";
import { matchingRules } from "../../../full-implementor/scripts/lib/build-rules.ts";
import { MEMORY_WRITER, RULES_WRITER, withinLimit, type LimitedWriter } from "../../../full-implementor/scripts/lib/build-writers.ts";
import { markBuilt, nextPhase, phaseCount, phaseLeftLine, timeLines, under, UNFINISHED_LINE, type OwnTree } from "../../../full-implementor/scripts/lib/build-state.ts";
import { readFiles } from "../../../full-implementor/scripts/lib/build-tasks.ts";
import type { Fs, Git, Runner } from "../../../full-implementor/scripts/lib/ports.ts";
import { changePaths, commitLine, covers, leftLines, listable, pathsOf, runDirty } from "./simple-commit.ts";
import { FIXED_AND_RAN, FIXED_IN_PART, FIX_RUN_GOAL, resultSentences, TESTS_COMMIT, TESTS_DONE, TESTS_FAILED, TEST_RUN_GOAL } from "../../../../scripts/lib/final-test-run.ts";
import { applyOutdated, applyReport, fixResults, outcomeLines, type Lists } from "./simple-report.ts";
import { listOf, TESTS_STOP } from "./simple-list.ts";
import { changeName, phasePlace } from "./simple-phases.ts";
import { findingProblems, findingTexts, REVIEW_FORMAT, REVIEW_KINDS, reviewFindings, reviewNotes } from "./simple-review.ts";
import { cutStage, parseStages, unclosedBlock, type Stage } from "./simple-stages.ts";
import { freshState, type ChecksStep, type State } from "./simple-state.ts";

const CODER = "viber:simple-coder";
const TESTS_GOAL = `goal: ${TEST_RUN_GOAL}`;
const FIX_GOAL = `goal: ${FIX_RUN_GOAL}`;
// Returns of one coder step that may be no `DONE` in a row: the second try reads the first one's reason and settles it.
const MAX_TRIES = 2;

const USAGE = ["usage: simple.sh <plan> <session-id> start <record-id>", "       simple.sh <plan> <session-id> <id> <WORD> [<FILES>]", "       simple.sh <plan> <session-id> stop <names>"].join("\n");

interface Ports {
  fs: Fs;
  git: Git;
  runner: Runner;
  tree: Tree;
  /** The clock of the outcome's stamp; the system clock when left out. */
  now?: () => Date;
}

interface Ctx {
  root: string;
  plan: string;
  /** The plan's text, read on this call. */
  text: string;
  stages: Stage[];
  /** <root>/.temp/viber/<session-id>/simple */
  dir: string;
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

/** The level of the review: the first argument of code-review, else it reuses the level the user typed last. */
const REVIEW_LEVEL = "high";

const changedFile = (ctx: Ctx): string => `${ctx.dir}/changed.md`;
/** The paths that differed from HEAD at `start`, one a line: the `before:` of the final test run and the fix. */
const beforeFile = (ctx: Ctx): string => `${ctx.dir}/before.md`;
const deviationsFile = (ctx: Ctx): string => `${ctx.dir}/deviations.md`;
/** The mockup of the change when the plan names one, else null. */
const mockupOfRun = (ctx: Ctx): string | null => (ctx.state.mockup === undefined ? null : `${ctx.root}/${ctx.state.mockup}`);
const lines = (text: string | null): string[] => (text ?? "").split(/\r?\n/).filter((line) => line.trim() !== "");

/** The report file of a coder's dispatch: its own, named by its id. */
const reportFile = (ctx: Ctx, id: string): string => `${ctx.dir}/report/${id}.md`;

/** The lists of the final test run and the fix, as the reports gathered them so far. */
const listsOf = (state: State): Lists => ({ judged: state.judged ?? [] });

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
    const against = drawn === null ? "" : `, check the diff against the mockup ${drawn} (that file itself is not under review), its viber:notes comment first when it has one: every element without data-mock binds its structure, order, texts, states, interactions, layout, proportions and visual hierarchy, not its exact sizes and colours; a Keep: item of the notes binds as shown, a Free: item nothing; the plan wins over the notes, the notes over the markup`;
    ctx.out.push({
      kind: "skill",
      agent: "code-review",
      id: state.open,
      model: "",
      // The stages are committed by now: the review is told where the change starts.
      lines: [`${REVIEW_LEVEL} ${REVIEW_KINDS} review the diff that git diff ${state.base} prints (the commits of the run and the work tree), write the result to one markdown file at ${ctx.review}, ${REVIEW_FORMAT}${against}, and return only the number of findings and the number of them that are important`],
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
  const since = [`base: ${state.base}`, `before: ${beforeFile(ctx)}`];
  const body =
    state.step === "stage"
      ? [...common, ...mockup]
      : state.step === "tests"
        ? [...common, TESTS_GOAL, ...since]
        : [...common, ...mockup, `findings: ${ctx.review}`, FIX_GOAL, ...since];
  // Every coder reads what was ordered in the plan, and which checks an earlier one reported: a later one never repairs the ordered code to please them.
  const outdated = (state.outdated ?? []).map((each) => each.check);
  const known = outdated.length === 0 ? [] : [`outdated: ${outdated.join(", ")}`];
  ctx.out.push({ agent: CODER, id: state.open, model: "", lines: [order, ...body, ...known, `report: ${reportFile(ctx, state.open)}`] });
}

/** Adds the paths of a return's FILES to the changed file: repo-relative, once each, none under .temp/. */
function addChanged(ctx: Ctx, files: string): void {
  const known = lines(ctx.fs.readText(changedFile(ctx)));
  for (const path of pathsOf(ctx.root, files)) if (!known.includes(path)) known.push(path);
  ctx.fs.writeText(changedFile(ctx), known.map((path) => `${path}\n`).join(""));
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
  // The phases file `start` wrote, or the close marks, is the run's too.
  const phases = ctx.state.phases ?? null;
  const entries = [...ctx.stages.slice(0, ctx.state.stage + 1).flatMap((stage) => stage.files), ...(test === null ? [] : [test]), ...(phases === null ? [] : [phases])];
  return pathsOf(ctx.root, entries.join(",")).filter((path) => dirty.includes(path));
}

/** The head of the notes on checks among `state.notes`: END words those the user needs as sentences, the outcome takes them as they are. */
const CHECKS_NOTE = "- checks | ";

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

/** The END lines every end carries before those of the commits: what ran and what it gave. */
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
export function issueOf(text: string): string | null {
  const issue = factOf(text, "Issue");
  return issue !== null && /^\d+$/.test(issue) ? `#${issue}` : issue;
}

/** The plan's `Issue:` value when the whole of it is one issue reference (`#<n>` or a link to a GitHub issue), else null: several issues and free text are no issue for the hint. */
export function hintIssueOf(text: string): string | null {
  const issue = issueOf(text);
  return issue !== null && (/^#\d+$/.test(issue) || /^https:\/\/github\.com\/[^/\s]+\/[^/\s]+\/issues\/\d+$/.test(issue)) ? issue : null;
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

/** The plan's `Phases:` line (the phases file of a later phase or a run of gaps), as factOf reads it. */
export const phasesLineOf = (text: string): string | null => factOf(text, "Phases");

/** The plan's `Understanding:` line (the intent.md the interview wrote), as factOf reads it. */
export const understandingOf = (text: string): string | null => factOf(text, "Understanding");

/** The plan's `Gaps of:` line (the title of the outcome a run of gaps started from), as factOf reads it. */
export const gapsOf = (text: string): string | null => factOf(text, "Gaps of");

/** The repo-relative path of the plan's `Test:` line (the fixer's failing test), a leading `./` cut; null with none. */
export const testOf = (text: string): string | null => factOf(text, "Test")?.replace(/^\.\//, "") ?? null;

/** The paths a mockup is looked for at, in order: the path itself (a relative one against the root), then, for a Git Bash drive path `/x/...`, its drive form `X:/...`. */
export function mockupPaths(mockup: string, root: string): string[] {
  if (!isAbsolutePath(mockup)) return [`${root}/${mockup}`];
  const drive = /^\/([A-Za-z])\/(.*)$/.exec(mockup);
  return drive === null ? [mockup] : [mockup, `${drive[1].toUpperCase()}:/${drive[2]}`];
}

/** The outcome before the finalizer's summary: the title, the `Issue:` line, the `Phases:` line naming `phases` (repo-relative) when the change has a phases file, the stages with their status, `## Unfinished` with the lines of a stage that did not finish, `## Notes`. */
export function renderOutcome(name: string, text: string, stages: Stage[], done: number, failed: string[] = [], notes: string[] = [], phases: string | null = null): string {
  const issue = issueOf(text);
  const head = [...(issue === null ? [] : [`Issue: ${issue}`]), ...(phases === null ? [] : [`Phases: ${phases}`])];
  const out = [`# Outcome: ${name}`, ...(head.length === 0 ? [] : ["", ...head]), "", "## Stages", ""];
  for (const [index, stage] of stages.entries()) out.push(`- T${stage.num} - ${stage.goal}: ${index < done ? "done" : "todo"}`);
  if (failed.length > 0) out.push("", "## Unfinished", "", ...failed);
  if (notes.length > 0) out.push("", "## Notes", "", ...notes);
  return `${out.join("\n")}\n`;
}

/** The name of the directory under docs/ holding the changes. */
const specsOf = (ctx: Ctx): string => specificationsOf(ctx.fs.readText(configPath(ctx.root)));

/** The run's phase directory, repo-relative, chosen on `start`; for a state saved without it, `P1` of a change named now. */
const phaseDirOfRun = (ctx: Ctx): string =>
  ctx.state.phaseDir ?? `${changeDir(specsOf(ctx), changeName(ctx.stages[0].goal, ctx.now()))}/P1`;

/** Writes the outcome into the run's phase directory, once a run: before the first extension sent, which reads it, else on entering the finalize step. */
function writeOutcome(ctx: Ctx): void {
  const { state } = ctx;
  if (state.outcome !== undefined) return;
  const dir = phaseDirOfRun(ctx);
  state.outcome = `${dir}/outcome.md`;
  // Named as commit subjects name a phase of a change: `<change>/<P dir>`.
  const name = dir.split("/").slice(-2).join("/");
  // A final test run or a fix that did not finish: what did not, its reason indented below.
  const unfinished = [state.testsFailed ?? [], state.fixFailed ?? []].flatMap(([what, ...reason]) => (what === undefined ? [] : [`- tests | ${what}`, ...reason.flatMap((line) => under(line))]));
  const notes = [...(state.stops ?? []), ...unfinished, ...outcomeLines(listsOf(state)), ...(state.reviewed ?? []), ...state.notes.filter((note) => note.startsWith(CHECKS_NOTE)), ...outdatedNotes(state.outdated ?? [])];
  ctx.fs.writeText(`${ctx.root}/${state.outcome}`, renderOutcome(name, ctx.text, ctx.stages, state.stage, state.failed, notes, state.phases ?? null));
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
  const { steps, bad } = extensionSteps(ctx.fs.readText(configPath(ctx.root)));
  if (state.ext === 0 && bad.length > 0) state.notes.push(`- extensions | no agent name, not run | ${bad.join(", ")}`);
  for (; state.ext < steps.length; state.ext++) {
    const names = steps[state.ext].filter((name) => ctx.fs.exists(`${ctx.root}/.claude/agents/${name}.md`));
    const missing = steps[state.ext].filter((name) => !names.includes(name));
    if (missing.length > 0) state.notes.push(`- extensions | no .claude/agents file, not run | ${missing.join(", ")}`);
    if (names.length === 0) continue;
    writeOutcome(ctx);
    // Made anew for each step: what the writers and the steps before it wrote is listed, the outcome, the mockup and the phases file, the run's own files, are not.
    const own = [state.outcome, ...(state.mockup === undefined ? [] : [state.mockup]), ...(state.phases == null ? [] : [state.phases])];
    const listed = changeList(ctx).filter((line) => !own.some((path) => line.endsWith(`\t${path}`)));
    ctx.fs.writeText(`${ctx.dir}/ext-changes.md`, listed.map((line) => `${line}\n`).join(""));
    for (const name of names) {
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
    return;
  }
  finalize(ctx);
}

/** Adds a line to the `## Notes` section of an outcome's text: the section is made at the end when it has none. */
export function addNote(text: string, note: string): string {
  const lines = text.split("\n");
  const heading = lines.findIndex((line) => /^## Notes\s*$/.test(line));
  if (heading >= 0) {
    let stop = lines.findIndex((line, i) => i > heading && line.startsWith("## "));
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

/** The place after the extensions, or after the commit of a stage that did not finish: the outcome is written, unless an extension had it written, and the finalizer sent to sum it up. */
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

/** Ends the run: the lines under END, first those of a stage that did not finish, then those naming the commits and what still differs from HEAD, the build time with the table of the stages' times, last the line of the next intent run or the pull request hint of a run closed in full. */
function finish(ctx: Ctx): void {
  const { state } = ctx;
  const made = state.committed.length === 0 ? ["Nothing to commit."] : state.committed;
  const dirty = runDirty(ctx.git.dirty(ctx.root, ["."]));
  const left = leftLines(dirty, state.before, writtenOf(ctx), [...state.handed, ...plannedOf(ctx, dirty)]);
  // Every END closes the record: the hook then records nothing more for the session.
  if (state.record !== undefined) closeRecord(ctx.fs, ctx.root, state.record);
  // A phase left, or a stage that did not finish: the line saying why, then the command that goes on from the outcome, last.
  // A state saved without `lead` (by a version before it): the line follows `failed`, never the unfinished one for a run closed in full.
  const lead = state.lead ?? (state.failed !== undefined ? UNFINISHED_LINE : phaseLeftLine("", "", 0));
  const next = state.next === true ? [lead, `/viber:intent ${state.outcome}`] : [];
  // A run closed in full with no phase left: the hint of the branch, after every other line (a file left uncommitted holds nothing back).
  const issue = hintIssueOf(ctx.text);
  const hint = state.failed === undefined && state.next !== true ? hintLines(ctx.fs.readText(configPath(ctx.root)), ctx.git.branch(ctx.root), issue === null ? [] : [issue]) : [];
  const times = timeLines("Stage", state.started, ctx.now(), ctx.stages.map((stage, index) => ({ name: `${stage.num}. ${stage.goal}`, ...state.times?.[index] })));
  state.end = [...(state.failed ?? []), ...summary(ctx), ...tidyLines(state.tidy), ...made, ...left, ...times, ...next, ...hint];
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
  brief: (ctx) => [`spec: ${ctx.plan}`, `changes: ${ctx.dir}/memory-changes.md`, `deviations: ${deviationsFile(ctx)}`, `suggest: ${ctx.dir}/suggest.md`],
};

const RULES: Writer = {
  ...RULES_WRITER,
  paths: rulesPaths,
  brief: (ctx) => [`spec: ${ctx.plan}`, `changes: ${ctx.dir}/rules-changes.md`, `rules notes: ${ctx.dir}/rules.md`],
};

/** The run as the reused build modules read it, `state.before` among it, so ownDirty leaves the user's files out of every measure, `W` list and restore. */
const treeOf = (ctx: Ctx): OwnTree => ({ root: ctx.root, fs: ctx.fs, git: ctx.git, state: { before: ctx.state.before } });

const snapshotOf = (ctx: Ctx, path: string): string => `${ctx.dir}/kept/${path}`;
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

/** Sends a writer; `over`, the bytes of a first overrun, makes it the retry, its earlier writes listed as `W`. Its own list file, so a retry never rewrites the other's input. */
function sendWriter(ctx: Ctx, writer: Writer, over = 0): void {
  const { state } = ctx;
  const written = over > 0 ? writtenBy(ctx, writer).map((path) => `W\t${path}`) : [];
  ctx.fs.writeText(`${ctx.dir}/${writer.name}-changes.md`, [...state.listed, ...written].map((line) => `${line}\n`).join(""));
  ctx.fs.remove(`${ctx.dir}/${writer.notes}`);
  state.seq += 1;
  const id = `${writer.name}.${state.seq}`;
  state.waiting.push(id);
  ctx.out.push({ agent: writer.agent, id, model: "", lines: [...writer.brief(ctx), ...(over > 0 ? [`take off: ${over} bytes`] : [])] });
}

/**
 * The change list of the run, `<status>\t<path>` lines: what its commits hold, then the run's paths that still differ
 * from HEAD: none of `before` and recorded by the hook, named by a FILES: line, named by the plan or handed to a commit;
 * of `before`, only those the hook recorded or a FILES: line named. No other dirty path.
 */
function changeList(ctx: Ctx): string[] {
  const { state } = ctx;
  const status = (path: string): string => (!ctx.fs.exists(`${ctx.root}/${path}`) ? "D" : ctx.git.sizeAtHead(ctx.root, path) === null ? "A" : "M");
  const committed = lines(ctx.git.changes(ctx.root, state.base));
  const held = committed.flatMap((line) => line.split("\t").slice(1));
  const dirty = runDirty(ctx.git.dirty(ctx.root, ["."])).filter((path) => !held.includes(path));
  const reported = reportedOf(ctx);
  const own = [...state.handed, ...plannedOf(ctx, dirty)];
  const run = dirty.filter((path) => covers(reported, path) || (!state.before.includes(path) && covers(own, path)));
  return [...committed, ...run.map((path) => `${status(path)}\t${path}`)];
}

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
  state.mark = { record: state.record === undefined ? 0 : recordLength(ctx.fs, ctx.root, state.record), changed: lines(ctx.fs.readText(changedFile(ctx))).length };
  if (state.listed.length > 0) sendWriter(ctx, MEMORY);
  if (rulesOn(ctx.fs.readText(configPath(ctx.root))) && matchingRules(ctx, state.listed.join("\n")).length > 0) sendWriter(ctx, RULES);
  if (!isAwaited(ctx, "rules.")) startChecks(ctx);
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
  if (id.startsWith("checks.")) (state.checks ??= { red: false, files: [], record: 0 }).back = { word, files: value };
  else {
    writerEvent(ctx, id, word, value);
    if (id.startsWith("rules.") && !isAwaited(ctx, "rules.")) startChecks(ctx);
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
    retry: (over) => sendWriter(ctx, writer, over),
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
    // A rule file emptied to zero bytes is removed, then its directory once empty.
    if (name === "rules") removeEmptied(tree, own);
    const mine = own.filter((path) => writer.may(tree, path));
    const left = [...files.bad, ...own.filter((path) => !writer.may(tree, path))];
    if (mine.length > 0) note(`- ${name} | updated | ${mine.join(", ")}`);
    if (left.length > 0) note(`- ${name} | left in the tree, outside what this step may write | ${left.join(", ")}`);
  } else if (word === "NONE") note(`- ${name} | nothing to update`);
  else note(`- ${name} | the writer returned ${word}`);
}

/** Both files of a check: its own and its rule file. */
const filesOfCheck = (id: string): string[] => [checkFile(id), checkRule(id)];

/** Both files of the check a path belongs to; the path alone when it belongs to none. */
const pairOf = (path: string): string[] => {
  const id = checkIdOf(path);
  return id === null ? [path] : filesOfCheck(id);
};

/** The copy of the checks and, beside it, of their rule files as they were before the check-writer. */
const checksCopy = (ctx: Ctx): string => `${ctx.dir}/checks-before`;
/** The check-writer's note: its rulings, the classes it names and what it did about those that recur. */
const checksNote = (ctx: Ctx): string => `${ctx.dir}/checks.md`;

const findingsOf = (ctx: Ctx): Finding[] => ctx.state.findings ?? [];

/** The run as the register names it: `<change>-<P dir>`, as a Full build. */
const buildName = (ctx: Ctx): string => phaseDirOfRun(ctx).split("/").slice(-2).join("-");

/** True when the check-writer has work in this run: a report of an outdated check or a finding of the review, the runner installed and `build.checks` on. */
const settlesChecks = (ctx: Ctx): boolean => ((ctx.state.outdated ?? []).length > 0 || findingsOf(ctx).length > 0) && ctx.fs.exists(`${ctx.root}/${RUNNER}`) && checksOn(ctx.fs.readText(configPath(ctx.root)));

/** The reports whose check existed before the check-writer: an id naming no check, or the runner, is nobody's to settle. Read from the copy, which its removals leave whole. */
const reportsToSettle = (ctx: Ctx): Outdated[] => (ctx.state.outdated ?? []).filter(({ check }) => ctx.fs.exists(keptCheckFile(checksCopy(ctx), check)));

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
  if (state.open === "" && !startChecks(ctx)) extensions(ctx);
}

/** Copies the checks and sends the check-writer with the reports of outdated checks and the findings of the review; false with no report it may rule on and no finding. */
function startChecks(ctx: Ctx): boolean {
  const { state, runner, root } = ctx;
  if (!settlesChecks(ctx)) return false;
  runner.save(root, checksCopy(ctx));
  const findings = findingsOf(ctx);
  if (reportsToSettle(ctx).length === 0 && findings.length === 0) return false;
  state.checks = { red: false, files: [], record: state.record === undefined ? 0 : recordLength(ctx.fs, root, state.record) };
  ctx.fs.writeText(`${ctx.dir}/checks-changes.md`, changeList(ctx).map((line) => `${line}\n`).join(""));
  if (findings.length > 0) ctx.fs.writeText(`${ctx.dir}/checks-findings.md`, fixText(findings.map(({ text }) => text)));
  const brief = [
    `root: ${root}`,
    `runner: ${root}/${RUNNER}`,
    `spec: ${ctx.plan}`,
    `changes: ${ctx.dir}/checks-changes.md`,
    ...reportsToSettle(ctx).map(({ check, reason }) => `outdated: ${check} | ${reason}`),
    // The plan's path names no build: the writer is told which lines of the register are of another one.
    ...(findings.length > 0 ? [`findings: ${ctx.dir}/checks-findings.md`, `register: ${root}/${REGISTER}`, `build: ${buildName(ctx)}`] : []),
    `note: ${checksNote(ctx)}`,
  ];
  ctx.fs.writeText(`${ctx.dir}/checks-brief.md`, `${brief.join("\n")}\n`);
  sendCheckWriter(ctx);
  return true;
}

/** Sends the check-writer, awaited in `waiting` beside the other writers; `red`, the log of its red run, makes it the one correction attempt. */
function sendCheckWriter(ctx: Ctx, red?: string): void {
  const { state } = ctx;
  state.seq += 1;
  const id = `checks.${state.seq}`;
  if (state.step === "writers") state.waiting.push(id);
  else state.open = id;
  ctx.out.push({ agent: "viber:check-writer", id, model: "", lines: [`brief: ${ctx.dir}/checks-brief.md`, ...(red === undefined ? [] : [`red: ${red}`])] });
}

/**
 * Takes the lines of `caught`, the classes a check now catches, out of the register and writes one for each other class
 * the check-writer's note names, dated by `start`; its path when the text changed.
 */
function register(ctx: Ctx, caught: string[]): string[] {
  const path = `${ctx.root}/${REGISTER}`;
  const old = ctx.fs.readText(path);
  const named = findingsOf(ctx).length === 0 ? [] : classesIn(ctx.fs.readText(checksNote(ctx)) ?? "", ctx.root);
  const rest = old === null ? null : withoutClasses(old, caught);
  const text = withClasses(rest, named.filter(({ name }) => !caught.includes(name)), (ctx.state.started ?? ctx.now().toISOString()).slice(0, 10), buildName(ctx));
  if (text === (old ?? "")) return [];
  ctx.fs.writeText(path, text);
  return [REGISTER];
}

/**
 * The return of the check-writer, by the rules of the Full flow (`checksEvent`, build-close.ts). A check and its rule
 * file are one: claimed, put back, undone and committed together. Whatever its word but `STOPPED`, the script runs the
 * checks itself and verifies the pair of each check the writer settled, a mismatch being red as a failing check is:
 * proven, the rulings stand and its files wait for the commit after the finalizer; red, it is sent back once; red
 * again, its files go back to the copy and only a ruling that changed nothing (`kept`) stands. A new check stands only for a class the register holds from another build, at most MAX_NEW_CHECKS of
 * them; with neither a report nor such a check no file of it stands and nothing is to prove. The register, the script's
 * alone, is written last, red or not: a line of a class found needs no proof, one leaves it only with the proven check.
 */
function checksEvent(ctx: Ctx, word: string, value: string): void {
  const { root, runner, state } = ctx;
  const step: ChecksStep = state.checks ?? { red: false, files: [], record: 0 };
  state.checks = step;
  const named = pathsOf(root, value).filter((path) => path !== "none");
  const inStep = (path: string): boolean => path.startsWith(`${CHECKS_DIR}/`) || isCheckRule(path);
  const outside = named.filter((path) => !inStep(path));
  if (outside.length > 0) state.notes.push(`${CHECKS_NOTE}not committed, outside what this step may write | ${outside.join(", ")}`);
  step.files = [...new Set([...step.files, ...named.filter(inStep)])];

  const reports = reportsToSettle(ctx);
  const note = ctx.fs.readText(checksNote(ctx)) ?? "";
  // Its files: recorded since the step was entered, named by a return, or a check it rules on, which it may remove through Bash; with either file of a pair the other. A parallel edit of the user is none.
  const recorded = state.record === undefined ? [] : recordedPaths(ctx.fs, root, state.record, step.record);
  const claimed = new Set([...recorded, ...step.files, ...reports.map(({ check }) => checkFile(check))].flatMap(pairOf));
  const mine = (): string[] => runner.changed(root, checksCopy(ctx)).filter((path) => claimed.has(path));
  const putBack = (paths: string[]): string[] => paths.flatMap((path) => runner.restore(root, checksCopy(ctx), path));

  if (word === "STOPPED") {
    state.stops = [...(state.stops ?? []), CHECKS_STOP];
    putBack(mine());
    return extensions(ctx);
  }
  if (word !== "DONE") state.notes.push(`${CHECKS_NOTE}the writer returned ${word}`);

  // The register goes back first: what recurs is read from the script's own lines, never from one the writer wrote.
  putBack(mine().filter((path) => path === REGISTER));
  const recurring = findingsOf(ctx).length === 0 ? [] : recurrencesIn(note, ctx.fs.readText(`${root}/${REGISTER}`) ?? "", buildName(ctx));
  const standing = recurring.flatMap((each) => ("check" in each && ctx.fs.exists(`${root}/${checkFile(each.check)}`) ? [each] : []));
  // The copy tells a new check, not the word of the note.
  const created = [...new Set(standing.map(({ check }) => check).filter((id) => !ctx.fs.exists(keptCheckFile(checksCopy(ctx), id))))];
  for (const path of created.flatMap(filesOfCheck)) claimed.add(path);
  const added = created.slice(0, MAX_NEW_CHECKS);
  const over = created.slice(MAX_NEW_CHECKS);
  const uncaught = (name: string, reason: string): void => void state.notes.push(`${CHECKS_NOTE}no check for a recurring problem | ${name} | ${reason}`);
  // Noted now: after a red run the second return finds the file gone.
  for (const { name, check } of standing.filter((each) => over.includes(each.check))) uncaught(name, `${check} taken back, a build adds at most ${MAX_NEW_CHECKS}`);

  // A ruling the tree contradicts is none.
  const rulings = new Map([...rulingsIn(note)].filter(([id, { kind }]) => ctx.fs.exists(`${root}/${checkFile(id)}`) === (kind !== "removed")));
  const kindOf = (id: string): string | undefined => rulings.get(id)?.kind;
  // A check, or its rule file, it changed without ruling so, one it says it kept included, or added for no class that recurs goes back before the run; so does the runner, which proves nothing once changed.
  const settledIds = [...reports.map(({ check }) => check).filter((id) => kindOf(id) === "corrected" || kindOf(id) === "removed"), ...added];
  const settled = settledIds.flatMap(filesOfCheck);
  const idle = reports.length === 0 && added.length === 0;
  const unasked = mine().filter((path) => path !== RUNNER && (idle || ((path.endsWith(".mts") || isCheckRule(path)) && !settled.includes(path))));
  // The note was written for the changed text: what is back proves nothing about a class, after a red run neither.
  step.reverted = [...new Set([...(step.reverted ?? []), ...unasked.filter((path) => path.endsWith(".mts") && ctx.fs.exists(`${checksCopy(ctx)}/${path.slice(CHECKS_DIR.length + 1)}`))])];
  putBack([RUNNER, ...unasked]);

  const run = runner.run(root);
  // Only the pairs it settled: a mismatch on any other check stood before it, or went back above.
  const wrong = runner.mismatches(root, settledIds);
  const output = `${run.output}${wrong.map((line) => `${line}\n`).join("")}`;
  const failing = failingChecks(output);
  // A check kept although violated is no red result, nor is one no report is about that is red without its work too: red before it, or by a writer beside it.
  const ruledOn = reports.map(({ check }) => check);
  const excused = ruledOn.filter((id) => kindOf(id) === "kept");
  if (!idle && failing.some((id) => !ruledOn.includes(id))) excused.push(...failingWithout(runner, root, checksCopy(ctx), mine()).filter((id) => !ruledOn.includes(id)));
  const proven = idle || (wrong.length === 0 && isProven(run, excused));
  if (!proven && !step.red) {
    step.red = true;
    const log = `${ctx.dir}/checks-red.log`;
    ctx.fs.writeText(log, output);
    state.notes.push(`${CHECKS_NOTE}red after the check-writer, dispatched once more`);
    return sendCheckWriter(ctx, log);
  }
  if (!proven) {
    step.undone = putBack(mine());
    state.notes.push(undoneNote(step.undone, failing.filter((id) => !excused.includes(id))));
  }
  for (const report of reports) {
    const ruling = rulings.get(report.check);
    if (ruling === undefined || (!proven && ruling.kind !== "kept")) continue;
    report.ruling = ruling.kind === "kept" && failing.includes(report.check) ? { ...ruling, violated: true } : ruling;
  }
  // A check that stands takes its class off the register: a new one kept, or one that was there, not put back, and catches it.
  const reverted = (step.reverted ?? []).filter((path) => !settled.includes(path));
  const takenBack = standing.filter(({ check }) => reverted.includes(checkFile(check)));
  for (const { name, check } of takenBack) uncaught(name, `the change to ${check} taken back, a check that was there changes only when reported as outdated`);
  const caught = proven ? standing.filter((each) => !over.includes(each.check) && !takenBack.includes(each)) : [];
  for (const { name, check, known } of caught) {
    state.notes.push(added.includes(check) ? `${CHECKS_NOTE}written for a recurring problem | ${check} | ${name} | old violations: ${known ?? "not stated"}` : `${CHECKS_NOTE}a recurring problem is already caught | ${check} | ${name}`);
  }
  for (const each of recurring) if ("refused" in each) uncaught(each.name, each.refused);
  const files = [...new Set([...(proven ? mine() : []), ...register(ctx, caught.map(({ name }) => name))])];
  if (files.length > 0) {
    const user = files.filter((path) => state.before.includes(path));
    // Both files of a pair or neither: one beside a file of the user stays out with it.
    const beside = files.filter((path) => !state.before.includes(path) && pairOf(path).some((each) => state.before.includes(each)));
    if (user.length > 0) state.notes.push(`${CHECKS_NOTE}not committed, the user's file before the run | ${user.join(", ")}`);
    if (beside.length > 0) state.notes.push(`${CHECKS_NOTE}not committed, the other file of its pair is the user's before the run | ${beside.join(", ")}`);
    step.accepted = files.filter((path) => !user.includes(path) && !beside.includes(path));
    // The run's paths from here on, one removed through Bash too: END names one left uncommitted.
    addChanged(ctx, files.join(","));
  }
  extensions(ctx);
}

const FIX_STOP = "- fix | stopped by the user";
/** The results of the findings a fix that returned `DONE` left. */
const LEFT_RESULTS = ["not fixed, left by the coder", "not fixed, disputed by the coder"];
/** The outcome's line over the findings of one result, as the Full flow words it. */
const reviewLine = (result: string): string => `- code review | ${result}:`;
const CHECKS_STOP = `${CHECKS_NOTE}stopped by the user`;

const SUBJECT = { tests: TESTS_COMMIT, fix: "The fix of the findings is", commit: "The writers' files are" };

/** Writes the state for the next call; false when it could not be written. */
const saveState = (ctx: Ctx): boolean => ctx.fs.writeText(`${ctx.dir}/state.json`, `${JSON.stringify(ctx.state, null, 2)}\n`);

/** Asks the commit skill for the commit of the step in flight, the paths as the skill's arguments. */
function sendCommit(ctx: Ctx, paths: string[]): void {
  const { state } = ctx;
  state.seq += 1;
  state.open = `commit.${state.seq}`;
  state.head = ctx.git.head(ctx.root) ?? "";
  state.commit = paths;
  state.handed.push(...paths.filter((path) => !state.handed.includes(path)));
  ctx.out.push({ kind: "skill", agent: "viber:commit", id: state.open, model: "", lines: [paths.join(" ")] });
}

/**
 * A coder step returned `DONE`, or did not finish: the commit of the run's paths left in the tree, none of `before`:
 * those the hook recorded, a FILES: line named or the plan names, never a check git could not restore. No such path: the next step at once.
 */
function commitStep(ctx: Ctx): void {
  const dirty = runDirty(ctx.git.dirty(ctx.root, ["."]));
  const paths = withoutChecks(ctx, changePaths(dirty, ctx.state.before, [...writtenOf(ctx), ...plannedOf(ctx, dirty)]));
  if (paths.length === 0) advance(ctx);
  else sendCommit(ctx, paths);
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

/** The place between the finalizer and the end: the commit of the files the writers wrote and may write, of those the extensions reported that differ from HEAD, of the check-writer's proven work and the register, of the outcome with the mockup and intent.md, and of the changes moved to the directory of their year. No such file: the end. */
function commitWriters(ctx: Ctx): void {
  const dirty = runDirty(ctx.git.dirty(ctx.root, ["."]));
  const outcome = outcomeFiles(ctx, dirty);
  const extended = ctx.state.written.filter((path) => dirty.includes(path));
  const settled = (ctx.state.checks?.accepted ?? []).filter((path) => dirty.includes(path));
  const written = [...new Set([...writtenBy(ctx, MEMORY), ...writtenBy(ctx, RULES).filter((path) => RULES.may(ctx, path)), ...settled, ...extended, ...outcome])].filter(listable);
  const paths = tidy(ctx, written, dirty);
  ctx.state.step = "commit";
  if (paths.length === 0) finish(ctx);
  else sendCommit(ctx, paths);
}

/** The commit skill's return, whatever it says: the commit is made when HEAD moved. Then the step after the one it closes, or the end. */
function commitEvent(ctx: Ctx): void {
  const { state } = ctx;
  const closing = state.step === "commit";
  const subject = closing ? SUBJECT.commit : state.failed !== undefined ? "The step that did not finish is" : state.step === "stage" ? `Stage ${ctx.stages[state.stage].num} is` : SUBJECT[state.step as keyof typeof SUBJECT];
  state.committed.push(commitLine(subject, state.head ?? "", ctx.git.head(ctx.root)));
  delete state.commit;
  if (closing) finish(ctx);
  else advance(ctx);
}

/** A coder step is closed, its commit returned or not needed: the next stage, the final test run, the review, or after the fix the writers; after a stage that did not finish, the outcome. */
function advance(ctx: Ctx): void {
  const { state } = ctx;
  // The stage is closed, done or not: its time ends with its commit.
  const timed = state.step === "stage" ? state.times?.[state.stage] : undefined;
  if (timed !== undefined) timed.ended ??= ctx.now().toISOString();
  if (state.failed !== undefined) return finalize(ctx);
  if (state.step === "fix") {
    state.fixed = !(state.stops ?? []).includes(FIX_STOP) && state.fixFailed === undefined;
    return writers(ctx);
  }
  if (state.step === "tests") {
    state.tested = !(state.stops ?? []).includes(TESTS_STOP) && state.testsFailed === undefined;
    state.step = "review";
  } else {
    state.stage += 1;
    if (state.stage === ctx.stages.length) state.step = "tests";
  }
  send(ctx);
}

/** The findings of the review the fix is about, as list items: the `important` ones kept on its return. */
const importantOf = (ctx: Ctx): string[] => findingsOf(ctx).map(({ text }) => text).filter((text) => text.startsWith("- important |"));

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

/** The fix returned `DONE`: its report names the findings it left standing, for the supplementary phase, and those it proved wrong, no problem for the register either. It ran the tests again: a final test run that did not finish counts no more. */
function closeFix(ctx: Ctx, report: string | null): void {
  const { state } = ctx;
  const { fixed, unfixed, disputed, notes } = fixResults(importantOf(ctx), report);
  noteReview(state, "fixed, not reviewed again", fixed);
  noteReview(state, LEFT_RESULTS[0], unfixed);
  noteReview(state, LEFT_RESULTS[1], disputed);
  if (notes.length > 0) (state.reviewed ??= []).push(...notes);
  if (unfixed.length > 0) state.unfixed = unfixed;
  if (disputed.length > 0) state.findings = findingsOf(ctx).filter(({ text }) => !disputed.includes(text));
  if (state.testsFailed === undefined) return;
  delete state.testsFailed;
  state.tested = !(state.stops ?? []).includes(TESTS_STOP);
}

/**
 * A coder step returned no `DONE` twice in a row: no user is asked, and what it left in the tree is committed. A stage
 * ends the run: its lines head END and the outcome, the steps after it are not run, and END names the intent run that
 * goes on from the outcome. After the final test run or the fix the next step follows, its lines a `test` problem.
 */
function fail(ctx: Ctx, word: string): void {
  const { state } = ctx;
  const reason = lines(ctx.fs.readText(blockedFile(ctx)));
  const why = reason.length === 0 ? ["No reason was written."] : reason;
  if (state.step === "stage") state.failed = [`Stage ${ctx.stages[state.stage].num} did not finish after a second try.`, ...why];
  else if (state.step === "tests") state.testsFailed = [TESTS_FAILED, ...why];
  else {
    state.fixFailed = ["The fix of the findings did not finish after a second try.", ...why];
    leaveFindings(ctx, `not fixed, the coder returned ${word}`);
  }
  // The next step has tries of its own.
  state.tries = 0;
  commitStep(ctx);
}

/** A stage coder the user stopped: no second try, the close of a stage that did not finish, its reason the stop. */
function stopped(ctx: Ctx): void {
  const { state } = ctx;
  state.failed = [`Stage ${ctx.stages[state.stage].num} was stopped by the user.`, "Stopped by the user."];
  commitStep(ctx);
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
  state.stops = [...(state.stops ?? []), note];
  state.notes.push(note);
  state.tries = 0;
  commitStep(ctx);
}

/** The awaited return: its word moves the run on. */
function event(ctx: Ctx, id: string, word: string, value: string): void {
  const { state } = ctx;
  if (state.commit !== undefined) return commitEvent(ctx);
  if (state.step === "writers") return writersEvent(ctx, id, word, value);
  if (state.step === "checks") return checksEvent(ctx, word, value);
  if (state.step === "extensions") return extensionEvent(ctx, id, word, value);
  if (state.step === "finalize") return finalizeEvent(ctx);
  if (state.step === "review") {
    const read = word === "FOUND" ? /^(\d+)\s+(\d+)$/.exec(value.trim()) : null;
    const numbers = read === null ? null : { count: Number(read[1]), important: Number(read[2]) };
    // Kept now: the coder of the fix works on the file next.
    const report = ctx.fs.readText(ctx.review);
    const found = reviewFindings(report);
    const kept = findingTexts(found, "important", "pre_existing");
    if (kept.length > 0) state.findings = withFindings(findingsOf(ctx), "review", kept);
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
  // Every coder return, whatever its word: its changes to checks are gone before the commit, a second try or the next step.
  addChanged(ctx, restoreCoderChecks(ctx, value));
  // The report is read on every return of its dispatch, whatever the word: the outdated checks of any coder, the judged failures of the final test run and the fix.
  const report = ctx.fs.readText(reportFile(ctx, id));
  const outdated = applyOutdated(state.outdated ?? [], report);
  if (outdated.length > 0) state.outdated = outdated;
  if (state.step === "tests" || state.step === "fix") state.judged = applyReport(listsOf(state), report).judged;
  if (word === "STOPPED" && state.step === "stage") return stopped(ctx);
  if (word === "STOPPED") return stoppedAndGoOn(ctx);
  if (word !== "DONE") {
    // `BLOCKED` and a lost return alike: the same block once more, whose coder reads the first one's reason.
    state.tries += 1;
    if (state.tries < MAX_TRIES) send(ctx);
    else fail(ctx, word);
    return;
  }
  state.tries = 0;
  if (state.step === "fix") closeFix(ctx, report);
  commitStep(ctx);
}

/** Where a run of a session keeps its files. */
interface Place {
  root: string;
  dir: string;
  review: string;
  stateFile: string;
}

/** Begins a run: chooses its phase directory, clears what an earlier run of the session left and opens the record. The refusal of a start that cannot, a choice refused leaving everything as it was. */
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
  // No resume: a start clears what an earlier run of this session left.
  fs.remove(dir);
  fs.remove(review);
  // One mockup a change, beside its phase directories: a later phase naming it finds it there, another one replaces it.
  const drawn = mockupText === null ? null : `${place.change}/${MOCKUP}`;
  if (drawn !== null && fs.readText(`${root}/${drawn}`) !== mockupText && !fs.writeText(`${root}/${drawn}`, mockupText ?? "")) return refuse(`simple.sh: cannot write ${root}/${drawn}`);
  // The plan's failing test, understanding and mockup are the run's own: left out of `before`, the commit of the test's stage and that of the outcome take them.
  const test = testOf(text);
  const state = freshState(git.dirty(root, ["."]).map((path) => path.replaceAll("\\", "/")).filter((path) => !path.startsWith(".temp/") && path !== test && path !== place.understanding && path !== drawn), base, at.toISOString());
  state.record = record;
  state.phaseDir = `${place.change}/${place.dir}`;
  state.phases = place.phases;
  if (place.understanding !== null) state.understanding = place.understanding;
  if (drawn !== null) state.mockup = drawn;
  // Written after `before` is read: the phases file the run writes is the run's, taken by the commit of the first stage.
  if (place.write !== null && place.phases !== null && !fs.writeText(`${root}/${place.phases}`, place.write)) return refuse(`simple.sh: cannot write ${root}/${place.phases}`);
  // The plan's failing test heads the changed list: the final test run runs it whether or not a stage edits it.
  if (!fs.writeText(`${dir}/changed.md`, test === null ? "" : `${test}\n`)) return refuse(`simple.sh: cannot write ${dir}/changed.md`);
  if (!fs.writeText(`${dir}/before.md`, state.before.map((path) => `${path}\n`).join(""))) return refuse(`simple.sh: cannot write ${dir}/before.md`);
  // Begun anew: a record a run left open with no END counts for nothing.
  if (!openRecord(fs, root, record)) return refuse(`simple.sh: cannot write ${recordFile(root, record)}`);
  return state;
}

/** The state of the session's run; the refusal of one that cannot be read or was never started. */
function resume({ root, dir, stateFile }: Place, fs: Fs): State | Result {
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

/** One call of simple.ts. Never throws. */
export function runSimple(argv: string[], rawCwd: string, ports: Ports): Result {
  const { fs, git, runner, tree, now = () => new Date() } = ports;
  const starting = argv[2] === "start";
  if (starting && argv.length === 3) return refuse("simple.sh: start takes the record id: simple.sh <plan> <session-id> start <record-id>");
  if (starting ? argv.length !== 4 : argv.length !== 4 && argv.length !== 5) return refuse(USAGE);
  const session = argv[1].trim();
  if (!/^[A-Za-z0-9._-]+$/.test(session) || /^\.+$/.test(session)) return refuse(`simple.sh: ${argv[1]} is no session id`);
  const record = starting ? argv[3].trim() : "";
  if (starting && recordFile("/", record) === null) return refuse(`simple.sh: ${argv[3]} is no record id`);
  const cwd = rawCwd.replaceAll("\\", "/").replace(/\/$/, "");
  const root = tree.root(cwd);

  const slashed = argv[0].replaceAll("\\", "/");
  const plan = isAbsolutePath(slashed) ? slashed : `${cwd}/${slashed}`;
  const text = fs.readText(plan);
  if (text === null) return refuse(`simple.sh: cannot read the plan ${argv[0]}`);
  if (starting && unclosedBlock(text)) return refuse(`simple.sh: ${argv[0]} holds a code block that is never closed`);
  const stages = parseStages(text);
  if (stages.length === 0) return refuse(`simple.sh: ${argv[0]} holds no stage heading '## <n>. <goal>'`);

  const dir = `${root}/.temp/viber/${session}/simple`;
  const place: Place = { root, dir, review: `${root}/.temp/viber/${session}/code-review/review.md`, stateFile: `${dir}/state.json` };
  const state = starting ? begin(place, text, stages, record, now(), ports) : resume(place, fs);
  if ("exit" in state) return state;

  const ctx: Ctx = { root, plan, text, stages, dir, review: place.review, state, fs, git, runner, files: () => tree.files(root), now, out: [] };
  // A start lists every entry: the session holds none of them.
  const yaml = fs.readText(configPath(root));
  const rules = rulesOn(yaml);
  const extended = extensionSteps(yaml).steps.length > 0;
  const before = starting ? [] : listOf(state, stages, rules, settlesChecks(ctx), extended);
  const answer = aside(argv.slice(2), [state.open, ...state.waiting].filter((id) => id !== ""), before);
  if (answer !== null) return answer;
  if (starting) send(ctx);
  else {
    const id = argv[2].trim();
    if (state.step === "writers" || state.step === "extensions" ? state.waiting.includes(id) : state.step !== "end" && id === state.open) event(ctx, id, argv[3].trim().toUpperCase(), argv[4] ?? "");
  }

  givePrompts(ctx.out, `${dir}/prompts`, root, fs);
  if (!saveState(ctx)) return refuse(`simple.sh: cannot write ${place.stateFile}`);
  if (state.step === "end") return said(["END", ...state.end]);
  return printed(ctx.out, listOf(state, stages, rules, settlesChecks(ctx), extended).filter((line) => !before.includes(line)));
}
