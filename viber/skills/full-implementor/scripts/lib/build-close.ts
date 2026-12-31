/*
 * build-close.ts - the close of a run, entered once every task is done (a run
 * with one that is not is interrupted instead): the final review, the tests, the project memory, the project
 * rules and the QA scenarios together, beside them, once the rules are done, the
 * checks reported as outdated, the register of recurring problems and the checks
 * of those that recur, the host's extensions, the summary, then the end, one step after the other. The close
 * first commits what the tasks left in the tree; the end strips every run of its work files and commits its phase directory where it lies,
 * with the finished changes of before the year directories, which it moves there (spec-years.ts).
 */

import { createHash } from "node:crypto";
import type { Block } from "../../../../scripts/lib/build-call.ts";
import { isCheckPath, judgeChecks } from "../../../../scripts/lib/check-judgement.ts";
import { checkFile, CHECKS_DIR, isOutdated, keptCheckFile, keptSentences, outdatedSentences, restoreSentences, RUNNER, undoneSentence, type Outdated } from "../../../../scripts/lib/checks.ts";
import { REGISTER } from "../../../../scripts/lib/findings-register.ts";
import { CHECKS_COMMAND, resultSentences } from "../../../../scripts/lib/final-test-run.ts";
import { CHECKS, EXTENSIONS, FINAL_REVIEW, FINAL_TEST_RUN, FINALIZE, MEMORY as MEMORY_SUBJECT, QA, RULES as RULES_SUBJECT } from "../../../../scripts/lib/step-subjects.ts";
import { interruptedLines } from "../../../../scripts/lib/run-interruption.ts";
import { isCheckRule, VIBER_DIR } from "../../../../scripts/lib/rule-globs.ts";
import { firstUnbuilt, headingsOf, phaseDirOf, phasesFileOf } from "../../../../scripts/lib/phase-dir.ts";
import { isReportedOnly, problemLine, supplementaryPhase, withPhasesLine, withUnresolved, type Problem } from "../../../../scripts/lib/unresolved-phase.ts";
import { applyTidy, planTidy, tidyLines, tidyPaths, type Tidy } from "../../../../scripts/lib/spec-years.ts";
import { configPath, extensionSteps, gatesLine, nextExtensions, qaOn, rulesOn, specificationsOf } from "./build-config.ts";
import { endRecord, markRecord, recordedSince } from "./build-record.ts";
import { fixText, readFindings } from "./build-findings.ts";
import { hintLines } from "./build-hint.ts";
import { claimStrays, CODER_LOST, committedHere, readFiles, restoreCoderChecks, REVIEWER_LOST, taskEvent, untakenPaths, withoutChecks } from "./build-tasks.ts";
import { growthOf, overLines, writerPaths } from "./build-growth.ts";
import { isStepRule, matchingRules } from "./build-rules.ts";
import { MEMORY_WRITER, RULES_WRITER, withinLimit, type LimitedWriter } from "./build-writers.ts";
import { isMemoryFile } from "../../../memory/scripts/lib/memory-file.ts";
import { inTemp, isProjectDoc } from "../../../simple-implementor/scripts/lib/simple-commit.ts";
import { fixResults } from "../../../simple-implementor/scripts/lib/simple-report.ts";
import { findingProblems, findingTexts, REVIEW_FORMAT, REVIEW_KINDS, reviewFindings, reviewNotes } from "../../../simple-implementor/scripts/lib/simple-review.ts";
import { buildOwn, commitRun, decisionsOf, endLeftLines, freshTask, inRepo, judgedOf, keepFindings, keepOutdated, leftOf, markBuilt, mockupRel, named, nextPhase, ownCommit, phaseCount, phaseLeftLine, phasesRel, rel, renderOutcome, runLabel, runLeftOf, runOf, settlesChecks, statusOf, timeLines, under, unmarkBuilt, UNFINISHED_LINE, type ChecksStep, type CloseCommit, type Ctx, type OwnTree, type Step } from "./build-state.ts";

// Repair rounds after failing tests: a suite still red after two is reported, never looped on.
const MAX_REPAIRS = 2;
// What a final test run without a readable verdict leaves for the supplementary phase.
const NO_VERDICT = "the final test run returned no verdict";
// The lines of a refused commit's output kept in the outcome: the cause stands at its top.
const REFUSAL_LINES = 20;

// The level of the code review: the first argument of code-review, else it reuses the level the user typed last.
const REVIEW_LEVEL = "high";
// The QA commit as its notes name it: its file is posted once it is made.
const QA_LABEL = "qa";
// The file the code review writes its findings to, in the work directory.
const CODE_REVIEW = "review/code-review.md";

/** The `- Not started | <command> | <reason>` lines of a tester's report as `<command> | <reason>`, each once. */
export const notStartedOf = (report: string): string[] => [...new Set([...report.matchAll(/^- Not started \| ([^|\n]*?) \| (.*\S)[ \t]*$/gm)].map((line) => `${line[1]} | ${line[2]}`))];

/** The test a judged entry `<test> | <kind> | <reason>` names. */
const judgedTest = (entry: string): string => entry.slice(0, entry.indexOf(" | "));

/** True when a failure line names a judged test: its fourth field is the test, or starts with it and a colon. */
const isJudged = (finding: string, judged: string[]): boolean => {
  const what = (finding.split("|")[3] ?? "").trim();
  return judged.some((entry) => what === judgedTest(entry) || what.startsWith(`${judgedTest(entry)}:`));
};

/** The test a failure line names: its fourth field up to the first colon. */
const testOf = (finding: string): string => (finding.split("|")[3] ?? "").split(":")[0].trim();

/** True for a failure nobody has to repair: a judged one, or a violation of a check a coder reported as outdated. */
const isSettled = (ctx: Ctx, finding: string): boolean => isJudged(finding, ctx.state.close.judged ?? []) || isOutdated(testOf(finding), ctx.state.outdated ?? []);

/** True for a finding of the code review in `close.found`: its severity tells it from a Critical or Minor one of the other reviewers. */
const isCodeReview = (finding: string): boolean => /^- (?:important|pre_existing) \|/.test(finding);

const note = (ctx: Ctx, ...lines: string[]): void => void ctx.state.close.notes.push(...lines);

/** Records what the build leaves for the supplementary phase. */
function leave(ctx: Ctx, ...problems: Problem[]): void {
  if (problems.length > 0) (ctx.state.close.problems ??= []).push(...problems);
}

/** Drops the recorded problems of a step that runs again. */
function forget(ctx: Ctx, stale: (problem: Problem) => boolean): void {
  const close = ctx.state.close;
  if (close.problems !== undefined) close.problems = close.problems.filter((problem) => !stale(problem));
}

/** The failures left as problems of the supplementary phase. */
const testProblems = (failures: string[]): Problem[] => failures.map((finding) => ({ kind: "test", detail: finding.replace(/^- Critical *\| */, "") }));

/** A step as the notes of the outcome name it, from the name its dispatch carries. */
const stepName = (name: string): string => (name === "final-review" ? "final review" : name.replace(/^ext\./, "extension "));

/** Notes a step the user stopped and records it for the supplementary phase. */
function stopped(ctx: Ctx, name: string): void {
  note(ctx, `- ${stepName(name)} | stopped by the user`);
  leave(ctx, { kind: "stopped", detail: stepName(name) });
}

/** Thrown when git cannot read the changes from base, its message the base: build-run.ts refuses the call, which writes no state. */
export class BaseUnreadable extends Error {}

function read(text: string | null, base: string): string {
  if (text === null) throw new BaseUnreadable(base);
  return text;
}

/** Awaits a new dispatch of the close and returns its id. */
function awaited(ctx: Ctx, name: string): string {
  const close = ctx.state.close;
  forget(ctx, ({ kind, detail }) => kind === "stopped" && detail === stepName(name));
  close.seq++;
  const id = `${name}.${close.seq}`;
  close.open.push(id);
  return id;
}

function send(ctx: Ctx, agent: string, name: string, lines: string[], model = "", effort?: Block["effort"]): void {
  ctx.out.push({ agent, id: awaited(ctx, name), model, ...(effort === undefined ? {} : { effort }), lines });
}

/**
 * Starts the built-in code review over the commits since base, as the final reviewer reads them. The build's own files stay
 * out, as they do of the change list: the run directory holds the plan or the spec, and the phases file and the mockup lie beside it, all of which this review does without (D6).
 */
function sendCodeReview(ctx: Ctx): void {
  const own = [inRepo(ctx) ? `${rel(ctx, ctx.specDir)}/` : null, phasesRel(ctx), mockupRel(ctx)].filter((path) => path !== null);
  const except = own.length === 0 ? "" : `, leaving out ${own.join(" and ")}`;
  const line = `${REVIEW_LEVEL} ${REVIEW_KINDS} review the whole diff that git diff ${ctx.state.base} HEAD prints${except}, write the result to one markdown file at ${ctx.work}/${CODE_REVIEW}, ${REVIEW_FORMAT}, and return only the number of findings and the number of them that are important`;
  ctx.fs.remove(`${ctx.work}/${CODE_REVIEW}`);
  ctx.out.push({ kind: "skill", agent: "code-review", id: awaited(ctx, "code-review"), model: "", lines: [line] });
}

/**
 * Writes the list of files the run changed so far to `file` of the work directory and returns it. The run directory, the
 * phases file and the mockup stay out: their files are the build's own. Each path of `written`, the writes of an agent's earlier try outside `before`, follows as a `W` line.
 */
function changes(ctx: Ctx, file = "changes.md", written: string[] = []): string {
  const list = read(ctx.git.changes(ctx.root, ctx.state.base), ctx.state.base)
    .split("\n")
    .filter((line) => !buildOwn(ctx, line.slice(line.indexOf("\t") + 1)))
    .join("\n");
  ctx.fs.writeText(`${ctx.work}/${file}`, `${[list, ...written.map((path) => `W\t${path}`)].filter((line) => line !== "").join("\n")}\n`);
  return list;
}

// The change list of each writer: its own work file, so one writer's retry never rewrites another's input.
const LIST = { memory: "memory-changes.md", rules: "rules-changes.md", qa: "qa-changes.md", checks: "checks-changes.md" };

/** The paths of a change list `changes` wrote, both of a rename. */
const pathsListed = (ctx: Ctx, file: string): string[] => (ctx.fs.readText(`${ctx.work}/${file}`) ?? "").split("\n").flatMap((line) => line.split("\t").slice(1));

