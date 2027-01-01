/*
 * memory-clean.ts - the mode `clean` of memory.ts: every entry of the rules in
 * .claude/rules/viber/ and of the CLAUDE.md files below the root is judged by
 * the rules of a new entry, the user settles each file, and the rule files an
 * earlier version kept per check go after one consent. The header of memory.ts
 * is the contract.
 */

import fs from "node:fs";
import { CHECKS_DIR, hasRunner } from "../../../../scripts/lib/checks.ts";
import type { Decision } from "../../../../scripts/lib/memory-log.ts";
import { VIBER_DIR } from "../../../../scripts/lib/rule-globs.ts";
import { Usage } from "../../../../scripts/lib/tree-call.ts";
import { answersOf, prove, sendWriter, writerSections, type Writer } from "./memory-checks.ts";
import { entriesIn, isProseFile, LIMIT, sentenceFaults, withEdits, withEntry } from "./memory-prose.ts";
import { agentLine, baseOf, dirtyPaths, heldOf, isLinked, isTwin, notedAny, proseOf, read, remove, repoOf, reportOf, saveDecisions, saveState, stamps, tracked, writable, write, type Placed } from "./memory-tree.ts";

const ANALYST = "viber:memory-analyst";
/** The sentences one agent judges. */
const CHUNK = 40;
/** The registry of recurring findings an earlier version kept. */
const REGISTRY = `${CHECKS_DIR}/findings.md`;

type Verdict = { kind: "drop"; reason: string } | { kind: "keep"; sentences: string[] } | { kind: "check"; text: string } | { kind: "left"; reason: string };

export interface Clean {
  mode: "clean";
  /** `checks` with no `writer`: the answers are written, its orders are still to be sent. */
  step: "analysts" | "back" | "ask" | "checks" | "done";
  day: string;
  stamp: string;
  runner: boolean;
  /** The paths that differed from HEAD at the start: none of them is written. */
  dirty: string[];
  decisions: Decision[];
  /** The subjects whose decision the run made or changed. */
  changed: string[];
  /** The files the run wrote. */
  touched: string[];
  /** The entries judged, numbered from 1, and the brief each stands in. */
  sentences: Placed[];
  chunks: number[];
  verdicts: Record<string, Verdict>;
  /** The rule files of checks that can go. */
  twins: string[];
  /** The files asked about, in the order of the questions; the last question is that of `twins` when there are any. */
  asked: string[];
  /** The entries a check is to take the place of, by their number. */
  orders: number[];
  writer?: Writer;
  report: Record<string, string[]>;
}

const SECTIONS = ["Removed", "Rewritten", "Kept", "Your own files", "Left as it is", "Checks", "Restored checks", "Refused checks", "Linter rules to enable", "Missing notes", "Entries"];
const say = (state: Clean, heading: string, line: string): void => void (state.report[heading] ??= []).push(line);
const one = (text: string): string => text.replace(/\s+/g, " ").trim();
/** The CLAUDE.md of the directory of a CLAUDE.<topic>.md, which no reader opens by itself; null for any other file, and when that CLAUDE.md is the user's own or differed from HEAD at the start: the sentences then stay where they are. */
function nodeOf(root: string, state: Clean, path: string): string | null {
  const node = /\/CLAUDE\.[^/]+\.md$/.test(path) ? `${path.slice(0, path.lastIndexOf("/"))}/CLAUDE.md` : null;
  return node === null || !writable(root, state, node) ? null : node;
}

