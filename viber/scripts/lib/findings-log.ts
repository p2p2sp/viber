/*
 * findings-log.ts - the log of the builds: one committed file per build in
 * .claude/memory/log/, all of them one base. Each flow sends its candidates
 * (log-candidates.ts) to `viber:memory-writer` and hands the return to
 * judgeLog, which decides what is saved and sends the rest back once.
 *
 * The brief: `candidates:` a file with one section `## <number> | <kind>` per
 * candidate, on the second try those alone that need another answer, with the
 * line rejected and why; `classes:` the class names of the log or `none`;
 * `out:` the file the writer answers in, one of these lines per candidate:
 *   LOG | <number> | <class> | <kind> | <path or -> | <state> | <sentence>
 *   SKIP | <number> | <reason>            left out; an instruction: untrue
 *   CORRECTION | <number> | <text>        beside the LOG of an instruction
 *   CRITICAL | <number>                   beside the LOG of a trap or a cause: critical knowledge
 * A LOG outweighs a SKIP of the same number, and of two LOG lines the last holds.
 *
 * A log file holds one line per entry, in the form memory-log.ts gives.
 */

import type { Fs } from "../../skills/full-implementor/scripts/lib/ports.ts";
import { isFinding, type Candidate } from "./log-candidates.ts";
import { CLASS_RE, classNames, entryLine, KINDS, readLog, type Kind } from "./memory-log.ts";
import { phaseDirOf } from "./phase-dir.ts";
import { isAbsolutePath, relativeTo } from "./session-record.ts";

export const LOG_DIR = ".claude/memory/log";
const LIMIT = 10;
const SENTENCE_LENGTH = 160;
/** The characters of code, which no sentence of the log or of a rule holds. */
export const CODE_RE = /[`{};]|=>|\(\)/;

/** `build`: the run as its directory (`/`), absolute or not, or as the name this gives. */
export interface LogRun {
  root: string;
  build: string;
  /** The absolute work directory of the run, where the writer's files go. */
  work: string;
}

type EntryState = "open" | "fixed";

/** The order of choice: an entry of a kind not named with its state goes by the kind alone, one marked critical right after the open `critical` ones. */
const ORDER = ["open critical", "marked", "instruction", "cause", "trap", "fixed critical", "test", "minor", "pre-existing", "nit"];

interface LogEntry {
  /** The number of its candidate. */
  number: number;
  class: string;
  kind: Kind;
  path: string;
  state: EntryState;
  sentence: string;
  /** True for a trap or a cause its writer marked as critical knowledge. Absent: not marked, or a state saved before the mark. */
  critical?: true;
}

/** What the returns of the writer settled so far. A candidate's number is its place in the candidates, from 1. */
export interface LogStep {
  /** True once entries were sent back: the next return is the last. */
  sentBack: boolean;
  /** The candidates with neither a valid entry nor a SKIP. */
  pending: number[];
  /** Every valid entry, those a duplicate or the limit keeps out of the file included. */
  entries: LogEntry[];
  /** The proposed correction of each instruction confirmed, by number. */
  corrections: Record<number, string>;
  /** The instructions found untrue. */
  untrue: number[];
  /** The entries the file holds. */
  saved: number;
  /** The candidates the writer marked as critical knowledge, a line of theirs sent back included. Absent: none, or a state saved before the mark. */
  marked?: number[];
}

export type LogInstruction = { checked: true; path: string; quote: string; correction: string } | { checked: false; path: string; quote: string; actual: string };

/** The name of a build: its change and its phase directory, the change alone in the old layout. */
function buildName(build: string): string {
  const parts = build.replaceAll("\\", "/").split("/").filter((part) => part !== "");
  return parts.slice(phaseDirOf(parts.at(-1) ?? "") === null ? -1 : -2).join("-");
}

export const logFile = (build: string): string => `${LOG_DIR}/${buildName(build)}.md`;

/** True for the repo-relative path of a build's log file. */
export const isLogFile = (path: string): boolean => path.startsWith(`${LOG_DIR}/`) && /^[^/]+\.md$/.test(path.slice(LOG_DIR.length + 1));

const candidatesFile = (run: LogRun): string => `${run.work}/log-candidates.md`;
const answersFile = (run: LogRun): string => `${run.work}/log-entries.md`;

/** The class names of every log file, each once, those the memory skill settled included. Read from the disk, as git may ignore the directory. */
const classesIn = (fs: Fs, root: string): string[] =>
  classNames(readLog(fs.list(`${root}/${LOG_DIR}`).filter((name) => name.endsWith(".md")).map((name) => ({ name, text: fs.readText(`${root}/${LOG_DIR}/${name}`) ?? "" }))));

/** The state an entry of this candidate is saved with, whatever the writer wrote. */
function stateOf(candidate: Candidate): EntryState {
  if (isFinding(candidate)) return candidate.state === "fixed" ? "fixed" : "open";
  return candidate.kind === "cause" ? "fixed" : "open";
}

/** A candidate as the writer reads it. */
function section(candidate: Candidate, number: number, notes: string[] = []): string {
  const body = isFinding(candidate)
    ? [`state: ${candidate.state}`, candidate.text]
    : candidate.kind === "instruction"
      ? [`path: ${candidate.path}`, `quote: ${candidate.quote}`, `reported: ${candidate.actual}`]
      : [`path: ${candidate.path}`, candidate.text];
  return [`## ${number} | ${candidate.kind}`, "", ...body, ...notes].join("\n");
}

