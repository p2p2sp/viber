/*
 * build-close.ts - the close of a run, entered once no task is in flight and
 * none can start: the final review, the tests, the project memory, the project
 * rules and the QA scenarios together, beside them, once the rules are done, the
 * checks reported as outdated, the register of recurring problems and the checks
 * of those that recur, the host's extensions, the summary, then the end, one step after the other. The close
 * first commits what the tasks left in the tree; the end strips every run of its work files and commits its phase directory where it lies, a run with a held or skipped task too,
 * with the finished changes of before the year directories, which it moves there (spec-years.ts).
 */

import { checkFile, checkIdOf, checkRule, CHECKS_DIR, failingChecks, failingWithout, isCheckRule, isOutdated, isProven, keptCheckFile, keptSentences, outdatedSentences, restoreSentences, rulingsIn, RUNNER, undoneNote, undoneSentence, type Outdated } from "../../../../scripts/lib/checks.ts";
import { classesIn, MAX_NEW_CHECKS, namesBuild, recurrencesIn, REGISTER, withClasses, withoutClasses } from "../../../../scripts/lib/findings-register.ts";
import { CHECKS_COMMAND, resultSentences } from "../../../../scripts/lib/final-test-run.ts";
import { CHECKS, EXTENSIONS, FINAL_REVIEW, FINAL_TEST_RUN, FINALIZE, MEMORY as MEMORY_SUBJECT, QA, RULES as RULES_SUBJECT } from "../../../../scripts/lib/step-subjects.ts";
import { firstUnbuilt, headingsOf, phaseDirOf, phasesFileOf } from "../../../../scripts/lib/phase-dir.ts";
import { isReportedOnly, problemLine, supplementaryPhase, withPhasesLine, withUnresolved, type Problem } from "../../../../scripts/lib/unresolved-phase.ts";
import { applyTidy, planTidy, tidyLines, tidyPaths, type Tidy } from "../../../../scripts/lib/spec-years.ts";
import { configPath, extensionSteps, qaOn, rulesOn, specificationsOf } from "./build-config.ts";
import { endRecord, markRecord, recordedSince } from "./build-record.ts";
import { fixText, readFindings } from "./build-findings.ts";
import { hintLines } from "./build-hint.ts";
import { committedHere, readFiles, restoreCoderChecks, withoutChecks } from "./build-tasks.ts";
import { growthOf, writerPaths } from "./build-growth.ts";
import { isStepRule, VIBER_DIR, matchingRules } from "./build-rules.ts";
import { MEMORY_WRITER, RULES_WRITER, withinLimit, type LimitedWriter } from "./build-writers.ts";
import { fixResults } from "../../../simple-implementor/scripts/lib/simple-report.ts";
import { findingProblems, findingTexts, REVIEW_FORMAT, REVIEW_KINDS, reviewFindings, reviewNotes } from "../../../simple-implementor/scripts/lib/simple-review.ts";
import { buildOwn, commitRun, decisionsOf, endLeftLines, inRepo, judgedOf, keepFindings, keepOutdated, leftOf, markBuilt, mockupRel, named, nextPhase, phaseCount, phaseLeftLine, phasesRel, rel, runLabel, runLeftOf, runOf, settlesChecks, statusOf, timeLines, under, UNFINISHED_LINE, type ChecksStep, type Ctx, type OwnTree, type Step } from "./build-state.ts";

// Repair rounds after failing tests: a suite still red after two is reported, never looped on.
const MAX_REPAIRS = 2;
// What a final test run without a readable verdict leaves for the supplementary phase.
const NO_VERDICT = "the final test run returned no verdict";
// The lines of a refused commit's output kept in the outcome: the cause stands at its top.
const REFUSAL_LINES = 20;

// The level of the code review: the first argument of code-review, else it reuses the level the user typed last.
const REVIEW_LEVEL = "high";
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

function send(ctx: Ctx, agent: string, name: string, lines: string[], model = ""): void {
  ctx.out.push({ agent, id: awaited(ctx, name), model, lines });
}

/**
 * Starts the built-in code review over the commits since base, as the final reviewer reads them. The build's own files stay
 * out, as they do of the change list: the run directory holds the plan or the spec, and the phases file and the mockup lie beside it, all of which this review does without (D6).
 */