/** A limited writer as this flow runs it. */
interface Limited extends LimitedWriter {
  /** The paths it wrote that differ from HEAD, none of `before` (R14: recorded since the step was entered, or the `named` of its `FILES:` line): measured, listed on a retry, restored. */
  paths: (ctx: Ctx, named: string[]) => string[];
  /** The brief lines before a retry's `take off:`. */
  brief: (ctx: Ctx) => string[];
  message: string;
  /** Runs on the reported paths outside `before` before the commit. */
  hook?: (ctx: Ctx, paths: string[]) => void;
}

const MEMORY: Limited = {
  ...MEMORY_WRITER,
  paths: (ctx, named) => writerPaths(ctx, "memory", [...named, ...keptHalf(ctx, "memory")]),
  brief: (ctx) => [`spec: ${ctx.spec}`, `notes: ${ctx.work}/notes`, `changes: ${ctx.work}/${LIST.memory}`, `suggest: ${ctx.work}/suggest.md`, ...overLines(ctx, pathsListed(ctx, LIST.memory))],
  message: "docs(viber): project memory",
  hook: (ctx, paths) => removeEmptied(ctx, paths),
};

const RULES: Limited = {
  ...RULES_WRITER,
  paths: (ctx, named) => writerPaths(ctx, "rules", [...named, ...keptHalf(ctx, "rules")]),
  brief: (ctx) => [`spec: ${ctx.spec}`, `changes: ${ctx.work}/${LIST.rules}`, `rules notes: ${ctx.work}/rules.md`],
  message: "docs(viber): project rules",
  hook: (ctx, paths) => removeEmptied(ctx, paths),
};

/** Sends a limited writer; `over`, the bytes of a first overrun, makes it the retry, `earlier` the writes of its earlier try, listed as `W`. */
function sendLimited(ctx: Ctx, writer: Limited, over = 0, earlier: string[] = []): void {
  changes(ctx, LIST[writer.name], earlier);
  ctx.fs.remove(`${ctx.work}/${writer.notes}`);
  send(ctx, writer.agent, writer.name, [...writer.brief(ctx), ...(over > 0 ? [`take off: ${over} bytes`] : [])]);
}

/** Sends a lost limited writer again, what it and an earlier try wrote listed as `W`; one lost on its retry is told anew what to take off. */
function resendLimited(ctx: Ctx, writer: Limited): void {
  const list = ctx.fs.readText(`${ctx.work}/${LIST[writer.name]}`) ?? "";
  const earlier = writer.paths(ctx, list.split("\n").flatMap((line) => (line.startsWith("W\t") ? [line.slice(2)] : [])));
  const retried = (ctx.state.close.overruns?.[writer.name] ?? 0) > 0;
  sendLimited(ctx, writer, retried ? Math.max(0, growthOf(ctx, earlier) - writer.limit) : 0, earlier);
}

// The file of the tasks' `Verify` commands with their declared results and of the command of the checks, handed to the tester.
const COMMANDS = "verify-commands.md";

/**
 * The `Verify` command of every task of the plan, whatever its `Tests`: a line `run: <command>` (the text before the
 * first ` => `), each command once in the order of its first task, then one `expect: <result>` line (the text after it)
 * for each different result the tasks declare for it. A command with no declared result has its `run:` line alone.
 * With the runner of the checks installed its command comes last, unless a task already names it; `build.checks` is not read.
 */
function commandsOf(ctx: Ctx): string {
  const expects = new Map<string, string[]>();
  for (const task of ctx.tasks) {
    const verify = task.fields.get("Verify")?.value ?? "";
    const at = verify.indexOf(" => ");
    const command = (at < 0 ? verify : verify.slice(0, at)).trim();
    if (command === "") continue;
    const results = expects.get(command) ?? [];
    expects.set(command, results);
    const result = at < 0 ? "" : verify.slice(at + 4).trim();
    if (result !== "" && !results.includes(result)) results.push(result);
  }
  if (ctx.fs.exists(`${ctx.root}/${RUNNER}`) && !expects.has(CHECKS_COMMAND)) expects.set(CHECKS_COMMAND, []);
  const lines = [...expects].flatMap(([command, results]) => [`run: ${command}`, ...results.map((result) => `expect: ${result}`)]);
  return lines.length === 0 ? "" : `${lines.join("\n")}\n`;
}

/**
 * The files a fix coder changed beyond its `FILES:` line (R13): those that differ from HEAD now, did not when it was sent
 * and the hook recorded after it was sent (the entries since the mark `key` of its dispatch, D8). With no record: none.
 */
const fresh = (ctx: Ctx, key: string): string[] => {
  const since = recordedSince(ctx.fs, ctx.root, ctx.name, key);
  return withoutChecks(ctx, leftOf(ctx)).filter((path) => !ctx.state.close.left.includes(path) && since.includes(path));
};

/** What an interrupted agent `name` left half-done, as kept by cutOff. */
const keptHalf = (ctx: Ctx, name: string): string[] => ctx.state.close.half?.[name] ?? [];

function dropHalf(ctx: Ctx, name: string): void {
  const { [name]: _, ...rest } = ctx.state.close.half ?? {};
  if (Object.keys(rest).length > 0) ctx.state.close.half = rest;
  else delete ctx.state.close.half;
}

/** The files that differ from HEAD and may be a fix coder's: none of `before`, the user's own, unless a task committed it. */
function fixable(ctx: Ctx): string[] {
  const shared = (ctx.state.before ?? []).filter((path) => committedHere(ctx, path));
  return withoutChecks(ctx, [...leftOf(ctx), ...(shared.length === 0 ? [] : ctx.git.dirty(ctx.root, shared))]);
}

/** The files an interrupted fix coder left half-done that still differ from HEAD: the next one continues from them and its commit takes them. */
const halfOf = (ctx: Ctx, name: string): string[] => fixable(ctx).filter((path) => keptHalf(ctx, name).includes(path));

/** The files of `fixable` a fix coder wrote since its dispatch, one an earlier fix coder had left changed included. */
function writtenBy(ctx: Ctx, name: string): string[] {
  const since = recordedSince(ctx.fs, ctx.root, ctx.name, name);
  return fixable(ctx).filter((path) => since.includes(path));
}

function halfLine(ctx: Ctx, name: string): string[] {
  const half = halfOf(ctx, name);
  return half.length === 0 ? [] : [`half-done: ${half.join(", ")}`];
}

/**
 * Commits the reported files `keep` lets through, and `more`, with the run's own files and the work files `own` names.
 * A file of `before` is noted and left, unless a task committed it: HEAD then holds the user's change already.
 * A project document is noted and left too. None of them changed: no commit. A refusal is noted and the change stays in the tree.
 */
function commitFiles(ctx: Ctx, label: string, message: string, files: { paths: string[]; bad: string[] }, own: string[], keep: (path: string) => boolean = () => true, more: string[] = []): void {
  const user = files.paths.filter((path) => (ctx.state.before ?? []).includes(path) && !committedHere(ctx, path));
  if (user.length > 0) note(ctx, `- ${label} | not committed, the user's file before the run | ${user.join(", ")}`);
  const ours = files.paths.filter((path) => !user.includes(path));
  const keeps = (path: string): boolean => keep(path) && !isProjectDoc(path);
  const left = [...files.bad, ...ours.filter((path) => !keeps(path))];
  if (left.length > 0) note(ctx, `- ${label} | not committed, outside what this step may write | ${left.join(", ")}`);
  const kept = [...new Set([...ours.filter(keeps), ...more])];
  makeCommit(ctx, { label, message, paths: kept, own });
}

/** Makes a commit of the close, kept in the state while git runs; none when no path differs from HEAD. */
function makeCommit(ctx: Ctx, commit: CloseCommit): void {
  if (ctx.git.dirty(ctx.root, commit.paths).length === 0) return;
  ctx.state.close.commit = commit;
  const done = commitRun(ctx, commit.message, commit.paths, named(...commit.own));
  delete ctx.state.close.commit;
  if (done.kind === "refused") note(ctx, `- ${commit.label} | git refused the commit, the change is left in the tree`, ...under(done.output).slice(0, REFUSAL_LINES));
}

/** Makes the commit an earlier call was killed in, none when it went through, with what that call still had to do for the agent. */
export function finishCloseCommit(ctx: Ctx): void {
  const close = ctx.state.close;
  const commit = close.commit;
  if (commit === undefined) return;
  delete close.commit;
  makeCommit(ctx, commit);
  if (commit.label === QA_LABEL) postCommittedQa(ctx);
  if (close.step !== "final-fix" && close.step !== "test-fix") return;
  dropHalf(ctx, close.step);
  close.step = "tests";
}

/** Removes each of `paths` of length 0 that is a memory file or lies under VIBER_DIR, never the rule file of a check, then VIBER_DIR once no entry is left. Runs before the commit, so the removal is committed. */
export function removeEmptied(ctx: Pick<OwnTree, "root" | "fs">, paths: string[]): void {
  for (const path of paths) {
    if ((isStepRule(path) || isMemoryFile(path)) && ctx.fs.readText(`${ctx.root}/${path}`) === "") ctx.fs.remove(`${ctx.root}/${path}`);
  }
  ctx.fs.removeEmptyDir(`${ctx.root}/${VIBER_DIR.slice(0, -1)}`);
}

/** What the finalizer cannot derive from the files it reads: the state of each task, the test verdict, the commits. */
function facts(ctx: Ctx): string {
  const done = ctx.tasks.filter((task) => runOf(ctx, task.num).state === "done").length;
  const out = ["# Facts", "", `tasks: ${done}/${ctx.tasks.length} done`, `tests: ${ctx.state.close.tests}`, `base: ${ctx.state.base}`, "", "## Tasks", ""];
  for (const task of ctx.tasks) out.push(`- T${task.num} | ${statusOf(runOf(ctx, task.num))} | ${task.title}`);
  out.push("", "## Commits", "", read(ctx.git.log(ctx.root, ctx.state.base), ctx.state.base) || "none");
  return `${out.join("\n")}\n`;
}

/** The number of the run's phase in its phases file: that of its phase directory, else the first one unbuilt; 1 with no file, which the end creates; null with none. */
function phaseNumber(ctx: Ctx): number | null {
  const text = ctx.fs.readText(ctx.phases ?? phasesFileOf(ctx.specDir));
  if (text === null) return 1;
  return phaseDirOf(ctx.specDir.slice(ctx.specDir.lastIndexOf("/") + 1))?.phase ?? firstUnbuilt(text);
}

/** The findings no coder is sent, read from the notes the outcome holds: the Nit ones of every review, the `pre_existing` ones of the code review. */
function reportedOnly(ctx: Ctx): Problem[] {
  const notes = [...ctx.tasks.flatMap((task) => runOf(ctx, task.num).notes), ...ctx.state.close.notes];
  return notes.flatMap((line): Problem[] => {
    const [, kind, detail] = /^(?:- final review \| | *- )(Nit|nit|pre_existing) \| ([\s\S]*)$/.exec(line) ?? [];
    return kind === undefined ? [] : [{ kind: kind === "pre_existing" ? kind : "Nit", detail }];
  });
}

