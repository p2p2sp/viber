/*
 * plan-drive.ts - drives the planning of one phase an event at a time: `start`
 * opens a run, `next` takes a return or an answer, both print the blocks the
 * planner skill sends on. Every step runs the subcommands of plan-run.ts; what
 * is decided here is only the order: which agent comes next, how often a round
 * may fail, when the user is asked. The contract lives in the header of ../plan.ts.
 */

import { PLUGIN, withOrders } from "../../../../scripts/lib/orders.ts";
import type { Fs } from "./ports.ts";
import { ISSUE_RE, runPlan, type Ports, type Result } from "./plan-run.ts";

// Failed checks of one kind in a row before the run stops.
const MAX_CHECKS = 5;
const MAX_MAPS = 3;
const MAX_SPLIT_FIXES = 3;
// Failed reviews the writer answers with no question to the user.
const MAX_REVIEWS = 5;
// Times one R may be reworded to what the code does.
const MAX_REWORDS = 2;
// Messages to one writer: past them its context holds more rounds than plan.
const MAX_MESSAGES = 2;
// Questions one AskUserQuestion call holds.
const MAX_QUESTIONS = 4;
// A call waits this long for the one before it.
const LOCK_WAIT_MS = 30_000;
// The answer to a question the user dismissed.
const DISMISSED = "DISMISSED";

const SKILL = `${PLUGIN}/skills/planner`;
const KEEP = "Keep the requirement";
const FOLLOW = "Follow the code";

type Mode = "head" | "tasks";
/** What the maps or the writer were sent for: where the run goes on once they are back and checked. */
type After = "map" | "conflict" | "split" | "tasks" | "check" | "round";

interface Question {
  header: string;
  question: string;
  options: [string, string][];
}

interface Sent {
  agent: string;
  /** The body without its `orders:` line. */
  lines: string[];
  /** A message to the writer at work, which knows the lines it was given first. */
  message: boolean;
  /** Set on the second try. */
  again: boolean;
}

interface Asking {
  id: string;
  kind: "conflict" | "size" | "adr" | "failed" | "open";
  /** The lines asked about, one a question; `size` and `failed` hold their one question. */
  items: string[];
  answers: string[];
  /** The number of answers the printed call awaits. */
  shown: number;
  /** The items whose question was dismissed: one dismissed again ends the run. */
  dismissed?: string[];
}

export interface Drive {
  issue: string | null;
  seq: number;
  draft: string;
  codeMap: string;
  testsMap: string;
  review: string;
  phases: string;
  /** The plan file of plan mode; null before it. */
  plan: string | null;
  adr: { dir: string; stamp: string } | null;
  /** True once the user ruled on the staged records. */
  ruled: boolean;
  open: Record<string, Sent>;
  asking: Asking | null;
  /** The id of the plan-mode or exit block awaited. */
  gate: string | null;
  /** The writer's last mode; `fresh`: the next round needs an agent of its own. */
  mode: Mode;
  fresh: boolean;
  messages: number;
  stage: "head" | "split" | "tasks";
  after: After;
  fails: { head: number; maps: number; check: number; split: number };
  /** The lines of the next writer round. */
  round: { fix: string[]; answers: string[] };
  /** The R's the maps are to follow, of the writer's `REWORDED:` lines and the conflicts. */
  reworded: string[];
  /** True while a split that carries answers of the user is awaited: an R it reworded is mapped anew. */
  settling?: boolean;
  /** The conflicts the user settled for the requirement, without their ids: a split renumbers those. */
  kept: string[];
  told: string[];
  rewords: Record<string, number>;
  whole: boolean;
  /** The number of tasks is asked about once a run. */
  counted: boolean;
  /** The splits since the last `PASS` of one. */
  splits: number;
  over: string[];
  reviews: number;
  failures: number;
  /** True while the last review failed. */
  failing: boolean;
  /** True after "Fix again": the next `FAIL` asks at once. */
  extra: boolean;
  answers: string[];
  answered: boolean;
}

