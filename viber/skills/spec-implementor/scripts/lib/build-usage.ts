/*
 * build-usage.ts - the agent of the run that used the most tokens, read at
 * `end` from <root>/.temp/viber/<name>/agents.jsonl: the SubagentStop payloads
 * the plugin's agent-usage hook appended there, one JSON object a line (they
 * name files of this machine, so they stay out of <work>). Each payload names
 * the agent's transcript (`agent_transcript_path`); the `.meta.json` beside it
 * holds the `description` the skill set, the `id:` of the dispatch block. An
 * agent's tokens are the sum, over its assistant messages counted once by
 * `message.id`, of input, cache creation, cache read and output tokens.
 */

import type { Task } from "../../../planner/scripts/lib/plan-parse.ts";
import type { Fs } from "./ports.ts";

export const AGENTS_FILE = "agents.jsonl";

const parse = (line: string): Record<string, unknown> | null => {
  try {
    const value = JSON.parse(line);
    return value !== null && typeof value === "object" ? value : null;
  } catch {
    return null;
  }
};

/** The tokens of one transcript, each assistant message counted once. */
export function tokensOf(transcript: string): number {
  const seen = new Map<string, number>();
  for (const line of transcript.split("\n")) {
    const record = parse(line);
    const message = record?.message as { id?: unknown; usage?: Record<string, unknown> } | undefined;
    if (record?.type !== "assistant" || message?.usage === undefined) continue;
    const u = message.usage;
    const sum = ["input_tokens", "cache_creation_input_tokens", "cache_read_input_tokens", "output_tokens"].reduce((total, key) => total + (typeof u[key] === "number" ? (u[key] as number) : 0), 0);
    seen.set(typeof message.id === "string" ? message.id : `line${seen.size}`, sum);
  }
  return [...seen.values()].reduce((a, b) => a + b, 0);
}

/**
 * The END line naming the agent with the most tokens, null with no readable
 * payload. A dispatch id `T<n>.<...>` adds its task's title. An agent with no
 * `description` in its `.meta.json` is left out: no Agent call started it (an
 * agent of Claude Code's own, such as the prompt suggestion). An agent
 * stopping twice (resumed) counts once, its last transcript read.
 */
export function mostTokensLine(fs: Fs, file: string, tasks: Task[]): string | null {
  const paths = new Map<string, string>();
  for (const line of (fs.readText(file) ?? "").split("\n")) {
    const payload = parse(line);
    if (typeof payload?.agent_transcript_path !== "string") continue;
    const transcript = payload.agent_transcript_path.replace(/\\/g, "/");
    paths.set(String(payload.agent_id ?? transcript), transcript);
  }
  let best: { name: string; tokens: number } | null = null;
  for (const transcript of paths.values()) {
    const meta = parse(fs.readText(transcript.replace(/\.jsonl$/, ".meta.json")) ?? "");
    const text = fs.readText(transcript);
    if (typeof meta?.description !== "string" || meta.description === "" || text === null) continue;
    const tokens = tokensOf(text);
    if (best === null || tokens > best.tokens) best = { name: meta.description, tokens };
  }
  if (best === null) return null;
  const num = /^T(\d+)\./.exec(best.name)?.[1];
  const task = tasks.find((t) => String(t.num) === num);
  const label = task === undefined ? best.name : `${best.name} (T${task.num} - ${task.title})`;
  return `Most tokens: ${label}: ${best.tokens}.`;
}
