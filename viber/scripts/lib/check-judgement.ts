/*
 * check-judgement.ts - what the return of the check-writer leads to, one rule
 * for the Full flow (build-close.ts) and the Simple flow (simple-checks.ts):
 * which of its files, rulings and new checks stand, and when its run counts as
 * proven. Each flow sends the writer, keeps the state and commits on its own.
 *
 * A check and its rule file are one: claimed, put back, undone and accepted
 * together. Whatever the writer's word but `STOPPED`, the script runs the checks
 * itself and verifies the pair of each check the writer settled, a mismatch
 * being red as a failing check is: proven, the rulings stand and its files are
 * accepted; red, it is to be sent back once; red again, its files go back to the
 * copy made before its work, and only a ruling that changed nothing (`kept`)
 * stands. A new check stands only for a class the register holds from another
 * build, at most MAX_NEW_CHECKS of them. With neither a report nor such a check
 * no file of it stands and nothing is to prove. The register, the script's
 * alone, is written last, red or not: a line of a class found needs no proof,
 * one leaves it only with the proven check.
 */

import type { Fs, Runner } from "../../skills/full-implementor/scripts/lib/ports.ts";
import { checkFile, checkIdOf, checkRule, CHECKS_DIR, failingChecks, failingWithout, isProven, keptCheckFile, rulingsIn, RUNNER, undoneNote, type Outdated } from "./checks.ts";
import { classesIn, MAX_NEW_CHECKS, namesBuild, recurrencesIn, REGISTER, withClasses, withoutClasses } from "./findings-register.ts";
import { isCheckRule } from "./rule-globs.ts";

/** What a flow remembers of the check-writer between two returns, as far as the judgement reads and writes it. */
interface Step {
  red: boolean;
  files: string[];
  reverted?: string[];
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
  /** Written: `files`, `reverted`, `red`, `undone`, `accepted`. */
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
  /** True when it was handed findings of the reviews. */
  findings: boolean;
  /** The user's own files, which differed from HEAD before the run. */
  before: string[];
  /** The run as the register names it, and the date of its lines. */
  build: string;
  date: string;
}

/** `red`: the writer is to be sent once more, with the log. `files`: every file that stands, those of the user included; `step.accepted` holds the ones to commit. */
export interface Judgement {
  kind: "stopped" | "red" | "done";
  notes: string[];
  files: string[];
}

/** True for a path the check-writer may write: one of the checks directory or the rule file of a check. */
export const isCheckPath = (path: string): boolean => path.startsWith(`${CHECKS_DIR}/`) || isCheckRule(path);

/** Both files of a check: its own and its rule file. */
const filesOfCheck = (id: string): string[] => [checkFile(id), checkRule(id)];

/** Both files of the check a path belongs to; the path alone when it belongs to none. */
const pairOf = (path: string): string[] => {
  const id = checkIdOf(path);
  return id === null ? [path] : filesOfCheck(id);
};

/**
 * Takes the lines of `caught`, the classes a check now catches, out of the register and writes one for each other class
 * the check-writer's note names; its path when a line left or it holds one of this build, one a killed call wrote included.
 */
function register(back: CheckReturn, caught: string[]): string[] {
  const path = `${back.root}/${REGISTER}`;
  const old = back.fs.readText(path);
  const classes = (back.findings ? classesIn(back.note, back.root) : []).filter(({ name }) => !caught.includes(name));
  if (classes.length === 0 && caught.length === 0) return [];
  const rest = old === null ? null : withoutClasses(old, caught);
  const text = withClasses(rest, classes, back.date, back.build);
  if (text !== (old ?? "")) back.fs.writeText(path, text);
  return rest !== old || namesBuild(text, back.build) ? [REGISTER] : [];
}

