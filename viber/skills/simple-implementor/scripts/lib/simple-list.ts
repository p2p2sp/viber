/*
 * simple-list.ts - the session's task list as a function of the run's state:
 * one entry a stage, one the final test run, one the code review, one the fix
 * of its findings, one the memory writer, one the rules writer unless
 * `build.rules` is `false`, one the check-writer once it has work: a check
 * reported as outdated or a finding of the review, one the extensions with a
 * `build.extensions` step, one the finalizer and the commit after it. A coder
 * step's entry stays `in_progress` through its own commit. simple-run.ts
 * prints the entries a call changed, the simple-implementor skill mirrors them
 * with the task-list tools.
 */

import { CHECKS, CODE_REVIEW, EXTENSIONS, FINAL_TEST_RUN, FINALIZE, FIX, MEMORY, RULES } from "../../../../scripts/lib/step-subjects.ts";
import type { Stage } from "./simple-stages.ts";
import type { State } from "./simple-state.ts";

/** The note of a final test run the user stopped: the run went on past it. */
export const TESTS_STOP = "- tests | stopped by the user";
/** The note of a code review the user stopped, after which no fix is sent. */
export const REVIEW_STOP = "- code review | stopped by the user";

const line = (done: boolean, now: boolean, subject: string): string => `${done ? "completed" : now ? "in_progress" : "pending"} | ${subject}`;

/** Every entry as `<status> | <subject>`, in list order. `rules`: `build.rules` is not `false`. `checks`: the check-writer has work, a report of an outdated check or a finding of the review. `extensions`: `build.extensions` holds a step. */
export function listOf(state: State, stages: Stage[], rules: boolean, checks: boolean, extensions: boolean): string[] {
  const out = stages.map((stage, index) => line(index < state.stage, index === state.stage && state.step === "stage", `T${stage.num} - ${stage.goal}`));
  // The fix is completed with no step of its own once the review asks for none.
  const reviewed = state.review !== null || (state.stops ?? []).includes(REVIEW_STOP);
  // `tested` holds only a test run that returned DONE: a stopped or failed one is over too once the run left its step.
  const testsOver = state.step !== "tests" && (state.tested || (state.stops ?? []).includes(TESTS_STOP) || state.testsFailed !== undefined);
  out.push(line(testsOver, state.step === "tests", FINAL_TEST_RUN), line(reviewed, state.step === "review", CODE_REVIEW), line(reviewed && state.step !== "fix", state.step === "fix", FIX));
  // While a resume repeats the final test run, the steps before the interrupted one stay completed.
  const at = state.step === "tests" ? (state.resume ?? "tests") : state.step;
  const closing = at === "finalize" || at === "commit";
  const settled = at === "extensions" || closing;
  // A writer of the step in flight is done once no dispatch of its own is awaited, one never sent too.
  const writer = (prefix: string, subject: string): string => {
    const now = state.step === "writers" && state.waiting.some((id) => id.startsWith(prefix));
    const cut = (state.cut ?? []).some((name) => `${name}.` === prefix);
    // Interrupted before the step was entered, none of them was sent.
    const sent = state.step === "writers" || state.mark !== undefined;
    return line((at === "writers" && sent && !now && !cut) || at === "checks" || settled, now, subject);
  };
  out.push(writer("memory.", MEMORY));
  if (rules) out.push(writer("rules.", RULES));
  // The check-writer starts beside the other writers: in progress from its dispatch until its work is judged.
  const checking = state.step === "checks" || (state.step === "writers" && (state.waiting.some((id) => id.startsWith("checks.")) || state.checks?.back !== undefined));
  if (checks) out.push(line(settled, checking, CHECKS));
  if (extensions) out.push(line(closing, state.step === "extensions", EXTENSIONS));
  // Never completed: END, which follows the commit, prints no entry.
  out.push(line(false, closing && at === state.step, FINALIZE));
  return out;
}
