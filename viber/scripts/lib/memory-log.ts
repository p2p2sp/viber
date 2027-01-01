/*
 * memory-log.ts - the log of the builds read as one base: the entries of every
 * file of .claude/memory/log/ and the decisions the memory skill leaves beside
 * them. Pure: texts in, texts out; findings-log.ts writes the entries of a
 * build, the memory skill everything else.
 *
 * An entry, one line of the file of its build:
 *   - <class> | <kind> | <path> | <state> | <sentence> | <build> | <date>[ | critical]
 *     <state>    open, fixed, or handed: given to a bug package, by the memory skill alone.
 *     critical   knowledge its writer marked as critical: judged below the threshold too.
 * A decision, one line of a file `decisions-<stamp>.md` the memory skill writes:
 *   - <class> | rejected | - | - | <date>               closed by the user for good
 *   - <class> | check | <check id> | - | <date>         a check guards it
 *   - <class> | linter | <rule> | - | <date>            a linter rule was to be enabled
 *   - <class> | uncheckable | - | <reason> | <date>     the check-writer refused a check of it
 *   - <class> | prose | <file> | <sentence> | <date>    an entry of a rule or a CLAUDE.md holds it
 *   - <path> | own | - | - | <date>                     a file of the user: never judged, never counted
 * A line off both forms is skipped. Of two decisions on one class the later holds, of one day the last read.
 */

import type { Candidate } from "./log-candidates.ts";
import { phaseDirOf } from "./phase-dir.ts";

export type Kind = Candidate["kind"];
export type EntryState = "open" | "fixed" | "handed";
type DecisionKind = (typeof DECISIONS)[number];

export const KINDS = Object.keys({ critical: 0, minor: 0, "pre-existing": 0, nit: 0, test: 0, cause: 0, trap: 0, instruction: 0 } satisfies Record<Kind, 0>) as Kind[];
const STATES = ["open", "fixed", "handed"];
const DECISIONS = ["rejected", "check", "linter", "uncheckable", "prose", "own"] as const;
/** A class names a problem: 2-5 English words in kebab-case. */
export const CLASS_RE = /^[a-z][a-z0-9]*(?:-[a-z0-9]+){1,4}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
/** The changes a class has to come back in before it is judged. */
const THRESHOLD = 3;
/** The days after which a nit of a class seen in one change alone leaves the log. */
const NIT_DAYS = 180;
/** The kinds that are a defect of the code as it stands while open, the gravest first. */
const BUG_KINDS: Kind[] = ["critical", "test", "minor", "pre-existing", "nit"];
/** The kinds by weight, for the order of the classes. */
const WEIGHT: Kind[] = ["critical", "cause", "trap", "test", "minor", "pre-existing", "nit", "instruction"];

export interface LogFile {
  /** Its name in the log directory. */
  name: string;
  text: string;
}

export interface Entry {
  file: string;
  /** The line as it stands in the file, without its line end. */
  raw: string;
  class: string;
  kind: Kind;
  path: string;
  state: EntryState;
  sentence: string;
  build: string;
  date: string;
  critical: boolean;
}

export interface Decision {
  /** The class, of `own` the path of the file. */
  subject: string;
  kind: DecisionKind;
  target: string;
  text: string;
  date: string;
}

export interface Base {
  entries: Entry[];
  decisions: Decision[];
}

const fieldsOf = (line: string): string[] => line.replace(/^\s*[-*]\s+/, "").split("|").map((field) => field.trim());

function entryOf(file: string, raw: string): Entry | null {
  const [name, kind, path, state, sentence, build, date, mark, ...more] = fieldsOf(raw);
  const marked = mark === "critical";
  if (more.length > 0 || (mark !== undefined && !marked) || date === undefined) return null;
  if (!CLASS_RE.test(name) || !KINDS.some((each) => each === kind) || !STATES.includes(state) || !DATE_RE.test(date) || path === "" || build === "") return null;
  return { file, raw, class: name, kind: kind as Kind, path, state: state as EntryState, sentence, build, date, critical: marked };
}

function decisionOf(raw: string): Decision | null {
  const fields = fieldsOf(raw);
  const [subject, kind, target, text, date] = fields;
  const known = DECISIONS.find((each) => each === kind);
  if (fields.length !== 5 || known === undefined || subject === "" || !DATE_RE.test(date)) return null;
  return known !== "own" && !CLASS_RE.test(subject) ? null : { subject, kind: known, target, text, date };
}