interface Ctx {
  intent: string;
  dir: string;
  state: Drive;
  root: string;
  ports: Ports;
  out: string[][];
  call(...args: string[]): { lines: string[]; error: string | null };
}

const starting = (lines: string[], label: string): string[] => lines.filter((line) => line.startsWith(`${label}:`));
const valueOf = (lines: string[], label: string): string | null => starting(lines, label)[0]?.slice(label.length + 1).trim() ?? null;
const idsIn = (text: string): string[] => [...new Set(text.match(/\bR\d+\b/g) ?? [])];
/** The ids field of a `CONFLICT:` line, its last. */
const conflictIds = (line: string): string[] => idsIn(line.split("|").pop() ?? "");

const sansIds = (line: string): string => line.slice(0, line.lastIndexOf("|")).trim();

/** Ends the run: the lines are shown to the user as they are. */
function stop(ctx: Ctx, ...lines: string[]): void {
  ctx.out.push(["END", ...lines]);
}

const nextId = (ctx: Ctx, name: string): string => `${name}.${++ctx.state.seq}`;

function dispatch(ctx: Ctx, name: string, agent: string, lines: string[], message = false, again = false): void {
  const id = nextId(ctx, name);
  ctx.state.open[id] = { agent, lines, message, again };
  const body = withOrders(agent, lines, `${ctx.dir}/orders/${id}.md`, ctx.root, { ...ctx.ports.fs, exists: (path) => ctx.ports.fs.readText(path) !== null });
  ctx.out.push([message ? `MESSAGE: ${agent} | id: ${id}` : `DISPATCH: ${agent} | id: ${id}`, ...body]);
}

const headLines = ({ intent, state }: Ctx): string[] => [`intent: ${intent}`, `phases: ${state.phases}`, `template: ${SKILL}/references/plan-template.md`, `draft: ${state.draft}`];
const linesOf = (ctx: Ctx, mode: Mode): string[] => [...headLines(ctx), ...(mode === "tasks" ? [`code-map: ${ctx.state.codeMap}`, `tests-map: ${ctx.state.testsMap}`] : [])];

/** Sends the writer: a message to the one at work while it still holds this mode and nothing changed under it, else a new one. */
function write(ctx: Ctx, mode: Mode, added: string[]): void {
  const { state } = ctx;
  const message = added.length > 0 && !state.fresh && state.mode === mode && state.messages < MAX_MESSAGES;
  state.messages = message ? state.messages + 1 : 0;
  state.mode = mode;
  state.fresh = false;
  dispatch(ctx, "writer", "viber:plan-writer", message ? added : [...linesOf(ctx, mode), ...added], message);
}

const under = (label: string, lines: string[]): string[] => (lines.length === 0 ? [] : [`${label}:`, ...lines]);

/** The writer round the gathered `fix:` and `answers:` lines ask for, in the mode of the step at hand. */
function writeRound(ctx: Ctx): void {
  const { fix, answers } = ctx.state.round;
  ctx.state.round = { fix: [], answers: [] };
  write(ctx, ctx.state.stage === "tasks" ? "tasks" : "head", [...under("fix", fix), ...under("answers", answers)]);
}

/** Sends a mapper; its file is another writer's input, so the next round starts a new writer. */
function map(ctx: Ctx, which: "code" | "tests", added: string[] = []): void {
  const { state } = ctx;
  state.fresh = true;
  dispatch(ctx, `${which}-map`, "viber:plan-mapper", [`draft: ${state.draft}`, `lens: ${SKILL}/references/lens-${which}.md`, `map: ${which === "code" ? state.codeMap : state.testsMap}`, ...added]);
}

function records(ctx: Ctx): void {
  const { adr, draft } = ctx.state;
  if (adr !== null) dispatch(ctx, "adr", "viber:adr", [`draft: ${draft}`, `intent: ${ctx.intent}`, `out: ${adr.dir}`, `stamp: ${adr.stamp}`]);
}