export function startClean(root: string, work: string, now: Date): string[] {
  const { day, stamp } = stamps(now);
  const decisions = heldOf(baseOf(root).decisions);
  const dirty = dirtyPaths(root);
  const state: Clean = { mode: "clean", step: "analysts", day, stamp, runner: hasRunner(root), dirty, decisions, changed: [], touched: [], sentences: [], chunks: [], verdicts: {}, twins: [], asked: [], orders: [], report: {} };
  const files = [...new Set([...tracked(root), ...dirty])].filter((path) => fs.existsSync(`${root}/${path}`));
  const own = decisions.filter(({ kind }) => kind === "own").map(({ subject }) => subject);
  state.twins = files.filter((path) => isTwin(root, path) && !dirty.includes(path)).sort();
  for (const path of files.filter((each) => (isTwin(root, each) || each === REGISTRY) && dirty.includes(each))) say(state, "Left as it is", `${path}: it has uncommitted changes`);
  if (files.includes(REGISTRY) && !dirty.includes(REGISTRY)) {
    remove(`${root}/${REGISTRY}`);
    say(state, "Removed", `${REGISTRY}: the registry of findings no build reads any more`);
  }
  for (const path of own) say(state, "Your own files", path);
  for (const path of files.filter((each) => isProseFile(each) && !own.includes(each) && isLinked(root, each))) say(state, "Left as it is", `${path}: it lies behind a symbolic link`);

  const lines: string[][] = [];
  for (const [file, entries] of proseOf(root, files, own)) {
    if (entries.length === 0) continue;
    if (dirty.includes(file)) {
      say(state, "Left as it is", `${file}: it has uncommitted changes`);
      continue;
    }
    // A file stays whole in one brief: its entries explain each other.
    if (lines.length === 0 || lines[lines.length - 1].length + entries.length > CHUNK) lines.push([]);
    for (const entry of entries) {
      state.sentences.push(entry);
      state.chunks.push(lines.length);
      lines[lines.length - 1].push(`sentence: ${state.sentences.length} | ${file} | ${entry.text}`);
    }
  }
  saveState(root, work, state);
  const out = lines.map((chunk, at) => agentLine(root, ANALYST, `${work}/clean-${at + 1}-brief.md`, briefOf(root, work, state, at + 1, chunk)));
  return out.length > 0 ? out : nextClean(root, work, state);
}

/** The indexes of the sentences of a file, in the order asked. */
const ofFile = (state: Clean, file: string): number[] => state.sentences.flatMap((entry, index) => (entry.file === file ? [index] : []));

const briefOf = (root: string, work: string, state: Clean, chunk: number, sentences: string[]): string[] => ["mode: clean", `root: ${root}`, `note: ${root}/${work}/clean-${chunk}-note.md`, `checks: ${state.runner ? "on" : "off"}`, ...sentences];

/** The verdicts of the analysts by sentence number, and why each that cannot stand does not. */
function verdictsOf(root: string, work: string, state: Clean): { verdicts: Record<string, Verdict>; faults: Map<number, string> } {
  const repo = repoOf(root, tracked(root));
  const verdicts: Record<string, Verdict> = {};
  const faults = new Map<number, string>();
  for (const chunk of new Set(state.chunks)) {
    const note = `${root}/${work}/clean-${chunk}-note.md`;
    const mine = (digits: string): number | null => (state.chunks[Number(digits) - 1] === chunk ? Number(digits) : null);
    // Of two verdicts on a sentence the one written last holds, its KEEP lines adding up.
    for (const [label, [digits, ...said]] of notedAny(note, ["KEEP", "DROP", "CHECK"])) {
      const n = mine(digits);
      const text = one(said.join("|"));
      if (n === null || (label === "CHECK" && text === "")) continue;
      const held = verdicts[n];
      const adds = label === "KEEP" && held?.kind === "keep";
      if (!adds) faults.delete(n);
      if (label === "DROP") verdicts[n] = { kind: "drop", reason: text };
      else if (label === "CHECK") verdicts[n] = { kind: "check", text };
      else {
        const wrong = sentenceFaults(text, repo);
        if (wrong.length > 0) faults.set(n, `${faults.has(n) ? `${faults.get(n)}; ` : ""}KEEP | ${text}: ${wrong.join("; ")}`);
        verdicts[n] = { kind: "keep", sentences: [...(adds ? held.sentences : []), text] };
      }
    }
  }
  return { verdicts, faults };
}

