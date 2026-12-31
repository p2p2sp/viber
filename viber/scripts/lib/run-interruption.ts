/*
 * run-interruption.ts - what an interrupted run of the Full and of the Simple
 * flow says at its `END`, and the two commands that go on from it.
 */

export type Flow = "full" | "simple";

/** The command that resumes a run, `plan` the path to its `work/plan.md`. */
export const resumeCommand = (flow: Flow, plan: string): string => `/viber:${flow}-implementor "${plan}"`;

/** The command that abandons a run, `plan` the path to its `work/plan.md`. */
export const abandonCommand = (flow: Flow, plan: string): string => `/viber:${flow}-implementor abandon "${plan}"`;

/** The lines under `END` of an interrupted run: `reason` why it was interrupted, `states` a line for each task or stage with its state. */
export function interruptedLines({ flow, plan, reason, states }: { flow: Flow; plan: string; reason: string[]; states: string[] }): string[] {
  return ["The run is interrupted and stays open.", ...reason, ...states, "To resume the run:", resumeCommand(flow, plan), "To abandon the run:", abandonCommand(flow, plan)];
}