/** Every entry and decision of the files, in the order read. */
export function readLog(files: LogFile[]): Base {
  const base: Base = { entries: [], decisions: [] };
  for (const { name, text } of files) {
    for (const raw of text.split(/\r?\n/)) {
      const entry = entryOf(name, raw);
      const decision = entry === null ? decisionOf(raw) : null;
      if (entry !== null) base.entries.push(entry);
      else if (decision !== null) base.decisions.push(decision);
    }
  }
  return base;
}

/** The class names of the base, each once, those a decision settled included: a class that comes back has to take its old name. */
export const classNames = ({ entries, decisions }: Base): string[] =>
  [...new Set([...entries.map((entry) => entry.class), ...decisions.filter(({ kind }) => kind !== "own").map(({ subject }) => subject)])].sort();

export const entryLine = (entry: Omit<Entry, "file" | "raw">): string =>
  `- ${[entry.class, entry.kind, entry.path, entry.state, entry.sentence, entry.build, entry.date, ...(entry.critical ? ["critical"] : [])].join(" | ")}`;

/** A text without a `|` or a line break, for a field of a decision. */
const field = (text: string): string => text.replace(/\s*\|\s*/g, ", ").replace(/\s+/g, " ").trim() || "-";

export const decisionLine = ({ subject, kind, target, text, date }: Decision): string => `- ${[subject, kind, field(target), field(text), date].join(" | ")}`;

/** The text with each line of `edits` replaced, its line end kept, a line mapped to null removed; the text as it is with none of them in it. */
export function rewritten(text: string, edits: Map<string, string | null>): string {
  return text
    .split(/(?<=\n)/)
    .map((line) => {
      const end = /\r?\n$/.exec(line)?.[0] ?? "";
      const to = edits.get(line.slice(0, line.length - end.length));
      return to === undefined ? line : to === null ? "" : `${to}${end}`;
    })
    .join("");
}

/** The change and the phase directory a build is named after (`<change>-P<n>[-<k>]`); the phase null in the old layout. */
export function runOf(build: string): { change: string; phase: string | null } {
  const [, change, phase] = /^(.+)-(P[1-9]\d*(?:-[1-9]\d*)?)$/.exec(build) ?? [];
  return phase === undefined || phaseDirOf(phase) === null ? { change: build, phase: null } : { change, phase };
}

/** The changes the entries come from, each once: the phases and attempts of one change count once. */
const changesOf = (entries: Entry[]): string[] => [...new Set(entries.map((entry) => runOf(entry.build).change))].sort();

/** The decision that holds for a subject; undefined with none. */
export function decisionFor(decisions: Decision[], subject: string): Decision | undefined {
  let held: Decision | undefined;
  for (const each of decisions) if (each.subject === subject && (held === undefined || each.date >= held.date)) held = each;
  return held;
}

/** A class to judge: it came back in THRESHOLD changes, holds critical knowledge, or came back after a linter rule was proposed for it. */
export interface Group {
  class: string;
  entries: Entry[];
  changes: string[];
  critical: boolean;
  /** The reason the check-writer refused a check of it. */
  refused?: string;
  /** The linter rule proposed for it before it came back. */
  linter?: string;
}

/** A class that came back in a newer change although a check or an entry was to prevent it. */
export interface Recurrence {
  decision: Decision;
  entries: Entry[];
}

export interface Triage {
  /** The decisions that no longer hold: their check, entry or file is gone. */
  dead: Decision[];
  /** The entries a decision settled, an open defect never among them, and the nits of one change older than NIT_DAYS, none handed to a package. */
  settled: Entry[];
  expired: Entry[];
  recurred: Recurrence[];
  /** The classes to judge, the gravest first. */
  groups: Group[];
  /** The classes still below the threshold. */
  waiting: number;
  /** The open defects, those handed to a package first, then the gravest. */
  bugs: Entry[];
  /** The instructions a build found contradicted. */
  instructions: Entry[];
}

/** True for a defect the code still holds, as far as the log knows: it leaves the log fixed or dropped, never because its class was settled. */
export const isBug = (entry: Entry): boolean => entry.state !== "fixed" && BUG_KINDS.includes(entry.kind);

const weightOf = (entries: Entry[]): number => Math.min(...entries.map((entry) => WEIGHT.indexOf(entry.kind)));
const latest = (entries: Entry[]): string => entries.map((entry) => entry.date).sort().at(-1) ?? "";

/**
 * Sorts the base out. `alive` tells whether what a `check`, `prose` or `own` decision names is still there; `today` is
 * `YYYY-MM-DD`. An entry of a settled class dated after its decision is a recurrence, any other of it is settled, bar an
 * open defect, which stays until it is fixed.
 */