function afterAnalysts(root: string, work: string, state: Clean): string[] {
  const { verdicts, faults } = verdictsOf(root, work, state);
  if (faults.size > 0 && state.step === "analysts") {
    state.step = "back";
    saveState(root, work, state);
    return [...new Set([...faults.keys()].map((n) => state.chunks[n - 1]))].map((chunk) => {
      const back = `${work}/clean-${chunk}-back.md`;
      write(`${root}/${back}`, [...faults].filter(([n]) => state.chunks[n - 1] === chunk).map(([n, why]) => `${n} | ${why}\n`).join(""));
      const sentences = state.sentences.flatMap((entry, at) => (state.chunks[at] === chunk ? [`sentence: ${at + 1} | ${entry.file} | ${entry.text}`] : []));
      return agentLine(root, ANALYST, `${work}/clean-${chunk}-brief.md`, briefOf(root, work, state, chunk, sentences), [`back: ${root}/${back}`]);
    });
  }
  state.sentences.forEach((_, at) => {
    const n = at + 1;
    const fault = faults.get(n);
    const verdict = verdicts[n];
    if (fault !== undefined) state.verdicts[n] = { kind: "left", reason: `its new text stayed off the form (${fault})` };
    else if (verdict === undefined) state.verdicts[n] = { kind: "left", reason: "no verdict was given" };
    else if (verdict.kind === "check" && !state.runner) state.verdicts[n] = { kind: "left", reason: "a check could take its place once the runner is installed: run /viber:setup" };
    else state.verdicts[n] = verdict;
  });
  state.asked = [...new Set(state.sentences.map((entry) => entry.file))];
  if (state.asked.length === 0 && state.twins.length === 0) return finish(root, work, state);
  state.step = "ask";
  saveState(root, work, state);
  const blocks = state.asked.flatMap((file, at) => {
    const lines = ofFile(state, file).map((index, k) => {
      const entry = state.sentences[index];
      const verdict = state.verdicts[index + 1];
      if (verdict.kind === "drop") return `${k + 1}. drop: ${entry.text} - ${verdict.reason}`;
      if (verdict.kind === "check") return `${k + 1}. check: ${entry.text} - ${verdict.text}`;
      if (verdict.kind === "left") return `${k + 1}. left: ${entry.text} - ${verdict.reason}`;
      return verdict.sentences.length === 1 && verdict.sentences[0] === entry.text ? `${k + 1}. keep: ${entry.text}` : [`${k + 1}. rewrite: ${entry.text}`, ...verdict.sentences.map((sentence) => `  as: ${sentence}`)].join("\n");
    });
    const moved = nodeOf(root, state, file) === null ? [] : [`what is kept moves to ${nodeOf(root, state, file)}: no reader opens this file by itself`];
    return ["", `## ${at + 1} | file`, `file: ${file}`, ...lines, ...moved, "apply = do what is listed", "drop:<i>,<i> = apply, and drop the entries of these numbers too", "own = it is your file: never judged or counted again", "options: apply, drop:<i>, own, later", "recommended: apply"];
  });
  // What stays when every file is applied: the sentences kept, and the entries left as they are.
  const stays = Object.values(state.verdicts).reduce((sum, verdict) => sum + (verdict.kind === "keep" ? verdict.sentences.length : verdict.kind === "drop" ? 0 : 1), 0);
  const head = [`entries kept by what is listed: ${stays} of ${LIMIT}`, ...(stays > LIMIT ? [`That is ${stays - LIMIT} over the limit: until that many more are dropped, no new entry is added.`] : [])];
  const twins = state.twins.length === 0 ? [] : ["", `## ${state.asked.length + 1} | rule files of checks`, `the files ${VIBER_DIR}check-<id>.md repeat what their checks guard, ${state.twins.length} of them: ${state.twins.map((path) => path.slice(VIBER_DIR.length)).join(", ")}`, "yes = delete them all", "options: yes, later", "recommended: yes"];
  return ["ASK", ...head, ...blocks, ...twins];
}

