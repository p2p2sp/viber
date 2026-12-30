/*
 * memory-budget: the files over the budgets of R19 and the target each belongs to.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { violationsOf } from "../../../../../viber/skills/memory/scripts/lib/memory-budget.ts";

const judge = (dirs: string[], sizes: Record<string, number>, linked = true) => {
  const paths = Object.keys(sizes);
  const nodes = new Set(paths.filter((path) => path.endsWith("CLAUDE.md")));
  const { found, outsideOver } = violationsOf(dirs, nodes, paths.filter((path) => !nodes.has(path)), (path) => sizes[path], () => linked);
  return { found: [...found], outsideOver: [...outsideOver] };
};

describe("violationsOf", () => {
  it("names a node by the larger of its own excess and that of its chain, for the deepest target", () => {
    assert.deepEqual(judge(["src", "src/ui"], { "CLAUDE.md": 1000, "src/CLAUDE.md": 3000, "src/ui/CLAUDE.md": 4500 }), {
      found: [["src/ui", [{ path: "src/ui/CLAUDE.md", kind: "size", excess: 1500 }]]],
      outsideOver: [],
    });
  });

  it("charges a chain its outer files alone put over the budget to those files", () => {
    assert.deepEqual(judge(["src"], { "CLAUDE.md": 9000, "src/CLAUDE.md": 100 }), { found: [], outsideOver: [["CLAUDE.md", 9000]] });
  });

  it("names a section over its budget and one its node does not name", () => {
    assert.deepEqual(judge(["src"], { "src/CLAUDE.x.md": 3001 }, false).found, [
      ["src", [{ path: "src/CLAUDE.x.md", kind: "size", excess: 1 }, { path: "src/CLAUDE.x.md", kind: "unlinked", excess: 0 }]],
    ]);
  });
});