/** Tells the skill to keep a decision of the user in intent.md; a record it may touch is named with the call that drops it. */
function record(ctx: Ctx, ...decisions: string[]): void {
  const { adr, ruled } = ctx.state;
  if (decisions.length === 0) return;
  const staged = adr === null || !ruled ? [] : ctx.call("adr", adr.dir).lines.filter((line) => /^(ADR|CHANGE):/.test(line));
  ctx.out.push(["RECORD", ...decisions, ...(staged.length === 0 ? [] : [`STAGED: ${adr?.dir}`, ...staged])]);
}

const CONFLICT_OPTIONS: [string, string][] = [[FOLLOW, "Reword this requirement to what the code does"], [KEEP, "Plan it as settled, the code changes to it"]];
const SIZE_OPTIONS: [string, string][] = [["Split the plan", "Move part of it to a later phase of this change, plan the rest now"], ["Plan it whole", "Go on with one plan of this size"]];
const FAILED_OPTIONS: [string, string][] = [["Fix again", "One more fix by the writer, then one more review"], ["Stop", "End here, the plan stays unapproved"]];
const ADR_OPTIONS: [string, string][] = [["Save", "The record lands in docs/adr/ when the build starts"], ["Drop", "The record is removed, the plan is written without it"]];

/** The question on one group of staged records: its first line, `also:` lines below. */
function adrQuestion(group: string): string {
  const [head, ...also] = group.split("\n");
  const [file, ...fields] = head.replace(/^(ADR|CHANGE): /, "").split(" | ");
  if (head.startsWith("CHANGE:")) return `Change to docs/adr/${file}: ${fields[0]} - ${fields.slice(1).join(" | ")}. Apply?`;
  const [title, decision, ...rejected] = fields;
  const changes = also.map((line) => line.replace(/^\s*also: /, "").split(" | ")).map(([old, kind]) => `docs/adr/${old}: ${kind}`);
  return `${title}: ${decision} Rejected option: ${rejected.join(" | ").replace(/^Rejected: /, "")}. Save this record?${changes.length === 0 ? "" : ` Also changes ${changes.join("; ")}.`}`;
}

function questionOf(kind: Asking["kind"], item: string): Question {
  if (kind === "conflict") return { header: "Conflict", question: `The code contradicts what was settled: ${item}. Which one holds?`, options: CONFLICT_OPTIONS };
  if (kind === "size") return { header: "Plan size", question: `${item.split("\n").join("; ")}. Split the plan, or plan it whole?`, options: SIZE_OPTIONS };
  if (kind === "failed") return { header: "Review", question: `The plan review still fails: ${item}. What next?`, options: FAILED_OPTIONS };
  return { header: "ADR", question: adrQuestion(item), options: ADR_OPTIONS };
}

/** Prints the questions not asked yet, as many as one call holds; `OPEN:` lines whole, the skill words them. */
function show(ctx: Ctx, asking: Asking): void {
  const left = asking.items.slice(asking.answers.length);
  if (asking.kind === "open") {
    asking.shown = left.length;
    ctx.out.push([`OPEN | id: ${asking.id}`, ...left]);
    return;
  }
  const now = left.slice(0, MAX_QUESTIONS);
  asking.shown = now.length;
  ctx.out.push([
    `ASK | id: ${asking.id}`,
    ...now.flatMap((item) => {
      const { header, question, options } = questionOf(asking.kind, item);
      return [`header: ${header}`, `question: ${question}`, ...options.map(([label, description]) => `option: ${label} | ${description}`)];
    }),
  ]);
}

function ask(ctx: Ctx, kind: Asking["kind"], items: string[]): void {
  ctx.state.asking = { id: nextId(ctx, "ask"), kind, items, answers: [], shown: 0 };
  show(ctx, ctx.state.asking);
}

