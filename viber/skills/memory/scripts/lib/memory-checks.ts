/*
 * memory-checks.ts - the check-writer of a memory run: its brief, and whether
 * the checks hold after each of its returns. The checks are copied before it
 * works and put back to that copy when they are red after its second pass,
 * the user's uncommitted checks with them.
 *
 * The brief, one `<label>: <value>` a line:
 *   root: <the repository root>
 *   runner: <the runner>
 *   candidate: <n> | <what to do>     per order of the run; none with a request
 *   note: <the note file the agent writes>
 * A candidate is answered in the note by its number (prompts/check-writer/candidates.md).
 */

import fs from "node:fs";
import { changedChecks, checkFile, checkIdOf, failingChecks, isProven, restoreChecks, runChecks, RUNNER, saveChecks } from "../../../../scripts/lib/checks.ts";
import { agentLine, labelled, read, write } from "./memory-tree.ts";

const AGENT = "viber:check-writer";

/** The check-writer of a run, in its state. Every path is repo-relative. */
export interface Writer {
  brief: string;
  note: string;
  /** The copy of .claude/checks/ taken before it worked. */
  before: string;
  /** What it is to do, one order each, numbered from 1; none for the writer of the mode `check`, which is handed a `request:`. */
  candidates: string[];
  /** The checks red before it worked. */
  failing: string[];
  /** True once it was sent back after a red run. */
  sent: boolean;
  /** The runner's output of the last run. */
  log?: string;
  /** Absent while it is awaited. `restored`: red after the second pass too, everything put back. */
  result?: "green" | "restored";
  restored: string[];
  /** The checks that failed the run that had everything put back. */
  failed?: string[];
}

/** Copies the checks, notes those red now, writes the brief with the candidates and returns the writer with its dispatch line. */
export function sendWriter(root: string, work: string, candidates: string[]): { writer: Writer; line: string } {
  const writer: Writer = { brief: `${work}/check-brief.md`, note: `${work}/check-note.md`, before: `${work}/checks-before`, candidates, failing: [], sent: false, restored: [] };
  saveChecks(root, `${root}/${writer.before}`);
  writer.failing = failingChecks(runChecks(root).output);
  return { writer, line: dispatch(root, writer) };
}

function dispatch(root: string, writer: Writer, red?: string): string {
  const candidates = writer.candidates.map((text, index) => `candidate: ${index + 1} | ${text.replace(/\s+/g, " ").trim()}`);
  const lines = [`root: ${root}`, `runner: ${root}/${RUNNER}`, ...candidates, `note: ${root}/${writer.note}`];
  return agentLine(root, AGENT, writer.brief, lines, red === undefined ? [] : [`red: ${red}`], candidates.length === 0 ? ["request"] : []);
}

/** The texts of the note under a label, without the backticks and double quotes an agent puts around an id. */
const notes = (root: string, writer: Writer, label: string): string[] => labelled(`${root}/${writer.note}`, label).map((text) => text.replaceAll(/[`"]/g, ""));

/** The checks the writer answers for: those whose file it changed and those its note names, by themselves or as covering a candidate. */
function settled(root: string, writer: Writer): string[] {
  const changed = changedChecks(root, `${root}/${writer.before}`).flatMap((path) => checkIdOf(path) ?? []);
  // The note tells a check corrected in a data file alone.
  const said = ["added", "corrected", "removed"].flatMap((label) => notes(root, writer, label)).flatMap((text) => /^[\w.-]+/.exec(text)?.[0] ?? []);
  const covering = notes(root, writer, "covers").flatMap((text) => /^\d+\s*\|\s*([\w.-]+)/.exec(text)?.[1] ?? []);
  return [...new Set([...changed, ...said, ...covering])];
}

/**
 * Judges a return of the writer: the runner goes back to its copy and runs on the whole repository. Red is a run that
 * fails on a check other than those red before it and not its own. Green: its changes stay. First red: the line that
 * sends it back once. Second red: every file of .claude/checks/ goes back to the copy. Returns that line, or null once
 * it is settled.
 */
export function prove(root: string, work: string, writer: Writer): string | null {
  if (writer.result !== undefined) return null;
  // A runner the writer changed proves nothing.
  restoreChecks(root, `${root}/${writer.before}`, RUNNER);
  const run = runChecks(root);
  writer.log = `${work}/checks-${writer.sent ? 2 : 1}.log`;
  write(`${root}/${writer.log}`, run.output);
  const own = settled(root, writer);
  const excused = writer.failing.filter((id) => !own.includes(id));
  if (isProven(run, excused)) writer.result = "green";
  else if (writer.sent) {
    writer.restored = restoreChecks(root, `${root}/${writer.before}`);
    writer.result = "restored";
    writer.failed = failingChecks(run.output).filter((id) => !excused.includes(id));
  } else {
    writer.sent = true;
    return dispatch(root, writer, `${root}/${writer.log}`);
  }
  return null;
}

/** The answers of the note by candidate number: the check that covers it and how far (`all` or a part), why it was refused, the linter rule to enable instead. */
export function answersOf(root: string, writer: Writer): { covers: Map<number, { id: string; part: string }>; refused: Map<number, string>; linter: Map<number, string> } {
  const numbered = (label: string): Map<number, string> =>
    new Map(
      notes(root, writer, label).flatMap((text): [number, string][] => {
        const [, digits, rest] = /^(\d+)\s*(?:[-|]\s*(.*))?$/.exec(text) ?? [];
        return digits === undefined || writer.candidates[Number(digits) - 1] === undefined ? [] : [[Number(digits), (rest ?? "").trim()]];
      }),
    );
  const covers = new Map<number, { id: string; part: string }>();
  const green = writer.result === "green";
  for (const [n, text] of green ? numbered("covers") : []) {
    const [, id, part] = /^([\w.-]+)\s*(?:\|\s*(.*))?$/.exec(text) ?? [];
    if (id !== undefined && fs.existsSync(`${root}/${checkFile(id)}`)) covers.set(n, { id, part: (part ?? "all").trim() || "all" });
  }
  const others = { refused: green ? numbered("refused") : new Map<number, string>(), linter: green ? numbered("linter") : new Map<number, string>() };
  for (const n of [...others.refused.keys(), ...others.linter.keys()]) covers.delete(n);
  return { covers, ...others };
}

/** The sections of a report on the writer's work. */
export function writerSections(root: string, writer: Writer | undefined): [string, string[]][] {
  if (writer === undefined) return [];
  // A candidate is answered by its number: the report gives its order instead.
  const named = (text: string): string => text.replace(/^(\d+)(?=\s*[-|])/, (digits) => writer.candidates[Number(digits) - 1] ?? digits);
  const lines = (...labels: string[]): string[] => labels.flatMap((label) => notes(root, writer, label).map((text) => `${label}: ${named(text)}`));
  const undone = writer.result === "restored";
  return [
    ["Checks", undone ? [] : lines("added", "corrected", "removed")],
    ["Restored checks", undone ? [`the runner was red after the correction too, so no change was kept: ${writer.log}`, ...(writer.failed ?? []).map((id) => `failed: ${id}`), ...writer.restored.map((path) => `put back: ${path}`)] : []],
    ["Refused checks", undone ? [] : lines("refused")],
    ["Linter rules to enable", undone ? [] : lines("linter")],
    ["Missing notes", read(`${root}/${writer.note}`) === null ? [writer.note] : []],
  ];
}
