/*
 * build-list.ts - the session's task list as a function of the run's state:
 * one entry a plan task, one a close step, one a writer of the step that
 * sends three together. build-run.ts prints the entries a
 * call changed, the full-implementor skill mirrors them with the task-list tools.
 */

import { CLOSE_STEPS, type ListEntry } from "./build-close.ts";
import { runOf, type Ctx, type Step } from "./build-state.ts";

/** The entries of the close in list order, each with its step. */
const CLOSE: Array<ListEntry & { step: Step }> = Object.entries(CLOSE_STEPS).flatMap(([step, { entries = [] }]) => entries.map((entry) => ({ ...entry, step: step as Step })));

/**
 * Every entry as `<status> | <subject>`, in list order. A plan task's subject
 * is the subject of its commit. A held or skipped task reads `pending`.
 */
export function listOf(ctx: Ctx): string[] {
  const out = ctx.tasks.map((task) => {
    const state = runOf(ctx, task.num)?.state;
    return `${state === "done" ? "completed" : state === "coder" || state === "review" ? "in_progress" : "pending"} | T${task.num} - ${task.title}`;
  });
  const close = ctx.state.close;
  // A step within another shows as that one.
  const step = CLOSE_STEPS[close.step].within ?? close.step;
  const at = step === "end" ? CLOSE.length : CLOSE.findIndex((entry) => entry.step === step);
  // The final test run repeated on a resume: the steps before the interrupted one, and the writers that had returned, stay completed.
  const back = step === "tests" ? close.resume : undefined;
  const from = CLOSE.findIndex((entry) => entry.step === back?.step);
  const over = (entry: ListEntry & { step: Step }, index: number): boolean => index > at && (index < from || (entry.step === back?.step && entry.id !== undefined && !back.names.some((name) => `${name}.` === entry.id)));
  CLOSE.forEach((entry, index) => {
    if (entry.on?.(ctx) === false) return;
    // A partial run closes on its summary alone: no step before it runs.
    const runs = !close.partial || index === CLOSE.length - 1;
    // A writer of the step in flight is done once no dispatch of its own is awaited.
    const now = entry.step === step;
    const done = now && entry.id !== undefined && !close.open.some((id) => id.startsWith(entry.id ?? ""));
    // The check-writer starts beside the other writers: in progress from its dispatch until its work is judged.
    const early = entry.step === "checks" && step === "writers" && (close.open.some((id) => id.startsWith("checks.")) || close.checks?.back !== undefined);
    out.push(`${early ? "in_progress" : !runs || (index > at && !now && !over(entry, index)) ? "pending" : now && !done ? "in_progress" : "completed"} | ${entry.subject}`);
  });
  return out;
}
