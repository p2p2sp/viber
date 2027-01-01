/*
 * build-run.ts - one call of build.ts: reads argv, takes the run's lock, routes
 * the event to the task or the close step that awaits it and prints the blocks.
 * The contract lives in the header of ../build.ts.
 */

import { orderOf } from "../../../full-planner/scripts/lib/plan-order.ts";
import { parsePlan } from "../../../full-planner/scripts/lib/plan-parse.ts";
import type { Tree } from "../../../full-planner/scripts/lib/ports.ts";
import { phasesLine } from "../../../full-planner/scripts/lib/plan-split.ts";
import { isAbsolutePath, recordFile, relativeTo } from "../../../../scripts/lib/session-record.ts";
import { aside, givePrompts, printed, refuse, said, type Result } from "../../../../scripts/lib/build-call.ts";
import { stopsRun } from "../../../../scripts/lib/stop.ts";
import { isIssueLink } from "../../../../scripts/lib/issue-link.ts";
import { blocksOf, MOCKUP, mockupFileOf } from "../../../../scripts/lib/phase-dir.ts";
import { landRecords, recordTargets } from "./build-adr.ts";
import { abandonRun, BaseUnreadable, claimHalf, closeEvent, closeStep, endInterrupted, finishClose, finishCloseCommit, interruptedEvent, pendingClose, resumeClose } from "./build-close.ts";
import { beginRecord, readRecord } from "./build-record.ts";
import { cutTask, readSpec } from "./build-cut.ts";
import { listOf } from "./build-list.ts";
import { commitRun, freshClose, freshTask, goneCommits, inRepo, leftOf, mockupRel, phasesRel, readState, recoverState, rel, runKey, runOf, runLabel, save, under, type Ctx, type State } from "./build-state.ts";
import { assumeSent, claimAbandoned, dispatchReady, disputesOf, finishCommits, halfDone, taskEvent, tasksInFlight } from "./build-tasks.ts";
import type { Fs, Gh, Git, Runner } from "./ports.ts";

// A call waits this long for the one before it: a commit whose hooks run the linter holds the lock for a while.
const LOCK_WAIT_MS = 90_000;
// The lines of a refused commit's output kept in the outcome: the cause stands at its top.
const REFUSAL_LINES = 20;

const USAGE = ["usage: build.sh <plan> start <record-id>", "       build.sh <plan> <id> <WORD> [<FILES>]", "       build.sh <plan> stop <names>", "       build.sh <plan> abandon"].join("\n");

interface Ports {
  fs: Fs;
  git: Git;
  gh: Gh;
  runner: Runner;
  tree: Tree;
  now?: () => Date;
}

const unreadable = (base: string): Result => refuse(`build.sh: cannot read the changes from ${base}: fetch that commit (git fetch --unshallow in a shallow clone), then call again`);

/** What a start says of a run whose state came from its commits: the tasks `state` holds as done. */
function recoveredSentence(tasks: Ctx["tasks"], state: State): string {
  const done = tasks.filter((task) => state.tasks[String(task.num)]?.state === "done");
  if (done.length === 0) return "The state file of the run could not be used, and its commits hold no completed task. Every task is built anew.";
  const next = done.length === tasks.length ? "The run goes on at its final steps." : "The other tasks are built anew.";
  return `The state file of the run could not be used. Recovered from its commits: ${done.map((task) => `T${task.num} - ${task.title}`).join(", ")}. ${next}`;
}

/**
 * The plan path of the first argument: the value of its last `Plan:` field when it holds one (the landed plan's
 * lines, on one line with blanks between the fields or on lines of their own), else the whole argument. The last,
 * since the field follows the title, which may hold `Plan:` itself. `runBuild` reads the whole argument first.
 */
export function planArgument(arg: string): string {
  const fields = [...arg.matchAll(/(?:^|\s)Plan:[ \t]*(\S.*?)(?=\s+[A-Z][A-Za-z]*:(?:\s|$)|\s*$)/gm)];
  return fields.length === 0 ? arg : fields[fields.length - 1][1];
}