function sendCodeReview(ctx: Ctx): void {
  const own = [inRepo(ctx) ? `${rel(ctx, ctx.specDir)}/` : null, phasesRel(ctx), mockupRel(ctx)].filter((path) => path !== null);
  const except = own.length === 0 ? "" : `, leaving out ${own.join(" and ")}`;
  const line = `${REVIEW_LEVEL} ${REVIEW_KINDS} review the whole diff that git diff ${ctx.state.base} HEAD prints${except}, write the result to one markdown file at ${ctx.work}/${CODE_REVIEW}, ${REVIEW_FORMAT}, and return only the number of findings and the number of them that are important`;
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
  paths: (ctx, named) => writerPaths(ctx, "memory", named),
  brief: (ctx) => [`spec: ${ctx.spec}`, `notes: ${ctx.work}/notes`, `changes: ${ctx.work}/${LIST.memory}`, `suggest: ${ctx.work}/suggest.md`],
  message: "docs(viber): project memory",
};

const RULES: Limited = {
  ...RULES_WRITER,
  paths: (ctx, named) => writerPaths(ctx, "rules", named),
  brief: (ctx) => [`spec: ${ctx.spec}`, `changes: ${ctx.work}/${LIST.rules}`, `rules notes: ${ctx.work}/rules.md`],
  message: "docs(viber): project rules",
  hook: (ctx, paths) => removeEmptied(ctx, paths),
};