/** The requirements and the technical sections, checked after every return of a writer in the mode `head`. */
function checkHead(ctx: Ctx): void {
  const { state } = ctx;
  state.stage = "head";
  const { lines, error } = ctx.call("head", state.draft, ctx.intent);
  if (error !== null) return stop(ctx, error);
  if (lines[0] !== "PASS") return failed(ctx, "head", lines);
  state.fails.head = 0;
  const dir = valueOf(lines, "adr");
  state.adr = dir === null ? null : { dir, stamp: valueOf(lines, "stamp") ?? "" };
  state.ruled = false;
  const reworded = state.reworded;
  state.reworded = [];
  // A split cut the code map itself, which follows no R an answer reworded in it: mapped whole, the split renumbered the ids.
  if (state.after === "split" && reworded.length > 0) state.after = "map";
  if (state.after !== "split") map(ctx, "code", state.after === "conflict" && reworded.length > 0 ? [`reworded: ${reworded.join(", ")}`] : []);
  map(ctx, "tests");
  records(ctx);
}

/** The lines of a failed check of the draft: to the user what is open, to the mapper what the map lacks, to the writer the rest. */
function failed(ctx: Ctx, kind: "head" | "check", lines: string[]): void {
  const { state } = ctx;
  if (++state.fails[kind] >= MAX_CHECKS) return stop(ctx, ...lines, `Draft: ${state.draft}`);
  const mapped = lines.filter((line) => /^FIX: map line \d+: '.*' is not one repo-relative path/.test(line));
  if (mapped.length > 0) {
    state.after = "check";
    return map(ctx, "code", under("fix", mapped));
  }
  const open = starting(lines, "OPEN");
  state.round.fix = lines.filter((line) => !open.includes(line));
  if (open.length > 0) return ask(ctx, "open", open);
  followUnmapped(ctx);
}

/** Files the map lacks go to the mapper before the writer's round. */
function followUnmapped(ctx: Ctx): void {
  const { state } = ctx;
  const missing = starting(state.round.fix, "UNMAPPED");
  if (missing.length === 0) return writeRound(ctx);
  state.after = "round";
  map(ctx, "code", under("missing", missing));
}

/** Both maps are in: what the mapper has to mend, what the user has to settle. */
function checkMaps(ctx: Ctx): void {
  const { state } = ctx;
  const { lines, error } = ctx.call("maps", state.codeMap, state.testsMap, state.draft, ctx.intent);
  if (error !== null) return stop(ctx, error);
  const fix = starting(lines, "FIX");
  if (fix.length > 0) {
    if (++state.fails.maps >= MAX_MAPS) return stop(ctx, ...fix);
    return map(ctx, "code", under("fix", fix));
  }
  state.fails.maps = 0;
  const met = starting(lines, "MET").filter((line) => !state.told.includes(line));
  state.told.push(...met);
  if (met.length > 0) ctx.out.push(["SAY", "The code already does these requirements:", ...met]);
  const conflicts = starting(lines, "CONFLICT").filter((line) => !state.kept.includes(sansIds(line)));
  const spent = conflicts.filter((line) => conflictIds(line).some((id) => (state.rewords[id] ?? 0) >= MAX_REWORDS));
  if (spent.length > 0) return stop(ctx, ...spent);
  state.over = starting(lines, "OVER");
  if (conflicts.length > 0) return ask(ctx, "conflict", conflicts);
  weigh(ctx);
}

/** The size of the maps, asked about once. */
function weigh(ctx: Ctx): void {
  const { state } = ctx;
  if (state.over.length > 0 && !state.whole) return ask(ctx, "size", [state.over.join("\n")]);
  staged(ctx);
}

/** The decision records the adr agent staged, one question a group. */
function staged(ctx: Ctx): void {
  const { state } = ctx;
  if (state.adr === null || state.ruled) return goOn(ctx);
  const groups: string[] = [];
  for (const line of ctx.call("adr", state.adr.dir).lines) {
    if (/^\s+also:/.test(line) && groups.length > 0) groups[groups.length - 1] += `\n${line}`;
    else groups.push(line);
  }
  if (groups.length === 0) {
    state.ruled = true;
    return goOn(ctx);
  }
  ask(ctx, "adr", groups);
}