/** What the build leaves unresolved: the tasks committed unreviewed, each path in conflict once, the Minor findings no coder got, what the steps of the close recorded, the integration tests that did not start, and a test run with no result it could record. */
function unresolved(ctx: Ctx): Problem[] {
  const close = ctx.state.close;
  const out: Problem[] = [];
  const conflicts = new Map<string, string>();
  for (const task of ctx.tasks) {
    const run = runOf(ctx, task.num);
    if (run.state === "done" && run.why.includes("unreviewed")) out.push({ kind: "unreviewed", detail: `T${task.num} - ${task.title}` });
    for (const line of run.notes) {
      const conflict = /^- conflict \| (([^|]*?) \|.*)$/.exec(line);
      if (conflict !== null && !conflicts.has(conflict[2])) conflicts.set(conflict[2], conflict[1]);
    }
  }
  for (const detail of conflicts.values()) out.push({ kind: "conflict", detail });
  // Still there only when no final fix coder got them: a run an earlier version closed with a held task.
  out.push(...findingProblems(ctx.state.minor ?? []));
  const kept = close.problems ?? [];
  out.push(...kept);
  out.push(...(close.notStarted ?? []).map((each): Problem => ({ kind: "test", detail: `integration tests did not run | ${each}` })));
  // Such a run ran no tests, or was abandoned.
  if (close.partial || close.tests === "PASS" || close.tests === "SKIP" || kept.some(({ kind }) => kind === "test")) return out;
  if (close.tests === "STOPPED") out.push({ kind: "stopped", detail: "tests" });
  else out.push({ kind: "test", detail: close.tests === "FAIL" ? "the final test run fails, the outcome holds what it reported" : close.tests === "UNKNOWN" ? "the result of the final test run could not be read" : NO_VERDICT });
  return out;
}

/**
 * Marks the phase of a run closed in full built, then records what the run leaves in the supplementary phase
 * (unresolved-phase.ts), a phases file created where there is none, the outcome then naming it. Returns the file's text,
 * null with none, the run's phase and all the run leaves, the findings only reported last. Twice in a row it changes nothing more: the phase is that of the entry of
 * `finalize`, kept in the state.
 */
function recordPhases(ctx: Ctx): { text: string | null; number: number | null; left: Problem[] } {
  const close = ctx.state.close;
  const number = close.phase === undefined ? phaseNumber(ctx) : close.phase;
  // From here on a file the end creates is the build's own, as one the plan names is.
  const path = (ctx.phases ??= phasesFileOf(ctx.specDir));
  const old = ctx.fs.readText(path);
  const outcome = ctx.fs.readText(`${ctx.specDir}/outcome.md`);
  const marked = old === null || close.partial || number === null ? old : (markBuilt(old, number)?.text ?? old);
  const left = [...unresolved(ctx), ...reportedOnly(ctx)];
  const text = withUnresolved(marked, left, { from: ctx.specDir.slice(ctx.specDir.lastIndexOf("/") + 1), outcome: outcome ?? "", finished: !close.partial }) ?? marked;
  if (text !== null && text !== old) ctx.fs.writeText(path, text);
  if (text !== null && outcome !== null) {
    const named = withPhasesLine(outcome, phasesRel(ctx) ?? path);
    if (named !== outcome) ctx.fs.writeText(`${ctx.specDir}/outcome.md`, named);
  }
  return { text, number, left };
}

/** The lines of END on what the run leaves: the counts by kind, each problem on a line, then the phase that holds them, recommended, or that none is made. */
function leftLines(left: Problem[], phases: string | null): string[] {
  if (left.length === 0) return [];
  const counts = new Map<string, number>();
  for (const { kind } of left) counts.set(kind, (counts.get(kind) ?? 0) + 1);
  const phase = left.every(isReportedOnly) ? null : supplementaryPhase(phases ?? "");
  return [
    `Left unresolved: ${[...counts].map(([kind, count]) => `${count} ${kind}`).join(", ")}.`,
    ...left.map(problemLine),
    phase === null ? "None of these needs a phase of its own." : `Recommended: build the supplementary phase ${phase}, which fixes these.`,
  ];
}

/**
 * Moves the finished changes to the directory of their year (spec-years.ts) and returns what was done. The plan is saved
 * before the first move, with the step `finalize`: a call killed here ends the run again, a saved `end` would not.
 */
function tidy(ctx: Ctx): Tidy {
  const close = ctx.state.close;
  const specs = specificationsOf(ctx.fs.readText(configPath(ctx.root)));
  const plan = close.tidy ?? planTidy(ctx.root, specs, rel(ctx, ctx.specDir), ctx.files(), ctx);
  if (plan.moves.length === 0) return plan;
  close.tidy = plan;
  const saved = ctx.fs.writeText(`${ctx.work}/state.json`, `${JSON.stringify({ ...ctx.state, close: { ...close, step: "finalize" } }, null, 2)}\n`);
  return saved ? applyTidy(ctx.root, plan, ctx) : { moves: [], files: [] };
}

/** What the end, or the abandoning of a run, still owes once the run's state is gone: its commit, and the lines of END around the one a refusal adds. */
interface Pending {
  message: string;
  paths: string[];
  before: string[];
  refused: string;
  after: string[];
}

const pendingPath = (root: string, name: string): string => `${root}/.temp/viber/${name}/close.json`;

/** The commit a killed call of the run `name` left to make; null with none. */
export function pendingClose(fs: OwnTree["fs"], root: string, name: string): Pending | null {
  try {
    return JSON.parse(fs.readText(pendingPath(root, name)) ?? "null");
  } catch {
    return null;
  }
}

/** Removes the work files, makes the commit of the end, removes the run's .temp/viber/ directory, which held it, and returns the lines of END. Again after a call killed in it: a commit already made is none. */
export function finishClose({ root, fs, git }: Pick<OwnTree, "root" | "fs" | "git">, name: string, work: string, { message, paths, before, refused, after }: Pending): string[] {
  fs.remove(work);
  const done = git.commit(root, message, paths);
  fs.remove(`${root}/.temp/viber/${name}`);
  return [...before, ...(done.kind === "refused" ? [refused] : []), ...after];
}

/**
 * Ends the run and sets the lines under END. Every run inside the repository
 * loses its work files and its .temp/viber/<key>/ directory (the plan as
 * started moves beside `intent.md`, unless its `Spec:` line names a spec), and its phase
 * directory is committed where it lies, with the phases file and the finished
 * changes moved to the directory of their year (tidy); only an interrupted run,
 * which never gets here, stays open to be resumed. A run with every task done, whatever its tests, first
 * marks its phase built in the phases file of its change and records what it
 * leaves unresolved there. One an earlier version began to close with a held or
 * skipped task (`close.partial`) leaves it unbuilt. A phase left or such a run adds a line saying why and
 * `/viber:intent <outcome>` last: the next intent run goes on from the outcome.
 * Any other run, on a branch matching a type of the `branching:` group, ends on
 * the two lines of the pull request hint (build-hint.ts). The table of the
 * tasks' times, closed by the build time (timeLines), stands after the `Outcome:` line, before either.
 */
function end(ctx: Ctx): void {
  const close = ctx.state.close;
  const open = ctx.tasks.filter((task) => runOf(ctx, task.num).state !== "done").length;
  close.end = [`Tasks: ${ctx.tasks.length}. With problems: ${open}.`];
  if (close.tests === "FAIL") close.end.push("The tests fail.");
  if (close.tests === "UNKNOWN") close.end.push("The test result could not be read.");
  if (close.tests === "STOPPED") close.end.push("The user stopped the tests.");
  close.end.push(...resultSentences({ notStarted: close.notStarted, judged: close.judged }));
  close.end.push(...restoreSentences([...ctx.tasks.flatMap((task) => runOf(ctx, task.num).notes), ...close.notes], ctx.git.dirty(ctx.root, [CHECKS_DIR])));
  if (close.checks?.undone !== undefined) close.end.push(undoneSentence(close.checks.undone));
  close.end.push(...keptSentences(ctx.state.outdated ?? []), ...outdatedSentences(ctx.state.outdated ?? []));
  const phases = recordPhases(ctx);
  // Every END closes the session record: the hook then records nothing more for the session. Read before the run's .temp directory goes.
  endRecord(ctx.fs, ctx.root, ctx.name);
  // The files left in the tree, in the three lines of R15; a file no agent of the run wrote holds nothing back (R16).
  close.end.push(...endLeftLines(ctx));
  if (!(ctx.fs.readText(`${ctx.specDir}/outcome.md`) ?? "").includes("## Summary")) close.end.push("The outcome has no summary.");

  const dir = rel(ctx, ctx.specDir);
  // The requirements the outcome and the QA files cite by id lie in the plan: it stays beside intent.md. A plan with a `Spec:` line leaves them in its spec.md.
  const plan = ctx.spec === `${ctx.work}/plan.md` ? ctx.fs.readText(ctx.spec) : null;
  if (plan !== null) ctx.fs.writeText(`${ctx.specDir}/plan.md`, plan);
  let pending: Pending | null = null;
  if (inRepo(ctx)) {
    const tidied = tidy(ctx);
    close.end.push(...tidyLines(tidied));
    const shared = [phasesRel(ctx), mockupRel(ctx)].filter((path) => path !== null);
    const paths = [dir, ...shared.filter((path) => ctx.git.dirty(ctx.root, [path]).length > 0), ...tidyPaths(tidied)];
    const refused = `Git refused the commit: ${dir} is left uncommitted${tidied.moves.length === 0 ? "" : ", with the changes moved to the directory of their year"}.`;
    pending = { message: `chore(viber): close ${runLabel(ctx.specDir)}`, paths, before: close.end, refused, after: [] };
    close.end = [];
  }
  close.end.push(...leftLines(phases.left, phases.text), `Outcome: ${dir}/outcome.md`);
  // Timed once, as the run ends: a later call on a run kept outside the repository prints the same lines.
  close.end.push(...timeLines("Task", ctx.state.started, ctx.now(), ctx.tasks.map((task) => ({ name: `T${task.num} - ${task.title}`, started: runOf(ctx, task.num).started, ended: runOf(ctx, task.num).ended }))));
  const next = phases.text === null ? "" : nextPhase(phases.text);
  const built = headingsOf(phases.text ?? "").some((heading) => heading.built && heading.phase === phases.number);
  const lead = close.partial ? UNFINISHED_LINE : next === "" ? null : phaseLeftLine(built ? `P${phases.number}` : "", next, phaseCount(phases.text ?? ""));
  if (lead !== null) close.end.push(lead, `/viber:intent ${dir}/outcome.md`);
  else close.end.push(...hintLines(ctx.fs.readText(configPath(ctx.root)), ctx.git.branch(ctx.root), ctx.issue === null ? [] : [ctx.issue]));
  if (pending === null) return;
  // The work files and the scratch of the full-planner skill served the run only: the phase directory keeps intent.md and the plan (or the spec), the outcome and the QA scenarios.
  // Saved before the state goes with them: a call killed in the commit is finished from it (build-run.ts).
  pending.after = close.end;
  ctx.fs.writeText(pendingPath(ctx.root, ctx.name), `${JSON.stringify(pending)}\n`);
  close.end = finishClose(ctx, ctx.name, ctx.work, pending);
}

