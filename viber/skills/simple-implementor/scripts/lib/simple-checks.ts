/*
 * simple-checks.ts - the check-writer in the Simple flow: when it has work,
 * its brief, and its return judged by check-judgement.ts. simple-run.ts places
 * the step among the others; the files wait for the commit after the finalizer.
 */

import { isCheckPath, judgeChecks } from "../../../../scripts/lib/check-judgement.ts";
import { keptCheckFile, RUNNER, type Outdated } from "../../../../scripts/lib/checks.ts";
import { REGISTER } from "../../../../scripts/lib/findings-register.ts";
import { recordedPaths, recordLength } from "../../../../scripts/lib/session-record.ts";
import { checksOn, configPath } from "../../../full-implementor/scripts/lib/build-config.ts";
import { fixText } from "../../../full-implementor/scripts/lib/build-findings.ts";
import { pathsOf } from "./simple-commit.ts";
import { findingsOf, type Ctx } from "./simple-state.ts";

/** The head of the notes on checks among `state.notes`: END words those the user needs as sentences, the outcome takes them as they are. */
export const CHECKS_NOTE = "- checks | ";
export const CHECKS_STOP = `${CHECKS_NOTE}stopped by the user`;

/** The copy of the checks and, beside it, of their rule files as they were before the check-writer. */
const checksCopy = (ctx: Ctx): string => `${ctx.dir}/checks-before`;
/** The log of its red run. */
const checksLog = (ctx: Ctx): string => `${ctx.dir}/checks-red.log`;
/** The check-writer's note: its rulings, the classes it names and what it did about those that recur. */
const checksNote = (ctx: Ctx): string => `${ctx.dir}/checks.md`;

/** True when the check-writer has work in this run: a report of an outdated check or a finding of the review, the runner installed and `build.checks` on. */
export const settlesChecks = (ctx: Ctx): boolean => ((ctx.state.outdated ?? []).length > 0 || findingsOf(ctx.state).length > 0) && ctx.fs.exists(`${ctx.root}/${RUNNER}`) && checksOn(ctx.fs.readText(configPath(ctx.root)));

/** The reports whose check existed before the check-writer: an id naming no check, or the runner, is nobody's to settle. Read from the copy, which its removals leave whole. */
const reportsToSettle = (ctx: Ctx): Outdated[] => (ctx.state.outdated ?? []).filter(({ check }) => ctx.fs.exists(keptCheckFile(checksCopy(ctx), check)));

/** Copies the checks and sends the check-writer with the reports of outdated checks and the findings of the review; false with no report it may rule on and no finding. `build`: the run as the register names it; `changes`: gives the change list of the run. */
export function startChecks(ctx: Ctx, build: string, changes: () => string[]): boolean {
  const { state, runner, root } = ctx;
  if (!settlesChecks(ctx)) return false;
  runner.save(root, checksCopy(ctx));
  const findings = findingsOf(state);
  if (reportsToSettle(ctx).length === 0 && findings.length === 0) return false;
  state.checks = { red: false, files: [], record: state.record === undefined ? 0 : recordLength(ctx.fs, root, state.record) };
  ctx.fs.writeText(`${ctx.dir}/checks-changes.md`, changes().map((line) => `${line}\n`).join(""));
  if (findings.length > 0) ctx.fs.writeText(`${ctx.dir}/checks-findings.md`, fixText(findings.map(({ text }) => text)));
  const brief = [
    `root: ${root}`,
    `runner: ${root}/${RUNNER}`,
    `spec: ${ctx.plan}`,
    `changes: ${ctx.dir}/checks-changes.md`,
    ...reportsToSettle(ctx).map(({ check, reason }) => `outdated: ${check} | ${reason}`),
    // The plan's path names no build: the writer is told which lines of the register are of another one.
    ...(findings.length > 0 ? [`findings: ${ctx.dir}/checks-findings.md`, `register: ${root}/${REGISTER}`, `build: ${build}`] : []),
    `note: ${checksNote(ctx)}`,
  ];
  ctx.fs.writeText(`${ctx.dir}/checks-brief.md`, `${brief.join("\n")}\n`);
  sendCheckWriter(ctx);
  return true;
}

/** Sends the check-writer, awaited in `waiting` beside the other writers; after a red run it is handed the log, the one correction attempt. */
export function sendCheckWriter(ctx: Ctx): void {
  const { state } = ctx;
  state.seq += 1;
  const id = `checks.${state.seq}`;
  if (state.step === "writers") state.waiting.push(id);
  else state.open = id;
  ctx.out.push({ agent: "viber:check-writer", id, model: "", lines: [`brief: ${ctx.dir}/checks-brief.md`, ...(state.checks?.red === true ? [`red: ${checksLog(ctx)}`] : [])] });
}

/** The return of the check-writer, judged: the files that stand, the run's from here on, one removed through Bash too; null when it was sent once more. */
export function checksBack(ctx: Ctx, build: string, word: string, value: string): string[] | null {
  const { root, fs, runner, state } = ctx;
  const step = (state.checks ??= { red: false, files: [], record: 0 });
  const named = pathsOf(root, value).filter((path) => path !== "none");
  const outside = named.filter((path) => !isCheckPath(path));
  if (outside.length > 0) state.notes.push(`${CHECKS_NOTE}not committed, outside what this step may write | ${outside.join(", ")}`);
  const judged = judgeChecks({
    root,
    fs,
    runner,
    copy: checksCopy(ctx),
    log: checksLog(ctx),
    step,
    word,
    named: named.filter(isCheckPath),
    recorded: state.record === undefined ? [] : recordedPaths(fs, root, state.record, step.record),
    reports: reportsToSettle(ctx),
    note: fs.readText(checksNote(ctx)) ?? "",
    findings: findingsOf(state).length > 0,
    before: state.before,
    build,
    date: (state.started ?? ctx.now().toISOString()).slice(0, 10),
  });
  state.notes.push(...judged.notes);
  if (judged.kind === "stopped") state.stops = [...(state.stops ?? []), CHECKS_STOP];
  if (judged.kind !== "red") return judged.files;
  sendCheckWriter(ctx);
  return null;
}
