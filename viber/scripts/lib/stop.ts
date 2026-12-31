/*
 * stop.ts - which running agents the user's word to stop means, of the ids a
 * build awaits: the `STOP` block naming them, or the one line to say when the
 * word stops nothing. Shared by the Full and the Simple flow.
 */

import { STOPPABLE } from "./step-subjects.ts";

const WRITERS = ["memory", "qa", "checks"];
/** Never stopped by name: the close needs its return, it is no agent, or it is a rules writer an earlier version sent. */
const KEPT = /^(finalize|commit|rules)\./;
/** The names in the user's words, `all writers` as the writers it stands for. */
const namesIn = (words: string): string[] =>
  words
    .toLowerCase()
    .replace(/\ball writers\b/g, "writers")
    .split(/[\s,;]+/)
    .filter((name) => name !== "")
    .flatMap((name) => (name === "writers" ? WRITERS : [name]));

/** True when the dispatch `id` is what `name` names: a task or a stage `T<n>`, a step, an extension with or without `ext.`. The coders repairing or judging the final test run are part of it. */
function means(name: string, id: string): boolean {
  const low = id.toLowerCase();
  const num = /^(?:t|stage)(\d+)$/.exec(name)?.[1];
  if (num !== undefined) return low.startsWith(`t${num}.`) || low.startsWith(`stage${num}.`);
  // The Simple flow sends the code review as `review`.
  if (name === "code-review") return /^(code-)?review\./.test(low);
  if (name === "tests") return /^(tests|test-fix|test-judge)\./.test(low);
  return low === name || low.startsWith(`${name}.`) || low.startsWith(`ext.${name}.`);
}

/** True for a stop that names nothing: it is meant for the whole run. */
export const stopsRun = (words: string): boolean => namesIn(words).length === 0;

/** The lines answering a word to stop: `open` the ids awaited, `list` the task list as `<status> | <subject>`. */
export function stopLines(open: string[], list: string[], words: string): string[] {
  const names = namesIn(words);
  const ids = open.filter((id) => !KEPT.test(id) && names.some((name) => means(name, id)));
  if (ids.length > 0) return ["STOP", ...ids];
  const over = (name: string): boolean => {
    const subject = STOPPABLE[name];
    return list.some((line) => line.startsWith("completed | ") && (subject === undefined ? /^t\d+$/.test(name) && new RegExp(`^completed \\| ${name}\\b`, "i").test(line) : line === `completed | ${subject}`));
  };
  return [names.length > 0 && names.every(over) ? "SAY: That step already finished." : "SAY: Nothing stopped."];
}
