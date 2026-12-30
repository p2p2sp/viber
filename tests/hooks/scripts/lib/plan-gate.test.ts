import assert from "node:assert/strict";
import { it } from "node:test";
import { gateReason } from "../../../../viber/hooks/scripts/lib/plan-gate.ts";

const use = (id: string, name: string, input: object): string => JSON.stringify({ type: "assistant", message: { content: [{ type: "tool_use", id, name, input }] } });
const result = (id: string, text: string, error = false): string => JSON.stringify({ type: "user", message: { content: [{ type: "tool_result", tool_use_id: id, content: text, is_error: error }] } });

const PLANNER = use("s", "Skill", { skill: "viber:full-planner" });
const LANDED = [use("b", "Bash", { command: '"/x/full-planner/scripts/plan.sh" next "/i/intent.md" "writer.4" "DRAFT: /d"' }), result("b", "LANDED: /p.md\n\nDISPATCH: viber:full-plan-reviewer | id: review.5\nplan: /p.md")];
const LANDED_ON_WINDOWS = LANDED.map((line) => line.replaceAll("/p.md", "c:/p/plan.md"));
const exit = (refused: boolean): string[] => [use("x", "ExitPlanMode", {}), result("x", "answer", refused)];
const review = (verdict: string): string[] => [use("r", "Agent", { subagent_type: "viber:full-plan-reviewer" }), result("r", `VERDICT: ${verdict}`)];

for (const [what, lines, reason] of [
  ["no full-planner", [], null],
  ["a full-planner that landed nothing", [PLANNER], /land the plan/],
  ["a plan landed inside a next call, not reviewed", [PLANNER, ...LANDED], /review the plan/],
  ["a review that failed", [PLANNER, ...LANDED, ...review("FAIL")], /answer the failed review/],
  ["a review that passed", [PLANNER, ...LANDED, ...review("PASS")], null],
  ["a plan file edited after its PASS", [PLANNER, ...LANDED, ...review("PASS"), use("e", "Edit", { file_path: "/p.md" })], /edited after its PASS/],
  ["a plan edited after its PASS under another spelling of its path", [PLANNER, ...LANDED_ON_WINDOWS, ...review("PASS"), use("e", "Edit", { file_path: "C:\\p\\plan.md" })], /edited after its PASS/],
  ["a plan landed again after its PASS", [PLANNER, ...LANDED, ...review("PASS"), ...LANDED], /review the plan/],
  ["a new full-planner run after an approved exit", [PLANNER, ...LANDED, ...review("PASS"), ...exit(false), PLANNER], /land the plan/],
  ["an approved exit and no full-planner after it", [PLANNER, ...LANDED, ...exit(false)], null],
  ["a refused exit", [PLANNER, ...LANDED, ...exit(true)], /review the plan/],
  ["a simple-planner after the full-planner", [PLANNER, use("q", "Skill", { skill: "viber:simple-planner" })], null],
] as const)
  it(`${what}: ${reason === null ? "passes" : "is refused"}`, () => {
    const found = gateReason([...lines]);
    if (reason === null) assert.equal(found, null);
    else assert.match(found ?? "", reason);
  });
