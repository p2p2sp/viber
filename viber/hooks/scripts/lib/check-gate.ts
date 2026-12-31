/*
 * check-gate.ts - the core of the SubagentStop hook: whether a coder that
 * ends its work is held for the checks its files violate, the reason it is
 * handed, and the time limit on finding that out. The contract lives in the
 * header of ../check-gate.ts.
 */

import type { Worker } from "node:worker_threads";
import { hostCheck, matches, newViolations, withOutdated, type FileViolations, type HostCheck, type Outdated } from "../../../scripts/lib/checks.ts";
import { agentRecordFile, isAbsolutePath, normalPath, relativeTo } from "../../../scripts/lib/session-record.ts";
import { fileEntries, globRegex } from "../../../skills/full-planner/scripts/lib/plan-order.ts";
import { stateFileOf } from "../../../skills/simple-implementor/scripts/lib/simple-state.ts";
import { CODER, rootAbove } from "./write-record.ts";

/** The outside world the gate reads, and the one file it writes. */
export interface GateIo {
  /** True for an existing file or directory. */
  exists(path: string): boolean;
  /** The path as the file system spells it, links resolved; null when it cannot be resolved. */
  real(path: string): string | null;
  /** The text of a regular file; null for a missing file, a symlink and anything else. */
  text(path: string): string | null;
  /** The text of a repo-relative file at HEAD; null when HEAD lacks it. */
  headText(root: string, path: string): string | null;
  /** True when the runner of the checks is installed in the repository. */
  hasRunner(root: string): boolean;
  /** The files the runner looks at, repo-relative: those git does not ignore. */
  checkedFiles(root: string): string[];
  /** The ids of the checks of the repository. */
  checkIds(root: string): string[];
  /** What the file of a check exports by default; rejects when the file does not load. */
  importCheck(root: string, id: string): Promise<unknown>;
  /** Writes the file anew, its directories created; throws when it cannot. */
  write(path: string, text: string): void;
}

/** The violations of one check in the files of the agent; `atHead` counts those the file held at HEAD, 0 when `known` covers them. */
interface CheckViolations {
  check: HostCheck;
  files: (FileViolations & { atHead: number })[];
}

/** The one instruction a held coder gets, whichever coder it is: where the `OUTDATED` line goes is a rule of its own prompt. */
const HOLD_INSTRUCTION =
  "Files you wrote violate checks of this project. Leave alone a file you did not change. Fix the code, or, when what you were ordered to build requires the violation, report the check by your rule on outdated checks (`OUTDATED | <check id> | <reason>`). Then finish with your whole return again.";

const text = (value: unknown): string => (typeof value === "string" ? value : "");

/** True when the last `STATUS:` line of the return says DONE. */
function isDone(message: string): boolean {
  const words = [...message.matchAll(/^[\s*`]*STATUS:[\s*`]*(\w+)/gm)].map((found) => found[1]);
  return words.at(-1) === "DONE";
}

/** The harness hands the model at most this many characters of a hook's output, a longer one only as a preview. */
const OUTPUT_CAP = 10_000;

const blockAnswer = (reason: string): string => JSON.stringify({ decision: "block", reason });

/** The entry ends the answer with a line break, which counts too. */
const roomLeft = (reason: string): number => OUTPUT_CAP - 1 - blockAnswer(reason).length;

/** The characters the text takes inside the JSON answer, escapes included. */
const sizeInAnswer = (part: string): number => JSON.stringify(part).length - 2;

/** The violations under their check and file, as many as fit in `room` characters of the answer; `left` counts the others. */
function listed(violated: CheckViolations[], room = Infinity): { list: string; left: number } {
  const parts: string[] = [];
  let left = 0;
  for (const { check, files } of violated) {
    // A heading goes out with the first violation under it that fits, so none stands empty.
    let checkHead = `\n\ncheck ${check.id}\nwhy: ${check.why}`;
    let checkSize = sizeInAnswer(checkHead);
    for (const { path, known, atHead, violations } of files) {
      let fileHead = `\n${path} holds ${violations.length} violation(s), ${known} known${atHead > 0 ? `, ${atHead} there before your change` : ""}:`;
      let fileSize = sizeInAnswer(fileHead);
      for (const { line, message } of violations) {
        const entry = `\n  ${path}:${line} ${message}`;
        const size = checkSize + fileSize + sizeInAnswer(entry);
        // A later, shorter one may still fit.
        if (size > room) {
          left += 1;
          continue;
        }
        parts.push(checkHead, fileHead, entry);
        room -= size;
        checkHead = fileHead = "";
        checkSize = fileSize = 0;
      }
    }
  }
  return { list: parts.join(""), left };
}