/** Sends a limited writer; `over`, the bytes of a first overrun, makes it the retry, its earlier writes (the record since the entry of the step and `named`) listed as `W`, none of `before`. */
function sendLimited(ctx: Ctx, writer: Limited, over = 0, named: string[] = []): void {
  changes(ctx, LIST[writer.name], over > 0 ? writer.paths(ctx, named) : []);
  ctx.fs.remove(`${ctx.work}/${writer.notes}`);
  send(ctx, writer.agent, writer.name, [...writer.brief(ctx), ...(over > 0 ? [`take off: ${over} bytes`] : [])]);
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

/**
 * Commits the reported files `keep` lets through, and `more`, with the run's own files and the work files `own` lets through.
 * A file of `before` is noted and left, unless a task committed it: HEAD then holds the user's change already.
 * None of them changed: no commit. A refusal is noted and the change stays in the tree.
 */
function commitFiles(ctx: Ctx, label: string, message: string, files: { paths: string[]; bad: string[] }, own: (file: string) => boolean, keep: (path: string) => boolean = () => true, more: string[] = []): void {
  const user = files.paths.filter((path) => (ctx.state.before ?? []).includes(path) && !committedHere(ctx, path));
  if (user.length > 0) note(ctx, `- ${label} | not committed, the user's file before the run | ${user.join(", ")}`);
  const ours = files.paths.filter((path) => !user.includes(path));
  const left = [...files.bad, ...ours.filter((path) => !keep(path))];
  if (left.length > 0) note(ctx, `- ${label} | not committed, outside what this step may write | ${left.join(", ")}`);
  const kept = [...new Set([...ours.filter(keep), ...more])];
  if (ctx.git.dirty(ctx.root, kept).length === 0) return;
  const done = commitRun(ctx, message, kept, own);
  if (done.kind === "refused") note(ctx, `- ${label} | git refused the commit, the change is left in the tree`, ...under(done.output).slice(0, REFUSAL_LINES));
}

/** Removes each of `paths` of length 0 under VIBER_DIR, never the rule file of a check, then the directory once no entry is left. Runs before the commit, so the removal is committed. */
export function removeEmptied(ctx: Pick<OwnTree, "root" | "fs">, paths: string[]): void {
  for (const path of paths) {
    if (isStepRule(path) && ctx.fs.readText(`${ctx.root}/${path}`) === "") ctx.fs.remove(`${ctx.root}/${path}`);
  }
  ctx.fs.removeEmptyDir(`${ctx.root}/${VIBER_DIR.slice(0, -1)}`);
}

/** What the finalizer cannot derive from the files it reads: the state of each task, the requirements left undelivered, the test verdict, the commits. */
function facts(ctx: Ctx): string {
  const done = ctx.tasks.filter((task) => runOf(ctx, task.num).state === "done").length;
  const out = ["# Facts", "", `tasks: ${done}/${ctx.tasks.length} done`, `tests: ${ctx.state.close.tests}`, `base: ${ctx.state.base}`, "", "## Tasks", ""];
  for (const task of ctx.tasks) out.push(`- T${task.num} | ${statusOf(runOf(ctx, task.num))} | ${task.title}`);
  out.push("", "## Not delivered", "");
  const open = ctx.tasks
    .filter((task) => runOf(ctx, task.num).state !== "done")
    .flatMap((task) => [...(task.fields.get("Covers")?.value ?? "").matchAll(/\bR\d+\b/g)].map((id) => `- ${id[0]} | T${task.num} ${runOf(ctx, task.num).state}`));
  out.push(...(open.length > 0 ? open : ["- none"]), "", "## Commits", "", read(ctx.git.log(ctx.root, ctx.state.base), ctx.state.base) || "none");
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
  // Still there only when no final fix coder got them: a run that ends with a held task.
  out.push(...findingProblems(ctx.state.minor ?? []));
  const kept = close.problems ?? [];
  out.push(...kept);
  out.push(...(close.notStarted ?? []).map((each): Problem => ({ kind: "test", detail: `integration tests did not run | ${each}` })));
  // A run with a held or skipped task runs no tests.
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

/** What the end still owes once the run's state is gone: its commit, and the lines of END around the one a refusal adds. */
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
 * changes moved to the directory of their year (tidy): no run stays open for a
 * user to resume. A run with every task done, whatever its tests, first
 * marks its phase built in the phases file of its change; one with a held or
 * skipped task leaves it unbuilt. Either records what it leaves unresolved there.
 * A phase left or a run not done adds a line saying why and
 * `/viber:intent <outcome>` last: the next intent run goes on from the outcome.
 * Any other run, on a branch matching a type of the `branching:` group, ends on
 * the two lines of the pull request hint (build-hint.ts). The build time and the
 * table of the tasks' times (timeLines) stand after the `Outcome:` line, before either.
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

/** The notes without those of the two final reviews, the lines indented under each included. */
function withoutReviews(notes: string[]): string[] {
  let dropping = false;
  return notes.filter((line) => {
    if (!line.startsWith("  ")) dropping = /^- (?:final|code) review \| /.test(line);
    return !dropping;
  });
}

/** The lines of the final reviewer on the tasks committed with no review because their tests prove them (`proven`): their list and the notes pairing each `DoD` clause with its tests; none without such a task. */
function provenLines(ctx: Ctx): string[] {
  const proven = ctx.tasks.filter((task) => runOf(ctx, task.num).proven);
  return proven.length === 0 ? [] : [`proven: ${proven.map((task) => `T${task.num}`).join(", ")}`, `notes: ${ctx.work}/notes`];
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
      const work = ctx.work;
      // A resumed step starts both reviews afresh: what an earlier try found or noted is gone.
      close.found = [];
      close.notes = withoutReviews(close.notes);
      forget(ctx, ({ kind }) => kind === "Critical" || kind === "important" || kind === "Minor");
      if (changes(ctx) === "") return enter(ctx, "tests");
      for (const file of ["review/final.md", CODE_REVIEW]) ctx.fs.remove(`${work}/${file}`);
      send(ctx, "viber:final-reviewer", "final-review", [specLine(ctx), planLine(ctx), `base: ${ctx.state.base}`, `changes: ${work}/changes.md`, ...provenLines(ctx), `report: ${work}/review/final.md`]);
      sendCodeReview(ctx);
    },
    back(ctx, word, files, id) {
      const close = ctx.state.close;
      const work = ctx.work;
      // The two reviews return in any order, each read on its own return; the step moves on with the last.
      if (id.startsWith("code-review.")) codeReviewEvent(ctx, word, files);
      else finalReviewEvent(ctx, word);
      if (close.open.length > 0) return;
      close.found.push(...(ctx.state.minor ?? []).filter((each) => !close.found.includes(each)));
      if (close.found.length === 0) return enter(ctx, "tests");
      ctx.fs.writeText(`${work}/fix/final-review.md`, fixText(close.found));
      enter(ctx, "final-fix");
    },
  },
  "final-fix": {
    within: "final-review",
    coder: true,
    enter(ctx) {
      const close = ctx.state.close;
      const work = ctx.work;
      close.left = leftOf(ctx);
      markRecord(ctx.fs, ctx.root, ctx.name, "final-fix");
      // No task file tells this coder of a screen: the mockup of the change and a task with `UI` do.
      const drawn = mockupRel(ctx);
      const look = [...(drawn === null ? [] : [`mockup: ${drawn}`]), ...(ctx.tasks.some((task) => task.fields.has("UI")) ? ["ui: yes"] : [])];
      send(ctx, "viber:task-coder", "final-fix", [specLine(ctx), `fix: ${work}/fix/final-review.md`, ...look, `notes: ${work}/notes/final-fix.md`, `blocked: ${work}/blocked/final-fix.md`], "opus");
    },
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
      if (word === "DONE") commitFiles(ctx, "final review", "fix(viber): final review", readFiles(ctx, files), named("review/final.md", CODE_REVIEW, "fix/final-review.md", "notes/final-fix.md", "blocked/final-fix.md"), () => true, fresh(ctx, "final-fix"));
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
      send(ctx, "viber:final-tester", "tests", [`report: ${work}/review/tests.md`, `commands: ${work}/${COMMANDS}`, `changes: ${work}/changes.md`]);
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
        return enter(ctx, "writers");
      }
      if (word === "STOPPED") {
        // The user stopped the tester: the tests are unknown to the build, no repair coder is sent.
        close.tests = "STOPPED";
        note(ctx, "- tests | stopped by the user");
        return enter(ctx, "writers");
      }
      if (word === "UNKNOWN") {
        // The tester could not read its own run: no repair coder can mend that, so the reason goes to the outcome.
        close.tests = "UNKNOWN";
        note(ctx, "- tests | the tester could not read the result:", ...under(report));
        return enter(ctx, "writers");
      }
      if (word !== "FAIL" && found.critical.length === 0) {
        note(ctx, "- tests | the tester returned no verdict");
        leave(ctx, { kind: "test", detail: NO_VERDICT });
        return enter(ctx, "writers");
      }
      // A failure the repair coder judged old, parallel or unstable, or one of a check reported as outdated, is listed, never repaired, and holds the run back no more.
      const unsettled = found.critical.filter((finding) => !isSettled(ctx, finding));
      if (found.critical.length > 0 && unsettled.length === 0) {
        close.tests = "PASS";
        return enter(ctx, "writers");
      }
      close.tests = "FAIL";
      if (unsettled.length > 0 && close.round < MAX_REPAIRS) {
        close.round++;
        ctx.fs.writeText(`${work}/fix/tests-${close.round}.md`, fixText(unsettled));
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
      enter(ctx, "writers");
    },
  },
  "test-fix": {
    within: "tests",
    coder: true,
    enter(ctx) {
      const close = ctx.state.close;
      const work = ctx.work;
      changes(ctx);
      close.left = leftOf(ctx);
      markRecord(ctx.fs, ctx.root, ctx.name, "test-fix");
      // No list of failures from before the run exists: the coder tells them apart by the diff from base.
      send(
        ctx,
        "viber:task-coder",
        "test-fix",
        [specLine(ctx), `fix: ${work}/fix/tests-${close.round}.md`, `base: ${ctx.state.base}`, `changes: ${work}/changes.md`, `notes: ${work}/notes/test-fix.md`, `blocked: ${work}/blocked/test-fix.md`],
        "opus",
      );
    },
    back(ctx, word, files) {
      const close = ctx.state.close;
      const work = ctx.work;
      if (word !== "DONE") {
        // `STOPPED` (the user stopped the coder) is worded on its own; `close.tests` stays `FAIL`.
        const why = word === "STOPPED" ? "was stopped by the user" : `returned ${word}`;
        const failing = ctx.fs.readText(`${work}/fix/tests-${close.round}.md`) ?? "";
        note(ctx, `- tests | failing, the repair coder ${why}:`, ...under(failing));
        leave(ctx, ...testProblems(readFindings(failing).critical));
        return enter(ctx, "writers");
      }
      note(ctx, ...decisionsOf(ctx, "notes/test-fix.md", close.notes));
      const judged = judgedOf(ctx, "notes/test-fix.md");
      if (judged.length > 0) close.judged = [...new Set([...(close.judged ?? []), ...judged])];
      commitFiles(ctx, "tests", "fix(viber): post-test repair", readFiles(ctx, files), named("review/tests.md", `fix/tests-${close.round}.md`, "notes/test-fix.md", "blocked/test-fix.md"), () => true, fresh(ctx, "test-fix"));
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
        return enter(ctx, "writers");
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
      enter(ctx, "writers");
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
      const work = ctx.work;
      // Entered afresh, a resume too: the writes of an earlier try stay in the tree and count toward the limits; the files of `before` never count.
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
      if (qaOn(yaml)) {
        changes(ctx, LIST.qa);
        send(ctx, "viber:qa-writer", "qa", [specLine(ctx), `notes: ${work}/notes`, `changes: ${work}/${LIST.qa}`, `out: ${ctx.specDir}`]);
      }
      if (!isAwaited(ctx, "rules.")) startChecks(ctx);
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
    back(ctx, word, files) {
      checksEvent(ctx, ctx.state.close.checks ?? { red: false, files: [] }, word, files);
    },
  },
  extensions: {
    entries: [{ subject: EXTENSIONS, on: (ctx) => extensionSteps(ctx.fs.readText(configPath(ctx.root))).steps.length > 0 }],
    enter(ctx) {
      const close = ctx.state.close;
      const work = ctx.work;
      const { steps, bad } = extensionSteps(ctx.fs.readText(configPath(ctx.root)));
      if (close.ext === 0 && bad.length > 0) note(ctx, `- extensions | no agent name, not run | ${bad.join(", ")}`);
      for (; close.ext < steps.length; close.ext++) {
        const names = steps[close.ext].filter((name) => ctx.fs.exists(`${ctx.root}/.claude/agents/${name}.md`));
        const missing = steps[close.ext].filter((name) => !names.includes(name));
        if (missing.length > 0) note(ctx, `- extensions | no .claude/agents file, not run | ${missing.join(", ")}`);
        if (names.length === 0) continue;
        changes(ctx);
        for (const name of names) {
          send(ctx, name, `ext.${name}`, [specLine(ctx), planLine(ctx), `outcome: ${ctx.specDir}/outcome.md`, `notes: ${work}/notes`, `changes: ${work}/changes.md`, `out: ${work}/ext/${name}`]);
        }
        return;
      }
      enter(ctx, "finalize");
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
      } else if (word === "WRITTEN") commitFiles(ctx, `extension ${name}`, `chore(viber): extension ${name}`, readFiles(ctx, files), named(`ext/${name}`));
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
  memory: { enter: (ctx) => enter(ctx, "writers"), back: writersBack },
  rules: { enter: (ctx) => enter(ctx, "writers"), back: writersBack },
  end: { enter: end },
};

/** Enters a step. */
function enter(ctx: Ctx, step: Step): void {
  ctx.state.close.step = step;
  CLOSE_STEPS[step].enter(ctx);
}

/**
 * Moves the close on. Entering it, what the tasks left in the tree of the run's own paths (R10: a path their commits did
 * not take, unreported, in conflict, of a held task) is committed; no other dirty path is. A run with a held or
 * skipped task goes straight to its summary.
 */
export function closeStep(ctx: Ctx): void {
  const close = ctx.state.close;
  if (close.open.length > 0 || close.step === "end") return;
  if (close.step !== "tasks") return enter(ctx, close.step);
  // Only the run's own paths (R10): a file nothing attributes, a parallel edit of the user, stays in the tree.
  const left = withoutChecks(ctx, runLeftOf(ctx));
  if (left.length > 0 && commitRun(ctx, "chore(viber): files the tasks left", left, () => false).kind === "refused") note(ctx, `- close | git refused the commit of the files the tasks left | ${left.join(", ")}`);
  close.partial = ctx.tasks.some((task) => runOf(ctx, task.num).state !== "done");
  enter(ctx, close.partial ? "finalize" : "final-review");
}

/** The return of the close dispatch `id`. One the close does not await changes nothing. */
export function closeEvent(ctx: Ctx, id: string, word: string, value: string): void {
  const close = ctx.state.close;
  if (!close.open.includes(id)) return;
  close.open = close.open.filter((each) => each !== id);
  const step = CLOSE_STEPS[close.step];
  // Every coder of the close, whatever its word: its changes to checks are gone before a commit or the next run of the tests.
  const files = step.coder ? restoreCoderChecks(ctx, close.notes, value) : value;
  if (step.coder) keepOutdated(ctx, `notes/${close.step}.md`);
  step.back?.(ctx, word, files, id);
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

/** The return of the code review, `FOUND` with `<findings> <important>` or `LOST`: its `important` findings go to the fix, they and the `pre_existing` ones to the register, each `pre_existing` and `nit` to the outcome as not fixed. The file decides, the word only helps. */
function codeReviewEvent(ctx: Ctx, word: string, value: string): void {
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
    // Of the run directory only the two scenario files: another writer's work in flight never rides along.
    const dir = rel(ctx, ctx.specDir);
    const qa = `${dir}/qa.md`;
    commitFiles(ctx, "qa", "docs(viber): qa scenarios", readFiles(ctx, files), named(LIST.qa), (path) => path === qa || path === `${dir}/qa.e2e.md`);
    // Only a reported qa.md that HEAD holds as it stands: a refused commit posts nothing, qa.e2e.md never.
    if (ctx.issue !== null && readFiles(ctx, files).paths.includes(qa) && ctx.git.holds(ctx.root, qa) && ctx.git.dirty(ctx.root, [qa]).length === 0) postQa(ctx, qa);
  } else if (word !== "NONE") note(ctx, `- qa | the writer returned ${word}`);
}

/**
 * The user stopped a writer of the trio: whatever it reported is ignored, nothing is committed or posted, its paths
 * (the memory nodes, the rules, `qa.md` and `qa.e2e.md` of the run directory), none of `before`, are restored to HEAD.
 */
function stoppedWriter(ctx: Ctx, id: string, files: string): void {
  const name = id.slice(0, id.indexOf("."));
  const paths = writerPaths(ctx, name === "memory" || name === "rules" ? name : "qa", readFiles(ctx, files).paths);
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
    retry: (over) => sendLimited(ctx, writer, over, readFiles(ctx, value).paths),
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
    commitFiles(ctx, name, writer.message, own, named(writer.notes, LIST[name]), (path) => writer.may(ctx, path));
  } else if (word !== "NONE") note(ctx, `- ${name} | the writer returned ${word}`);
}

