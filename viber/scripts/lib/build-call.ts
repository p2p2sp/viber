/*
 * build-call.ts - what one call of the Full and of the Simple flow share: the
 * answer to a word that moves nothing on (`stop`, an interim return), the
 * prompts of each dispatch and the printed blocks. What a return does to the
 * run is each flow's own: build-run.ts, simple-run.ts.
 */

import { withPrompts, type PromptsPort } from "./prompts.ts";
import { stopLines } from "./stop.ts";

export interface Result {
  stdout: string;
  stderr: string;
  exit: number;
}

export interface Block {
  /** `skill`: a `SKILL:` block, `agent` the skill and its one line the arguments. Absent: a `DISPATCH:` block. */
  kind?: "skill";
  agent: string;
  id: string;
  /** Empty: the agent's own model. */
  model: string;
  /** Absent: the agent's own effort. */
  effort?: "high";
  lines: string[];
}

export const refuse = (text: string): Result => ({ stdout: "", stderr: `${text}\n`, exit: 2 });
export const said = (lines: string[]): Result => ({ stdout: `${lines.join("\n")}\n`, stderr: "", exit: 0 });

/**
 * The answer to a call that changes nothing: `stop <names>`, or an agent that will return again (`<id> INTERIM`); null for
 * a start and a return. `words`: the arguments from `start`, `stop` or the id on; `open`: the ids awaited; `list`: the task list.
 */
export function aside(words: string[], open: string[], list: string[]): Result | null {
  if (words[0] === "stop") return said(stopLines(open, list, words[1]));
  return words[0] !== "start" && words[1].trim().toUpperCase() === "INTERIM" ? said(["WAIT"]) : null;
}

/** Gives each dispatch its prompts, written to `<dir>/<id>.md`. */
export function givePrompts(blocks: Block[], dir: string, root: string, port: PromptsPort): void {
  for (const block of blocks) if (block.kind !== "skill") block.lines = withPrompts(block.agent, block.lines, `${dir}/${block.id}.md`, root, port);
}

/** The task-list entries the call changed, then its dispatches and skills or `WAIT`. */
export function printed(blocks: Block[], list: string[]): Result {
  const tasks = list.length === 0 ? [] : [["TASKS", ...list].join("\n")];
  const texts = blocks.map((block) => [`${block.kind === "skill" ? "SKILL" : "DISPATCH"}: ${block.agent} | id: ${block.id}${block.model === "" ? "" : ` | model: ${block.model}`}${block.effort === undefined ? "" : ` | effort: ${block.effort}`}`, ...block.lines].join("\n"));
  return { stdout: `${[...tasks, ...(texts.length === 0 ? ["WAIT"] : texts)].join("\n\n")}\n`, stderr: "", exit: 0 };
}