export function triage({ entries, decisions }: Base, today: string, alive: (decision: Decision) => boolean): Triage {
  const subjects = [...new Set(decisions.map(({ subject }) => subject))];
  const held = subjects.flatMap((subject) => decisionFor(decisions, subject) ?? []);
  const dead = held.filter((each) => (each.kind === "check" || each.kind === "prose" || each.kind === "own") && !alive(each));
  const live = new Map(held.filter((each) => !dead.includes(each) && each.kind !== "own").map((each) => [each.subject, each]));
  const byClass = new Map<string, Entry[]>();
  for (const entry of entries) byClass.set(entry.class, [...(byClass.get(entry.class) ?? []), entry]);

  const out: Triage = { dead, settled: [], expired: [], recurred: [], groups: [], waiting: 0, bugs: [], instructions: [] };
  const limit = new Date(Date.parse(today) - NIT_DAYS * 86_400_000).toISOString().slice(0, 10);
  for (const [name, all] of byClass) {
    const decision = live.get(name);
    const newer = decision === undefined || decision.kind === "uncheckable" ? all : decision.kind === "rejected" ? [] : all.filter((entry) => entry.date > decision.date);
    const older = all.filter((entry) => !newer.includes(entry));
    out.settled.push(...older.filter((entry) => !isBug(entry)));
    const once = changesOf(all).length === 1;
    const kept = [...older.filter(isBug), ...newer].filter((entry) => {
      const old = once && entry.kind === "nit" && entry.state !== "handed" && entry.date < limit;
      if (old) out.expired.push(entry);
      return !old;
    });
    out.bugs.push(...kept.filter(isBug));
    out.instructions.push(...kept.filter((entry) => entry.kind === "instruction"));
    const judged = kept.filter((entry) => newer.includes(entry) && entry.kind !== "instruction");
    if (judged.length === 0) continue;
    if (decision?.kind === "check" || decision?.kind === "prose") {
      out.recurred.push({ decision, entries: judged });
      continue;
    }
    const changes = changesOf(judged);
    const critical = judged.some((entry) => entry.critical);
    if (changes.length < THRESHOLD && !critical && decision?.kind !== "linter") out.waiting += 1;
    else out.groups.push({ class: name, entries: judged, changes, critical, ...(decision?.kind === "uncheckable" ? { refused: decision.text } : {}), ...(decision?.kind === "linter" ? { linter: decision.target } : {}) });
  }
  out.groups.sort((a, b) => Number(b.critical) - Number(a.critical) || weightOf(a.entries) - weightOf(b.entries) || b.changes.length - a.changes.length || latest(b.entries).localeCompare(latest(a.entries)) || a.class.localeCompare(b.class));
  out.recurred.sort((a, b) => latest(b.entries).localeCompare(latest(a.entries)) || a.decision.subject.localeCompare(b.decision.subject));
  out.bugs.sort((a, b) => Number(b.state === "handed") - Number(a.state === "handed") || BUG_KINDS.indexOf(a.kind) - BUG_KINDS.indexOf(b.kind) || b.date.localeCompare(a.date) || a.raw.localeCompare(b.raw));
  return out;
}

/** The directory of a path, `` for a file of the root and for no path. */
const dirOf = (path: string): string => (path === "-" || !path.includes("/") ? "" : path.slice(0, path.lastIndexOf("/")));
const under = (path: string, dir: string): boolean => dir === "" || dirOf(path) === dir || dirOf(path).startsWith(`${dir}/`);

/**
 * The bugs of one package: those of one area, at most `limit`, in the order given. The area is the widest directory
 * around the first bug, never the repository root, that holds no more bugs than the limit; a bug with no path, or in a file
 * of the root, shares a package only with its like.
 */
export function packageOf(bugs: Entry[], limit: number): { area: string; bugs: Entry[] } {
  if (bugs.length === 0) return { area: "", bugs: [] };
  const seed = dirOf(bugs[0].path);
  if (seed === "") return { area: bugs[0].path === "-" ? "-" : ".", bugs: bugs.filter((bug) => dirOf(bug.path) === "" && (bug.path === "-") === (bugs[0].path === "-")).slice(0, limit) };
  const parts = seed.split("/");
  let area = seed;
  for (let depth = parts.length - 1; depth >= 1; depth--) {
    const wider = parts.slice(0, depth).join("/");
    if (bugs.filter((bug) => bug.path !== "-" && under(bug.path, wider)).length > limit) break;
    area = wider;
  }
  return { area, bugs: bugs.filter((bug) => bug.path !== "-" && dirOf(bug.path) !== "" && under(bug.path, area)).slice(0, limit) };
}
