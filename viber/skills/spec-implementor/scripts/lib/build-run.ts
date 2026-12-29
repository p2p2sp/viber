/*
 * build-run.ts - one call of build.ts: reads argv, takes the run's lock, routes
 * the event to the task or the close step that awaits it and prints the blocks.
 * The contract lives in the header of ../build.ts.
 */

import { orderOf } from "../../../planner/scripts/lib/plan-order.ts";
import { parsePlan } from "../../../planner/scripts/lib/plan-parse.ts";
import type { Tree } from "../../../planner/scripts/lib/ports.ts";
import { phasesLine } from "../../../planner/scripts/lib/plan-split.ts";
import { recordFile, relativeTo } from "../../../../scripts/lib/session-record.ts";
import { withOrders } from "../../../../scripts/lib/orders.ts";
import { stopLines } from "../../../../scripts/lib/stop.ts";
import { MOCKUP, mockupFileOf } from "../../../../scripts/lib/phase-dir.ts";
import { landRecords, recordTargets } from "./build-adr.ts";
import { BaseUnreadable, closeEvent, closeStep } from "./build-close.ts";
import { beginRecord, readRecord } from "./build-record.ts";
import { cutTask, readSpec } from "./build-cut.ts";
import { listOf } from "./build-list.ts";
import { buildTimeLine, commitRun, freshClose, freshTask, inRepo, leftOf, mockupRel, phasesRel, rel, runKey, runOf, runLabel, save, under, type Ctx, type State } from "./build-state.ts";
import { dispatchReady, finishCommits, taskEvent, tasksInFlight } from "./build-tasks.ts";
import type { Fs, Gh, Git, Runner } from "./ports.ts";

// A call waits this long for the one before it: a commit whose hooks run the linter holds the lock for a while.
const LOCK_WAIT_MS = 90_000;
// The lines of a refused commit's output kept in the outcome: the cause stands at its top.
const REFUSAL_LINES = 20;

const USAGE = ["usage: build.sh <plan> start <record-id>", "       build.sh <plan> <id> <WORD> [<FILES>]", "       build.sh <plan> stop <names>"].join("\n");

export interface Result {
  stdout: string;
  stderr: string;
  exit: number;
}

interface Ports {
  fs: Fs;
  git: Git;
  gh: Gh;
  runner: Runner;
  tree: Tree;
  now?: () => Date;
}

const refuse = (text: string): Result => ({ stdout: "", stderr: `${text}\n`, exit: 2 });
const unreadable = (base: string): Result => refuse(`build.sh: cannot read the changes from ${base}: fetch that commit (git fetch --unshallow in a shallow clone), then call again`);
const isAbsolute = (path: string): boolean => path.startsWith("/") || /^[A-Za-z]:/.test(path);

/**
 * The plan path of the first argument: the value of its last `Plan:` field when it holds one (the landed plan's
 * lines, on one line with blanks between the fields or on lines of their own), else the whole argument. The last,
 * since the field follows the title, which may hold `Plan:` itself. `runBuild` reads the whole argument first.
 */
export function planArgument(arg: string): string {
  const fields = [...arg.matchAll(/(?:^|\s)Plan:[ \t]*(\S.*?)(?=\s+[A-Z][A-Za-z]*:(?:\s|$)|\s*$)/gm)];
  return fields.length === 0 ? arg : fields[fields.length - 1][1];
}