/** The answer that holds the coder, always within the cap; `saveList` keeps the full list when not all of it fits and returns where, null when it could not. */
function holdAnswer(violated: CheckViolations[], saveList: (list: string) => string | null): string {
  const all = listed(violated).list;
  const full = `${HOLD_INSTRUCTION}${all}`;
  if (roomLeft(full) >= 0) return blockAnswer(full);
  const file = saveList(`${all.trimStart()}\n`);
  const where = file === null ? "The full list could not be saved." : `Read the full list in ${file}`;
  const opening = (left: number): string => `${HOLD_INSTRUCTION}\n\n${left} violation(s) did not fit in this message. ${where}`;
  const total = violated.flatMap(({ files }) => files).reduce((sum, { violations }) => sum + violations.length, 0);
  // The room is that beside the longest opening: the number left out is never above the total.
  const { list, left } = listed(violated, roomLeft(opening(total)));
  return blockAnswer(`${opening(left)}${list}`);
}

/** The object the JSON text holds; null for no text, broken JSON and any other value. */
function parsed(json: string | null): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(json ?? "");
    return value !== null && typeof value === "object" ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** The prompt that started the agent: the first user message of its transcript; empty when it cannot be read. */
function promptOf(transcript: string | null): string {
  for (const line of (transcript ?? "").split(/\r?\n/)) {
    const entry = parsed(line);
    if (entry?.type !== "user") continue;
    const content = (entry.message as Record<string, unknown> | undefined)?.content;
    return Array.isArray(content) ? content.map((part) => text(part?.text)).join("\n") : text(content);
  }
  return "";
}

/** The value of the `<label>:` line of a text; empty with none. */
const lineOf = (source: string, label: string): string => new RegExp(`^${label}:[ \\t]*(.*\\S)`, "m").exec(source)?.[1] ?? "";

/**
 * Whether a repo-relative path is the ending coder's, whatever tool wrote it: `recorded` by the hook, named by the
 * `FILES:` line of its return or held by the `Files` of its task. Never one of its `shared:` line: another task adds
 * to it at the same time, and a violation there may be that one's. `Files` alone do not make it the coder's when it
 * differed from HEAD before the build: the user's change then.
 */
