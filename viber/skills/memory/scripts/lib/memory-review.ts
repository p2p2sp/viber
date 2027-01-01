/*
 * memory-review.ts - the review of the findings log, the mode of memory.ts with
 * no word: what the log holds is sorted out, agents judge it on the code, the
 * user answers each proposal, and only then is anything lasting written. The
 * header of memory.ts is the contract.
 */

import fs from "node:fs";
import { checkFile, hasRunner } from "../../../../scripts/lib/checks.ts";
import { CLASS_RE, decisionFor, entryLine, isBug, packageOf, triage, type Decision, type Entry, type Group, type Recurrence } from "../../../../scripts/lib/memory-log.ts";
import { Usage } from "../../../../scripts/lib/tree-call.ts";
import { answersOf, prove, sendWriter, writerSections, type Writer } from "./memory-checks.ts";
import { entriesIn, LIMIT, ruleFileFor, sentenceFaults, withEdits, withEntry } from "./memory-prose.ts";
import { agentLine, baseOf, dirtyPaths, editLog, heldOf, isLinked, isPlanned, matchesAny, noted, notedAny, outcomeOf, proseOf, read, remove, repoOf, reportOf, rulesOf, saveDecisions, saveState, stamps, tracked, writable, write, type Placed } from "./memory-tree.ts";

const ANALYST = "viber:memory-analyst";
const REFUTER = "viber:memory-refuter";
/** What one run looks at and proposes: the rest waits for the next. */
const BUGS_JUDGED = 30;
const PACKAGE = 10;
const CLASSES_JUDGED = 10;
const PROPOSALS = 5;
const NAMES = 200;
/** Where a bug package lies, repo-relative. */
const PACKAGE_DIR = ".temp/viber/memory";

type Verdict =
  | { kind: "check"; text: string }
  | { kind: "linter"; rule: string; text: string }
  | { kind: "prose"; basis: "knowledge" | "convention"; globs: string[] | null; dir: string; file: string; sentence: string; evidence: string }
  | { kind: "reject"; reason: string };

/** A sentence a build reported or the tree holds, judged by the audit. */
type Item = { kind: "entry"; entry: Placed } | { kind: "instruction"; entry: Entry };

type Question = { options: string[]; recommended: string; lines: string[] } & (
  | { type: "bugs"; bugs: number[] }
  | { type: "check" | "linter" | "prose" | "close"; group: number }
  | { type: "ineffective" | "recurred"; recurrence: number }
  | { type: "stale" | "covered"; entry: Placed }
  | { type: "dead"; file: string }
);

/** What a candidate of the check-writer settles. */
type Order = { kind: "class"; class: string } | { kind: "correct" | "remove" | "replace"; decision: Decision };

export interface Review {
  mode: "review";
  /** `checks` with no `writer`: the answers are written, its orders are still to be sent. */
  step: "analysts" | "back" | "refuters" | "ask" | "checks" | "done";
  day: string;
  stamp: string;
  /** The paths that differed from HEAD at the start: none of them is written. */
  dirty: string[];
  runner: boolean;
  decisions: Decision[];
  /** The subjects whose decision the run made or dropped. */
  changed: string[];
  /** The files the run wrote. */
  touched: string[];
  bugs: Entry[];
  /** The bugs found open in the code, by their number: where and what. */
  open: Record<string, string>;
  groups: Group[];
  verdicts: Record<string, Verdict>;
  recurred: Recurrence[];
  items: Item[];
  dead: string[];
  /** The classes an agent found to name one problem: the second takes the name of the first. */
  same: [string, string][];
  /** The groups whose proposed entry a refuter is asked about. */
  refuting: number[];
  questions: Question[];
  /** The entries a new one may take the place of, listed when the limit is reached. */
  replaceable: Placed[];
  orders: Order[];
  writer?: Writer;
  /** The bug package the run wrote, repo-relative. */
  packaged?: string;
  report: Record<string, string[]>;
}

const SECTIONS = ["Log", "Bug package", "Added", "Removed", "Decisions", "Checks", "Restored checks", "Refused checks", "Linter rules to enable", "Missing notes", "Correct yourself", "Not shown", "Waiting", "Entries"];

const say = (state: Review, heading: string, line: string): void => void (state.report[heading] ??= []).push(line);
const one = (text: string): string => text.replace(/\s+/g, " ").trim();
const exists = (root: string, path: string): boolean => fs.existsSync(`${root}/${path}`);
const happened = (root: string, entry: Entry): string => `${entry.kind} | ${entry.state} | ${entry.path} | ${entry.sentence} | ${outcomeOf(root, entry.build)}${entry.critical ? " | critical" : ""}`;

/** True while what a decision names is still there. */
const aliveIn =
  (root: string) =>
  (decision: Decision): boolean => {
    if (decision.kind === "check") return exists(root, checkFile(decision.target));
    if (decision.kind === "own") return exists(root, decision.subject);
    return entriesIn(read(`${root}/${decision.target}`) ?? "").some((entry) => one(entry.text) === one(decision.text));
  };

/** The prose files of the tree and their entries, those of the user left out. */
function proseNow(root: string, decisions: Decision[]): { files: string[]; all: string[]; entries: Placed[] } {
  const files = tracked(root);
  const all = [...new Set([...files, ...dirtyPaths(root)])].filter((path) => exists(root, path));
  const own = decisions.filter(({ kind }) => kind === "own").map(({ subject }) => subject);
  return { files, all: all.filter((path) => !own.includes(path)), entries: [...proseOf(root, all, own).values()].flat() };
}