/** Writes the candidates file, clears the answers of an earlier try and returns the brief. */
function briefed(fs: Fs, run: LogRun, sections: string[]): string[] {
  fs.writeText(candidatesFile(run), `${sections.join("\n\n")}\n`);
  fs.remove(answersFile(run));
  return [`candidates: ${candidatesFile(run)}`, `classes: ${classesIn(fs, run.root).join(", ") || "none"}`, `out: ${answersFile(run)}`];
}

const notRefuted = (candidates: Candidate[]): number[] => candidates.flatMap((each, at) => (isFinding(each) && each.state === "refuted" ? [] : [at + 1]));

/** The first brief of the writer; null with no candidate left to log. */
export function startLog(fs: Fs, run: LogRun, candidates: Candidate[]): { step: LogStep; lines: string[] } | null {
  const pending = notRefuted(candidates);
  if (pending.length === 0) return null;
  const lines = briefed(fs, run, pending.map((number) => section(candidates[number - 1], number)));
  return { step: { sentBack: false, pending, entries: [], corrections: {}, untrue: [], saved: 0 }, lines };
}

/** A path as the writer wrote it, repo-relative with `/` and without a line number; null for one outside the repository. */
function pathIn(root: string, raw: string): string | null {
  const path = raw.replaceAll("`", "").trim().replace(/:\d+(?:[-:,]\d+)*$/, "");
  return isAbsolutePath(path) ? relativeTo(root, path) : path.replaceAll("\\", "/").replace(/^\.\//, "");
}

/** The entry of the fields after the number of a LOG line, or why it is none. */
function entryOf(root: string, candidate: Candidate, number: number, fields: string[]): LogEntry | string {
  const [name, kind, rawPath, state, ...said] = fields;
  const sentence = said.join("|").trim();
  if (said.length === 0 || [name, kind, rawPath, state, sentence].includes("")) return "the line is off the form of a LOG line";
  const path = pathIn(root, rawPath);
  const length = [...sentence].length;
  const wrong = [
    CLASS_RE.test(name) ? "" : "the class is not 2-5 English words in kebab-case",
    KINDS.some((each) => each === kind) ? "" : `unknown kind ${kind}`,
    state === "open" || state === "fixed" ? "" : `unknown state ${state}`,
    path === null || path === "" ? "the path is not one of the repository" : "",
    length > SENTENCE_LENGTH ? `the sentence has ${length} characters, at most ${SENTENCE_LENGTH} are allowed` : "",
    said.length > 1 ? "the sentence has the character |" : "",
    CODE_RE.test(sentence) ? "code characters: a backtick, a curly brace, a semicolon, => or ()" : "",
  ].filter((each) => each !== "");
  return wrong.length > 0 || path === null ? wrong.join("; ") : { number, class: name, kind: candidate.kind, path, state: stateOf(candidate), sentence };
}

interface Answers {
  logs: Map<number, { line: string; fields: string[] }>;
  skips: Set<number>;
  corrections: Map<number, string>;
  marked: Set<number>;
}

function answersIn(text: string): Answers {
  const answers: Answers = { logs: new Map(), skips: new Set(), corrections: new Map(), marked: new Set() };
  for (const raw of text.split(/\r\n?|\n/)) {
    const [, line, label, digits, rest = ""] = /^\s*(?:[-*]\s*)?((LOG|SKIP|CORRECTION|CRITICAL)\s*\|\s*(\d+)\s*(?:\|(.*))?)$/.exec(raw) ?? [];
    if (line === undefined) continue;
    const number = Number(digits);
    if (label === "LOG") answers.logs.set(number, { line: line.trim(), fields: rest.split("|").map((field) => field.trim()) });
    else if (label === "SKIP") answers.skips.add(number);
    else if (label === "CRITICAL") answers.marked.add(number);
    else if (rest.trim() !== "") answers.corrections.set(number, rest.trim());
  }
  return answers;
}

const rankOf = ({ kind, state, critical }: LogEntry): number => ORDER.findIndex((each) => each === `${state} ${kind}` || (critical === true ? each === "marked" : each === kind));

/** The entries in the order of choice, each class and path once. */
function distinct(entries: LogEntry[]): LogEntry[] {
  const sorted = [...entries].sort((a, b) => rankOf(a) - rankOf(b) || Number(a.state === "fixed") - Number(b.state === "fixed") || a.number - b.number);
  const first = new Map<string, LogEntry>();
  for (const entry of sorted) {
    const key = `${entry.class}|${entry.path}`;
    if (!first.has(key)) first.set(key, entry);
  }
  return [...first.values()];
}

function dayOf(at: Date): string {
  const two = (value: number): string => String(value).padStart(2, "0");
  return `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`;
}

/** Writes the file of the build, none with no entry, and returns the number of entries it holds. */
function save(fs: Fs, run: LogRun, entries: LogEntry[], now: Date): number {
  const file = `${run.root}/${logFile(run.build)}`;
  const all = distinct(entries);
  const kept = all.slice(0, Math.max(LIMIT, all.filter((entry) => rankOf(entry) === 0).length));
  if (kept.length === 0) {
    fs.remove(file);
    return 0;
  }
  const [build, date] = [buildName(run.build), dayOf(now)];
  const lines = kept.map((entry) => entryLine({ ...entry, build, date, critical: entry.critical === true }));
  return fs.writeText(file, `${lines.join("\n")}\n`) ? kept.length : 0;
}

/** Judges one return of the writer, WRITTEN or NONE: saves what is valid so far, and `again` is the brief of its one second try. */
export function judgeLog(fs: Fs, run: LogRun, step: LogStep, candidates: Candidate[], now: Date): { kind: "again"; step: LogStep; lines: string[] } | { kind: "done"; step: LogStep } {
  const answers = answersIn(fs.readText(answersFile(run)) ?? "");
  const { logs, skips, corrections } = answers;
  const marked = new Set([...(step.marked ?? []), ...answers.marked]);
  const entries = new Map(step.entries.map((entry) => [entry.number, entry]));
  const proposed = { ...step.corrections };
  const untrue = [...step.untrue];
  const pending: number[] = [];
  const back: string[] = [];
  const asked = [...new Set([...step.pending, ...uncorrected(candidates, step)])].sort((a, b) => a - b);
  for (const number of asked) {
    const candidate = candidates[number - 1];
    const instruction = candidate.kind === "instruction";
    const log = logs.get(number);
    const correction = instruction ? corrections.get(number) : undefined;
    if (log === undefined && correction === undefined && skips.has(number)) {
      entries.delete(number);
      delete proposed[number];
      if (instruction) untrue.push(number);
      continue;
    }
    if (correction !== undefined) proposed[number] = correction;
    const entry = log === undefined ? "no LOG and no SKIP line names it" : entryOf(run.root, candidate, number, log.fields);
    // Only knowledge from outside the code can be critical: a finding names a defect of the code.
    const earlier = entries.get(number);
    const critical = (candidate.kind === "trap" || candidate.kind === "cause") && marked.has(number);
    if (typeof entry !== "string") entries.set(number, critical ? { ...entry, critical: true } : entry);
    else if (critical && earlier !== undefined) entries.set(number, { ...earlier, critical: true });
    const reasons = entries.has(number) || typeof entry !== "string" ? [] : [entry];
    if (reasons.length > 0) pending.push(number);
    if (instruction && proposed[number] === undefined) reasons.push("no CORRECTION line names it");
    if (reasons.length > 0) back.push(section(candidate, number, ["", ...(log === undefined ? [] : [`rejected: ${log.line}`]), `reason: ${reasons.join("; ")}`]));
  }
  const all = [...entries.values()];
  const next: LogStep = { sentBack: true, pending, entries: all, corrections: proposed, untrue, saved: save(fs, run, all, now), ...(marked.size > 0 ? { marked: [...marked].sort((a, b) => a - b) } : {}) };
  return step.sentBack || back.length === 0 ? { kind: "done", step: next } : { kind: "again", step: next, lines: briefed(fs, run, back) };
}

/** The logged instructions still without a proposed correction. */
const uncorrected = (candidates: Candidate[], step: LogStep): number[] =>
  step.entries.map(({ number }) => number).filter((number) => candidates[number - 1].kind === "instruction" && step.corrections[number] === undefined);

/** What a build tells of its log: the contradicted instructions, and how many candidates the limit, a rejection or a failed write kept out of it. `step` null: no return of the writer was judged. */
export function logReport(candidates: Candidate[], step: LogStep | null): { instructions: LogInstruction[]; missed: number } {
  const instructions = candidates.flatMap((each, at): LogInstruction[] => {
    if (each.kind !== "instruction" || step?.untrue.includes(at + 1)) return [];
    const { path, quote, actual } = each;
    const correction = step?.corrections[at + 1];
    return [correction === undefined ? { checked: false, path, quote, actual } : { checked: true, path, quote, correction }];
  });
  const missed = step === null ? notRefuted(candidates).length : step.pending.length + distinct(step.entries).length - step.saved;
  return { instructions, missed };
}
