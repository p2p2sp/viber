/*
 * build-writers.ts - the memory and the rules writer as both flows hold them:
 * what each may write, the net growth it may add, its notes, and the decision
 * on an overrun. How a flow measures, sends and restores a writer is its own:
 * the Full flow against HEAD, the Simple flow against the entry of its step.
 */

import { isMemoryFile } from "../../../memory/scripts/lib/memory-file.ts";
import { MEMORY_LIMIT, RULES_LIMIT } from "./build-growth.ts";
import { isStepRule } from "./build-rules.ts";
import type { OwnTree } from "./build-state.ts";

export interface LimitedWriter {
  name: "memory" | "rules";
  agent: string;
  /** The bytes of net growth it may add. */
  limit: number;
  /** True for a path of its kind. */
  owns: (path: string) => boolean;
  /** True for a reported path it may write: the others are never committed. */
  may: (tree: Pick<OwnTree, "root" | "git">, path: string) => boolean;
  /** Its notes file in the work directory and the note line that heads its lines. They reach the outcome whatever becomes of the writes. */
  notes: string;
  header: string;
  /** What its files are called in the restore notes. */
  what: string;
}

export const MEMORY_WRITER: LimitedWriter = {
  name: "memory",
  agent: "viber:memory-writer",
  limit: MEMORY_LIMIT,
  owns: isMemoryFile,
  may: (_tree, path) => isMemoryFile(path),
  notes: "suggest.md",
  header: "- memory | suggested for the root CLAUDE.md and the project documents:",
  what: "nodes",
};

export const RULES_WRITER: LimitedWriter = {
  name: "rules",
  agent: "viber:rules-writer",
  limit: RULES_LIMIT,
  owns: isStepRule,
  // Only the plugin's own rule files that exist at HEAD, never the rule file of a check.
  may: (tree, path) => isStepRule(path) && tree.git.sizeAtHead(tree.root, path) !== null,
  notes: "rules.md",
  header: "- rules | notes:",
  what: "rules",
};

/** What a flow does with a writer past its limit, `over` the bytes past it. */
export interface Overrun {
  note(line: string): void;
  retry(over: number): void;
  restore(over: number): void;
}

/** Holds a returned writer to its limit, `grown` the net growth of its files: past it the writer is sent back once, on its own counter, a second time its files are restored. True within the limit: the return is then read. */
export function withinLimit(writer: LimitedWriter, grown: number, overruns: { memory: number; rules: number }, past: Overrun): boolean {
  const over = grown - writer.limit;
  if (over <= 0) return true;
  if (overruns[writer.name] === 0) {
    overruns[writer.name] = 1;
    past.note(`- ${writer.name} | ${over} bytes over the limit, the writer dispatched once more`);
    past.retry(over);
  } else past.restore(over);
  return false;
}