function ownFiles(input: Record<string, unknown>, prompt: string, roots: string[], recorded: Set<string>, io: GateIo): (path: string) => boolean {
  const listed = (value: string): string[] =>
    value.split(",").map((raw) => {
      const path = raw.trim().replace(/^[`'"]+|[`'"]+$/g, "").replaceAll("\\", "/").replace(/^\.\//, "");
      return roots.reduce<string | null>((found, root) => found ?? relativeTo(root, path), null) ?? path;
    });
  const returned = [...text(input.last_assistant_message).matchAll(/^[\s*`]*FILES:[\s*`]*(.*)$/gm)].at(-1)?.[1] ?? "";
  const file = lineOf(prompt, "task");
  // The task's own block: below it stand the `Files` of others.
  const block = (isAbsolutePath(file) ? (io.text(file) ?? "") : "").split(/^## /m, 1)[0];
  const { entries } = fileEntries(lineOf(block, "Files"));
  const globs = entries.filter((entry) => entry.kind === "glob").map((entry) => globRegex(entry.path));
  const planned = new Set(entries.map((entry) => entry.path));
  const named = new Set([...recorded, ...listed(returned)]);
  // <work>/tasks/T<n>.md: the state of the run lies one directory up.
  const kept = parsed(file === "" ? null : io.text(normalPath(file).replace(/\/[^/]+\/[^/]+$/, "/state.json")))?.before;
  const before = new Set(Array.isArray(kept) ? kept.map(text) : []);
  const shared = new Set(listed(lineOf(prompt, "shared")));
  return (path) => !shared.has(path) && (named.has(path) || (!before.has(path) && (planned.has(path) || globs.some((glob) => glob.test(path)))));
}

/** The ids of the checks this build has a report of. The prompt of the ending coder names the build: only its own files are read. */
function reportedChecks(input: Record<string, unknown>, prompt: string, root: string, io: GateIo): Set<string> {
  const value = lineOf(prompt, text(input.agent_type).endsWith("task-coder") ? "notes" : "report");
  if (isAbsolutePath(value)) {
    // Full: <work>/notes/<name>.md, the state one directory up. Simple: <dir>/report/<id>.md, the state where <dir> says.
    const file = normalPath(value);
    const state = parsed(io.text(stateFileOf(root, file.replace(/\/[^/]+\/[^/]+$/, ""), (path) => io.text(path))))?.outdated;
    const kept = Array.isArray(state) ? (state as Outdated[]).map((each) => text(each?.check)) : [];
    return new Set([...kept, ...withOutdated([], io.text(file) ?? "").map((each) => each.check)]);
  }
  // Direct: no file holds the reports. The ids of the prompt are read as report lines, so each spelling of an id counts the same.
  const named = [...prompt.matchAll(/^outdated:(.*)$/gm)].flatMap((found) => found[1].split(",")).map((id) => `OUTDATED | ${id.trim()} | named in the prompt`);
  return new Set(withOutdated([], [...named, text(input.last_assistant_message)].join("\n")).map((each) => each.check));
}

/** How long the file of one check may take to load: well under the limit of the hook, so one that never loads leaves time for the others. */
const LOAD_LIMIT_MS = 5_000;

/** The value of the promise; rejects after `limitMs`. The timer keeps the thread alive: one with nothing but pending promises ends. */
function within<T>(promise: Promise<T>, limitMs: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`no answer in ${limitMs} ms`)), limitMs);
    promise.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

/** The checks of the repository but the `reported` ones and those that do not load in time or break their contract. */
async function soundChecks(root: string, reported: Set<string>, io: GateIo, loadLimitMs: number): Promise<HostCheck[]> {
  const ids = io.checkIds(root).filter((id) => !reported.has(id));
  const loaded = await Promise.all(ids.map(async (id) => within(io.importCheck(root, id), loadLimitMs).then((exported) => hostCheck(id, exported)).catch(() => null)));
  return loaded.filter((check) => check !== null);
}

/** The violations of the checks in the files that are the agent's by `isOwn`, the `reported` checks and the faulty ones skipped. */
async function violatedChecks(root: string, isOwn: (path: string) => boolean, reported: Set<string>, io: GateIo, loadLimitMs: number): Promise<CheckViolations[]> {
  const paths = io.checkedFiles(root).filter(isOwn);
  if (paths.length === 0) return [];
  const texts = new Map<string, string | null>();
  // Each read of HEAD is a git process.
  const heads = new Map<string, string | null>();
  const violated: CheckViolations[] = [];
  for (const check of await soundChecks(root, reported, io, loadLimitMs)) {
    const files: CheckViolations["files"] = [];
    try {
      for (const path of paths.filter((each) => matches(check, each))) {
        if (!texts.has(path)) texts.set(path, io.text(`${root}/${path}`));
        const content = texts.get(path) ?? null;
        const found = content === null ? null : newViolations(check, { path, text: content });
        if (found === null) continue;
        // What stood before the change is not the coder's to repair: it is held only for a number that grew.
        if (!heads.has(path)) heads.set(path, io.headText(root, path));
        const old = heads.get(path) ?? null;
        const atHead = old === null ? 0 : (newViolations(check, { path, text: old })?.violations.length ?? 0);
        if (found.violations.length > atHead) files.push({ ...found, atHead });
      }
    } catch {
      // A faulty check, what it found in other files included: the final test run reports it.
      continue;
    }
    if (files.length > 0) violated.push({ check, files });
  }
  return violated;
}

/** Where the full list of a hold is kept, one per agent; the ids are those of a record, so they are safe file names. */
const listFile = (root: string, session: string, agent: string): string => `${normalPath(root)}/.temp/viber/check-violations/${session}/${agent}.txt`;

/** The answer to the raw payload: the block decision that holds the coder, null when the agent may finish, on any error too. */
export async function gateAnswer(raw: string, projectDir: string, io: GateIo, loadLimitMs = LOAD_LIMIT_MS): Promise<string | null> {
  try {
    const input = JSON.parse(raw) as Record<string, unknown>;
    if (!CODER.test(text(input.agent_type)) || input.stop_hook_active === true || !isDone(text(input.last_assistant_message))) return null;
    const cwd = text(input.cwd) || projectDir;
    if (!isAbsolutePath(cwd)) return null;
    const root = rootAbove(normalPath(cwd), io);
    if (root === null || !io.hasRunner(root)) return null;
    const record = agentRecordFile(root, text(input.session_id), text(input.agent_id));
    if (record === null) return null;
    // The record holds real paths, while the cwd may lead through a link.
    const top = io.real(root) ?? root;
    const recorded = new Set((io.text(record) ?? "").split(/\r?\n/).flatMap((line) => relativeTo(top, line) ?? []));
    const transcript = text(input.agent_transcript_path);
    const prompt = promptOf(transcript === "" ? null : io.text(transcript));
    const violated = await violatedChecks(root, ownFiles(input, prompt, [root, top], recorded, io), reportedChecks(input, prompt, root, io), io, loadLimitMs);
    if (violated.length === 0) return null;
    return holdAnswer(violated, (list) => {
      const file = listFile(root, text(input.session_id), text(input.agent_id));
      try {
        io.write(file, list);
        return file;
      } catch {
        // The coder is held all the same.
        return null;
      }
    });
  } catch {
    return null;
  }
}

/**
 * The answer the worker posts, null when it has none after `limitMs` or dies
 * without one. The checks run in the worker: one that never returns blocks the
 * thread it runs on, so the clock is on this one.
 */
export function answerWithin(worker: Worker, limitMs: number): Promise<string | null> {
  return new Promise((resolve) => {
    const settle = (answer: string | null): void => {
      clearTimeout(timer);
      resolve(answer);
      // Ends an endless check, and one that left a timer or a handle open.
      void worker.terminate();
    };
    const timer = setTimeout(() => settle(null), limitMs);
    worker.once("message", settle);
    worker.once("error", () => settle(null));
    worker.once("exit", () => settle(null));
  });
}