/** The part of a landed plan above its first section, a heading inside a code block being none: the title and the lines naming the paths of the run. A section may quote such a line. */
function headOf(landed: string): string {
  const lines = landed.split("\n");
  const { inside } = blocksOf(lines);
  const section = lines.findIndex((line, i) => !inside[i] && line.startsWith("## "));
  return section < 0 ? landed : lines.slice(0, section).join("\n");
}

/** The file whose directory is the run's: the `Intent:` line of a plan's head, or the `Spec:` line of a plan of an older version (`old`), whose requirements lie in that spec; null with neither. */
function runLine(head: string): { path: string; old: boolean } | null {
  const line = /^Intent:[ \t]*(\S.*?)\s*$/m.exec(head) ?? /^Spec:[ \t]*(\S.*?)\s*$/m.exec(head);
  return line === null ? null : { path: line[1], old: line[0].startsWith("Spec:") };
}

/** The ids of the dispatches awaited. */
const awaitedIds = (ctx: Ctx): string[] => [...ctx.tasks.flatMap((task) => runOf(ctx, task.num)?.open ?? []), ...ctx.state.close.open];

/** The run a call names: its landed plan and where it lies. */
interface Named {
  /** The plan argument as given. */
  arg: string;
  planPath: string;
  landed: string;
  head: string;
  issue: string | null;
  /** The file whose directory is the run's, and its text; `old`: the spec of a plan of an older version. */
  source: string;
  sourceText: string;
  old: boolean;
  specDir: string;
  phases: string | null;
}

/** Reads the plan of the first argument and the run its head names; the refusal of a plan or run that cannot be read, or of a closed run, `closed` its directory. */
function namedRun(given: string, cwd: string, root: string, fs: Fs): Named | Result | { closed: string; refusal: Result } {
  // The whole argument when it reads as a file (a path holding ` Plan:` stays whole), else its `Plan:` field.
  const readable = (arg: string): string | undefined => {
    const slashed = arg.replaceAll("\\", "/");
    const paths = isAbsolutePath(slashed) ? [slashed] : [`${cwd}/${slashed}`, `${root}/${slashed}`];
    // The commands of an interrupted run name work/plan.md: once the run is closed that plan lies beside the work directory.
    const kept = paths.filter((path) => path.endsWith("/work/plan.md")).map((path) => path.replace(/work\/plan\.md$/, "plan.md"));
    return [...paths, ...kept].find((path) => fs.readText(path) !== null);
  };
  const whole = readable(given);
  const arg = whole === undefined ? planArgument(given) : given;
  // Bare paths with no field (`<intent> <plan>`): the word that reads as a landed plan, one whose head names its run.
  const landedWord = (): string | undefined =>
    given.split(/\s+/).map(readable).find((path) => path !== undefined && runLine(headOf(fs.readText(path) ?? "")) !== null);
  const planPath = whole ?? readable(arg) ?? landedWord();
  if (planPath === undefined) return refuse(`build.sh: cannot read the plan ${arg}`);
  const landed = fs.readText(planPath) ?? "";
  const head = headOf(landed);
  const run = runLine(head);
  if (run === null) return refuse(`build.sh: ${arg} holds no 'Intent: <path>' line: it is no landed plan`);
  // The run's issue, as plan.sh land writes it: `#<n>` or an issue link; anything else, a pull request link included, is none.
  const issueLine = /^Issue:[ \t]*(\S.*?)\s*$/m.exec(head)?.[1] ?? "";
  const issue = /^#?\d+$/.test(issueLine) ? issueLine.replace(/^#/, "") : isIssueLink(issueLine) ? issueLine : null;
  const source = isAbsolutePath(run.path) ? run.path.replaceAll("\\", "/") : `${root}/${run.path.replace(/^\.\//, "")}`;
  const specDir = source.slice(0, source.lastIndexOf("/"));
  // A run closed at its end lost its work directory and kept its outcome; with the plan as started still there only its state file is lost, unless the end died removing them.
  const outcome = `${specDir}/outcome.md`;
  const ended = (): boolean => fs.readText(`${specDir}/work/plan.md`) === null || pendingClose(fs, root, runKey(specDir)) !== null;
  if (fs.readText(outcome) !== null && fs.readText(`${specDir}/work/state.json`) === null && ended()) return { closed: specDir, refusal: refuse(`build.sh: the run is closed: ${relativeTo(root, outcome) ?? outcome}`) };
  const sourceText = fs.readText(source);
  if (sourceText === null) return refuse(`build.sh: cannot read the ${run.old ? "spec" : "intent"} ${source}`);
  // The phases file of a split change, as the `Phases:` line of the plan, or of an older plan's spec, names it (absolute, or relative to the root).
  const named = phasesLine(run.old ? sourceText : head)?.replaceAll("\\", "/") ?? null;
  const phases = named === null ? null : isAbsolutePath(named) ? named : `${root}/${named.replace(/^\.\//, "")}`;
  return { arg, planPath, landed, head, issue, source, sourceText, old: run.old, specDir, phases };
}

