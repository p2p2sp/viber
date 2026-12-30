/*
 * The model a task's fields give its first coder, and the tasks its files hold back.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { definitionKinds, modelOf, orderOf } from "../../../../../viber/skills/full-planner/scripts/lib/plan-order.ts";
import { parsePlan } from "../../../../../viber/skills/full-planner/scripts/lib/plan-parse.ts";

const model = (tdd: string, extra = "") =>
  modelOf(parsePlan(`# T\n\n## Tasks\n\n### T1 - a\nDelivers: x\nCovers: R1\nFiles: src/a.ts\nBlocked-by: none\nTDD: ${tdd}\nTests: none\n${extra}DoD:\n- done\nVerify: true\n`).tasks[0]);

describe("modelOf", () => {
  it("gives a task with a decision in the logic to opus", () => {
    for (const tdd of ["optional", "none (integration)"]) assert.equal(model(tdd), "opus", tdd);
  });

  it("gives a task writing a verification test to opus, never to haiku", () => {
    assert.equal(model("none (verify)"), "opus");
  });

  it("gives a refactor or a shape to sonnet, a task with no runtime behaviour to haiku", () => {
    assert.equal(model("none (refactor)"), "sonnet");
    assert.equal(model("none (no-runtime)"), "haiku");
    assert.equal(model("none (shape)"), "sonnet");
  });

  it("gives a UI or Hard task to opus, whatever its TDD", () => {
    for (const extra of ["UI: forms\n", "Hard: ordering\n"]) {
      for (const tdd of ["none (shape)", "none (refactor)"]) assert.equal(model(tdd, extra), "opus");
    }
  });
});

describe("definitionKinds", () => {
  it("reads the kind of each definition a Files value names, by its path alone", () => {
    assert.deepEqual(definitionKinds("+tests/p.test.ts, +.claude/verification/defs/property-cart-total.mts, .claude/verification/defs/e2e-login.mts"), ["property", "e2e"]);
    for (const files of ["none", ".claude/verification/defs/*.mts", "+.claude/verification/defs/property.mts", "+.claude/verification/run.test.mts", "+.claude/checks/defs/fuzz-a.mts", "+.claude/verification/defs/fuzz-a.ts"]) assert.deepEqual(definitionKinds(files), [], files);
  });
});

describe("orderOf and the mark ~", () => {
  const TREE = ["web/locales/pl.ts", "src/a.ts"];
  const after = (...files: string[]): number[][] => {
    const tasks = parsePlan(`# T\n\n## Tasks\n\n${files.map((each, index) => `### T${index + 1} - a\nFiles: ${each}\nBlocked-by: none\n`).join("\n")}`).tasks;
    return [...orderOf(tasks, TREE).after.values()];
  };

  it("orders two tasks by a common file unless both mark it", () => {
    assert.deepEqual(after("web/locales/pl.ts", "web/locales/pl.ts"), [[], [1]]);
    assert.deepEqual(after("~web/locales/pl.ts", "~web/locales/pl.ts"), [[], []]);
    assert.deepEqual(after("~web/locales/pl.ts", "web/locales/pl.ts", "~web/locales/pl.ts"), [[], [1], [2]]);
    assert.deepEqual(after("~web/locales/pl.ts, src/a.ts", "~web/locales/pl.ts, src/a.ts"), [[], [1]]);
  });

  it("orders a marked file after a task that creates it, deletes it or holds it by a glob", () => {
    assert.deepEqual(after("+web/locales/de.ts", "~web/locales/de.ts", "~web/locales/de.ts"), [[], [1], [1]]);
    assert.deepEqual(after("~web/locales/pl.ts", "-web/locales/pl.ts"), [[], [1]]);
    assert.deepEqual(after("~web/locales/pl.ts", "web/locales/*.ts"), [[], [1]]);
  });
});
