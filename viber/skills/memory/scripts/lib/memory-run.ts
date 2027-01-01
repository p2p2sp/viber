/*
 * memory-run.ts - the calls of memory.ts, whose header is their contract: the
 * mode of a run is chosen on `start`, every later call goes on from the state
 * of that run. The modes `init` and `check` live here, the review and `clean`
 * in files of their own.
 */

import fs from "node:fs";
import { hasRunner, RUNNER } from "../../../../scripts/lib/checks.ts";
import { git, Usage, workDir } from "../../../../scripts/lib/tree-call.ts";
import { prove, sendWriter, writerSections, type Writer } from "./memory-checks.ts";
import { answerClean, nextClean, startClean, type Clean } from "./memory-clean.ts";
import { answerReview, nextReview, startReview, type Review } from "./memory-review.ts";
import { agentLine, loadState, read, remove, reportOf, saveState, write } from "./memory-tree.ts";

const ANALYST = "viber:memory-analyst";
const USAGE = 'usage: memory.sh start <id> [init | clean | check] | next <id> | answer <id> "<n>=<answer>"...';

interface Init {
  mode: "init";
  /** True when the project had its memory at the start: it is never changed. */
  existing: boolean;
  /** That memory, repo-relative. Absent: the root CLAUDE.md, or none. */
  file?: string;
}

interface Check {
  mode: "check";
  writer: Writer;
}

type State = Review | Clean | Init | Check;

/** The file the harness reads as the memory of the whole project; undefined with none. */
const projectMemory = (root: string): string | undefined => ["CLAUDE.md", ".claude/CLAUDE.md"].find((path) => fs.existsSync(`${root}/${path}`));

function startInit(root: string, work: string): string[] {
  const file = projectMemory(root);
  const existing = file !== undefined;
  saveState(root, work, { mode: "init", existing, file } satisfies Init);
  const lines = ["mode: init", `root: ${root}`, existing ? `existing: ${root}/${file}` : `out: ${root}/${work}/root.md`, `note: ${root}/${work}/init-note.md`];
  return [agentLine(root, ANALYST, `${work}/init-brief.md`, lines)];
}

/** Writes the report of a run to its work directory and returns what is printed; `lines` null prints the one written before, null with none. */
function reported(root: string, work: string, lines: string[] | null): string[] | null {
  const file = `${root}/${work}/report.md`;
  if (lines !== null) write(file, `${lines.join("\n")}\n`);
  const text = lines === null ? read(file) : lines.join("\n");
  return text === null ? null : ["REPORT", ...text.replace(/\n$/, "").split("\n")];
}

function initReport(root: string, work: string, state: Init): string[] {
  const head = ["# Memory init report", ""];
  if (state.existing) {
    const file = state.file ?? "CLAUDE.md";
    // Printed as they are, a `|` of theirs too: the user pastes them.
    const lines = (read(`${root}/${work}/init-note.md`) ?? "").split(/\r?\n/).flatMap((line) => /^\s*(?:[-*]\s+)?LINE\s*\|\s?(.*\S)\s*$/.exec(line)?.[1] ?? []);
    if (lines.length === 0) return [...head, `${file} is there and lacks none of the commands: nothing to paste.`];
    return [...head, `${file} is there and was not changed. Lines to paste into it yourself:`, "", ...lines];
  }
  const draft = read(`${root}/${work}/root.md`)?.trim() ?? "";
  const free = projectMemory(root) === undefined;
  if (draft !== "" && free) write(`${root}/CLAUDE.md`, `${draft}\n`);
  return [...head, draft === "" ? "CLAUDE.md was not written: the agent left no text." : free ? `CLAUDE.md is written, ${Buffer.byteLength(draft) + 1} bytes: read it before you commit it.` : "CLAUDE.md was not written: one appeared meanwhile."];
}

const nextInit = (root: string, work: string, state: Init): string[] => reported(root, work, null) ?? reported(root, work, initReport(root, work, state)) ?? [];

function startCheck(root: string, work: string): string[] {
  if (!hasRunner(root)) return [`REFUSED: the runner of the checks, ${RUNNER}, is not installed: run /viber:setup, then ask again`];
  const { writer, line } = sendWriter(root, work, []);
  saveState(root, work, { mode: "check", writer } satisfies Check);
  return [line];
}

function nextCheck(root: string, work: string, state: Check): string[] {
  const done = reported(root, work, null);
  if (done !== null) return done;
  const back = prove(root, work, state.writer);
  saveState(root, work, state);
  return back === null ? (reported(root, work, reportOf("Memory check report", writerSections(root, state.writer))) ?? []) : [back];
}

/** Runs one call, prints its lines and returns the exit code. */
export function run(args: string[], cwd: string, now = new Date()): number {
  try {
    const top = git(cwd, ["rev-parse", "--show-toplevel"]);
    if (top.exit !== 0) throw new Usage("not inside a git repository");
    const root = top.out.trim().replaceAll("\\", "/");
    const [command, id, ...rest] = args;
    if (command !== "start" && command !== "next" && command !== "answer") throw new Usage(USAGE);
    const work = workDir(id, "memory");
    let out: string[];
    if (command === "start") {
      const [mode = "review", ...more] = rest;
      if (more.length > 0 || !["review", "init", "clean", "check"].includes(mode)) throw new Usage(USAGE);
      remove(`${root}/${work}`);
      out = mode === "init" ? startInit(root, work) : mode === "check" ? startCheck(root, work) : mode === "clean" ? startClean(root, work, now) : startReview(root, work, now);
    } else {
      const state = loadState<State>(root, work);
      if (command === "answer") {
        if (state.mode !== "review" && state.mode !== "clean") throw new Usage("no question is open");
        out = state.mode === "review" ? answerReview(root, work, state, rest) : answerClean(root, work, state, rest);
      } else if (rest.length > 0) throw new Usage(USAGE);
      else out = state.mode === "init" ? nextInit(root, work, state) : state.mode === "check" ? nextCheck(root, work, state) : state.mode === "clean" ? nextClean(root, work, state) : nextReview(root, work, state, now);
    }
    process.stdout.write(`${out.join("\n")}\n`);
    return out[0]?.startsWith("REFUSED:") ? 3 : 0;
  } catch (error) {
    process.stderr.write(`error: memory.sh: ${error instanceof Error ? error.message : String(error)}\n`);
    return 2;
  }
}