/** The maps hold: the step they were made for. */
function goOn(ctx: Ctx): void {
  const { state } = ctx;
  const { after } = state;
  state.after = "tasks";
  if (after === "check") return check(ctx);
  if (after === "round") return writeRound(ctx);
  state.stage = "tasks";
  write(ctx, "tasks", []);
}

/** The whole draft: before plan mode it is checked, in plan mode landed, which checks it too. */
function check(ctx: Ctx): void {
  const { state } = ctx;
  state.stage = "tasks";
  const args = [state.draft, ctx.intent, state.codeMap];
  const { lines, error } = state.plan === null ? ctx.call("check", ...args) : ctx.call("land", ...args, state.plan, ...(state.issue === null ? [] : [state.issue]));
  if (error !== null) return stop(ctx, error);
  const landed = valueOf(lines, "LANDED");
  if (landed === null && lines[0] !== "PASS") return failed(ctx, "check", lines);
  state.fails.check = 0;
  if (landed !== null) {
    ctx.out.push([`LANDED: ${landed}`]);
    return review(ctx, valueOf(lines, "changed") ?? "all");
  }
  const large = starting(lines, "LARGE");
  if (large.length > 0 && !state.whole && !state.counted) {
    state.counted = true;
    state.over = large;
    return ask(ctx, "size", [large.join("\n")]);
  }
  enterPlanMode(ctx);
}

function enterPlanMode(ctx: Ctx): void {
  ctx.state.gate = nextId(ctx, "plan-mode");
  ctx.state.fresh = true;
  ctx.out.push([`PLAN MODE | id: ${ctx.state.gate}`]);
}

function review(ctx: Ctx, changed: string): void {
  const { state } = ctx;
  // Nothing changed since a review that failed: only an answer of the user can settle its findings.
  const same = changed === "none" && state.failing;
  if (same && !state.answered) return ask(ctx, "failed", [state.review]);
  const lines = [
    `plan: ${state.plan}`,
    `intent: ${ctx.intent}`,
    `code-map: ${state.codeMap}`,
    `report: ${ctx.dir}/plan-review.md`,
    ...(state.reviews === 0 ? [] : [`changed: ${changed}`]),
    ...under("answers", state.answers),
    ...(same ? [`last: ${state.review}`] : []),
  ];
  if (same) state.extra = true;
  state.answered = false;
  state.reviews++;
  dispatch(ctx, "review", "viber:plan-reviewer", lines);
}

function reviewed(ctx: Ctx, passed: boolean, report: string | null): void {
  const { state } = ctx;
  if (report !== null) state.review = report;
  if (passed) {
    state.failing = false;
    state.extra = false;
    state.gate = nextId(ctx, "exit");
    ctx.out.push([`EXIT | id: ${state.gate}`]);
    return;
  }
  state.failures++;
  state.failing = true;
  if (state.extra || state.failures > MAX_REVIEWS) return ask(ctx, "failed", [state.review]);
  write(ctx, "tasks", [`review: ${state.review}`]);
}

function split(ctx: Ctx): void {
  const { state } = ctx;
  const { lines, error } = ctx.call("sizes", state.codeMap, state.draft, ctx.intent);
  if (error !== null) return stop(ctx, error);
  state.stage = "split";
  state.after = "split";
  state.fails.split = 0;
  state.splits++;
  state.fresh = true;
  // An answer the writer has not seen yet goes along: the split overtakes the round it waited for.
  const { answers } = state.round;
  state.round = { fix: [], answers: [] };
  state.settling = answers.length > 0;
  write(ctx, "head", [...under("answers", answers), ...under("split", [...state.over, ...lines])]);
}

