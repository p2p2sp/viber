/*
 * simple-list.ts - the session's task list as a function of the run's state:
 * one entry a stage, one the full test run, one the code review, one the fix
 * of its findings, one the memory writer, one the rules writer unless
 * `build.rules` is `false`, one the extensions with a `build.extensions` step,
 * one the outcome, one the commit of the writers' and extensions' files and the outcome. A coder
 * step's entry stays `in_progress` through its own commit. simple-run.ts
 * prints the entries a call changed, the simple-implementor skill mirrors them
 * with the task-list tools.
 */

import type { Stage } from "./simple-stages.ts";
import type { State } from "./simple-state.ts";

export const TESTS = "Full test run";
export const REVIEW = "Code review";
export const FIX = "Fix review findings";
export const MEMORY = "Update project memory";
export const RULES = "Update project rules";
export const EXTENSIONS = "Run extensions";
export const OUTCOME = "Write the outcome";
export const COMMIT = "Commit memory and rules";

const line = (done: boolean, now: boolean, subject: string): string => `${done ? "completed" : now ? "in_progress" : "pending"} | ${subject}`;

/** Every entry as `<status> | <subject>`, in list order. `rules`: `build.rules` is not `false`. `extensions`: `build.extensions` holds a step. */
export function listOf(state: State, stages: Stage[], rules: boolean, extensions: boolean): string[] {
  const out = stages.map((stage, index) => line(index < state.stage, index === state.stage && state.step === "stage", `T${stage.num} - ${stage.goal}`));
  // The fix is completed with no step of its own once the review asks for none.
  const reviewed = state.review !== null;
  out.push(line(state.tested, state.step === "tests", TESTS), line(reviewed, state.step === "review", REVIEW), line(reviewed && state.step !== "fix", state.step === "fix", FIX));
  const closing = state.step === "finalize" || state.step === "commit";
  // A writer of the step in flight is done once no dispatch of its own is awaited, one never sent too.
  const writer = (prefix: string, subject: string): string => {
    const now = state.step === "writers" && state.waiting.some((id) => id.startsWith(prefix));
    return line((state.step === "writers" && !now) || state.step === "extensions" || closing, now, subject);
  };
  out.push(writer("memory.", MEMORY));
  if (rules) out.push(writer("rules.", RULES));
  if (extensions) out.push(line(closing, state.step === "extensions", EXTENSIONS));
  out.push(line(state.step === "commit", state.step === "finalize", OUTCOME));
  // Never completed: END, which follows that commit, prints no entry.
  out.push(line(false, state.step === "commit", COMMIT));
  return out;
}