export function nextClean(root: string, work: string, state: Clean): string[] {
  if (state.step === "analysts" || state.step === "back") return afterAnalysts(root, work, state);
  if (state.step === "ask") throw new Usage("the questions are open: run answer");
  if (state.step === "checks" && state.writer === undefined) return order(root, work, state);
  if (state.step === "checks" && state.writer !== undefined) {
    const back = prove(root, work, state.writer);
    if (back === null) {
      const { covers } = answersOf(root, state.writer);
      state.orders.forEach((n, at) => {
        const cover = covers.get(at + 1);
        const { file, text } = state.sentences[n - 1];
        if (cover === undefined) say(state, "Left as it is", `${file}: ${text} - no check took its place`);
        else if (cover.part !== "all") say(state, "Left as it is", `${file}: ${text} - the check ${cover.id} covers only a part of it (${cover.part})`);
        else if (edit(root, state, file, text, [])) say(state, "Removed", `${file}: ${text} - the check ${cover.id} enforces it`);
        else say(state, "Left as it is", `${file}: ${text} - the file changed meanwhile`);
      });
    }
    saveState(root, work, state);
    return back === null ? finish(root, work, state) : [back];
  }
  return finish(root, work, state);
}

/** Puts the sentences in the place of an entry of a file, none removing it, the file itself once nothing to read is left; false when the entry is not there as it was or the file may not be written. */
function edit(root: string, state: Clean, file: string, text: string, sentences: string[]): boolean {
  const now = read(`${root}/${file}`);
  const entry = now === null ? undefined : entriesIn(now).find((each) => one(each.text) === one(text));
  if (now === null || entry === undefined || !writable(root, state, file)) return false;
  const made = withEdits(now, new Map([[entry.from, sentences]]));
  if (made === null) remove(`${root}/${file}`);
  else write(`${root}/${file}`, made);
  state.touched.push(file);
  return true;
}

/** Sends the check-writer the orders of the answers. */
function order(root: string, work: string, state: Clean): string[] {
  const sent = sendWriter(root, work, state.orders.map((n) => `Write a check that enforces this rule of ${state.sentences[n - 1].file}: ${state.sentences[n - 1].text} ${(state.verdicts[n] as Extract<Verdict, { kind: "check" }>).text}`));
  state.writer = sent.writer;
  saveState(root, work, state);
  return [sent.line];
}