/** The writer moved part of the plan to a later phase: made whole, or sent back. */
function checkSplit(ctx: Ctx): void {
  const { state } = ctx;
  const { lines, error } = ctx.call("split", state.draft, ctx.intent, state.codeMap, state.testsMap);
  if (error !== null) return stop(ctx, error);
  const [fix, over] = [starting(lines, "FIX"), starting(lines, "OVER")];
  if (fix.length > 0) {
    if (++state.fails.split >= MAX_SPLIT_FIXES) return stop(ctx, ...fix);
    return write(ctx, "head", under("fix", fix));
  }
  state.fresh = true;
  if (over.length > 0) {
    if (state.splits >= 2) return stop(ctx, ...over);
    state.over = over;
    return split(ctx);
  }
  state.splits = 0;
  const later = starting(lines, "LATER").map((line) => line.replace("LATER: ", ""));
  ctx.out.push(["SAY", `Planned now: ${valueOf(lines, "NOW")}. Waiting in the phases file: ${later.join("; ")}.`, ...starting(lines, "WHOLE").map((line) => `No split brings this under its limit, it is planned whole: ${line.replace("WHOLE: ", "")}`)]);
  record(ctx, `The plan is split: phase "${later[0] ?? ""}" holds what was put off.`);
  checkHead(ctx);
}

/** The writer is back: its draft goes to the check of the step it was sent in. */
function writerBack(ctx: Ctx, lines: string[]): void {
  const { state } = ctx;
  state.draft = valueOf(lines, "DRAFT") ?? state.draft;
  const reworded = idsIn(valueOf(lines, "REWORDED") ?? "");
  if (state.stage === "split") {
    if (state.settling === true) state.reworded = reworded;
    state.settling = false;
    return checkSplit(ctx);
  }
  if (state.stage === "head") {
    if (state.after === "conflict") state.reworded = [...new Set([...state.reworded, ...reworded])];
    return checkHead(ctx);
  }
  if (reworded.length === 0) return check(ctx);
  state.after = "check";
  map(ctx, "code", [`reworded: ${reworded.join(", ")}`]);
}

/** An answer of the user, or several: the rest of the questions, then what they settle. */
function answered(ctx: Ctx, given: string[]): void {
  const { state } = ctx;
  const asking = state.asking;
  if (asking === null) return;
  // A dismissed question decides nothing: asked once more, after those answered. One on a failed review stops, as its option does.
  if (asking.kind !== "failed" && given.includes(DISMISSED)) {
    const at = asking.answers.length;
    const now = asking.items.slice(at, at + given.length);
    const dismissed = now.filter((_, index) => given[index] === DISMISSED);
    if (dismissed.some((item) => asking.dismissed?.includes(item))) return stop(ctx, "A question was dismissed twice, so the plan is not finished.", `Draft: ${state.draft}`);
    asking.items = [...asking.items.slice(0, at), ...now.filter((_, index) => given[index] !== DISMISSED), ...dismissed, ...asking.items.slice(at + given.length)];
    asking.answers.push(...given.filter((answer) => answer !== DISMISSED));
    asking.dismissed = [...(asking.dismissed ?? []), ...dismissed];
    return show(ctx, asking);
  }
  asking.answers.push(...given);
  if (asking.answers.length < asking.items.length) return show(ctx, asking);
  state.asking = null;
  const pairs = asking.items.map((item, index): [string, string] => [item, asking.answers[index]]);
  const [first] = asking.answers;

  if (asking.kind === "open") {
    const settled = pairs.map(([item, answer]) => `${item.replace(/^OPEN: (?:line \d+: )?(?:OPEN: )?/, "")} -> ${answer}`);
    record(ctx, ...settled);
    state.answers.push(...settled);
    state.answered = true;
    state.round.answers = settled;
    return followUnmapped(ctx);
  }
  if (asking.kind === "conflict") {
    const changed = pairs.filter(([, answer]) => answer !== KEEP);
    state.kept.push(...pairs.filter(([, answer]) => answer === KEEP).map(([item]) => sansIds(item)));
    if (changed.length === 0) return weigh(ctx);
    const lines = changed.map(([item, answer]) => `${item} -> ${answer}`);
    record(ctx, ...lines);
    const ids = [...new Set(changed.flatMap(([item]) => conflictIds(item)))];
    for (const id of ids) state.rewords[id] = (state.rewords[id] ?? 0) + 1;
    state.reworded = ids;
    state.stage = "head";
    state.after = "conflict";
    // An answer the writer has not seen yet goes along.
    state.round = { fix: lines, answers: state.round.answers };
    return writeRound(ctx);
  }
  if (asking.kind === "adr") {
    const dropped = pairs.filter(([, answer]) => answer !== "Save").map(([item]) => item.replace(/^(ADR|CHANGE): /, "").split(" | ")[0]);
    if (dropped.length > 0 && state.adr !== null) ctx.call("drop", state.adr.dir, ...dropped);
    state.ruled = true;
    return goOn(ctx);
  }
  if (asking.kind === "size") {
    if (first === SIZE_OPTIONS[0][0]) return split(ctx);
    if (first !== SIZE_OPTIONS[1][0]) return ask(ctx, "size", asking.items);
    state.whole = true;
    // A plan of many tasks is asked about after its tasks, the maps before them.
    return state.over.some((line) => line.startsWith("LARGE:")) ? enterPlanMode(ctx) : staged(ctx);
  }
  if (first !== FAILED_OPTIONS[0][0]) return stop(ctx, `The plan stays unapproved: ${state.plan}`);
  state.extra = true;
  write(ctx, "tasks", [`review: ${state.review}`]);
}

