import assert from "node:assert/strict";
import { it } from "node:test";
import { gateReason } from "../../../../viber/hooks/scripts/lib/plan-gate.ts";

const use = (id: string, name: string, input: object): string => JSON.stringify({ type: "assistant", message: { content: [{ type: "tool_use", id, name, input }] } });
const result = (id: string, text: string): string => JSON.stringify({ type: "user", message: { content: [{ type: "tool_result", tool_use_id: id, content: text }] } });

const PLANNER = use("s", "Skill", { skill: "viber:planner" });
const LANDED = [use("b", "Bash", { command: '"/x/planner/scripts/plan.sh" next "/i/intent.md" "writer.4" "DRAFT: /d"' }), result("b", "LANDED: /p.md\n\nDISPATCH: viber:plan-reviewer | id: review.5\nplan: /p.md")];
const review = (verdict: string): string[] => [use("r", "Agent", { subagent_type: "viber:plan-reviewer" }), result("r", `VERDICT: ${verdict}`)];

for (const [what, lines, reason] of [
  ["no planner", [], null],
  ["a planner that landed nothing", [PLANNER], /land the plan/],
  ["a plan landed inside a next call, not reviewed", [PLANNER, ...LANDED], /review the plan/],
  ["a review that failed", [PLANNER, ...LANDED, ...review("FAIL")], /answer the failed review/],
  ["a review that passed", [PLANNER, ...LANDED, ...review("PASS")], null],
  ["a plan file edited after its PASS", [PLANNER, ...LANDED, ...review("PASS"), use("e", "Edit", { file_path: "/p.md" })], /edited after its PASS/],
] as const)
  it(`${what}: ${reason === null ? "passes" : "is refused"}`, () => {
    const found = gateReason([...lines]);
    if (reason === null) assert.equal(found, null);
    else assert.match(found ?? "", reason);
  });