/** Begins or resumes the run: what is not done starts over. Returns the refusal of a tree whose git cannot be read, else null. */
function begin(ctx: Ctx, run: Named, at: string): Result | null {
  const { work, specDir, phases } = ctx;
  const commit = ctx.git.head(ctx.root);
  if (commit === null) return refuse(`build.sh: ${ctx.root} is no git repository with a commit`);
  if (ctx.state.base === "") {
    ctx.state.base = commit;
    ctx.state.before = leftOf(ctx);
  }
  ctx.state.started = at;
  delete ctx.state.interrupted;

  // A task that is done stays done (its commit finished below when its call died in it); every other starts over from its half-done files, which resumes a run and retries its held tasks.
  const order = orderOf(ctx.tasks, ctx.files());
  const tasks: State["tasks"] = {};
  for (const task of ctx.tasks) {
    const before = ctx.state.tasks[String(task.num)];
    const after = order.after.get(task.num) ?? [];
    const half = before?.state === "done" ? [] : halfDone(ctx, task);
    // Fewer on a machine the notes never reached: the lines its coder writes there are new.
    const disputes = Math.min(before?.disputes ?? 0, disputesOf(ctx, task).length);
    tasks[String(task.num)] = before?.state === "done" ? { ...before, after } : { ...freshTask(after, before?.seq ?? 0), ...(half.length === 0 ? {} : { half }), ...(disputes === 0 ? {} : { disputes }) };
  }
  // Read before any write: the done tasks' commits are finished from it once the task files are cut.
  const read = ctx.git.log(ctx.root, ctx.state.base);
  if (read === null) return unreadable(ctx.state.base);
  ctx.state.tasks = tasks;
  const allDone = ctx.tasks.every((task) => tasks[String(task.num)].state === "done");
  if (allDone) resumeClose(ctx);
  else ctx.state.close = { ...freshClose(ctx.state.close.seq), ...(ctx.state.close.tidy === undefined ? {} : { tidy: ctx.state.close.tidy }) };

  for (const dir of ["tasks", "diff", "review", "fix", "blocked"]) ctx.fs.remove(`${work}/${dir}`);
  const cut = run.old ? readSpec(run.sourceText, true) : readSpec(run.landed);
  // The mockup lies beside the phase directories; a run planned by an earlier version has its own copy.
  const mockup = [mockupFileOf(specDir), `${specDir}/${MOCKUP}`].filter((path) => ctx.fs.exists(path)).map((path) => rel(ctx, path))[0] ?? null;
  for (const task of ctx.tasks) ctx.fs.writeText(`${work}/tasks/T${task.num}.md`, cutTask(task, ctx.tasks, cut, mockup));
  // The run directory is committed once, before the records, with the phases file and the mockup: a state.json at HEAD means an earlier start committed it.
  const dir = rel(ctx, specDir);
  if (inRepo(ctx) && ctx.git.sizeAtHead(ctx.root, `${dir}/work/state.json`) === null) {
    const shared = phasesRel(ctx);
    const drawn = mockupRel(ctx);
    const done = commitRun(ctx, `chore(viber): start ${runLabel(specDir)}`, [dir, ...(shared === null || !ctx.fs.exists(phases ?? "") ? [] : [shared]), ...(drawn === null ? [] : [drawn])], () => true);
    if (done.kind === "refused") ctx.state.close.notes.push(`- run directory | git refused the commit, ${dir} is left uncommitted`, ...under(done.output).slice(0, REFUSAL_LINES));
  }
  landRecords(ctx, run.head);
  // The commit of a task carries the state written before its sha was known; a call killed in that commit left the task done with none.
  // The diff, review, fix and blocked files are cleared above: a commit finished here carries the task's notes alone.
  finishCommits(ctx, read.split("\n"));
  return null;
}