/** The line a return must hold, by its agent. */
const DUE: Record<string, RegExp> = { "viber:plan-writer": /^DRAFT: /, "viber:plan-mapper": /^MAP: /, "viber:adr": /^ADR: /, "viber:plan-reviewer": /^VERDICT: (PASS|FAIL)/ };

function agentBack(ctx: Ctx, id: string, lines: string[]): void {
  const { state } = ctx;
  const sent = state.open[id];
  delete state.open[id];
  const name = id.slice(0, id.lastIndexOf("."));
  if (!lines.some((line) => DUE[sent.agent].test(line))) {
    if (sent.again) return stop(ctx, `${sent.agent} returned no result twice.`);
    // A writer that took no message is replaced by one that knows only what it is handed.
    const whole = sent.message ? [...linesOf(ctx, state.mode), ...sent.lines] : sent.lines;
    if (sent.message) state.messages = 0;
    return dispatch(ctx, name, sent.agent, whole, false, !sent.message);
  }
  if (name === "writer") return writerBack(ctx, lines);
  if (name === "review") return reviewed(ctx, lines.some((line) => line.startsWith("VERDICT: PASS")), valueOf(lines, "REVIEW"));
  if (name === "code-map") state.codeMap = valueOf(lines, "MAP") ?? state.codeMap;
  if (name === "tests-map") state.testsMap = valueOf(lines, "MAP") ?? state.testsMap;
  if (Object.keys(state.open).length > 0) return;
  // After a split the code map was cut by the script, not mapped: only the records are left to settle.
  if (state.after === "split") return staged(ctx);
  checkMaps(ctx);
}

const USAGE = ['usage: plan.sh start "<intent>" ["<issue>"]', '       plan.sh next "<intent>" "<id>" "<line or answer>"...'].join("\n");
const refuse = (text: string): Result => ({ stdout: "", stderr: `${text}\n`, exit: 2 });

/** One call of `start` or `next`, the paths of its arguments not resolved yet; the calls of one run take turns. Never throws. */
export function runDrive(argv: string[], cwd: string, ports: Ports): Result {
  const [command, given, ...rest] = argv;
  if (given === undefined || (command === "start" ? rest.length > 1 : rest.length < 1)) return refuse(USAGE);
  const issue = command === "start" && rest.length === 1 ? rest[0].trim() : null;
  if (issue !== null && !ISSUE_RE.test(issue)) return refuse(`plan.sh: ${issue} is no issue number or issue link`);
  const opened = runPlan(["at", given], cwd, ports);
  if (opened.exit !== 0) return opened;
  const paths = opened.stdout.split("\n");
  const intent = valueOf(paths, "intent") ?? given;
  const draft = valueOf(paths, "draft") ?? "";
  const dir = draft.slice(0, draft.lastIndexOf("/"));
  // Two agents may return at once and their calls overlap: each has to read the state the other wrote.
  const lock = `${dir}/planner.lock`;
  if (!ports.fs.lock(lock, LOCK_WAIT_MS)) return refuse(`plan.sh: another call holds ${lock}`);
  try {
    if (command === "start") {
      const cleared = runPlan(["paths", given], cwd, ports);
      if (cleared.exit !== 0) return cleared;
    }
    return driven({ command, given, rest, issue, paths, intent, draft, dir }, cwd, ports);
  } finally {
    ports.fs.unlock(lock);
  }
}