export function answerClean(root: string, work: string, state: Clean, args: string[]): string[] {
  // Repeated after a call cut off in the run of the checks: its answers are written.
  if (state.step === "checks" && state.writer === undefined) return order(root, work, state);
  if (state.step !== "ask") throw new Usage("no question is open");
  const count = state.asked.length + (state.twins.length > 0 ? 1 : 0);
  const answers = new Map<number, string>();
  const dropped = new Map<number, number[]>();
  for (const arg of args) {
    const [, digits, value] = /^(\d+)=(.+)$/.exec(arg.trim()) ?? [];
    const n = Number(digits);
    const file = state.asked[n - 1];
    const drop = file === undefined ? null : /^drop:(\d+(?:,\d+)*)$/.exec(value ?? "");
    const numbers = drop === null ? [] : drop[1].split(",").map(Number);
    const options = file === undefined ? ["yes", "later"] : ["apply", "own", "later"];
    const known = file !== undefined && drop !== null && numbers.every((k) => k >= 1 && k <= ofFile(state, file).length);
    if (digits === undefined || n < 1 || n > count || answers.has(n) || !(options.includes(value) || known)) throw new Usage(`bad answer: ${arg}`);
    answers.set(n, drop === null ? value : "apply");
    dropped.set(n, numbers);
  }
  // First every file the user takes as his own: none of them is written by what follows.
  for (const [at, file] of state.asked.entries()) {
    if (answers.get(at + 1) !== "own") continue;
    state.decisions = [...state.decisions.filter(({ subject }) => subject !== file), { subject: file, kind: "own", target: "-", text: "-", date: state.day }];
    state.changed.push(file);
    say(state, "Your own files", file);
  }
  for (const [at, file] of state.asked.entries()) {
    const answer = answers.get(at + 1) ?? "later";
    if (answer === "later") say(state, "Left as it is", `${file}: not settled, asked again by the next clean`);
    if (answer !== "apply") continue;
    const node = nodeOf(root, state, file);
    for (const [k, index] of ofFile(state, file).entries()) {
      const entry = state.sentences[index];
      const verdict: Verdict = dropped.get(at + 1)?.includes(k + 1) ? { kind: "drop", reason: "dropped on your word" } : state.verdicts[index + 1];
      if (verdict.kind === "left") say(state, "Left as it is", `${file}: ${entry.text} - ${verdict.reason}`);
      if (verdict.kind === "check") state.orders.push(index + 1);
      if (verdict.kind === "left" || verdict.kind === "check") continue;
      const kept = verdict.kind === "keep" ? verdict.sentences : [];
      const same = kept.length === 1 && kept[0] === entry.text;
      if (node === null && same) say(state, "Kept", `${file}: ${entry.text}`);
      else if (!edit(root, state, file, entry.text, node === null ? kept : [])) say(state, "Left as it is", `${file}: ${entry.text} - the file changed meanwhile`);
      else {
        // Kept sentences of a topic file go where a reader finds them.
        for (const sentence of node === null ? [] : kept) write(`${root}/${node}`, withEntry(read(`${root}/${node}`), sentence, null));
        if (node !== null && kept.length > 0) state.touched.push(node);
        if (verdict.kind === "drop") say(state, "Removed", `${file}: ${entry.text} - ${verdict.reason}`);
        for (const sentence of kept) say(state, same ? "Kept" : "Rewritten", `${node ?? file}: ${sentence}`);
        // The decision that holds a class by this entry follows it to its new words and place.
        const holder = kept.length === 1 ? state.decisions.find((each) => each.kind === "prose" && each.target === file && one(each.text) === one(entry.text)) : undefined;
        if (holder !== undefined) {
          Object.assign(holder, { target: node ?? file, text: kept[0] });
          state.changed.push(holder.subject);
        }
      }
    }
  }
  if (state.twins.length > 0 && answers.get(count) === "yes") {
    // Asked of the files as they were: one changed since stays.
    const gone = state.twins.filter((path) => writable(root, state, path));
    for (const path of gone) remove(`${root}/${path}`);
    say(state, "Removed", `the rule files of checks, ${VIBER_DIR}check-<id>.md: ${gone.length}`);
    for (const path of state.twins.filter((each) => !gone.includes(each))) say(state, "Left as it is", `${path}: it changed meanwhile`);
  }
  saveDecisions(root, state, state.stamp);
  if (state.orders.length === 0) return finish(root, work, state);
  // Saved before the checks run, which may take long: a call cut off there repeats no answer.
  state.step = "checks";
  saveState(root, work, state);
  return order(root, work, state);
}

function finish(root: string, work: string, state: Clean): string[] {
  if (state.step !== "done") {
    for (const [heading, lines] of writerSections(root, state.writer)) for (const line of lines) say(state, heading, line);
    const own = state.decisions.filter(({ kind }) => kind === "own").map(({ subject }) => subject);
    const files = [...new Set([...tracked(root), ...dirtyPaths(root)])].filter((path) => fs.existsSync(`${root}/${path}`));
    const entries = [...proseOf(root, files, own).values()].flat().length;
    say(state, "Entries", `${entries} of ${LIMIT}${entries > LIMIT ? `: ${entries - LIMIT} over the limit, no new entry is added until that many are gone` : ""}`);
    state.report["Your own files"] = [...new Set(state.report["Your own files"] ?? [])];
    state.step = "done";
  }
  const lines = reportOf("Memory clean report", SECTIONS.map((heading): [string, string[]] => [heading, state.report[heading] ?? []]));
  write(`${root}/${work}/report.md`, `${lines.join("\n")}\n`);
  saveState(root, work, state);
  return ["REPORT", ...lines];
}