/** Takes the return `<id> <WORD> [<FILES>]` to the task or the close step that awaits it. Returns the numbers of the tasks whose commit an earlier call died in and this one finished, or the refusal of a tree whose git cannot be read. */
function takeReturn(ctx: Ctx, words: string[]): number[] | Result {
  // Checked before the event: a task or close commit would save state before the close reads the changes.
  if (ctx.git.changes(ctx.root, ctx.state.base) === null) return unreadable(ctx.state.base);
  const read = ctx.git.log(ctx.root, ctx.state.base);
  if (read === null) return unreadable(ctx.state.base);
  // Before the event: a call killed in a task's commit left the task done with no commit, and its event never comes again.
  // That call printed no entry for the task: its line is printed now, whatever the saved state held.
  const finished = finishCommits(ctx, read.split("\n"));
  finishCloseCommit(ctx);
  const id = words[0].trim();
  // Any return word goes on as it is to the task loop or the close step that awaits the id: DONE, BLOCKED, LOST, STOPPED (the user stopped the agent), PASS, FAIL and the rest.
  const word = words[1].trim().toUpperCase();
  const owner = /^T(\d+)\./.exec(id);
  if (owner) taskEvent(ctx, Number(owner[1]), id, word, words[2] ?? "");
  else closeEvent(ctx, id, word, words[2] ?? "");
  return finished;
}

/** A call on an interrupted run, `words` its arguments from `stop` or the id on: the agents to stop, `WAIT` until each came back, then its END. Nothing is dispatched. */
function interruptedCall(ctx: Ctx, words: string[], reason: string[]): Result {
  const stopping = words[0] === "stop";
  if (!stopping) interruptedEvent(ctx, words[0].trim(), words[2] ?? "");
  if (!save(ctx)) return refuse(`build.sh: cannot write ${ctx.work}/state.json`);
  const open = awaitedIds(ctx);
  if (open.length === 0) return interruptedEnd(ctx, reason);
  return said(stopping ? ["STOP", ...open] : ["WAIT"]);
}

/** The END of an interrupted run whose state is saved; saved again after its commit. */
function interruptedEnd(ctx: Ctx, reason: string[]): Result {
  const lines = endInterrupted(ctx, reason);
  return save(ctx) ? said(["END", ...lines]) : refuse(`build.sh: cannot write ${ctx.work}/state.json`);
}

/** A call on a closed run: makes the commit a killed call left to make and prints its END; with none, the refusal, nothing written. */
function closedCall({ closed, refusal }: { closed: string; refusal: Result }, stopping: boolean, root: string, { fs, git }: Ports): Result {
  const name = runKey(closed);
  if (stopping || pendingClose(fs, root, name) === null) return refusal;
  const lock = `${root}/.temp/viber/${name}/lock`;
  if (!fs.lock(lock, LOCK_WAIT_MS)) return refuse(`build.sh: another call holds ${lock}`);
  try {
    // Read again: the call that held the lock may have been making that commit.
    const pending = pendingClose(fs, root, name);
    return pending === null ? refusal : said(["END", ...finishClose({ root, fs, git }, name, `${closed}/work`, pending)]);
  } finally {
    fs.unlock(lock);
  }
}