// The check-writer's note in the work directory: its rulings, the classes it names and what it did about those that recur. Its brief and the findings of the reviews lie beside it.
const CHECKS_NOTE = "checks.md";
const CHECKS_BRIEF = "checks-brief.md";
const CHECKS_FINDINGS = "checks-findings.md";

/** Both files of a check: its own and its rule file. */
const filesOfCheck = (id: string): string[] => [checkFile(id), checkRule(id)];

/** Both files of the check a path belongs to; the path alone when it belongs to none. */
const pairOf = (path: string): string[] => {
  const id = checkIdOf(path);
  return id === null ? [path] : filesOfCheck(id);
};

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

/**
 * Takes the lines of `caught`, the classes a check now catches, out of the register and writes one for each other class
 * the check-writer's note names; its path when a line left or it holds one of this run, one a killed call wrote included.
 * Dated by the last `start`.
 */
function register(ctx: Ctx, caught: string[]): string[] {
  const path = `${ctx.root}/${REGISTER}`;
  const old = ctx.fs.readText(path);
  const named = (ctx.state.findings ?? []).length === 0 ? [] : classesIn(ctx.fs.readText(`${ctx.work}/${CHECKS_NOTE}`) ?? "", ctx.root);
  const classes = named.filter(({ name }) => !caught.includes(name));
  if (classes.length === 0 && caught.length === 0) return [];
  const rest = old === null ? null : withoutClasses(old, caught);
  const text = withClasses(rest, classes, (ctx.state.started ?? new Date().toISOString()).slice(0, 10), ctx.name);
  if (text !== (old ?? "")) ctx.fs.writeText(path, text);
  return rest !== old || namesBuild(text, ctx.name) ? [REGISTER] : [];
}