export function startReview(root: string, work: string, now: Date): string[] {
  const { day, stamp } = stamps(now);
  const base = baseOf(root);
  const sorted = triage(base, day, aliveIn(root));
  const decisions = heldOf(base.decisions).filter((each) => !sorted.dead.includes(each));
  const state: Review = { mode: "review", step: "analysts", day, stamp, dirty: dirtyPaths(root), runner: hasRunner(root), decisions, changed: sorted.dead.map(({ subject }) => subject), touched: [], bugs: [], open: {}, groups: [], verdicts: {}, recurred: [], items: [], dead: [], same: [], refuting: [], questions: [], replaceable: [], orders: [], report: {} };

  editLog(root, new Map([...sorted.settled, ...sorted.expired].map((entry) => [entry, null])));
  saveDecisions(root, state, stamp);
  if (sorted.settled.length > 0) say(state, "Log", `removed, settled by a decision: ${sorted.settled.length}`);
  if (sorted.expired.length > 0) say(state, "Log", `removed, nits of one change older than 180 days: ${sorted.expired.length}`);

  const unplanned = sorted.bugs.filter((entry) => !isPlanned(root, entry));
  state.bugs = unplanned.slice(0, BUGS_JUDGED);
  state.groups = sorted.groups.slice(0, CLASSES_JUDGED);
  state.recurred = sorted.recurred.slice(0, PROPOSALS);
  if (sorted.bugs.length > unplanned.length) say(state, "Waiting", `open findings a phase of their change fixes first: ${sorted.bugs.length - unplanned.length}`);
  if (unplanned.length > state.bugs.length) say(state, "Waiting", `open findings not looked at in this run: ${unplanned.length - state.bugs.length}`);
  if (sorted.waiting > 0) say(state, "Waiting", `classes seen in fewer than 3 changes: ${sorted.waiting}`);
  const late = sorted.groups.length - state.groups.length + sorted.recurred.length - state.recurred.length;
  if (late > 0) say(state, "Waiting", `classes past what one run judges: ${late}`);

  const { all, entries } = proseNow(root, decisions);
  const clean = (path: string): boolean => !state.dirty.includes(path);
  for (const file of new Set(entries.map((entry) => entry.file))) if (!clean(file)) say(state, "Not shown", `${file} has uncommitted changes: its entries were not looked at`);
  state.dead = [...rulesOf(root, all)].filter(([path, globs]) => globs.length > 0 && !matchesAny(globs, all) && clean(path) && !isLinked(root, path)).map(([path]) => path);
  const named = new Set(sorted.instructions.map((entry) => entry.path));
  const audited = entries.filter((entry) => clean(entry.file) && !state.dead.includes(entry.file) && (entries.length <= LIMIT || named.has(entry.file)));
  state.items = [...audited.map((entry): Item => ({ kind: "entry", entry })), ...sorted.instructions.map((entry): Item => ({ kind: "instruction", entry }))];

  const head = (mode: string): string[] => [`mode: ${mode}`, `root: ${root}`, `note: ${root}/${work}/${mode}-note.md`];
  const out: string[] = [];
  if (state.bugs.length > 0) out.push(agentLine(root, ANALYST, `${work}/bugs-brief.md`, [...head("bugs"), ...state.bugs.map((entry, at) => `bug: ${at + 1} | ${entry.kind} | ${entry.path} | ${entry.sentence} | ${outcomeOf(root, entry.build)}`)]));
  if (state.groups.length > 0) out.push(agentLine(root, ANALYST, `${work}/classes-brief.md`, classesBrief(root, work, state)));
  if (state.items.length > 0) {
    const lines = state.items.map((item, at) => (item.kind === "entry" ? `entry: ${at + 1} | ${item.entry.file} | ${item.entry.text}` : `instruction: ${at + 1} | ${item.entry.path} | ${item.entry.sentence} | ${outcomeOf(root, item.entry.build)}`));
    out.push(agentLine(root, ANALYST, `${work}/entries-brief.md`, [...head("entries"), ...lines]));
  }
  // Only classes no decision holds: a merge never moves a decision.
  const free = new Map(baseOf(root).entries.filter((entry) => entry.kind !== "instruction" && decisionFor(decisions, entry.class) === undefined).map((entry) => [entry.class, entry]));
  if (free.size > 1) out.push(agentLine(root, ANALYST, `${work}/names-brief.md`, [...head("names"), ...[...free.values()].slice(0, NAMES).map((entry) => `name: ${entry.class} | ${entry.sentence}`)]));
  saveState(root, work, state);
  return out.length > 0 ? out : nextReview(root, work, state, now);
}

function classesBrief(root: string, work: string, state: Review): string[] {
  const groups = state.groups.flatMap((group, at) => [
    `class: ${at + 1} | ${group.class} | ${group.changes.length} changes`,
    ...group.entries.map((entry) => `entry: ${at + 1} | ${happened(root, entry)}`),
    ...(group.refused === undefined ? [] : [`check refused: ${at + 1} | ${group.refused}`]),
    ...(group.linter === undefined ? [] : [`linter proposed: ${at + 1} | ${group.linter}`]),
  ]);
  return ["mode: classes", `root: ${root}`, `note: ${root}/${work}/classes-note.md`, `checks: ${state.runner ? "on" : "off"}`, ...groups];
}