const REVIEW_NOTE = /^- (?:final|code)[ -]review \| /;
const VERDICT_NOTE = /^- tests \| (?:failing|stopped by the user|the tester)/;

/** The notes without those `stale` matches, the lines indented under each included. */
function withoutNotes(notes: string[], stale: RegExp): string[] {
  let dropping = false;
  return notes.filter((line) => {
    if (!line.startsWith("  ")) dropping = stale.test(line);
    return !dropping;
  });
}

/** The lines of the final reviewer on the tasks committed with no review (`proven`): their list and the notes naming the test or the file of each `DoD` clause; none without such a task. */
function provenLines(ctx: Ctx): string[] {
  const proven = ctx.tasks.filter((task) => runOf(ctx, task.num).proven);
  return proven.length === 0 ? [] : [`proven: ${proven.map((task) => `T${task.num}`).join(", ")}`, `notes: ${ctx.work}/notes`];
}

function sendFinalReviewer(ctx: Ctx): void {
  const report = `${ctx.work}/review/final.md`;
  ctx.fs.remove(report);
  send(ctx, "viber:final-reviewer", "final-review", [specLine(ctx), planLine(ctx), `base: ${ctx.state.base}`, `changes: ${ctx.work}/changes.md`, ...provenLines(ctx), `report: ${report}`]);
}

const resendReview = (ctx: Ctx, name: string): void => (name === "code-review" ? sendCodeReview(ctx) : sendFinalReviewer(ctx));

function sendFinalFix(ctx: Ctx): void {
  const work = ctx.work;
  // No task file tells this coder of a screen: the mockup of the change and a task with `UI` do.
  const drawn = mockupRel(ctx);
  const look = [...(drawn === null ? [] : [`mockup: ${drawn}`]), ...(ctx.tasks.some((task) => task.fields.has("UI")) ? ["ui: yes"] : [])];
  send(ctx, "viber:task-coder", "final-fix", [specLine(ctx), `fix: ${work}/fix/final-review.md`, ...look, ...halfLine(ctx, "final-fix"), `notes: ${work}/notes/final-fix.md`, `blocked: ${work}/blocked/final-fix.md`], "opus", "high");
}

function sendTestFix(ctx: Ctx): void {
  const work = ctx.work;
  changes(ctx);
  // No list of failures from before the run exists: the coder tells them apart by the diff from base.
  send(
    ctx,
    "viber:task-coder",
    "test-fix",
    [specLine(ctx), `fix: ${work}/fix/tests-${ctx.state.close.round}.md`, `base: ${ctx.state.base}`, `changes: ${work}/changes.md`, ...halfLine(ctx, "test-fix"), `notes: ${work}/notes/test-fix.md`, `blocked: ${work}/blocked/test-fix.md`],
    "opus",
    "high",
  );
}

function sendQa(ctx: Ctx): void {
  changes(ctx, LIST.qa);
  send(ctx, "viber:qa-writer", "qa", [specLine(ctx), `notes: ${ctx.work}/notes`, `changes: ${ctx.work}/${LIST.qa}`, `out: ${ctx.specDir}`]);
}

function sendExtension(ctx: Ctx, name: string): void {
  const work = ctx.work;
  send(ctx, name, `ext.${name}`, [specLine(ctx), planLine(ctx), `outcome: ${ctx.specDir}/outcome.md`, `notes: ${work}/notes`, `changes: ${work}/changes.md`, `out: ${work}/ext/${name}`]);
}

/** Sends the lost one of the writers again, the others at work left alone. */
function resendWriter(ctx: Ctx, name: string): void {
  if (name === "memory") resendLimited(ctx, MEMORY);
  else if (name === "rules") resendLimited(ctx, RULES);
  else if (name === "qa") sendQa(ctx);
  else sendCheckWriter(ctx, ctx.state.close.checks?.red ?? false);
}

/** An entry of the session's task list. */
export interface ListEntry {
  subject: string;
  /** Of a step that sends several agents together: the prefix of the ids the entry stands for. */
  id?: string;
  /** False when the run has no such step. Absent: every run has it. */
  on?: (ctx: Ctx) => boolean;
}

/** One step of the close: all that is told of it but the names it is stopped by (step-subjects.ts). */
export interface CloseStep {
  /** Its entries in the task list; the `within` step's for a step that repairs or judges what that one found. */
  entries?: ListEntry[];
  within?: Step;
  /** Its agent is a coder: what it did to checks is undone and what it reports as outdated kept, whatever its word. */
  coder?: true;
  /** Sends its agents, or moves on when it has nothing to do. */
  enter(ctx: Ctx): void;
  /** Sends its lost agent `name`, the id without its number, once more. Absent: the step is entered again. */
  resend?(ctx: Ctx, name: string): void;
  /** Goes on with an interrupted step that sends several agents together: those of `names` alone, the ones that had not returned. Absent: the step is entered again. */
  resume?(ctx: Ctx, names: string[]): void;
  /** The return of its dispatch `id`, no longer awaited: `STOPPED` when the user stopped the agent. */
  back?(ctx: Ctx, word: string, files: string, id: string): void;
}

const specLine = (ctx: Ctx): string => `spec: ${ctx.spec}`;
const planLine = (ctx: Ctx): string => `plan: ${ctx.work}/plan.md`;

const isAwaited = (ctx: Ctx, prefix: string): boolean => ctx.state.close.open.some((id) => id.startsWith(prefix));

/** The writers return in any order, told apart by the id. The last return of the rules writer, which shares .claude/rules/viber/ with it, starts the check-writer. */
function writersBack(ctx: Ctx, word: string, files: string, id: string): void {
  if (id.startsWith("checks.")) (ctx.state.close.checks ??= { red: false, files: [] }).back = { word, files };
  else {
    trioEvent(ctx, id, word, files);
    if (id.startsWith("rules.") && !isAwaited(ctx, "rules.")) startChecks(ctx);
  }
  writersOver(ctx);
}

/** The step `checks` once no writer but the check-writer is awaited: the runner, which judges its work, must see no other writer at work. */
function writersOver(ctx: Ctx): void {
  if (ctx.state.close.open.every((id) => id.startsWith("checks."))) enter(ctx, "checks");
}