/** Judges one return of the check-writer by the rules of the header. */
export function judgeChecks(back: CheckReturn): Judgement {
  const { root, fs, runner, copy, step, word, reports, note, before } = back;
  const notes: string[] = [];
  const say = (line: string): void => void notes.push(`- checks | ${line}`);
  const uncaught = (name: string, reason: string): void => say(`no check for a recurring problem | ${name} | ${reason}`);
  step.files = [...new Set([...step.files, ...back.named])];

  // Its files: recorded since the step was entered, named by a return, or a check it rules on, which it may remove through Bash; with either file of a pair the other. A parallel edit of the user is none.
  const claimed = new Set([...back.recorded, ...step.files, ...reports.map(({ check }) => checkFile(check))].flatMap(pairOf));
  const mine = (): string[] => runner.changed(root, copy).filter((path) => claimed.has(path));
  const putBack = (paths: string[]): string[] => paths.flatMap((path) => runner.restore(root, copy, path));

  if (word === "STOPPED") {
    putBack(mine());
    return { kind: "stopped", notes, files: [] };
  }
  if (word !== "DONE") say(`the writer returned ${word}`);

  // The register goes back first: what recurs is read from the script's own lines, never from one the writer wrote.
  putBack(mine().filter((path) => path === REGISTER));
  const recurring = back.findings ? recurrencesIn(note, fs.readText(`${root}/${REGISTER}`) ?? "", back.build) : [];
  const standing = recurring.flatMap((each) => ("check" in each && fs.exists(`${root}/${checkFile(each.check)}`) ? [each] : []));
  // The copy tells a new check, not the word of the note: one an interrupted try of the writer left is new too.
  const created = [...new Set(standing.map(({ check }) => check).filter((id) => !fs.exists(keptCheckFile(copy, id))))];
  for (const path of created.flatMap(filesOfCheck)) claimed.add(path);
  const added = created.slice(0, MAX_NEW_CHECKS);
  const over = created.slice(MAX_NEW_CHECKS);
  // Noted now: after a red run the second return finds the file gone.
  for (const { name, check } of standing.filter((each) => over.includes(each.check))) uncaught(name, `${check} taken back, a build adds at most ${MAX_NEW_CHECKS}`);

  // A ruling the tree contradicts is none.
  const rulings = new Map([...rulingsIn(note)].filter(([id, { kind }]) => fs.exists(`${root}/${checkFile(id)}`) === (kind !== "removed")));
  const kindOf = (id: string): string | undefined => rulings.get(id)?.kind;
  // A check, or its rule file, it changed without ruling so, one it says it kept included, or added for no class that recurs goes back before the run; so does the runner, which proves nothing once changed.
  const settledIds = [...reports.map(({ check }) => check).filter((id) => kindOf(id) === "corrected" || kindOf(id) === "removed"), ...added];
  const settled = settledIds.flatMap(filesOfCheck);
  const idle = reports.length === 0 && added.length === 0;
  const unasked = mine().filter((path) => path !== RUNNER && (idle || ((path.endsWith(".mts") || isCheckRule(path)) && !settled.includes(path))));
  // The note was written for the changed text: what is back proves nothing about a class, after a red run neither.
  step.reverted = [...new Set([...(step.reverted ?? []), ...unasked.filter((path) => path.endsWith(".mts") && fs.exists(`${copy}/${path.slice(CHECKS_DIR.length + 1)}`))])];
  putBack([RUNNER, ...unasked]);

  const run = runner.run(root);
  // Only the pairs it settled: a mismatch on any other check stood before it, or went back above.
  const wrong = runner.mismatches(root, settledIds);
  const output = `${run.output}${wrong.map((line) => `${line}\n`).join("")}`;
  const failing = failingChecks(output);
  // A check kept although violated is no red result, nor is one no report is about that is red without its work too: red before it, or by a writer beside it.
  const ruledOn = reports.map(({ check }) => check);
  const excused = ruledOn.filter((id) => kindOf(id) === "kept");
  if (!idle && failing.some((id) => !ruledOn.includes(id))) excused.push(...failingWithout(runner, root, copy, mine()).filter((id) => !ruledOn.includes(id)));
  const proven = idle || (wrong.length === 0 && isProven(run, excused));
  if (!proven && !step.red) {
    step.red = true;
    fs.writeText(back.log, output);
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
  // A check that stands takes its class off the register: a new one kept, or one that was there, not put back, and catches it.
  const reverted = step.reverted.filter((path) => !settled.includes(path));
  const takenBack = standing.filter(({ check }) => reverted.includes(checkFile(check)));
  for (const { name, check } of takenBack) uncaught(name, `the change to ${check} taken back, a check that was there changes only when reported as outdated`);
  const caught = proven ? standing.filter((each) => !over.includes(each.check) && !takenBack.includes(each)) : [];
  for (const { name, check, known } of caught) {
    say(added.includes(check) ? `written for a recurring problem | ${check} | ${name} | old violations: ${known ?? "not stated"}` : `a recurring problem is already caught | ${check} | ${name}`);
  }
  for (const each of recurring) if ("refused" in each) uncaught(each.name, each.refused);
  const files = [...new Set([...(proven ? mine() : []), ...register(back, caught.map(({ name }) => name))])];
  if (files.length > 0) {
    const user = files.filter((path) => before.includes(path));
    // Both files of a pair or neither: one beside a file of the user stays out with it.
    const beside = files.filter((path) => !before.includes(path) && pairOf(path).some((each) => before.includes(each)));
    if (user.length > 0) say(`not committed, the user's file before the run | ${user.join(", ")}`);
    if (beside.length > 0) say(`not committed, the other file of its pair is the user's before the run | ${beside.join(", ")}`);
    step.accepted = files.filter((path) => !user.includes(path) && !beside.includes(path));
  }
  return { kind: "done", notes, files };
}