/** One call of build.ts. Never throws. */
export function runBuild(argv: string[], rawCwd: string, ports: Ports): Result {
  const { fs, git, gh, runner, tree, now = () => new Date() } = ports;
  const starting = argv[1] === "start";
  if (starting && argv.length === 2) return refuse("build.sh: start takes the record id: build.sh <plan> start <record-id>");
  const abandoning = argv[1] === "abandon";
  if (argv.length < 2 || argv.length > (starting ? 3 : 4) || (!starting && (argv.length === 2) !== abandoning)) return refuse(USAGE);
  const record = starting ? argv[2].trim() : "";
  if (starting && recordFile("/", record) === null) return refuse(`build.sh: ${argv[2]} is no record id`);
  const cwd = rawCwd.replaceAll("\\", "/").replace(/\/$/, "");
  const root = tree.root(cwd);

  const run = namedRun(argv[0], cwd, root, fs);
  if ("closed" in run) return closedCall(run, argv[1] === "stop", root, ports);
  if ("exit" in run) return run;
  const { arg, planPath, landed, head, specDir } = run;
  // The run is keyed by its phase directory, `<change>-P<n>[-<k>]`, as the full-planner keys its work files.
  const name = runKey(specDir);
  const work = `${specDir}/work`;
  // The lock names a process of this machine: it stays out of the run directory, which is committed.
  const lock = `${root}/.temp/viber/${name}/lock`;
  if (!fs.lock(lock, LOCK_WAIT_MS)) return refuse(`build.sh: another call holds ${lock}`);
  try {
    const saved = fs.readText(`${work}/state.json`);
    let state = readState(saved);
    const copy = `${work}/plan.md`;
    // The plan as started is there from the first start on: without a state beside it the state is lost.
    const lost = (starting || abandoning) && state === null && (saved !== null || fs.readText(copy) !== null);
    if (!starting && !lost && state === null) return refuse(saved === null ? `build.sh: no run of this plan: call 'build.sh <plan> start <record-id>' first` : `build.sh: cannot read ${work}/state.json: call 'build.sh <plan> start <record-id>' to recover the run from its commits`);

    const plan = parsePlan(starting ? landed : (fs.readText(copy) ?? landed));
    if (plan.tasks.length === 0) return refuse(`build.sh: ${arg} holds no task`);

    if (lost) {
      // The clock is past every number counted up from an earlier start: the lost state issued none as high.
      state = recoverState({ root, work, tasks: plan.tasks, git }, now().getTime());
      if (state === null) return refuse(`build.sh: cannot read ${work}/state.json, nor the commits of the run in git to recover it from`);
    }
    const recovered = lost && state !== null ? recoveredSentence(plan.tasks, state) : null;
    // Before any write: later tasks would be built on code that is not there.
    const gone = state !== null && (starting || abandoning) ? goneCommits({ root, tasks: plan.tasks, git }, state) : [];
    if (starting && gone.length > 0) return refuse(`build.sh: not on this branch: ${gone.join(", ")}. Check out the branch of the run or fetch its commits (git fetch --unshallow in a shallow clone), then start it again`);

    let listed: string[] | null = null;
    const ctx: Ctx = {
      root,
      name,
      work,
      specDir,
      spec: run.old ? run.source : copy,
      phases: run.phases,
      // A landed plan opens with the hand-off line, so its title is the first `# ` heading, not the first line.
      title: /^# +(\S.*?)\s*$/m.exec(landed)?.[1] ?? name,
      issue: run.issue,
      tasks: plan.tasks,
      state: state ?? { base: "", tasks: {}, close: freshClose(0) },
      ...readRecord(fs, root, name),
      adr: recordTargets(head),
      out: [],
      files: () => (listed ??= tree.files(root)),
      now,
      fs,
      git,
      gh,
      runner,
      tree,
    };

    if (abandoning) {
      // A run outside the repository keeps its state past its end.
      if (ctx.state.close.step === "end") return refuse(`build.sh: the run is closed: ${relativeTo(root, `${specDir}/outcome.md`) ?? `${specDir}/outcome.md`}`);
      if (lost) assumeSent(ctx);
      const told = [...(lost ? ["The state file of the run could not be used: the done tasks were read from its commits."] : []), ...(gone.length > 0 ? [`Not on this branch: ${gone.join(", ")}.`] : [])];
      return said(["END", ...abandonRun(ctx, told)]);
    }

    if (starting) {
      if (lost) assumeSent(ctx);
      // Saved before the record of the session that died is closed: a call killed after that would lose what only it held.
      if (state !== null && [claimAbandoned(ctx), claimHalf(ctx)].includes(true) && !save(ctx)) return refuse(`build.sh: cannot write ${work}/state.json`);
      // Before any other write of the run: a record that cannot be opened leaves no state.
      const refused = beginRecord(fs, root, name, record);
      if (refused !== null) return refuse(refused);
      Object.assign(ctx, readRecord(fs, root, name));
      // The plan as started lies in the work directory: removed with it at the end, read by a resume on another machine.
      if (planPath !== copy && !fs.writeText(copy, landed)) return refuse(`build.sh: cannot write ${copy}`);
    }

    const stopping = argv[1] === "stop" && stopsRun(argv[2]) && ctx.state.close.step !== "end";
    if (stopping) ctx.state.interrupted ??= ["The user stopped the run."];
    const answer = stopping ? null : aside(argv.slice(1), awaitedIds(ctx), listOf(ctx));
    if (answer !== null) return answer;
    if (!starting && ctx.state.interrupted !== undefined) return interruptedCall(ctx, argv.slice(1), ctx.state.interrupted);

    // A start lists every entry: the session it runs in holds none of them.
    let before = starting ? [] : listOf(ctx);

    if (starting) {
      const refused = begin(ctx, run, now().toISOString());
      if (refused !== null) return refused;
    } else {
      const finished = takeReturn(ctx, argv.slice(1));
      if ("exit" in finished) return finished;
      before = before.filter((line) => !finished.some((num) => new RegExp(`^\\S+ \\| T${num} - `).test(line)));
    }

    dispatchReady(ctx);
    if (ctx.out.length === 0 && !tasksInFlight(ctx)) closeStep(ctx);
    if (ctx.state.interrupted !== undefined) {
      if (!save(ctx)) return refuse(`build.sh: cannot write ${work}/state.json`);
      const open = awaitedIds(ctx);
      return open.length === 0 ? interruptedEnd(ctx, ctx.state.interrupted) : said(["STOP", ...open]);
    }

    givePrompts(ctx.out, `${root}/.temp/viber/${name}/prompts`, root, fs);

    // A run closed inside the repository has lost its work directory: a write would bring it back.
    const closed = ctx.state.close.step === "end" && inRepo(ctx);
    if (!closed && !save(ctx)) return refuse(`build.sh: cannot write ${work}/state.json`);
    if (ctx.out.length === 0 && ctx.state.close.step === "end") return said(["END", ...ctx.state.close.end]);
    const blocks = printed(ctx.out, listOf(ctx).filter((line) => !before.includes(line)));
    return recovered === null ? blocks : { ...blocks, stdout: `SAY: ${recovered}\n\n${blocks.stdout}` };
  } catch (error) {
    if (error instanceof BaseUnreadable) return unreadable(error.message);
    throw error;
  } finally {
    fs.unlock(lock);
  }
}