/** The steps of the close in run order, which is that of their entries in the task list. */
export const CLOSE_STEPS: Record<Step, CloseStep> = {
  tasks: { enter: () => {} },
  "final-review": {
    entries: [{ subject: FINAL_REVIEW }],
    enter(ctx) {
      const close = ctx.state.close;
      // Both reviews start afresh: what an earlier try found or noted is gone.
      close.found = [];
      close.notes = withoutNotes(close.notes, REVIEW_NOTE);
      forget(ctx, ({ kind }) => kind === "Critical" || kind === "important" || kind === "Minor");
      if (changes(ctx) === "") return enter(ctx, "tests");
      sendFinalReviewer(ctx);
      sendCodeReview(ctx);
    },
    resend: resendReview,
    resume(ctx, names) {
      changes(ctx);
      for (const name of ["final-review", "code-review"]) if (names.includes(name)) resendReview(ctx, name);
    },
    back(ctx, word, files, id) {
      const close = ctx.state.close;
      // The two reviews return in any order, each read on its own return; the step moves on with the last.
      if (id.startsWith("code-review.")) codeReviewEvent(ctx, word, files);
      else finalReviewEvent(ctx, word);
      if (close.open.length > 0) return;
      close.found.push(...(ctx.state.minor ?? []).filter((each) => !close.found.includes(each)));
      if (close.found.length === 0) return enter(ctx, "tests");
      enter(ctx, "final-fix");
    },
  },
  "final-fix": {
    within: "final-review",
    coder: true,
    enter(ctx) {
      ctx.fs.writeText(`${ctx.work}/fix/final-review.md`, fixText(ctx.state.close.found));
      ctx.state.close.left = leftOf(ctx);
      markRecord(ctx.fs, ctx.root, ctx.name, "final-fix");
      sendFinalFix(ctx);
    },
    // Not entered again: a new mark would leave what the lost coder wrote out of the commit.
    resend: sendFinalFix,
    back(ctx, word, files) {
      const close = ctx.state.close;
      const work = ctx.work;
      // One fix and no second review: the findings stay in the outcome either way.
      // `STOPPED` (the user stopped the coder) is worded on its own and, like any word but `DONE`, commits nothing.
      const outcome = word === "DONE" ? "fixed, not reviewed again" : word === "STOPPED" ? "not fixed, stopped by the user" : `not fixed, the coder returned ${word}`;
      // A finding the coder proved wrong is not fixed, and no problem for the register either.
      const { fixed, unfixed, disputed, notes } = fixResults(close.found, word === "DONE" ? ctx.fs.readText(`${work}/notes/final-fix.md`) : null);
      leave(ctx, ...findingProblems(word === "DONE" ? unfixed : close.found));
      for (const [result, all] of [[outcome, fixed], ["not fixed, left by the coder", unfixed], ["not fixed, disputed by the coder", disputed]] as const)
        for (const [review, findings] of [["final", all.filter((each) => !isCodeReview(each))], ["code", all.filter(isCodeReview)]] as const)
          if (findings.length > 0) note(ctx, `- ${review} review | ${result}:`, ...findings.flatMap((finding) => under(finding)));
      note(ctx, ...notes);
      if (disputed.length > 0) ctx.state.findings = (ctx.state.findings ?? []).filter((each) => each.review !== "final" || !disputed.includes(each.text));
      close.found = [];
      delete ctx.state.minor;
      note(ctx, ...decisionsOf(ctx, "notes/final-fix.md", close.notes));
      if (word === "DONE") commitFiles(ctx, "final review", "fix(viber): final review", readFiles(ctx, files), ["review/final.md", CODE_REVIEW, "fix/final-review.md", "notes/final-fix.md", "blocked/final-fix.md"], () => true, [...fresh(ctx, "final-fix"), ...halfOf(ctx, "final-fix")]);
      dropHalf(ctx, "final-fix");
      enter(ctx, "tests");
    },
  },
  tests: {
    entries: [{ subject: FINAL_TEST_RUN }],
    enter(ctx) {
      const work = ctx.work;
      // This run says anew what fails.
      forget(ctx, ({ kind }) => kind === "test");
      ctx.fs.remove(`${work}/review/tests.md`);
      // The tester runs the builds of the changed packages and the `commands:` file, no other test command.
      // The commands are written afresh on every entry, a repair round's too: the plan and the installed runner fix the list.
      ctx.fs.writeText(`${work}/${COMMANDS}`, commandsOf(ctx));
      // The changed paths name the packages the tester builds: never the whole repository. Written afresh on every entry, so a repair round's files are in it.
      changes(ctx);
      ctx.state.close.tested = codeNow(ctx);
      send(ctx, "viber:final-tester", "tests", [`report: ${work}/review/tests.md`, `commands: ${work}/${COMMANDS}`, `changes: ${work}/changes.md`, ...gatesLine(ctx.root, ctx.fs.readText(configPath(ctx.root)))]);
    },
    back(ctx, word) {
      const close = ctx.state.close;
      const work = ctx.work;
      const report = ctx.fs.readText(`${work}/review/tests.md`) ?? "";
      const found = readFindings(report);
      // The tests an earlier run reported: a failure outside them first shows now.
      const seen = close.seen ?? [];
      if (found.critical.length > 0) close.seen = [...new Set([...seen, ...found.critical.map(testOf)])];
      // Integration tests that cannot start are no failure: the last report's lines replace the earlier ones, END and the outcome name them.
      const idle = notStartedOf(report);
      if (idle.length > 0) close.notStarted = idle;
      else delete close.notStarted;
      if (word === "PASS" || word === "SKIP") {
        close.tests = word;
        return testsOver(ctx);
      }
      if (word === "STOPPED") {
        // The user stopped the tester: the tests are unknown to the build, no repair coder is sent.
        close.tests = "STOPPED";
        note(ctx, "- tests | stopped by the user");
        return testsOver(ctx);
      }
      if (word === "UNKNOWN") {
        // The tester could not read its own run: no repair coder can mend that, so the reason goes to the outcome.
        close.tests = "UNKNOWN";
        note(ctx, "- tests | the tester could not read the result:", ...under(report));
        return testsOver(ctx);
      }
      if (word !== "FAIL" && found.critical.length === 0) {
        note(ctx, "- tests | the tester returned no verdict");
        leave(ctx, { kind: "test", detail: NO_VERDICT });
        return testsOver(ctx);
      }
      // A failure the repair coder judged old, parallel or unstable, or one of a check reported as outdated, is listed, never repaired, and holds the run back no more.
      const unsettled = found.critical.filter((finding) => !isSettled(ctx, finding));
      if (found.critical.length > 0 && unsettled.length === 0) {
        close.tests = "PASS";
        return testsOver(ctx);
      }
      close.tests = "FAIL";
      if (unsettled.length > 0 && close.round < MAX_REPAIRS) {
        close.round++;
        close.failing = unsettled;
        return enter(ctx, "test-fix");
      }
      // A failure that first shows after the last repair round is judged once, never repaired; one an earlier run reported closes the run as it stands.
      const unseen = unsettled.filter((finding) => !seen.includes(testOf(finding)));
      if (unseen.length > 0) {
        close.judging = { unseen, failing: unsettled };
        return enter(ctx, "test-judge");
      }
      note(ctx, `- tests | failing after ${close.round} repair rounds:`, ...unsettled.flatMap((finding) => under(finding)));
      leave(ctx, ...testProblems(unsettled));
      testsOver(ctx);
    },
  },
  "test-fix": {
    within: "tests",
    coder: true,
    enter(ctx) {
      const close = ctx.state.close;
      if (close.failing !== undefined) ctx.fs.writeText(`${ctx.work}/fix/tests-${close.round}.md`, fixText(close.failing));
      close.left = leftOf(ctx);
      markRecord(ctx.fs, ctx.root, ctx.name, "test-fix");
      sendTestFix(ctx);
    },
    resend: sendTestFix,
    back(ctx, word, files) {
      const close = ctx.state.close;
      const work = ctx.work;
      delete close.failing;
      if (word !== "DONE") {
        // `STOPPED` (the user stopped the coder) is worded on its own; `close.tests` stays `FAIL`.
        const why = word === "STOPPED" ? "was stopped by the user" : `returned ${word}`;
        const failing = ctx.fs.readText(`${work}/fix/tests-${close.round}.md`) ?? "";
        note(ctx, `- tests | failing, the repair coder ${why}:`, ...under(failing));
        leave(ctx, ...testProblems(readFindings(failing).critical));
        return testsOver(ctx);
      }
      note(ctx, ...decisionsOf(ctx, "notes/test-fix.md", close.notes));
      const judged = judgedOf(ctx, "notes/test-fix.md");
      if (judged.length > 0) close.judged = [...new Set([...(close.judged ?? []), ...judged])];
      commitFiles(ctx, "tests", "fix(viber): post-test repair", readFiles(ctx, files), ["review/tests.md", `fix/tests-${close.round}.md`, "notes/test-fix.md", "blocked/test-fix.md"], () => true, [...fresh(ctx, "test-fix"), ...halfOf(ctx, "test-fix")]);
      dropHalf(ctx, "test-fix");
      enter(ctx, "tests");
    },
  },
  "test-judge": {
    within: "tests",
    coder: true,
    enter(ctx) {
      const close = ctx.state.close;
      const work = ctx.work;
      // The failures no earlier run reported, kept in `close.judging` and written to `fix/tests-judge.md` on every entry: a resume, whose start removed the
      // work files, sends them again. The coder changes no code: nothing to commit, no tester after it.
      if (close.judging !== undefined) ctx.fs.writeText(`${work}/fix/tests-judge.md`, fixText(close.judging.unseen));
      changes(ctx);
      send(
        ctx,
        "viber:task-coder",
        "test-judge",
        [specLine(ctx), `fix: ${work}/fix/tests-judge.md`, `base: ${ctx.state.base}`, `changes: ${work}/changes.md`, "judge: only", `notes: ${work}/notes/test-judge.md`, `blocked: ${work}/blocked/test-judge.md`],
        "opus",
        "high",
      );
    },
    back(ctx, word) {
      const close = ctx.state.close;
      const work = ctx.work;
      // The failures live in the state, not in the work files: a resumed start removes those. The report is read only under a state without the field.
      const failing = close.judging?.failing ?? readFindings(ctx.fs.readText(`${work}/review/tests.md`) ?? "").critical.filter((finding) => !isSettled(ctx, finding));
      delete close.judging;
      if (word !== "DONE") {
        // Not `DONE`: whatever it judged is ignored, `tests` stays `FAIL`, every failure left is named.
        const why = word === "STOPPED" ? "was stopped by the user" : `returned ${word}`;
        note(ctx, `- tests | failing, the judging coder ${why}:`, ...failing.flatMap((finding) => under(finding)));
        leave(ctx, ...testProblems(failing));
        return testsOver(ctx);
      }
      note(ctx, ...decisionsOf(ctx, "notes/test-judge.md", close.notes));
      const judged = judgedOf(ctx, "notes/test-judge.md");
      if (judged.length > 0) close.judged = [...new Set([...(close.judged ?? []), ...judged])];
      // The last report still stands: what no judgement and no report of an outdated check covers is left.
      const left = failing.filter((finding) => !isSettled(ctx, finding));
      if (left.length === 0) close.tests = "PASS";
      else {
        note(ctx, `- tests | failing after ${close.round} repair rounds:`, ...left.flatMap((finding) => under(finding)));
        leave(ctx, ...testProblems(left));
      }
      testsOver(ctx);
    },
  },
  writers: {
    entries: [
      { subject: MEMORY_SUBJECT, id: "memory." },
      { subject: RULES_SUBJECT, id: "rules.", on: (ctx) => rulesOn(ctx.fs.readText(configPath(ctx.root))) },
      { subject: QA, id: "qa.", on: (ctx) => qaOn(ctx.fs.readText(configPath(ctx.root))) },
    ],
    enter(ctx) {
      const close = ctx.state.close;
      // Entered afresh: the writes of an earlier try stay in the tree and count toward the limits; the files of `before` never count.
      close.overruns = { memory: 0, rules: 0 };
      // The check-writer is sent again too: a return an earlier try kept is not judged.
      delete close.checks?.back;
      // The record length of this moment (D8): the writers take only the files recorded after it, a retry counting from here too.
      markRecord(ctx.fs, ctx.root, ctx.name, "writers");
      const yaml = ctx.fs.readText(configPath(ctx.root));
      const listed = changes(ctx);
      // No change: no memory writer. `build.rules: false` or no matching rule: no rules writer. `build.qa` other than `true`: no QA writer.
      if (listed !== "") sendLimited(ctx, MEMORY);
      if (rulesOn(yaml) && matchingRules(ctx, listed).length > 0) sendLimited(ctx, RULES);
      if (qaOn(yaml)) sendQa(ctx);
      if (!isAwaited(ctx, "rules.")) startChecks(ctx);
      writersOver(ctx);
    },
    resend: resendWriter,
    resume(ctx, names) {
      const close = ctx.state.close;
      markRecord(ctx.fs, ctx.root, ctx.name, "writers");
      changes(ctx);
      for (const name of names) if (name !== "checks") resendWriter(ctx, name);
      // A kept return of the check-writer is judged against the copy of the checks: without it, on another machine, it is sent again.
      const unjudged = close.checks?.back !== undefined && !ctx.fs.exists(checksCopy(ctx));
      if (unjudged) delete close.checks?.back;
      if (unjudged || names.includes("checks")) startChecks(ctx);
      writersOver(ctx);
    },
    back: writersBack,
  },
  checks: {
    entries: [{ subject: CHECKS, on: settlesChecks }],
    enter(ctx) {
      const close = ctx.state.close;
      if (close.checks?.accepted !== undefined) {
        // A call died in the commit of the proven work: made now, none when it went through.
        commitChecks(ctx, close.checks.accepted);
        return enter(ctx, "extensions");
      }
      const back = close.checks?.back;
      if (close.checks !== undefined && back !== undefined) {
        delete close.checks.back;
        return checksEvent(ctx, close.checks, back.word, back.files);
      }
      // Sent beside the other writers and still at work, else sent now: a resume, or nothing to send.
      if (!isAwaited(ctx, "checks.") && !startChecks(ctx)) enter(ctx, "extensions");
    },
    resend: resendWriter,
    back(ctx, word, files) {
      checksEvent(ctx, ctx.state.close.checks ?? { red: false, files: [] }, word, files);
    },
  },
  extensions: {
    entries: [{ subject: EXTENSIONS, on: (ctx) => extensionSteps(ctx.fs.readText(configPath(ctx.root))).steps.length > 0 }],
    enter(ctx) {
      const close = ctx.state.close;
      const next = nextExtensions(ctx.fs.readText(configPath(ctx.root)), close.ext, (name) => ctx.fs.exists(`${ctx.root}/.claude/agents/${name}.md`));
      close.ext = next.ext;
      note(ctx, ...next.notes);
      if (next.names.length === 0) return enter(ctx, "finalize");
      changes(ctx);
      for (const name of next.names) sendExtension(ctx, name);
    },
    resend: (ctx, name) => sendExtension(ctx, name.slice("ext.".length)),
    resume(ctx, names) {
      // Every one had returned: the call that took the last died before the next step.
      if (names.length === 0) {
        ctx.state.close.ext++;
        return enter(ctx, "extensions");
      }
      changes(ctx);
      for (const name of names) sendExtension(ctx, name.slice("ext.".length));
    },
    back(ctx, word, files, id) {
      const close = ctx.state.close;
      const work = ctx.work;
      const name = id.slice("ext.".length, id.lastIndexOf("."));
      if (word === "STOPPED") {
        // The user stopped it: whatever it reported is ignored, nothing is committed, and only its `out:` directory is restored or
        // removed (another extension of the step may be writing elsewhere); its other changes stay in the tree, END lists them.
        stopped(ctx, `ext.${name}`);
        if (!ctx.git.restore(ctx.root, [`${rel(ctx, work)}/ext/${name}`])) note(ctx, `- extension ${name} | restore of its out directory failed, the files are left in the tree`);
      } else if (word === "WRITTEN") commitFiles(ctx, `extension ${name}`, `chore(viber): extension ${name}`, readFiles(ctx, files), [`ext/${name}`]);
      else if (word !== "NONE") note(ctx, `- extension ${name} | returned ${word}`);
      if (close.open.length > 0) return;
      close.ext++;
      enter(ctx, "extensions");
    },
  },
  finalize: {
    entries: [{ subject: FINALIZE }],
    enter(ctx) {
      const close = ctx.state.close;
      const work = ctx.work;
      // Kept from before the end writes the phases file: an end run again after an interruption finds the same phase.
      if (close.phase === undefined) close.phase = phaseNumber(ctx);
      ctx.fs.writeText(`${work}/facts.md`, facts(ctx));
      send(ctx, "viber:finalizer", "finalize", [specLine(ctx), planLine(ctx), `outcome: ${ctx.specDir}/outcome.md`, `facts: ${work}/facts.md`, `notes: ${work}/notes`]);
    },
    back: (ctx) => enter(ctx, "end"),
  },
  // The steps of a state written before the joint step: resumed from its start.
  memory: { enter: (ctx) => enter(ctx, "writers"), resend: resendWriter, back: writersBack },
  rules: { enter: (ctx) => enter(ctx, "writers"), resend: resendWriter, back: writersBack },
  end: { enter: end },
};