/** The part of a landed plan above its first section: the title and the lines naming the paths of the run. A section may quote such a line. */
const headOf = (landed: string): string => landed.split(/^## /m, 1)[0];

/** The file whose directory is the run's: the `Intent:` line of a plan's head, or the `Spec:` line of a plan of an older version (`old`), whose requirements lie in that spec; null with neither. */
function runLine(head: string): { path: string; old: boolean } | null {
  const line = /^Intent:[ \t]*(\S.*?)\s*$/m.exec(head) ?? /^Spec:[ \t]*(\S.*?)\s*$/m.exec(head);
  return line === null ? null : { path: line[1], old: line[0].startsWith("Spec:") };
}

/** The answer to a call that changes nothing: a word to stop, or an agent that will return again. */
const said = (lines: string[]): Result => ({ stdout: `${lines.join("\n")}\n`, stderr: "", exit: 0 });

/** The ids of the dispatches awaited. */
const awaitedIds = (ctx: Ctx): string[] => [...ctx.tasks.flatMap((task) => runOf(ctx, task.num)?.open ?? []), ...ctx.state.close.open];

const ended = (lines: string[]): Result => ({ stdout: `${["END", ...lines].join("\n")}\n`, stderr: "", exit: 0 });

/** The blocks of the call: END once the run is closed, else the task-list entries it changed, then its dispatches and skills or WAIT. */
function printed(ctx: Ctx, list: string[]): Result {
  if (ctx.out.length === 0 && ctx.state.close.step === "end") return ended(ctx.state.close.end);
  const tasks = list.length === 0 ? [] : [["TASKS", ...list].join("\n")];
  const blocks = ctx.out.map((block) => [`${block.kind === "skill" ? "SKILL" : "DISPATCH"}: ${block.agent} | id: ${block.id}${block.model === "" ? "" : ` | model: ${block.model}`}`, ...block.lines].join("\n"));
  return { stdout: `${[...tasks, ...(blocks.length === 0 ? ["WAIT"] : blocks)].join("\n\n")}\n`, stderr: "", exit: 0 };
}

/** One call of build.ts. Never throws. */
export function runBuild(argv: string[], rawCwd: string, ports: Ports): Result {
  const { fs, git, gh, runner, tree, now = () => new Date() } = ports;
  const starting = argv[1] === "start";
  if (starting && argv.length === 2) return refuse("build.sh: start takes the record id: build.sh <plan> start <record-id>");
  if (argv.length < 2 || argv.length > (starting ? 3 : 4) || (!starting && argv.length === 2)) return refuse(USAGE);
  const record = starting ? argv[2].trim() : "";
  if (starting && recordFile("/", record) === null) return refuse(`build.sh: ${argv[2]} is no record id`);
  const cwd = rawCwd.replaceAll("\\", "/").replace(/\/$/, "");
  const root = tree.root(cwd);

  // The whole argument when it reads as a file (a path holding ` Plan:` stays whole), else its `Plan:` field.
  const readable = (arg: string): string | undefined => {
    const slashed = arg.replaceAll("\\", "/");
    const given = isAbsolute(slashed) ? [slashed] : [`${cwd}/${slashed}`, `${root}/${slashed}`];
    return given.find((path) => fs.readText(path) !== null);
  };
  const whole = readable(argv[0]);
  const arg = whole === undefined ? planArgument(argv[0]) : argv[0];
  // Bare paths with no field (`<intent> <plan>`): the word that reads as a landed plan, one whose head names its run.
  const landedWord = (): string | undefined =>
    argv[0].split(/\s+/).map(readable).find((path) => path !== undefined && runLine(headOf(fs.readText(path) ?? "")) !== null);
  const planPath = whole ?? readable(arg) ?? landedWord();
  if (planPath === undefined) return refuse(`build.sh: cannot read the plan ${arg}`);
  const landed = fs.readText(planPath) ?? "";
  const head = headOf(landed);
  const run = runLine(head);
  if (run === null) return refuse(`build.sh: ${arg} holds no 'Intent: <path>' line: it is no landed plan`);
  // The run's issue, as plan.sh land writes it: `#<n>` or an issue link; anything else, a pull request link included, is none.
  const issueLine = /^Issue:[ \t]*(\S.*?)\s*$/m.exec(head)?.[1] ?? "";
  const issue = /^#?\d+$/.test(issueLine) ? issueLine.replace(/^#/, "") : /^https:\/\/github\.com\/[^/\s]+\/[^/\s]+\/issues\/\d+$/.test(issueLine) ? issueLine : null;
  const source = isAbsolute(run.path) ? run.path.replaceAll("\\", "/") : `${root}/${run.path.replace(/^\.\//, "")}`;
  const specDir = source.slice(0, source.lastIndexOf("/"));
  // The run is keyed by its phase directory, `<change>-P<n>[-<k>]`, as the planner keys its work files.
  const name = runKey(specDir);
  const work = `${specDir}/work`;
  // The lock names a process of this machine: it stays out of the run directory, which is committed.
  const lock = `${root}/.temp/viber/${name}/lock`;
  // A run closed at its end lost its work directory and kept its outcome: the call writes nothing.
  const outcomePath = `${specDir}/outcome.md`;
  if (fs.readText(outcomePath) !== null && fs.readText(`${work}/state.json`) === null) return refuse(`build.sh: the run is closed: ${relativeTo(root, outcomePath) ?? outcomePath}`);
  const sourceText = fs.readText(source);
  if (sourceText === null) return refuse(`build.sh: cannot read the ${run.old ? "spec" : "intent"} ${source}`);
  // The phases file of a split change, as the `Phases:` line of the plan, or of an older plan's spec, names it (absolute, or relative to the root).
  const phasesNamed = phasesLine(run.old ? sourceText : head)?.replaceAll("\\", "/") ?? null;
  const phases = phasesNamed === null ? null : isAbsolute(phasesNamed) ? phasesNamed : `${root}/${phasesNamed.replace(/^\.\//, "")}`;

  if (!fs.lock(lock, LOCK_WAIT_MS)) return refuse(`build.sh: another call holds ${lock}`);
  try {
    let state: State | null = null;
    try {
      state = JSON.parse(fs.readText(`${work}/state.json`) ?? "null");
    } catch {
      return refuse(`build.sh: cannot read ${work}/state.json`);
    }
    if (!starting && state === null) return refuse(`build.sh: no run of this plan: call 'build.sh <plan> start <record-id>' first`);

    // Before any write of the run: a record that cannot be opened leaves no state.
    if (starting) {
      const refused = beginRecord(fs, root, name, record);
      if (refused !== null) return refuse(refused);
    }

    // The plan as started lies in the work directory: removed with it at the end, read by a resume on another machine.
    const copy = `${work}/plan.md`;
    if (starting && planPath !== copy && !fs.writeText(copy, landed)) return refuse(`build.sh: cannot write ${copy}`);
    const plan = parsePlan(fs.readText(copy) ?? landed);
    if (plan.tasks.length === 0) return refuse(`build.sh: ${arg} holds no task`);

    let listed: string[] | null = null;
    const ctx: Ctx = {
      root,
      name,
      work,
      specDir,
      spec: run.old ? source : copy,
      phases,
      // A landed plan opens with the hand-off line, so its title is the first `# ` heading, not the first line.
      title: /^# +(\S.*?)\s*$/m.exec(landed)?.[1] ?? name,
      issue,
      tasks: plan.tasks,
      state: state ?? { base: "", tasks: {}, close: freshClose(0) },
      ...readRecord(fs, root, name),
      adr: recordTargets(head),
      out: [],
      files: () => (listed ??= tree.files(root)),
      fs,
      git,
      gh,
      runner,
      tree,
    };

    if (argv[1] === "stop") return said(stopLines(awaitedIds(ctx), listOf(ctx), argv[2]));
    if (!starting && argv[2].trim().toUpperCase() === "INTERIM") return said(["WAIT"]);

    // A start lists every entry: the session it runs in holds none of them.
    let before = starting ? [] : listOf(ctx);

    if (starting) {
      const commit = git.head(root);
      if (commit === null) return refuse(`build.sh: ${root} is no git repository with a commit`);
      if (ctx.state.base === "") {
        ctx.state.base = commit;
        ctx.state.before = leftOf(ctx);
      }
      ctx.state.started = now().toISOString();

      // A task that is done stays done (its commit finished below when its call died in it); every other starts over, which resumes a run and retries its held tasks.
      const order = orderOf(plan.tasks, ctx.files());
      const tasks: State["tasks"] = {};
      for (const task of plan.tasks) {
        const before = ctx.state.tasks[String(task.num)];
        const after = order.after.get(task.num) ?? [];
        tasks[String(task.num)] = before?.state === "done" ? { ...before, after } : freshTask(after, before?.seq ?? 0);
      }
      // Read before any write: the done tasks' commits are finished from it once the task files are cut.
      const read = git.log(root, ctx.state.base);
      if (read === null) return unreadable(ctx.state.base);
      ctx.state.tasks = tasks;
      const allDone = plan.tasks.every((task) => tasks[String(task.num)].state === "done");
      // A close resumed mid-way re-enters its step; a fix step goes back to the check that writes its fix file.
      const step = ctx.state.close.step === "final-fix" ? "final-review" : ctx.state.close.step === "test-fix" ? "tests" : ctx.state.close.step;
      ctx.state.close = allDone ? { ...ctx.state.close, step, open: [] } : freshClose(ctx.state.close.seq);

      for (const dir of ["tasks", "diff", "review", "fix", "blocked"]) fs.remove(`${work}/${dir}`);
      const cut = run.old ? readSpec(sourceText, true) : readSpec(landed);
      // The mockup lies beside the phase directories; a run planned by an earlier version has its own copy.
      const mockup = [mockupFileOf(specDir), `${specDir}/${MOCKUP}`].filter((path) => fs.exists(path)).map((path) => rel(ctx, path))[0] ?? null;
      for (const task of plan.tasks) fs.writeText(`${work}/tasks/T${task.num}.md`, cutTask(task, plan.tasks, cut, mockup));
      // The run directory is committed once, before the records, with the phases file and the mockup: a state.json at HEAD means an earlier start committed it.
      const dir = rel(ctx, specDir);
      if (inRepo(ctx) && git.sizeAtHead(root, `${dir}/work/state.json`) === null) {
        const shared = phasesRel(ctx);
        const drawn = mockupRel(ctx);
        const done = commitRun(ctx, `chore(viber): start ${runLabel(specDir)}`, [dir, ...(shared === null || !fs.exists(phases ?? "") ? [] : [shared]), ...(drawn === null ? [] : [drawn])], () => true);
        if (done.kind === "refused") ctx.state.close.notes.push(`- run directory | git refused the commit, ${dir} is left uncommitted`, ...under(done.output).slice(0, REFUSAL_LINES));
      }
      landRecords(ctx, head);
      // The commit of a task carries the state written before its sha was known; a call killed in that commit left the task done with none.
      // The diff, review, fix and blocked files are cleared above: a commit finished here carries the task's notes alone.
      finishCommits(ctx, read.split("\n"));
    } else {
      // Checked before the event: a task or close commit would save state before the close reads the changes.
      if (git.changes(root, ctx.state.base) === null) return unreadable(ctx.state.base);
      const read = git.log(root, ctx.state.base);
      if (read === null) return unreadable(ctx.state.base);
      // Before the event: a call killed in a task's commit left the task done with no commit, and its event never comes again.
      // That call printed no entry for the task: its line is printed now, whatever the saved state held.
      const finished = finishCommits(ctx, read.split("\n"));
      before = before.filter((line) => !finished.some((num) => new RegExp(`^\\S+ \\| T${num}( \\[TDD\\])? - `).test(line)));
      const id = argv[1].trim();
      // Any return word goes on as it is to the task loop or the close step that awaits the id: DONE, BLOCKED, LOST, STOPPED (the user stopped the agent), PASS, FAIL and the rest.
      const word = argv[2].trim().toUpperCase();
      const owner = /^T(\d+)\./.exec(id);
      if (owner) taskEvent(ctx, Number(owner[1]), id, word, argv[3] ?? "");
      else closeEvent(ctx, id, word, argv[3] ?? "");
    }

    const wasEnd = ctx.state.close.step === "end";
    dispatchReady(ctx);
    if (ctx.out.length === 0 && !tasksInFlight(ctx)) closeStep(ctx);
    // Timed once, as the run ends: a later call on a run kept outside the repository prints the same lines.
    if (!wasEnd && ctx.state.close.step === "end") ctx.state.close.end.unshift(...buildTimeLine(ctx.state.started, now()));

    for (const block of ctx.out) {
      if (block.kind !== "skill") block.lines = withOrders(block.agent, block.lines, `${root}/.temp/viber/${name}/orders/${block.id}.md`, root, fs);
    }

    // A run closed inside the repository has lost its work directory: a write would bring it back.
    const closed = ctx.state.close.step === "end" && inRepo(ctx);
    if (!closed && !save(ctx)) return refuse(`build.sh: cannot write ${work}/state.json`);
    return printed(ctx, listOf(ctx).filter((line) => !before.includes(line)));
  } catch (error) {
    if (error instanceof BaseUnreadable) return unreadable(error.message);
    throw error;
  } finally {
    fs.unlock(lock);
  }
}