interface Call {
  command: string;
  given: string;
  rest: string[];
  issue: string | null;
  /** The lines of `at`. */
  paths: string[];
  intent: string;
  draft: string;
  dir: string;
}

/** The call under its lock: reads the state, moves it on, writes it back. */
function driven({ command, given, rest, issue, paths, intent, draft, dir }: Call, cwd: string, ports: Ports): Result {
  const file = `${dir}/planner.json`;
  const fs: Fs = ports.fs;
  let state: Drive | null = null;
  if (command === "start") {
    fs.remove(`${dir}/orders`);
    state = {
      issue,
      seq: 0,
      draft,
      codeMap: valueOf(paths, "code-map") ?? "",
      testsMap: valueOf(paths, "tests-map") ?? "",
      review: valueOf(paths, "review") ?? "",
      phases: valueOf(paths, "phases") ?? "",
      plan: null,
      adr: null,
      ruled: false,
      open: {},
      asking: null,
      gate: null,
      mode: "head",
      fresh: true,
      messages: 0,
      stage: "head",
      after: "map",
      fails: { head: 0, maps: 0, check: 0, split: 0 },
      round: { fix: [], answers: [] },
      reworded: [],
      kept: [],
      told: [],
      rewords: {},
      whole: false,
      counted: false,
      splits: 0,
      over: [],
      reviews: 0,
      failures: 0,
      failing: false,
      extra: false,
      answers: [],
      answered: false,
    };
  } else {
    try {
      state = JSON.parse(fs.readText(file) ?? "null");
    } catch {
      return refuse(`plan.sh: cannot read ${file}`);
    }
    if (state === null) return refuse(`plan.sh: no planning of ${given}: call 'plan.sh start "<intent>"' first`);
  }
  const ctx: Ctx = {
    intent,
    dir,
    state,
    root: ports.tree.root(cwd),
    ports,
    out: [],
    call: (...args) => {
      const { stdout, stderr, exit } = runPlan(args, cwd, ports);
      return { lines: stdout.split("\n").filter((line) => line.trim() !== ""), error: exit === 2 ? stderr.trim() : null };
    },
  };

  if (command === "start") write(ctx, "head", []);
  else {
    const [id, ...lines] = rest.map((arg) => arg.trim());
    if (id === "reject") {
      if (state.plan === null) return refuse("plan.sh: no plan was put to the user yet");
      state.gate = null;
      record(ctx, ...lines);
      state.answered = true;
      state.round = { fix: lines, answers: [] };
      writeRound(ctx);
    } else if (id === state.gate && id.startsWith("plan-mode.")) {
      state.gate = null;
      state.plan = lines[0].replaceAll("\\", "/");
      check(ctx);
    } else if (state.asking?.id === id) {
      if (lines.length !== state.asking.shown) return refuse(`plan.sh: ${id} awaits ${state.asking.shown} answer(s), one argument each, in order`);
      answered(ctx, lines);
    } else if (state.open[id] !== undefined) agentBack(ctx, id, lines);
  }
  if (!fs.writeText(file, `${JSON.stringify(state, null, 2)}\n`)) return refuse(`plan.sh: cannot write ${file}`);
  const blocks = ctx.out.length === 0 ? [["WAIT"]] : ctx.out;
  return { stdout: `${blocks.map((block) => block.join("\n")).join("\n\n")}\n`, stderr: "", exit: 0 };
}