/** Commits the check-writer's files and the register, none of `before`. */
function commitChecks(ctx: Ctx, paths: string[]): void {
  commitFiles(ctx, "checks", "chore(viber): project checks", { paths, bad: [] }, named(CHECKS_NOTE));
}

/**
 * The return of the check-writer (R17.2). A check and its rule file are one: claimed, put back, undone and committed
 * together. Whatever its word but `STOPPED`, the script runs the checks itself and verifies the pair of each check the
 * writer settled, a mismatch being red as a failing check is: proven, the
 * rulings stand and its files are committed; red, it is sent back once; red again, its files go back to the copy made
 * before its work, and only a ruling that changed nothing (`kept`) stands. A new check stands only for a class the
 * register holds from another build, at most MAX_NEW_CHECKS of them. With neither a report nor such a check no file of it
 * stands and nothing is to prove. The register, the script's alone, is written last, red or not: a line of a class found
 * needs no proof, one leaves it only with the proven check.
 */
function checksEvent(ctx: Ctx, step: ChecksStep, word: string, value: string): void {
  const { root, runner } = ctx;
  const copy = checksCopy(ctx);
  const reported = readFiles(ctx, value);
  const inStep = (path: string): boolean => path.startsWith(`${CHECKS_DIR}/`) || isCheckRule(path);
  // As the writer named it, absolute perhaps: a file it added and removed again exists nowhere.
  const namesStep = (raw: string): boolean => {
    const path = raw.replaceAll("\\", "/");
    return path.includes(`${CHECKS_DIR}/`) || isCheckRule(path.slice(Math.max(0, path.lastIndexOf(VIBER_DIR))));
  };
  const outside = [...reported.paths.filter((path) => !inStep(path) && !buildOwn(ctx, path)), ...reported.bad.filter((raw) => !namesStep(raw))];
  if (outside.length > 0) note(ctx, `- checks | not committed, outside what this step may write | ${outside.join(", ")}`);
  step.files = [...new Set([...step.files, ...reported.paths.filter(inStep)])];

  const reports = unruled(ctx);
  const checksNote = ctx.fs.readText(`${ctx.work}/${CHECKS_NOTE}`) ?? "";
  // Its files (R14 of the trio, too): recorded since the step was entered, named by a return, or a check it rules on, which it may remove through Bash; with either file of a pair the other. A parallel edit of the user is none.
  const claimed = new Set([...recordedSince(ctx.fs, root, ctx.name, "checks"), ...step.files, ...reports.map(({ check }) => checkFile(check))].flatMap(pairOf));
  const mine = (): string[] => runner.changed(root, copy).filter((path) => claimed.has(path));
  const putBack = (paths: string[]): string[] => paths.flatMap((path) => runner.restore(root, copy, path));

  if (word === "STOPPED") {
    stopped(ctx, "checks");
    putBack(mine());
    return enter(ctx, "extensions");
  }
  if (word !== "DONE") note(ctx, `- checks | the writer returned ${word}`);

  // The register goes back first: what recurs is read from the script's own lines, never from one the writer wrote.
  putBack(mine().filter((path) => path === REGISTER));
  const recurring = (ctx.state.findings ?? []).length === 0 ? [] : recurrencesIn(checksNote, ctx.fs.readText(`${root}/${REGISTER}`) ?? "", ctx.name);
  const standing = recurring.flatMap((each) => ("check" in each && ctx.fs.exists(`${root}/${checkFile(each.check)}`) ? [each] : []));
  // The copy tells a new check, not the word of the note: one an interrupted try of the writer left is new too.
  const created = [...new Set(standing.map(({ check }) => check).filter((id) => !ctx.fs.exists(keptCheckFile(copy, id))))];
  for (const path of created.flatMap(filesOfCheck)) claimed.add(path);
  const added = created.slice(0, MAX_NEW_CHECKS);
  const over = created.slice(MAX_NEW_CHECKS);
  // Noted now: after a red run the second return finds the file gone.
  for (const { name, check } of standing.filter((each) => over.includes(each.check))) note(ctx, `- checks | no check for a recurring problem | ${name} | ${check} taken back, a build adds at most ${MAX_NEW_CHECKS}`);

  // A ruling the tree contradicts is none.
  const rulings = new Map([...rulingsIn(checksNote)].filter(([id, { kind }]) => ctx.fs.exists(`${root}/${checkFile(id)}`) === (kind !== "removed")));
  const kindOf = (id: string): string | undefined => rulings.get(id)?.kind;
  // A check, or its rule file, it changed without ruling so, one it says it kept included, or added for no class that recurs goes back before the run; so does the runner, which proves nothing once changed.
  const settledIds = [...reports.map(({ check }) => check).filter((id) => kindOf(id) === "corrected" || kindOf(id) === "removed"), ...added];
  const settled = settledIds.flatMap(filesOfCheck);
  const idle = reports.length === 0 && added.length === 0;
  const unasked = mine().filter((path) => path !== RUNNER && (idle || ((path.endsWith(".mts") || isCheckRule(path)) && !settled.includes(path))));
  // The note was written for the changed text: what is back proves nothing about a class, after a red run neither.
  step.reverted = [...new Set([...(step.reverted ?? []), ...unasked.filter((path) => path.endsWith(".mts") && ctx.fs.exists(`${copy}/${path.slice(CHECKS_DIR.length + 1)}`))])];
  putBack([RUNNER, ...unasked]);

  const run = runner.run(root);
  // Only the pairs it settled: a mismatch on any other check stood before it, or went back above.
  const wrong = runner.mismatches(root, settledIds);
  const output = `${run.output}${wrong.map((line) => `${line}\n`).join("")}`;
  const failing = failingChecks(output);
  // A check kept although violated is no red result, nor is one no report is about that is red without its work too: red before it, or by a writer beside it.
  const ruledOn = reports.map(({ check }) => check);
  const excused = ruledOn.filter((id) => kindOf(id) === "kept");
  if (!idle && failing.some((id) => !ruledOn.includes(id))) excused.push(...failingWithout(runner, root, copy, mine()).filter((id) => !ruledOn.includes(id)));
  const proven = idle || (wrong.length === 0 && isProven(run, excused));
  if (!proven && !step.red) {
    step.red = true;
    ctx.fs.writeText(checksLog(ctx), output);
    note(ctx, "- checks | red after the check-writer, dispatched once more");
    return sendCheckWriter(ctx, true);
  }
  if (!proven) {
    step.undone = putBack(mine());
    note(ctx, undoneNote(step.undone, failing.filter((id) => !excused.includes(id))));
  }
  for (const report of reports) {
    const ruling = rulings.get(report.check);
    if (ruling === undefined || (!proven && ruling.kind !== "kept")) continue;
    report.ruling = ruling.kind === "kept" && failing.includes(report.check) ? { ...ruling, violated: true } : ruling;
  }
  // A check that stands takes its class off the register: a new one kept, or one that was there, not put back, and catches it.
  const reverted = (step.reverted ?? []).filter((path) => !settled.includes(path));
  const takenBack = standing.filter(({ check }) => reverted.includes(checkFile(check)));
  for (const { name, check } of takenBack) note(ctx, `- checks | no check for a recurring problem | ${name} | the change to ${check} taken back, a check that was there changes only when reported as outdated`);
  const caught = proven ? standing.filter((each) => !over.includes(each.check) && !takenBack.includes(each)) : [];
  for (const { name, check, known } of caught) {
    note(ctx, added.includes(check) ? `- checks | written for a recurring problem | ${check} | ${name} | old violations: ${known ?? "not stated"}` : `- checks | a recurring problem is already caught | ${check} | ${name}`);
  }
  for (const each of recurring) if ("refused" in each) note(ctx, `- checks | no check for a recurring problem | ${each.name} | ${each.refused}`);
  const files = [...new Set([...(proven ? mine() : []), ...register(ctx, caught.map(({ name }) => name))])];
  if (files.length > 0) {
    const before = ctx.state.before ?? [];
    const user = files.filter((path) => before.includes(path));
    // Both files of a pair or neither: one beside a file of the user stays out with it.
    const beside = files.filter((path) => !before.includes(path) && pairOf(path).some((each) => before.includes(each)));
    if (user.length > 0) note(ctx, `- checks | not committed, the user's file before the run | ${user.join(", ")}`);
    if (beside.length > 0) note(ctx, `- checks | not committed, the other file of its pair is the user's before the run | ${beside.join(", ")}`);
    step.accepted = files.filter((path) => !user.includes(path) && !beside.includes(path));
    commitChecks(ctx, step.accepted);
  }
  enter(ctx, "extensions");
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