/** Enters a step. */
function enter(ctx: Ctx, step: Step): void {
  ctx.state.close.step = step;
  CLOSE_STEPS[step].enter(ctx);
}

/** The hash of a file of the tree; empty for one that is gone. */
function hashOf(ctx: Ctx, path: string): string {
  const text = ctx.fs.readText(`${ctx.root}/${path}`);
  return text === null ? "" : createHash("sha1").update(text).digest("hex");
}

/** True for a path whose change calls for the final test run again: none of the run's own files, nor one the writers write. An end cut off may have created a phases file the plan does not name. */
const isCode = (ctx: Ctx, path: string): boolean => !buildOwn(ctx, path) && path !== rel(ctx, ctx.phases ?? phasesFileOf(ctx.specDir)) && !inTemp(path) && !isMemoryFile(path) && !isStepRule(path) && !isCheckPath(path);

const dirtyCode = (ctx: Ctx): string[] => ctx.git.dirty(ctx.root, ["."]).filter((path) => isCode(ctx, path));

const codeNow = (ctx: Ctx): { head: string; dirty: Record<string, string> } => ({
  head: ctx.git.head(ctx.root) ?? "",
  dirty: Object.fromEntries(dirtyCode(ctx).map((path) => [path, hashOf(ctx, path)])),
});

/** Whether the code differs from what the last final test run was sent on; false under a state that does not tell. A file of then committed as it stood is no change. */
function codeChanged(ctx: Ctx): boolean {
  const tested = ctx.state.close.tested;
  if (tested === undefined) return false;
  const committed = ctx.git.changes(ctx.root, tested.head);
  if (committed === null) return true;
  const since = [...committed.split("\n").flatMap((line) => line.split("\t").slice(1)), ...dirtyCode(ctx)];
  return since.some((path) => isCode(ctx, path) && !Object.hasOwn(tested.dirty, path)) || Object.entries(tested.dirty).some(([path, hash]) => hashOf(ctx, path) !== hash);
}

/** Leaves the final test run: on to the writers, or back to the step an interruption broke off. */
function testsOver(ctx: Ctx): void {
  const close = ctx.state.close;
  // Tested as they stand, with no repair coder left to take them.
  if (close.tests === "PASS" || close.tests === "SKIP") commitFiles(ctx, "tests", "fix(viber): post-test repair", { paths: halfOf(ctx, "test-fix"), bad: [] }, ["notes/test-fix.md"]);
  dropHalf(ctx, "test-fix");
  if (close.resume === undefined) enter(ctx, "writers");
  else goOn(ctx, close.resume);
}

/** Goes on at the step an interruption broke off. */
function goOn(ctx: Ctx, { step, names }: { step: Step; names: string[] }): void {
  delete ctx.state.close.resume;
  const resume = CLOSE_STEPS[step].resume;
  if (resume === undefined) return enter(ctx, step);
  ctx.state.close.step = step;
  resume(ctx, names);
}

/** The name of the dispatch `id`: the id without its number. */
const nameOf = (id: string): string => id.slice(0, id.lastIndexOf("."));

/** Keeps what the agent `name` may have written, read from the session record before it closes; `value` its `FILES:` value. */
function keepHalf(ctx: Ctx, name: string, value: string): void {
  const close = ctx.state.close;
  const reported = readFiles(ctx, value).paths;
  const half = name === "final-fix" || name === "test-fix" ? [...reported, ...writtenBy(ctx, name), ...keptHalf(ctx, name)] : name === "memory" ? MEMORY.paths(ctx, reported) : name === "rules" ? RULES.paths(ctx, reported) : [];
  if (half.length > 0) close.half = { ...close.half, [name]: [...new Set(half)] };
}

/** Keeps the files the check-writer wrote, read from the session record before it closes: its work is judged by them after a resume too. */
function keepChecks(ctx: Ctx): void {
  const checks = ctx.state.close.checks;
  if (checks !== undefined) checks.files = [...new Set([...checks.files, ...recordedSince(ctx.fs, ctx.root, ctx.name, "checks").filter(isCheckPath)])];
}

/** Keeps the dispatch `id`, no longer awaited, as one the next `start` sends again. */
function cutOff(ctx: Ctx, id: string, value: string): void {
  const close = ctx.state.close;
  (close.cut ??= []).push(id);
  keepHalf(ctx, nameOf(id), value);
  keepChecks(ctx);
  // The next repair coder opens the round anew: this one uses up none.
  if (id.startsWith("test-fix.") && close.round > 0) close.round--;
}

/** Keeps the half-done files of the agents a session that died left at work; false with none. Read from its record, so before the next one opens. */
export function claimHalf(ctx: Ctx): boolean {
  const open = ctx.state.close.open;
  // The plan may hold a task the state does not know yet.
  const known = { ...ctx, tasks: ctx.tasks.filter((task) => runOf(ctx, task.num) !== undefined) };
  for (const id of open) keepHalf(known, nameOf(id), "");
  if (open.length > 0) keepChecks(ctx);
  return open.length > 0;
}

/**
 * Sets the close of a resumed run to the step it was interrupted in, with the agents of that step that had not returned.
 * The final test run comes first once more when the code changed since it was completed, never before an interrupted repair
 * of its failures; one interrupted itself starts anew.
 */
export function resumeClose(ctx: Ctx): void {
  finishCloseCommit(ctx);
  const close = ctx.state.close;
  for (const id of close.open.splice(0)) cutOff(ctx, id, "");
  const names = [...new Set((close.cut ?? []).sort((a, b) => Number(a.slice(a.lastIndexOf(".") + 1)) - Number(b.slice(b.lastIndexOf(".") + 1))).map(nameOf))];
  delete close.cut;
  const step = close.step;
  if (step === "tasks" || step === "end" || step === "tests") return;
  if (step === "final-review") {
    if (names.length > 0) close.resume = { step, names };
    return;
  }
  if (step === "final-fix") {
    // Its findings go as its coder returns: the call that took the return died before the tests.
    if (close.found.length === 0) close.step = "tests";
    return;
  }
  if (step === "test-fix") {
    // Its half-done files are a change of the code, but the tester comes after the repair. No failures: its coder had returned.
    if (close.failing === undefined) close.step = "tests";
    else close.round++;
    return;
  }
  const changed = codeChanged(ctx);
  if (step !== "test-judge") close.resume = { step, names };
  if (!changed) return;
  // The verdict was on other code: this run gives its own, with its own repair rounds.
  close.step = "tests";
  close.tests = "not run";
  close.round = 0;
  delete close.seen;
  delete close.judging;
  close.notes = withoutNotes(close.notes, VERDICT_NOTE);
}

/** Why a task is held, as END says it. */
const causeOf = (why: string): string => ({ review: "its review still fails after the fix rounds", "tree check": "the tree does not match its Files after its coder", [CODER_LOST]: "its coder was lost twice in a row", [REVIEWER_LOST]: "its reviewer was lost twice in a row" })[why] ?? why;

/**
 * Moves the close on. Entering it, what the tasks left in the tree of the run's own paths (R10: a path their commits did
 * not take, unreported or in conflict) is committed; no other dirty path is. A run with a task not done is interrupted instead.
 */
export function closeStep(ctx: Ctx): void {
  const close = ctx.state.close;
  if (ctx.state.interrupted !== undefined || close.open.length > 0 || close.step === "end") return;
  // Only a resumed run gets here past the tasks: its agents are sent anew.
  delete close.justLost;
  if (close.resume?.step === close.step) return goOn(ctx, close.resume);
  if (close.step !== "tasks") return enter(ctx, close.step);
  if (ctx.tasks.some((task) => runOf(ctx, task.num).state !== "done")) {
    // A skipped task is told by the held one it runs after, and in the states of END.
    ctx.state.interrupted = ctx.tasks.filter((task) => runOf(ctx, task.num).state === "held").map((task) => `T${task.num} - ${task.title} was not completed: ${causeOf(runOf(ctx, task.num).why)}.`);
    return;
  }
  // Only the run's own paths (R10): a file nothing attributes, a parallel edit of the user, stays in the tree.
  const left = withoutChecks(ctx, runLeftOf(ctx));
  commitLeft(ctx, left);
  enter(ctx, "final-review");
}

