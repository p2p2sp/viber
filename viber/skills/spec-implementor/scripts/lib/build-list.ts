/*
 * build-list.ts - the session's task list as a function of the run's state:
 * one entry a plan task, one a close step, one a writer of the step that
 * sends three together. build-run.ts prints the entries a
 * call changed, the spec-implementor skill mirrors them with the task-list tools.
 */

import { CLOSE_STEPS, type ListEntry } from "./build-close.ts";
import { runOf, type Ctx, type Step } from "./build-state.ts";

/** The entries of the close in list order, each with its step. */
const CLOSE: Array<ListEntry & { step: Step }> = Object.entries(CLOSE_STEPS).flatMap(([step, { entries = [] }]) => entries.map((entry) => ({ ...entry, step: step as Step })));

/**
 * Every entry as `<status> | <subject>`, in list order. A plan task's subject
 * is the subject of its commit, with ` [TDD]` behind `T<n>` on `TDD:
 * required`. A held or skipped task reads `pending`.
 */
export function listOf(ctx: Ctx): string[] {
  const out = ctx.tasks.map((task) => {
    const state = runOf(ctx, task.num)?.state;
    const tdd = task.fields.get("TDD")?.value === "required" ? " [TDD]" : "";
    return `${state === "done" ? "completed" : state === "coder" || state === "review" ? "in_progress" : "pending"} | T${task.num}${tdd} - ${task.title}`;
  });
  const close = ctx.state.close;
  // A step within another shows as that one.
  const step = CLOSE_STEPS[close.step].within ?? close.step;
  const at = step === "end" ? CLOSE.length : CLOSE.findIndex((entry) => entry.step === step);
  CLOSE.forEach((entry, index) => {
    if (entry.on?.(ctx) === false) return;
    // A partial run closes on its summary alone: no step before it runs.
    const runs = !close.partial || index === CLOSE.length - 1;
    // A writer of the step in flight is done once no dispatch of its own is awaited.
    const now = entry.step === step;
    const done = now && entry.id !== undefined && !close.open.some((id) => id.startsWith(entry.id ?? ""));
    out.push(`${!runs || (index > at && !now) ? "pending" : now && !done ? "in_progress" : "completed"} | ${entry.subject}`);
  });
  return out;
}
