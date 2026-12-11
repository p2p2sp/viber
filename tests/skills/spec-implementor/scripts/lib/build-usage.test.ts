/*
 * build-usage.test.ts - the agent with the most tokens, read from the
 * SubagentStop payloads the agent-usage hook appended.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { mostTokensLine, tokensOf } from "../../../../../viber/skills/spec-implementor/scripts/lib/build-usage.ts";
import { closeEvent } from "../../../../../viber/skills/spec-implementor/scripts/lib/build-close.ts";
import type { Task } from "../../../../../viber/skills/planner/scripts/lib/plan-parse.ts";
import { fakeCtx, fakeFs, ROOT, SPEC_DIR } from "../../../../fake-ports.ts";

const msg = (id: string, input: number, read: number, output: number): string =>
  JSON.stringify({ type: "assistant", message: { id, usage: { input_tokens: input, cache_creation_input_tokens: 0, cache_read_input_tokens: read, output_tokens: output } } });

const payload = (id: string, transcript: string): string => JSON.stringify({ agent_id: id, agent_type: "viber:task-coder", agent_transcript_path: transcript });

describe("tokensOf", () => {
  it("counts a message split over several lines once", () => {
    const text = [msg("m1", 1, 100, 10), msg("m1", 1, 100, 10), msg("m2", 2, 200, 20), '{"type":"user"}', "not json"].join("\n");
    assert.equal(tokensOf(text), 111 + 222);
  });
});

describe("mostTokensLine", () => {
  const FILE = "/t/agents.jsonl";
  const tasks = [{ num: 3, title: "Add the parser" }] as Task[];

  it("names the agent with the most tokens and its task title", () => {
    const fs = fakeFs({
      [FILE]: [payload("a", "/s/a.jsonl"), payload("b", "/s/b.jsonl"), "garbage"].join("\n"),
      "/s/a.jsonl": msg("m1", 1, 10, 1),
      "/s/a.meta.json": JSON.stringify({ description: "final-review.4" }),
      "/s/b.jsonl": msg("m1", 5, 500, 50),
      "/s/b.meta.json": JSON.stringify({ description: "T3.coder.1" }),
    });
    assert.equal(mostTokensLine(fs, FILE, tasks), "Most tokens: T3.coder.1 (T3 - Add the parser): 555.");
  });

  it("an agent with no description is left out; a Windows path is read with slashes", () => {
    const fs = fakeFs({
      [FILE]: [payload("a", "C:\\s\\a.jsonl"), payload("b", "/s/b.jsonl")].join("\n"),
      "C:/s/a.jsonl": msg("m1", 1, 1, 1),
      "C:/s/a.meta.json": JSON.stringify({ description: "rules.3" }),
      "/s/b.jsonl": msg("m1", 900, 900, 900),
    });
    assert.equal(mostTokensLine(fs, FILE, tasks), "Most tokens: rules.3: 3.");
  });

  it("no file or no readable transcript: no line", () => {
    assert.equal(mostTokensLine(fakeFs(), FILE, tasks), null);
    assert.equal(mostTokensLine(fakeFs({ [FILE]: payload("a", "/gone.jsonl"), "/gone.meta.json": '{"description":"T3.coder.1"}' }), FILE, tasks), null);
  });

  it("end adds the line from .temp/viber/<name>/ before removing it", () => {
    const fs = fakeFs({
      [`${SPEC_DIR}/outcome.md`]: "# Outcome: Run\n\n## Summary\n\nDone\n",
      [`${ROOT}/.temp/viber/run1/agents.jsonl`]: payload("a", "/s/a.jsonl"),
      "/s/a.jsonl": msg("m1", 1, 1, 1),
      "/s/a.meta.json": JSON.stringify({ description: "memory.2" }),
    });
    const ctx = fakeCtx({ fs, step: "writers" });
    ctx.state.close.tests = "PASS";
    ctx.state.close.open = ["finalize.1"];
    ctx.state.close.step = "finalize";
    closeEvent(ctx, "finalize.1", "DONE", "");
    assert.ok(ctx.state.close.end.includes("Most tokens: memory.2: 3."));
    assert.equal(fs.exists(`${ROOT}/.temp/viber/run1`), false);
  });
});