/** Commits the files the tasks left; false when git refused, which is noted. */
function commitLeft(ctx: Ctx, left: string[]): boolean {
  if (left.length === 0 || commitRun(ctx, "chore(viber): files the tasks left", left, () => false).kind !== "refused") return true;
  note(ctx, `- close | git refused the commit of the files the tasks left | ${left.join(", ")}`);
  return false;
}

/** Takes the close dispatch `id` off the awaited ones and returns its `FILES:` value without the checks a coder may not change; null for one the close does not await. */
function returned(ctx: Ctx, id: string, value: string): string | null {
  const close = ctx.state.close;
  if (!close.open.includes(id)) return null;
  close.open = close.open.filter((each) => each !== id);
  if (!CLOSE_STEPS[close.step].coder) return value;
  // Every coder of the close, whatever its word: its changes to checks are gone before a commit or the next run of the tests.
  const files = restoreCoderChecks(ctx, close.notes, value);
  keepOutdated(ctx, `notes/${close.step}.md`);
  return files;
}

/** The return of the close dispatch `id`. One the close does not await changes nothing. */
export function closeEvent(ctx: Ctx, id: string, word: string, value: string): void {
  const files = returned(ctx, id, value);
  if (files === null) return;
  const close = ctx.state.close;
  const step = CLOSE_STEPS[close.step];
  const name = nameOf(id);
  const lost = close.justLost ?? [];
  const others = lost.filter((each) => each !== name);
  if (word !== "LOST") {
    if (others.length > 0) close.justLost = others;
    else delete close.justLost;
    return step.back?.(ctx, word, files, id);
  }
  if (!lost.includes(name)) {
    close.justLost = [...lost, name];
    return step.resend === undefined ? step.enter(ctx) : step.resend(ctx, name);
  }
  cutOff(ctx, id, files);
  ctx.state.interrupted = [`The step "${stepName(name)}" was not completed: its agent was lost twice in a row.`];
}

/**
 * The return of the dispatch `id` of an interrupted run, whatever its word: it was stopped, and a result that came in
 * meanwhile would call for a commit or another agent. A task in review is held, never committed unreviewed; a step of the
 * close stays the one the run is at. What the agent changed stays in the tree, bar a check its coder may not change, restored
 * to HEAD as on every return of a coder.
 */
export function interruptedEvent(ctx: Ctx, id: string, value: string): void {
  const num = Number(/^T(\d+)\./.exec(id)?.[1] ?? Number.NaN);
  if (Number.isNaN(num)) {
    const files = returned(ctx, id, value);
    return files === null ? undefined : cutOff(ctx, id, files);
  }
  const run = runOf(ctx, num);
  if (run?.state !== "review" || run.open !== id) return taskEvent(ctx, num, id, "STOPPED", value);
  run.state = "held";
  run.open = null;
  run.ended = ctx.now().toISOString();
  run.why = "review stopped by the user";
  run.notes.push(`- held | ${run.why}`);
  const task = ctx.tasks.find((each) => each.num === num);
  if (task !== undefined) claimStrays(ctx, task);
}

/**
 * Ends an interrupted run, which stays open: what its done tasks left in the tree is committed, what the others changed is
 * not, its session record is closed, its work directory and its phase are left as they are. Returns the lines of END.
 */
export function endInterrupted(ctx: Ctx, reason: string[]): string[] {
  // Past the tasks their files are committed already, and what is left is the work of a step.
  if (ctx.state.close.step === "tasks" && commitLeft(ctx, untakenPaths(ctx)))
    for (const task of ctx.tasks) if (runOf(ctx, task.num).state === "done") delete runOf(ctx, task.num).untaken;
  endRecord(ctx.fs, ctx.root, ctx.name);
  const states = ctx.tasks.map((task) => `T${task.num} - ${task.title}: ${statusOf(runOf(ctx, task.num))}`);
  return interruptedLines({ flow: "full", plan: rel(ctx, `${ctx.work}/plan.md`), reason, states });
}

const ABANDONED = "the run was abandoned";

/** Settles the state of each task for the outcome of an abandoned run: done with its commit, else held or skipped. */
function settleTasks(ctx: Ctx): void {
  const log = (ctx.git.log(ctx.root, ctx.state.base) ?? "").split("\n");
  for (const task of ctx.tasks) {
    const run = (ctx.state.tasks[String(task.num)] ??= freshTask([], 0));
    if (run.state === "done" && run.sha === null && !run.why.includes("no-change")) {
      run.sha = ownCommit(ctx, task, log);
      // The call that was to commit it died first.
      if (run.sha === null) Object.assign(run, { state: "held", why: "its changes were not committed" });
    } else if (run.state === "coder" || run.state === "review") Object.assign(run, { state: "held", why: ABANDONED });
    else if (run.state === "todo") Object.assign(run, { state: "skipped", why: ABANDONED });
  }
}

/**
 * Abandons a run with no agent: the outcome tells what was done and what was not, the work directory goes and one commit
 * takes both, with the phases file, where the phase stays unbuilt. Every other file stays as it is. `told`: sentences on
 * the state the run was found in. The state is not saved: a call killed before the commit is pending abandons it anew.
 * Returns the lines of END.
 */
export function abandonRun(ctx: Ctx, told: string[]): string[] {
  const { fs, git, root, specDir, work, state } = ctx;
  const close = state.close;
  const dir = rel(ctx, specDir);
  const phases = (ctx.phases ??= phasesFileOf(specDir));
  // Read before the states are settled and the record goes: both tell whose a file is.
  const half = [...Object.values(state.tasks).flatMap((run) => [...(run.claimed ?? []), ...(run.half ?? [])]), ...Object.values(close.half ?? {}).flat(), ...(close.commit?.paths ?? [])];
  const left = endLeftLines(ctx, half);
  settleTasks(ctx);
  note(ctx, "- run | abandoned by the user, its phase is not built", ...told.map((sentence) => `- run | ${sentence}`));
  if (ctx.tasks.every((task) => runOf(ctx, task.num).state === "done")) note(ctx, `- run | not completed from the step "${stepName(close.step === "tasks" ? "final-review" : close.step)}" on`);
  fs.writeText(`${specDir}/outcome.md`, renderOutcome(ctx));

  // An end cut off may have marked the phase built and begun to move the finished changes.
  const marked = fs.readText(phases);
  if (marked !== null && close.phase != null) {
    const text = unmarkBuilt(marked, close.phase);
    if (text !== marked) fs.writeText(phases, text);
  }
  const moved = close.tidy === undefined ? [] : tidyPaths(applyTidy(root, close.tidy, ctx));
  close.partial = true;
  recordPhases(ctx);

  const plan = ctx.spec === `${work}/plan.md` ? fs.readText(ctx.spec) : null;
  if (plan !== null) fs.writeText(`${specDir}/plan.md`, plan);
  endRecord(fs, root, ctx.name);
  const states = ctx.tasks.map((task) => `T${task.num} - ${task.title}: ${statusOf(runOf(ctx, task.num))}`);
  const before = ["The run is abandoned. Its code stays and its phase counts as not built.", ...told, ...states, ...left];
  const after = [`Outcome: ${dir}/outcome.md`, UNFINISHED_LINE, `/viber:intent ${dir}/outcome.md`];
  if (!inRepo(ctx)) {
    fs.remove(work);
    fs.remove(`${root}/.temp/viber/${ctx.name}`);
    return [...before, ...after];
  }
  // Not the directory whole: a half-written qa.md stays out.
  const own = git.dirty(root, [dir]).filter((path) => path !== `${dir}/qa.md` && !path.startsWith(`${dir}/work/`));
  const mockup = mockupRel(ctx);
  const paths = [...new Set([`${dir}/work`, `${dir}/outcome.md`, `${dir}/plan.md`, ...own, ...[phasesRel(ctx)].filter((path) => path !== null), ...(mockup === null ? [] : git.dirty(root, [mockup])), ...moved])];
  const pending: Pending = { message: `chore(viber): abandon ${runLabel(specDir)}`, paths, before, refused: `Git refused the commit: ${dir} is left uncommitted.`, after };
  fs.writeText(pendingPath(root, ctx.name), `${JSON.stringify(pending)}\n`);
  return finishClose(ctx, ctx.name, work, pending);
}

/** The return of the final reviewer: its Critical and Minor findings go to the fix, ahead of those of the code review. */
function finalReviewEvent(ctx: Ctx, word: string): void {
  if (word === "STOPPED") {
    // The user stopped the reviewer: whatever its report file holds is ignored.
    stopped(ctx, "final-review");
    return;
  }
  const report = ctx.fs.readText(`${ctx.work}/review/final.md`);
  const found = readFindings(report ?? "");
  if (report === null && word !== "PASS") note(ctx, "- final review | returned no report");
  note(ctx, ...found.nit.map((line) => line.replace(/^- /, "- final review | ")), ...found.malformed.map((line) => `- final review | malformed | ${line.replace(/^- /, "")}`));
  ctx.state.close.found.unshift(...found.critical, ...found.minor);
  keepFindings(ctx, "final", found.critical);
}

/** The return of the code review, `FOUND` with `<findings> <important>`, with nothing when it gave no numbers, or `STOPPED`: its `important` findings go to the fix, they and the `pre_existing` ones to the register, each `pre_existing` and `nit` to the outcome as not fixed. The file decides, the word only helps. */
function codeReviewEvent(ctx: Ctx, word: string, value: string): void {
  if (word === "STOPPED") return stopped(ctx, "code-review");
  const report = ctx.fs.readText(`${ctx.work}/${CODE_REVIEW}`);
  const found = reviewFindings(report);
  // No readable finding is a result only when the review itself says there is nothing to fix.
  if (found.length === 0 && !(word === "FOUND" && /^\d+\s+0$/.test(value.trim()))) note(ctx, "- code review | returned no result");
  // What the file holds off the format, or not at all, reaches no fix: the outcome says so.
  const told = /^(\d+)\s+(\d+)$/.exec(value.trim());
  const numbers = told === null || (found.length === 0 && told[2] !== "0") ? null : { count: Number(told[1]), important: Number(told[2]) };
  note(ctx, ...reviewNotes(report, numbers));
  ctx.state.close.found.push(...findingTexts(found, "important"));
  keepFindings(ctx, "final", findingTexts(found, "important", "pre_existing"));
}