/** True for a class judged for a critical entry alone: one back after a linter rule passed the threshold before. */
const below = (group: Group): boolean => group.changes.length < 3 && group.linter === undefined;
const BELOW = "below 3 changes only critical knowledge is recorded: a RULE or NOTE of the basis knowledge, or a REJECT";

/** The verdict lines of the analyst on the classes, by class number, the last of a number holding, and why each that cannot stand does not. */
function verdictsOf(root: string, work: string, state: Review): { verdicts: Record<string, Verdict>; faults: Map<number, string> } {
  const note = `${root}/${work}/classes-note.md`;
  const files = tracked(root);
  const repo = repoOf(root, files);
  const { all, entries } = proseNow(root, state.decisions);
  const rules = rulesOf(root, all);
  // The quote is read as written: a `|` of the code it quotes belongs to it.
  const evidence = new Map((read(note) ?? "").split(/\r\n?|\n/).flatMap((line): [number, { path: string; quote: string }][] => {
    const [, n, path, quote] = /^\s*(?:[-*]\s*)?EVIDENCE\s*\|\s*(\d+)\s*\|([^|]*)\|(.*)$/.exec(line) ?? [];
    return n === undefined ? [] : [[Number(n), { path: path.replaceAll("`", "").trim(), quote }]];
  }));
  const verdicts: Record<string, Verdict> = {};
  const faults = new Map<number, string>();
  const own = state.decisions.filter(({ kind }) => kind === "own").map(({ subject }) => subject);
  const prose = (place: "rule" | "note") => (group: Group, n: number, [basis, where = "", ...said]: string[]): Verdict | string => {
    const sentence = one(said.join("|"));
    const wrong = sentenceFaults(sentence, repo);
    if (basis !== "knowledge" && basis !== "convention") wrong.push("the basis is knowledge or convention");
    // A convention is prose only once a check of it was refused; critical knowledge comes from outside the code.
    if (basis === "convention" && group.refused === undefined) wrong.push("a convention is a CHECK first: it becomes a rule only once the check-writer refused it");
    if (below(group) && basis !== "knowledge") wrong.push(BELOW);
    // A comma inside a brace group belongs to its glob.
    const globs = place === "rule" ? where.split(/,(?![^{}]*\})/).map((glob) => glob.replaceAll(/[`"]/g, "").trim()).filter((glob) => glob !== "") : null;
    const dir = place === "note" ? where.replaceAll(/[`"]/g, "").replaceAll("\\", "/").replace(/^\.\//, "").replace(/\/$/, "") : "";
    if (globs !== null && (globs.length === 0 || globs.some((glob) => !matchesAny([glob], files)))) wrong.push("each glob has to match a tracked file");
    if (globs === null && (dir === "" || dir === "." || dir === ".claude" || !files.some((file) => file.startsWith(`${dir}/`)))) wrong.push("the directory has to hold tracked files and cannot be the root or .claude");
    const file = globs === null ? `${dir}/CLAUDE.md` : ruleFileFor(group.class, globs, rules);
    if (own.includes(file)) wrong.push(`${file} is the user's own file: name another place`);
    if (isLinked(root, file)) wrong.push(`${file} lies behind a symbolic link: name another place`);
    if (entries.some((entry) => one(entry.text) === sentence)) wrong.push("an entry already says it");
    const proof = evidence.get(n);
    const source = proof === undefined ? null : read(`${root}/${proof.path}`);
    const quote = one((proof?.quote ?? "").replace(/^["'`]+|["'`]+$/g, ""));
    if (source === null || quote.length < 10 || !one(source).includes(quote)) wrong.push("the EVIDENCE line has to quote a file of the repository word for word");
    return wrong.length > 0 ? wrong.join("; ") : { kind: "prose", basis: basis as "knowledge" | "convention", globs, dir, file, sentence, evidence: `${proof?.path} | ${quote}` };
  };
  const takes: Record<string, (group: Group, n: number, fields: string[]) => Verdict | string> = {
    CHECK: (group, _n, said) => (said.join("|").trim() === "" ? "it says nothing" : group.refused !== undefined ? "a check of this class was refused: propose no other" : below(group) ? BELOW : { kind: "check", text: one(said.join("|")) }),
    LINTER: (group, _n, [rule = "", ...said]) => (rule === "" ? "it names no rule" : below(group) ? BELOW : { kind: "linter", rule, text: one(said.join("|")) }),
    RULE: prose("rule"),
    NOTE: prose("note"),
    REJECT: (_group, _n, said) => (said.join("|").trim() === "" ? "it gives no reason" : { kind: "reject", reason: one(said.join("|")) }),
  };
  // Of two verdicts on one class the one written last holds.
  for (const [label, [digits, ...fields]] of notedAny(note, Object.keys(takes))) {
    const n = Number(digits);
    const group = state.groups[n - 1];
    if (group === undefined) continue;
    const taken = takes[label](group, n, fields);
    delete verdicts[n];
    faults.delete(n);
    if (typeof taken === "string") faults.set(n, `${label}: ${taken}`);
    else verdicts[n] = taken;
  }
  return { verdicts, faults };
}

/** Reads what the analysts left, each note once: the bugs gone from the code leave the log, the rest waits for the questions. */
function readAnalysts(root: string, work: string, state: Review): void {
  const gone = new Map<Entry, null>();
  // A bug answered both ways is not answered.
  const open = new Map(noted(`${root}/${work}/bugs-note.md`, "OPEN").map(([digits, ...said]) => [Number(digits), one(said.join(" - "))]));
  for (const [digits] of noted(`${root}/${work}/bugs-note.md`, "FIXED")) {
    const n = Number(digits);
    if (state.bugs[n - 1] !== undefined && !open.delete(n)) gone.set(state.bugs[n - 1], null);
  }
  for (const [n, said] of open) if (state.bugs[n - 1] !== undefined) state.open[n] = said;
  const audit = `${root}/${work}/entries-note.md`;
  const stale = new Set(noted(audit, "STALE").map(([digits]) => Number(digits)));
  for (const [digits] of noted(audit, "HOLDS")) {
    const item = state.items[Number(digits) - 1];
    // The instruction says what is true by now: its report is settled. Answered both ways it is not answered.
    if (item?.kind === "instruction" && !stale.has(Number(digits))) gone.set(item.entry, null);
  }
  editLog(root, gone);
  const fixed = [...gone.keys()].filter((entry) => entry.kind !== "instruction").length;
  if (fixed > 0) say(state, "Log", `removed, fixed in the code: ${fixed}`);
  for (const [a, b] of noted(`${root}/${work}/names-note.md`, "SAME")) if (CLASS_RE.test(a ?? "") && CLASS_RE.test(b ?? "") && a !== b) state.same.push([a, b]);
}

/** The questions of the audit: an entry the code contradicts or a check already enforces, and what the user has to correct alone. */
function auditQuestions(root: string, work: string, state: Review): Question[] {
  const audit = `${root}/${work}/entries-note.md`;
  const out: Question[] = [];
  const asked = new Set<number>();
  const shown = (entry: Placed): string => `entry: ${entry.file} | ${entry.text}`;
  for (const [digits, ...said] of noted(audit, "STALE")) {
    const item = state.items[Number(digits) - 1];
    if (item === undefined || asked.has(Number(digits))) continue;
    asked.add(Number(digits));
    // Answered both ways it is not answered.
    if (noted(audit, "HOLDS").some(([held]) => Number(held) === Number(digits))) continue;
    if (item.kind === "instruction") say(state, "Correct yourself", `${item.entry.path}: ${item.entry.sentence}${said.join("|") === "" ? "" : ` (${one(said.join("|"))})`}`);
    else out.push({ type: "stale", entry: item.entry, options: ["yes", "later"], recommended: "yes", lines: [shown(item.entry), `reason: ${one(said.join("|"))}`, "yes = remove the entry"] });
  }
  for (const [digits, named = ""] of noted(audit, "COVERED")) {
    const id = named.replaceAll(/[`"']/g, "").replace(/\.mts$/, "");
    const item = state.items[Number(digits) - 1];
    if (item?.kind !== "entry" || asked.has(Number(digits)) || !/^[\w.-]+$/.test(id) || !exists(root, checkFile(id))) continue;
    asked.add(Number(digits));
    out.push({ type: "covered", entry: item.entry, options: ["yes", "later"], recommended: "yes", lines: [shown(item.entry), `check: ${id} enforces it`, "yes = remove the entry"] });
  }
  return out;
}

/** The step after the analysts, and after the one that was sent back: the verdicts that cannot stand go back once, then the refuters are asked. */
function afterAnalysts(root: string, work: string, state: Review, now: Date): string[] {
  if (state.step === "analysts") readAnalysts(root, work, state);
  const { verdicts, faults } = verdictsOf(root, work, state);
  if (faults.size > 0 && state.step === "analysts") {
    state.step = "back";
    write(`${root}/${work}/classes-back.md`, [...faults].map(([n, why]) => `${n} | ${why}\n`).join(""));
    saveState(root, work, state);
    return [agentLine(root, ANALYST, `${work}/classes-brief.md`, classesBrief(root, work, state), [`back: ${root}/${work}/classes-back.md`])];
  }
  for (const [n, why] of faults) say(state, "Not shown", `${state.groups[n - 1].class}: its proposal stayed off the form (${why})`);
  state.verdicts = verdicts;
  const prose = Object.entries(verdicts).flatMap(([n, verdict]) => (verdict.kind === "prose" ? [{ n: Number(n), verdict }] : []));
  for (const { n, verdict } of prose.filter(({ verdict }) => state.dirty.includes(verdict.file))) {
    say(state, "Not shown", `${state.groups[n - 1].class}: ${verdict.file} has uncommitted changes, so the class waits`);
    delete state.verdicts[n];
  }
  state.refuting = prose.filter(({ n }) => state.verdicts[n] !== undefined).slice(0, PROPOSALS).map(({ n }) => n);
  const late = prose.filter(({ n }) => state.verdicts[n] !== undefined && !state.refuting.includes(n));
  for (const { n } of late) delete state.verdicts[n];
  if (late.length > 0) say(state, "Waiting", `entries past the ${PROPOSALS} of one run: ${late.length}`);
  state.step = "refuters";
  saveState(root, work, state);
  const lines = state.refuting.map((n) => {
    const verdict = state.verdicts[n];
    if (verdict.kind !== "prose") throw new Usage("no entry to refute");
    const brief = [`root: ${root}`, `sentence: ${verdict.sentence}`, `applies to: ${verdict.globs === null ? `${verdict.dir}/` : verdict.globs.join(", ")}`, `basis: ${verdict.basis}`, `note: ${root}/${work}/refute-${n}-note.md`];
    return agentLine(root, REFUTER, `${work}/refute-${n}-brief.md`, brief);
  });
  return lines.length > 0 ? lines : nextReview(root, work, state, now);
}

/** The step after the refuters: an entry refuted on the code is dropped, one with no answer waits for the next run. */
function afterRefuters(root: string, work: string, state: Review): void {
  let [refuted, unverified] = [0, 0];
  for (const n of state.refuting) {
    const note = `${root}/${work}/refute-${n}-note.md`;
    if (noted(note, "HOLDS").length > 0 && noted(note, "REFUTED").length === 0) continue;
    if (noted(note, "REFUTED").length > 0) refuted += 1;
    else unverified += 1;
    delete state.verdicts[n];
  }
  if (refuted > 0) say(state, "Not shown", `proposed entries refuted on the code and dropped: ${refuted}`);
  if (unverified > 0) say(state, "Not shown", `proposed entries nobody verified, back in the next run: ${unverified}`);
}

/** True for a file whose entries only the user changes: his own, or one behind a symbolic link. */
const isUsers = (root: string, state: Review, file: string): boolean => state.decisions.some(({ kind, subject }) => kind === "own" && subject === file) || isLinked(root, file);

function questionsOf(root: string, work: string, state: Review): Question[] {
  const out: Question[] = [];
  const found = state.bugs.filter((_, at) => state.open[at + 1] !== undefined);
  const pack = packageOf(found, PACKAGE);
  if (pack.bugs.length > 0) {
    const numbers = pack.bugs.map((bug) => state.bugs.indexOf(bug) + 1);
    const lines = [`area: ${pack.area}`, ...numbers.map((n) => `bug: ${state.bugs[n - 1].kind} | ${state.bugs[n - 1].path} | ${state.bugs[n - 1].sentence} | now: ${state.open[n]}${state.bugs[n - 1].state === "handed" ? " | handed over before" : ""}`)];
    out.push({ type: "bugs", bugs: numbers, options: ["yes", "no", "later"], recommended: "yes", lines: [...lines, "yes = write a bug package for /viber:intent", "no = drop them from the log: they will not be fixed"] });
    if (found.length > pack.bugs.length) say(state, "Waiting", `open findings outside this run's package: ${found.length - pack.bugs.length}`);
  }
  const count = { check: 0, prose: 0, close: 0 };
  for (const [at, group] of state.groups.entries()) {
    const verdict = state.verdicts[at + 1];
    if (verdict === undefined) continue;
    const head = [`class: ${group.class} | ${group.changes.length} changes: ${group.changes.join(", ")}`, ...group.entries.slice(0, PROPOSALS).map((entry) => `happened: ${happened(root, entry)}`)];
    const close = "no = close the class for good";
    if (verdict.kind === "check" || verdict.kind === "linter") {
      if (verdict.kind === "check" && !state.runner) {
        say(state, "Waiting", `${group.class}: a check can guard it, but the runner of the checks is not installed. Run /viber:setup`);
        continue;
      }
      if (++count.check > PROPOSALS) {
        say(state, "Waiting", `${group.class}: past the ${PROPOSALS} checks of one run`);
        continue;
      }
      if (verdict.kind === "check") out.push({ type: "check", group: at, options: ["yes", "no", "later"], recommended: "yes", lines: [...head, `check: ${verdict.text}`, "yes = have the check written", close] });
      else out.push({ type: "linter", group: at, options: ["yes", "no", "later"], recommended: "yes", lines: [...head, `linter rule: ${verdict.rule} - ${verdict.text}`, "yes = you enable it yourself, the class counts as settled", close] });
    } else if (verdict.kind === "prose") {
      if (++count.prose > PROPOSALS) continue;
      const place = verdict.globs === null ? `place: ${verdict.file}` : `place: ${verdict.file} | paths: ${verdict.globs.join(", ")}`;
      out.push({ type: "prose", group: at, options: ["yes", "no", "later"], recommended: "yes", lines: [...head, `text: ${verdict.sentence}`, place, `evidence: ${verdict.evidence}`, "yes = add it as written", close] });
    } else if (++count.close <= PROPOSALS) out.push({ type: "close", group: at, options: ["yes", "later"], recommended: "yes", lines: [...head, `nothing to record: ${verdict.reason}`, "yes = close the class for good"] });
  }
  state.recurred.forEach(({ decision, entries }, at) => {
    const back = entries.slice(0, PROPOSALS).map((entry) => `came back: ${happened(root, entry)}`);
    if (decision.kind === "check") out.push({ type: "ineffective", recurrence: at, options: ["correct", "remove", "later"], recommended: "correct", lines: [`class: ${decision.subject}`, `check: ${decision.target} did not prevent it`, ...back, "correct = have the check corrected", "remove = have the check removed"] });
    else if (isUsers(root, state, decision.target)) {
      // The entry is the user's to change: a check beside it is all the run can do.
      if (state.runner) out.push({ type: "recurred", recurrence: at, options: ["check", "later"], recommended: "check", lines: [`class: ${decision.subject}`, `entry: ${decision.target} | ${decision.text}`, "the entry did not prevent it", ...back, "check = have a check written beside it: the entry stays, its file is not the run's to change"] });
      else say(state, "Not shown", `${decision.subject}: it came back, but ${decision.target} is not the run's to change: correct the entry yourself, or run /viber:setup for a check to guard it`);
    } else {
      const options = [...(state.runner ? ["check"] : []), "remove", "later"];
      const lines = [`class: ${decision.subject}`, `entry: ${decision.target} | ${decision.text}`, "the entry did not prevent it", ...back, ...(state.runner ? ["check = have a check written in its place"] : ["a check could take its place once the runner is installed: run /viber:setup"]), "remove = remove the entry"];
      if (!state.dirty.includes(decision.target)) out.push({ type: "recurred", recurrence: at, options, recommended: options[0] === "check" ? "check" : "later", lines });
      else say(state, "Not shown", `${decision.subject}: it came back, but ${decision.target} has uncommitted changes, so it waits`);
    }
  });
  out.push(...auditQuestions(root, work, state));
  for (const file of state.dead) out.push({ type: "dead", file, options: ["yes", "later"], recommended: "yes", lines: [`rule: ${file}`, "its paths match no file", "yes = delete the rule"] });
  return out;
}

const TITLES: Record<Question["type"], string> = { bugs: "bug package", check: "check", linter: "linter rule", prose: "entry", close: "close a class", ineffective: "check that did not help", recurred: "entry that did not help", stale: "entry the code contradicts", covered: "entry a check enforces", dead: "rule of no file" };

/** The block the skill asks the user from. */
function askLines(state: Review, entries: Placed[]): string[] {
  const adds = state.questions.filter(({ type }) => type === "prose");
  // What the other answers recommended take out makes room.
  const freed = entries.filter((entry) => state.questions.some((question) => (question.type === "dead" ? question.file === entry.file : (question.type === "stale" || question.type === "covered") && question.entry.file === entry.file && question.entry.from === entry.from))).length;
  adds.slice(Math.max(0, LIMIT - entries.length + freed)).forEach((question) => {
    question.recommended = "later";
  });
  // Over the limit one entry for another is still one too many.
  const over = adds.length > 0 && entries.length > LIMIT;
  const full = !over && entries.length + adds.length > LIMIT;
  state.replaceable = full ? entries.filter((entry) => !state.dirty.includes(entry.file)) : [];
  const head = [`entries: ${entries.length} of ${LIMIT}`, ...(over ? ["The limit is passed: a new entry is added only once fewer than the limit are left. Run /viber:memory clean."] : []), ...(full ? ["The limit is reached: a new entry is added only in place of one of these, answered as replace:<k>.", ...state.replaceable.map((entry, at) => `E${at + 1}: ${entry.file} | ${entry.text}`)] : [])];
  const blocks = state.questions.flatMap((question, at) => ["", `## ${at + 1} | ${TITLES[question.type]}`, ...question.lines, `options: ${question.options.join(", ")}${question.type === "prose" && full ? ", replace:<k>" : ""}`, `recommended: ${question.recommended}`]);
  return ["ASK", ...head, ...blocks];
}

export function nextReview(root: string, work: string, state: Review, now: Date): string[] {
  if (state.step === "analysts" || state.step === "back") return afterAnalysts(root, work, state, now);
  if (state.step === "refuters") {
    afterRefuters(root, work, state);
    state.questions = questionsOf(root, work, state);
    if (state.questions.length === 0) return finish(root, work, state);
    state.step = "ask";
    const lines = askLines(state, proseNow(root, state.decisions).entries);
    saveState(root, work, state);
    return lines;
  }
  if (state.step === "ask") throw new Usage("the questions are open: run answer");
  if (state.step === "checks" && state.writer === undefined) return order(root, work, state);
  if (state.step === "checks" && state.writer !== undefined) {
    const back = prove(root, work, state.writer);
    if (back === null) settleOrders(root, state, state.writer);
    saveState(root, work, state);
    return back === null ? finish(root, work, state) : [back];
  }
  return finish(root, work, state);
}

/** The entries of a settled class leave the log, bar its open defects: those stay until they are fixed. */
const forget = (root: string, name: string): void => editLog(root, new Map(baseOf(root).entries.filter((entry) => entry.class === name && !isBug(entry)).map((entry) => [entry, null])));

/** The class is settled by a decision of today, which takes the place of any earlier one. */
function decide(state: Review, decision: Omit<Decision, "date">): void {
  undo(state, decision.subject);
  state.decisions.push({ ...decision, date: state.day });
}

/** The decision on a subject is dropped. */
function undo(state: Review, subject: string): void {
  state.decisions = state.decisions.filter((each) => each.subject !== subject);
  if (!state.changed.includes(subject)) state.changed.push(subject);
}

const holds = (root: string, file: string, text: string): boolean => entriesIn(read(`${root}/${file}`) ?? "").some((each) => one(each.text) === one(text));

/** Takes an entry out of its file, the file itself when nothing to read is left; false, and said in the report, when the entry is not there as it was or the file may not be written. */
function dropEntry(root: string, state: Review, file: string, text: string): boolean {
  const now = read(`${root}/${file}`);
  const entry = now === null ? undefined : entriesIn(now).find((each) => one(each.text) === one(text));
  if (now === null || entry === undefined || !writable(root, state, file)) {
    say(state, "Not shown", `${file}: left as it is, the entry or the file changed meanwhile (${text})`);
    return false;
  }
  const made = withEdits(now, new Map([[entry.from, []]]));
  if (made === null) remove(`${root}/${file}`);
  else write(`${root}/${file}`, made);
  state.touched.push(file);
  say(state, "Removed", `${file}: ${text}`);
  return true;
}

/** Sends the check-writer the orders of the answers. */
function order(root: string, work: string, state: Review): string[] {
  const sent = sendWriter(root, work, state.orders.map((each) => orderText(state, each)));
  state.writer = sent.writer;
  saveState(root, work, state);
  return [sent.line];
}

export function answerReview(root: string, work: string, state: Review, args: string[]): string[] {
  // Repeated after a call cut off in the run of the checks: its answers are written.
  if (state.step === "checks" && state.writer === undefined) return order(root, work, state);
  if (state.step !== "ask") throw new Usage("no question is open");
  const answers = new Map<number, string>();
  for (const arg of args) {
    const [, digits, value] = /^(\d+)=(.+)$/.exec(arg.trim()) ?? [];
    const question = state.questions[Number(digits) - 1];
    const replace = question?.type === "prose" ? /^replace:E?(\d+)$/.exec(value ?? "") : null;
    if (question === undefined || answers.has(Number(digits))) throw new Usage(`bad answer: ${arg}`);
    if (!question.options.includes(value) && (replace === null || state.replaceable[Number(replace[1]) - 1] === undefined)) throw new Usage(`bad answer: ${arg} (one of ${question.options.join(", ")})`);
    answers.set(Number(digits), value);
  }
  const given = state.questions.map((question, at) => ({ question, answer: answers.get(at + 1) ?? "later" }));

  // What leaves first: an entry removed makes room for one added.
  for (const { question, answer } of given) {
    if ((question.type === "stale" || question.type === "covered") && answer === "yes") dropEntry(root, state, question.entry.file, question.entry.text);
    if (question.type === "dead" && answer === "yes") {
      // Asked of the rule as it was: one the user changed since, or whose paths match a file by now, stays.
      const globs = rulesOf(root, [question.file]).get(question.file) ?? [];
      if (!writable(root, state, question.file) || globs.length === 0 || matchesAny(globs, proseNow(root, state.decisions).all)) say(state, "Not shown", `${question.file}: left as it is, it changed meanwhile`);
      else {
        remove(`${root}/${question.file}`);
        say(state, "Removed", `${question.file}: its paths matched no file`);
      }
    }
    if (question.type === "recurred" && answer === "remove") {
      const { decision } = state.recurred[question.recurrence];
      if (dropEntry(root, state, decision.target, decision.text)) undo(state, decision.subject);
    }
  }
  for (const { question, answer } of given) {
    if (question.type === "bugs") bugsAnswer(root, state, question.bugs, answer);
    else if (question.type === "ineffective" && answer !== "later") state.orders.push({ kind: answer === "correct" ? "correct" : "remove", decision: state.recurred[question.recurrence].decision });
    else if (question.type === "recurred" && answer === "check") state.orders.push({ kind: "replace", decision: state.recurred[question.recurrence].decision });
    if (question.type !== "check" && question.type !== "linter" && question.type !== "prose" && question.type !== "close") continue;
    const group = state.groups[question.group];
    const verdict = state.verdicts[question.group + 1];
    if (answer === "later") continue;
    if (answer === "no" || question.type === "close") {
      decide(state, { subject: group.class, kind: "rejected", target: "-", text: "-" });
      forget(root, group.class);
      say(state, "Decisions", `closed for good: ${group.class}`);
    } else if (verdict.kind === "check") state.orders.push({ kind: "class", class: group.class });
    else if (verdict.kind === "linter") {
      decide(state, { subject: group.class, kind: "linter", target: verdict.rule, text: "-" });
      forget(root, group.class);
      say(state, "Linter rules to enable", `${verdict.rule} - ${verdict.text} (${group.class})`);
    } else if (verdict.kind === "prose") addEntry(root, state, group, verdict, /^replace:E?(\d+)$/.exec(answer)?.[1]);
  }
  saveDecisions(root, state, state.stamp);
  if (state.orders.length === 0 || !state.runner) return finish(root, work, state);
  // Saved before the checks run, which may take long: a call cut off there repeats no answer.
  state.step = "checks";
  saveState(root, work, state);
  return order(root, work, state);
}

function bugsAnswer(root: string, state: Review, numbers: number[], answer: string): void {
  const bugs = numbers.map((n) => state.bugs[n - 1]);
  if (answer === "no") {
    editLog(root, new Map(bugs.map((bug) => [bug, null])));
    say(state, "Log", `dropped on your word, not to be fixed: ${bugs.length}`);
  }
  if (answer !== "yes") return;
  const path = `${PACKAGE_DIR}/bugs-${state.stamp}.md`;
  const sections = numbers.flatMap((n, at) => {
    const bug = state.bugs[n - 1];
    return ["", `## ${at + 1} | ${bug.kind} | ${bug.path}`, "", bug.sentence, `Now: ${state.open[n]}`, `From: ${bug.build} | ${outcomeOf(root, bug.build)} | class ${bug.class}`];
  });
  write(`${root}/${path}`, `${["# Bug package", "", `Written by /viber:memory on ${state.day}. Each bug below was found open in the code then. Its fix includes a regression test.`, ...sections].join("\n")}\n`);
  editLog(root, new Map(bugs.map((bug) => [bug, entryLine({ ...bug, state: "handed" })])));
  say(state, "Bug package", `${bugs.length} bugs: ${path}`);
  state.packaged = path;
}

function addEntry(root: string, state: Review, group: Group, verdict: Extract<Verdict, { kind: "prose" }>, replace: string | undefined): void {
  const old = replace === undefined ? undefined : state.replaceable[Number(replace) - 1];
  // An entry an earlier answer of this call already took out made its room.
  const leaves = old !== undefined && holds(root, old.file, old.text);
  // Judged before anything is removed: an entry is never taken out for one that cannot come in.
  if (proseNow(root, state.decisions).entries.length - (leaves ? 1 : 0) >= LIMIT) return say(state, "Waiting", `${group.class}: not added, the repository holds ${LIMIT} entries or more. Run /viber:memory clean, or answer with replace:<k> once it holds ${LIMIT}`);
  // The rule an earlier answer of this call made for the same globs takes this one too.
  const file = verdict.globs === null ? verdict.file : ruleFileFor(group.class, verdict.globs, rulesOf(root, proseNow(root, state.decisions).all));
  if (!writable(root, state, file)) return say(state, "Not shown", `${group.class}: ${file} changed meanwhile, so the class waits`);
  if (old !== undefined && leaves && !dropEntry(root, state, old.file, old.text)) return;
  // A call that failed after this write and is repeated adds nothing twice.
  if (!holds(root, file, verdict.sentence)) write(`${root}/${file}`, withEntry(read(`${root}/${file}`), verdict.sentence, verdict.globs));
  state.touched.push(file);
  decide(state, { subject: group.class, kind: "prose", target: file, text: verdict.sentence });
  forget(root, group.class);
  say(state, "Added", `${file}: ${verdict.sentence}`);
}

/** What the check-writer is ordered to do for an order. */
function orderText(state: Review, order: Order): string {
  if (order.kind !== "class") {
    const { target, text, subject } = order.decision;
    const missed = (state.recurred.find(({ decision }) => decision.subject === subject)?.entries ?? []).map((entry) => `${entry.sentence} (${entry.path})`).join("; ");
    if (order.kind === "remove") return `Remove the check ${target}: it did not prevent what it was written for.`;
    return order.kind === "correct" ? `Correct the check ${target} so that it catches what it missed: ${missed}` : `Write a check that enforces this: ${text} It was broken again: ${missed}`;
  }
  const at = state.groups.findIndex((group) => group.class === order.class);
  const verdict = state.verdicts[at + 1];
  return `${verdict.kind === "check" ? verdict.text : ""}. It happened: ${state.groups[at].entries.slice(0, PROPOSALS).map((entry) => `${entry.sentence} (${entry.path})`).join("; ")}`;
}

/** What the proven work of the check-writer settles, order by order; an order with no answer, or one of a run put back, comes back in the next run. */
function settleOrders(root: string, state: Review, writer: Writer): void {
  const { covers, refused, linter } = answersOf(root, writer);
  for (const [at, order] of state.orders.entries()) {
    const cover = covers.get(at + 1);
    const name = order.kind === "class" ? order.class : order.decision.subject;
    if (order.kind === "remove") {
      if (writer.result !== "green" || exists(root, checkFile(order.decision.target))) continue;
      undo(state, name);
      say(state, "Decisions", `the check ${order.decision.target} is removed: ${name} is open again`);
      continue;
    }
    if (cover !== undefined) {
      // A check that covers a part of an entry does not take its place.
      if (order.kind === "replace" && cover.part !== "all") {
        say(state, "Waiting", `${name}: the check ${cover.id} covers only a part of its entry, which stays`);
        continue;
      }
      // The check guards the class whether or not the entry can go.
      if (order.kind === "replace" && !isUsers(root, state, order.decision.target)) dropEntry(root, state, order.decision.target, order.decision.text);
      decide(state, { subject: name, kind: "check", target: cover.id, text: "-" });
      forget(root, name);
      say(state, "Decisions", `guarded by the check ${cover.id}: ${name}`);
      continue;
    }
    if (order.kind !== "class") continue;
    const rule = linter.get(at + 1);
    const reason = refused.get(at + 1);
    if (rule !== undefined) {
      decide(state, { subject: name, kind: "linter", target: rule.split(" - ")[0], text: "-" });
      forget(root, name);
    } else if (reason !== undefined) decide(state, { subject: name, kind: "uncheckable", target: "-", text: reason });
  }
}

/** Merges the classes found to name one problem, closes the run and returns its report. */
function finish(root: string, work: string, state: Review): string[] {
  if (state.step !== "done") {
    const free = (name: string): boolean => decisionFor(state.decisions, name) === undefined;
    for (const [kept, other] of state.same.filter(([a, b]) => free(a) && free(b))) {
      const moved = baseOf(root).entries.filter((entry) => entry.class === other);
      const known = baseOf(root).entries.some((entry) => entry.class === kept);
      if (moved.length === 0 || !known) continue;
      editLog(root, new Map(moved.map((entry) => [entry, entryLine({ ...entry, class: kept })])));
      say(state, "Log", `classes merged as one problem: ${other} into ${kept}`);
    }
    saveDecisions(root, state, state.stamp);
    for (const [heading, lines] of writerSections(root, state.writer)) for (const line of lines) say(state, heading, line);
    if (state.orders.length > 0 && !state.runner) say(state, "Waiting", "the checks asked for wait: the runner of the checks is not installed. Run /viber:setup");
    const entries = proseNow(root, state.decisions).entries.length;
    say(state, "Entries", `${entries} of ${LIMIT}${entries > LIMIT ? ": over the limit, run /viber:memory clean" : ""}`);
    state.step = "done";
  }
  const sections = reportOf("Memory report", SECTIONS.map((heading): [string, string[]] => [heading, state.report[heading] ?? []]));
  const lines = [...sections, ...(state.packaged === undefined ? [] : ["", "To plan the fix of the bugs, run:", `/viber:intent "${state.packaged}"`])];
  write(`${root}/${work}/report.md`, `${lines.join("\n")}\n`);
  saveState(root, work, state);
  return ["REPORT", ...lines];
}
