/*
 * check-judgement.ts - what the return of the check-writer leads to, one rule
 * for the Full flow (build-close.ts) and the Simple flow (simple-checks.ts):
 * which of its files and rulings stand, and when its run counts as proven. Each
 * flow sends the writer, keeps the state and commits on its own.
 *
 * Whatever the writer's word but `STOPPED`, the script runs the checks itself:
 * proven, the rulings stand and its files are accepted; red, it is to be sent
 * back once; red again, its files go back to the copy made before its work, and
 * only a ruling that changed nothing (`kept`) stands. A build adds no check: a
 * new one, or a change no report is about, goes back. With no report no file of
 * it stands and nothing is to prove.
 */

import type { Fs, Runner } from "../../skills/full-implementor/scripts/lib/ports.ts";
import { checkFile, CHECKS_DIR, failingChecks, failingWithout, isProven, rulingsIn, RUNNER, undoneNote, type Outdated } from "./checks.ts";

/** What a flow remembers of the check-writer between two returns, as far as the judgement reads and writes it. */
interface Step {
  red: boolean;
  files: string[];
  accepted?: string[];
  undone?: string[];
}

export interface CheckReturn {
  root: string;
  fs: Pick<Fs, "readText" | "writeText" | "exists">;
  runner: Runner;
  /** The copy of the checks made before the writer. */
  copy: string;
  /** Where the log of a red run is written. */
  log: string;
  /** Written: `files`, `red`, `undone`, `accepted`. */
  step: Step;
  word: string;
  /** The files its return named that this step may write, repo-relative. */
  named: string[];
  /** The files the session record holds since the step was entered. */
  recorded: string[];
  /** The reports it had to rule on; each it settled gets its `ruling`. */
  reports: Outdated[];
  /** The text of its note, empty with none. */
  note: string;
  /** The user's own files, which differed from HEAD before the run. */
  before: string[];
}

/** `red`: the writer is to be sent once more, with the log. `files`: every file that stands, those of the user included; `step.accepted` holds the ones to commit. */
export interface Judgement {
  kind: "stopped" | "red" | "done";
  notes: string[];
  files: string[];
}

/** True for a path the check-writer may write: one of the checks directory. */
export const isCheckPath = (path: string): boolean => path.startsWith(`${CHECKS_DIR}/`);

/** Judges one return of the check-writer by the rules of the header. */
export function judgeChecks(back: CheckReturn): Judgement {
  const { root, fs, runner, copy, step, word, reports, note, before } = back;
  const notes: string[] = [];
  const say = (line: string): void => void notes.push(`- checks | ${line}`);
  step.files = [...new Set([...step.files, ...back.named])];

  // Its files: recorded since the step was entered, named by a return, or a check it rules on, which it may remove through Bash. A parallel edit of the user is none.
  const claimed = new Set([...back.recorded, ...step.files, ...reports.map(({ check }) => checkFile(check))]);
  const mine = (): string[] => runner.changed(root, copy).filter((path) => claimed.has(path));
  const putBack = (paths: string[]): string[] => paths.flatMap((path) => runner.restore(root, copy, path));

  if (word === "STOPPED") {
    putBack(mine());
    return { kind: "stopped", notes, files: [] };
  }
  if (word !== "DONE") say(`the writer returned ${word}`);

  // A ruling the tree contradicts is none.
  const rulings = new Map([...rulingsIn(note)].filter(([id, { kind }]) => fs.exists(`${root}/${checkFile(id)}`) === (kind !== "removed")));
  const kindOf = (id: string): string | undefined => rulings.get(id)?.kind;
  // What it added, or changed without ruling so, a check it says it kept included, goes back before the run; so does the runner, which proves nothing once changed.
  const settled = reports.map(({ check }) => check).filter((id) => kindOf(id) === "corrected" || kindOf(id) === "removed").map(checkFile);
  const idle = reports.length === 0;
  putBack([RUNNER, ...mine().filter((path) => idle || !settled.includes(path))]);

  const run = runner.run(root);
  const failing = failingChecks(run.output);
  // A check kept although violated is no red result, nor is one no report is about that is red without its work too: red before it, or by a writer beside it.
  const ruledOn = reports.map(({ check }) => check);
  const excused = ruledOn.filter((id) => kindOf(id) === "kept");
  if (!idle && failing.some((id) => !ruledOn.includes(id))) excused.push(...failingWithout(runner, root, copy, mine()).filter((id) => !ruledOn.includes(id)));
  const proven = idle || isProven(run, excused);
  if (!proven && !step.red) {
    step.red = true;
    fs.writeText(back.log, run.output);
    say("red after the check-writer, dispatched once more");
    return { kind: "red", notes, files: [] };
  }
  if (!proven) {
    step.undone = putBack(mine());
    notes.push(undoneNote(step.undone, failing.filter((id) => !excused.includes(id))));
  }
  for (const report of reports) {
    const ruling = rulings.get(report.check);
    if (ruling === undefined || (!proven && ruling.kind !== "kept")) continue;
    report.ruling = ruling.kind === "kept" && failing.includes(report.check) ? { ...ruling, violated: true } : ruling;
  }
  const files = proven ? mine() : [];
  if (files.length > 0) {
    const user = files.filter((path) => before.includes(path));
    if (user.length > 0) say(`not committed, the user's file before the run | ${user.join(", ")}`);
    step.accepted = files.filter((path) => !user.includes(path));
  }
  return { kind: "done", notes, files };
}