/** The return of a writer of the trio. */
function trioEvent(ctx: Ctx, id: string, word: string, files: string): void {
  // A return awaited under a state written before the joint step: its counters start here.
  ctx.state.close.overruns ??= { memory: 0, rules: 0 };
  if (word === "STOPPED") return stoppedWriter(ctx, id, files);
  if (id.startsWith("memory."))limitedEvent(ctx, MEMORY, word, files);
  else if (id.startsWith("rules.")) limitedEvent(ctx, RULES, word, files);
  else if (word === "WRITTEN") {
    // Of the run directory only the scenario file: another writer's work in flight never rides along.
    const qa = qaPath(ctx);
    commitFiles(ctx, QA_LABEL, "docs(viber): qa scenarios", readFiles(ctx, files), [LIST.qa], (path) => path === qa);
    if (readFiles(ctx, files).paths.includes(qa)) postCommittedQa(ctx);
  } else if (word !== "NONE") note(ctx, `- qa | the writer returned ${word}`);
}

/**
 * The user stopped a writer of the trio: whatever it reported is ignored, nothing is committed or posted, its paths
 * (the memory nodes, the rules, `qa.md` of the run directory), none of `before`, are restored to HEAD.
 */
function stoppedWriter(ctx: Ctx, id: string, files: string): void {
  const name = id.slice(0, id.indexOf("."));
  const paths = writerPaths(ctx, name === "memory" || name === "rules" ? name : "qa", [...readFiles(ctx, files).paths, ...keptHalf(ctx, name)]);
  stopped(ctx, name);
  if (!ctx.git.restore(ctx.root, paths)) note(ctx, `- ${name} | restore to HEAD failed, the files are left in the tree`);
}

/** The return of a limited writer. Over its limit, it is sent back once, on its own counter; a second overrun restores its files to HEAD, none of `before`. */
function limitedEvent(ctx: Ctx, writer: Limited, word: string, value: string): void {
  const close = ctx.state.close;
  const name = writer.name;
  const noted = under(ctx.fs.readText(`${ctx.work}/${writer.notes}`) ?? "");
  if (noted.length > 0) note(ctx, writer.header, ...noted);
  const paths = writer.paths(ctx, readFiles(ctx, value).paths);
  const within = withinLimit(writer, growthOf(ctx, paths), close.overruns, {
    note: (line) => note(ctx, line),
    retry: (over) => sendLimited(ctx, writer, over, paths),
    restore: (over) => {
      note(ctx, `- ${name} | ${over} bytes over the limit after the retry, the ${writer.what} are restored to HEAD, any the user changed before the run left as they are`);
      if (!ctx.git.restore(ctx.root, paths)) note(ctx, `- ${name} | restore to HEAD failed, the ${writer.what} are left in the tree`);
    },
  });
  if (!within) return;
  if (word === "UPDATED") {
    const files = readFiles(ctx, value);
    const before = ctx.state.before ?? [];
    const user = files.paths.filter((path) => before.includes(path));
    if (user.length > 0) note(ctx, `- ${name} | not committed, the user's file before the run | ${user.join(", ")}`);
    const own = { paths: files.paths.filter((path) => !before.includes(path)), bad: files.bad };
    writer.hook?.(ctx, own.paths);
    commitFiles(ctx, name, writer.message, own, [writer.notes, LIST[name]], (path) => writer.may(ctx, path));
  } else if (word !== "NONE") note(ctx, `- ${name} | the writer returned ${word}`);
}

// The check-writer's note in the work directory: its rulings, the classes it names and what it did about those that recur. Its brief and the findings of the reviews lie beside it.
const CHECKS_NOTE = "checks.md";
const CHECKS_BRIEF = "checks-brief.md";
const CHECKS_FINDINGS = "checks-findings.md";

/** The copy of the checks and, beside it, of their rule files as they were before the check-writer, never committed; the log of a red run lies beside it. */
const checksCopy = (ctx: Ctx): string => `${ctx.root}/.temp/viber/${ctx.name}/checks-before`;
const checksLog = (ctx: Ctx): string => `${ctx.root}/.temp/viber/${ctx.name}/checks-red.log`;

/** The reports still to rule on whose check exists, or existed before the writer: an id naming no check, or the runner, is nobody's to settle. */
const unruled = (ctx: Ctx): Outdated[] =>
  (ctx.state.outdated ?? []).filter(
    ({ check, ruling }) =>
      ruling === undefined && (ctx.fs.exists(`${ctx.root}/${checkFile(check)}`) || (ctx.state.close.checks !== undefined && ctx.fs.exists(keptCheckFile(checksCopy(ctx), check)))),
  );

/** Copies the checks and sends the check-writer; false when it has no work. */
function startChecks(ctx: Ctx): boolean {
  const close = ctx.state.close;
  if (!settlesChecks(ctx) || (unruled(ctx).length === 0 && (ctx.state.findings ?? []).length === 0)) return false;
  // Resumed with the copy still here: the tree may hold an earlier try, so the copy, the only state before the writer, stays as it is.
  if (close.checks === undefined || !ctx.fs.exists(checksCopy(ctx))) {
    ctx.runner.save(ctx.root, checksCopy(ctx));
    close.checks = { red: false, files: [] };
    ctx.fs.remove(`${ctx.work}/${CHECKS_NOTE}`);
  }
  markRecord(ctx.fs, ctx.root, ctx.name, "checks");
  sendCheckWriter(ctx, close.checks.red);
  return true;
}

/** Sends the check-writer; `red` hands it the log of the red run. */
function sendCheckWriter(ctx: Ctx, red: boolean): void {
  const { root, work } = ctx;
  changes(ctx, LIST.checks);
  const findings = ctx.state.findings ?? [];
  if (findings.length > 0) ctx.fs.writeText(`${work}/${CHECKS_FINDINGS}`, fixText(findings.map(({ text }) => text)));
  const brief = [
    `root: ${root}`,
    `runner: ${root}/${RUNNER}`,
    `spec: ${ctx.spec}`,
    `changes: ${work}/${LIST.checks}`,
    ...unruled(ctx).map(({ check, reason }) => `outdated: ${check} | ${reason}`),
    ...(findings.length > 0 ? [`findings: ${work}/${CHECKS_FINDINGS}`, `register: ${root}/${REGISTER}`, `build: ${ctx.name}`] : []),
    `note: ${work}/${CHECKS_NOTE}`,
  ];
  ctx.fs.writeText(`${work}/${CHECKS_BRIEF}`, `${brief.join("\n")}\n`);
  send(ctx, "viber:check-writer", "checks", [`brief: ${work}/${CHECKS_BRIEF}`, ...(red ? [`red: ${checksLog(ctx)}`] : [])]);
}

/** Commits the check-writer's files and the register, none of `before`. */
function commitChecks(ctx: Ctx, paths: string[]): void {
  commitFiles(ctx, "checks", "chore(viber): project checks", { paths, bad: [] }, [CHECKS_NOTE]);
}

/** The return of the check-writer (R17.2), judged by check-judgement.ts: sent once more after a red run, else what stands is committed and the extensions follow. */
function checksEvent(ctx: Ctx, step: ChecksStep, word: string, value: string): void {
  const { root, fs, runner } = ctx;
  const reported = readFiles(ctx, value);
  // As the writer named it, absolute perhaps: a file it added and removed again exists nowhere.
  const namesStep = (raw: string): boolean => {
    const path = raw.replaceAll("\\", "/");
    return path.includes(`${CHECKS_DIR}/`) || isCheckRule(path.slice(Math.max(0, path.lastIndexOf(VIBER_DIR))));
  };
  const outside = [...reported.paths.filter((path) => !isCheckPath(path) && !buildOwn(ctx, path)), ...reported.bad.filter((raw) => !namesStep(raw))];
  if (outside.length > 0) note(ctx, `- checks | not committed, outside what this step may write | ${outside.join(", ")}`);
  const judged = judgeChecks({
    root,
    fs,
    runner,
    copy: checksCopy(ctx),
    log: checksLog(ctx),
    step,
    word,
    named: reported.paths.filter(isCheckPath),
    recorded: recordedSince(fs, root, ctx.name, "checks"),
    reports: unruled(ctx),
    note: fs.readText(`${ctx.work}/${CHECKS_NOTE}`) ?? "",
    findings: (ctx.state.findings ?? []).length > 0,
    before: ctx.state.before ?? [],
    build: ctx.name,
    // The last `start`.
    date: (ctx.state.started ?? new Date().toISOString()).slice(0, 10),
  });
  note(ctx, ...judged.notes);
  if (judged.kind === "red") return sendCheckWriter(ctx, true);
  if (judged.kind === "stopped") stopped(ctx, "checks");
  if (judged.files.length > 0) commitChecks(ctx, step.accepted ?? []);
  enter(ctx, "extensions");
}

const qaPath = (ctx: Ctx): string => `${rel(ctx, ctx.specDir)}/qa.md`;

/** Posts the run's qa.md only when HEAD holds it as it stands: a refused commit posts nothing. */
function postCommittedQa(ctx: Ctx): void {
  const qa = qaPath(ctx);
  if (ctx.issue !== null && ctx.git.holds(ctx.root, qa) && ctx.git.dirty(ctx.root, [qa]).length === 0) postQa(ctx, qa);
}

/**
 * Posts the committed qa.md to the run's issue as one comment: a marker naming
 * it, then the file verbatim. A comment of the issue holding that marker already
 * (a resumed run) posts nothing. No gh, or gh failing, is noted and the build
 * goes on; nothing is retried.
 */
function postQa(ctx: Ctx, qa: string): void {
  const issue = ctx.issue ?? "";
  const skip = (why: string, output = ""): void => note(ctx, `- qa | not posted to issue ${issue}, ${why}`, ...under(output).slice(0, REFUSAL_LINES));
  const marker = `<!-- viber:qa ${qa} -->`;
  const seen = ctx.gh.run(ctx.root, ["issue", "view", issue, "--json", "comments", "--jq", ".comments[].body"]);
  if (seen.exit === 127) return skip("gh is not installed");
  if (seen.exit !== 0) return skip("gh could not read its comments:", seen.err);
  if (seen.out.includes(marker)) return;
  // Beside the lock, out of every commit.
  const body = `${ctx.root}/.temp/viber/${ctx.name}/qa-comment.md`;
  if (!ctx.fs.writeText(body, `${marker}\n${ctx.fs.readText(`${ctx.root}/${qa}`) ?? ""}`)) return skip(`cannot write ${rel(ctx, body)}`);
  const done = ctx.gh.run(ctx.root, ["issue", "comment", issue, "--body-file", body]);
  ctx.fs.remove(body);
  if (done.exit !== 0) skip("gh could not post the comment:", `${done.err}${done.out}`);
}
