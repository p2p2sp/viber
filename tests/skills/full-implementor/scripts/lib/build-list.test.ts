/*
 * Characterization of the config read of listOf: the close entries follow
 * build.rules, build.qa, build.checks and build.extensions of .claude/viber.yml.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { FINAL_TEST_RUN } from "../../../../../viber/scripts/lib/step-subjects.ts";
import { listOf } from "../../../../../viber/skills/full-implementor/scripts/lib/build-list.ts";
import { fakeCtx, fakeFs, ROOT } from "../../../../fake-ports.ts";

const list = (yaml: string | null): string[] => listOf(fakeCtx({ fs: fakeFs(yaml === null ? {} : { [`${ROOT}/.claude/viber.yml`]: yaml }) }));

describe("listOf", () => {
  it("prints the final test run entry under the subject of the shared module", () => {
    assert.equal(FINAL_TEST_RUN, "Final test run");
    assert.ok(listOf(fakeCtx({ fs: fakeFs({}), step: "tests" })).includes(`in_progress | ${FINAL_TEST_RUN}`));
    assert.ok(listOf(fakeCtx({ fs: fakeFs({}), step: "test-fix" })).includes(`in_progress | ${FINAL_TEST_RUN}`));
  });

  it("while the judgement after the last repair round is awaited: the final test run in progress, the final review completed", () => {
    const entries = listOf(fakeCtx({ fs: fakeFs({}), step: "test-judge" }));
    assert.ok(entries.includes(`in_progress | ${FINAL_TEST_RUN}`));
    assert.ok(entries.includes("completed | Final review"));
  });

  it("the final test run repeated on a resume: the steps before the interrupted one and the writers that had returned stay completed", () => {
    const entries = (step: "writers" | "finalize", names: string[]): string[] => {
      const ctx = fakeCtx({ fs: fakeFs({}), step: "tests" });
      ctx.state.close.resume = { step, names };
      return listOf(ctx);
    };
    assert.deepEqual(entries("writers", ["rules"]), ["completed | Final review", "in_progress | Final test run", "completed | Update project memory", "pending | Update project rules", "pending | Finalize"]);
    assert.deepEqual(entries("finalize", ["finalize"]), ["completed | Final review", "in_progress | Final test run", "completed | Update project memory", "completed | Update project rules", "pending | Finalize"]);
  });

  it("no config: the rules writer, no QA writer, no extensions", () => {
    assert.deepEqual(list(null), ["pending | Final review", "pending | Final test run", "pending | Update project memory", "pending | Update project rules", "pending | Finalize"]);
  });

  it("reads <root>/.claude/viber.yml", () => {
    assert.deepEqual(list("build:\n  rules: false\n  qa: true\n  extensions:\n    my-agent:\n"), [
      "pending | Final review",
      "pending | Final test run",
      "pending | Update project memory",
      "pending | Write QA scenarios",
      "pending | Run extensions",
      "pending | Finalize",
    ]);
  });

  it("the settling of outdated checks: listed with a report, the runner and the switch on, only then", () => {
    const entry = (step: "tests" | "checks", yaml: string, runner: boolean, reported: boolean): string[] => {
      const ctx = fakeCtx({ fs: fakeFs({ [`${ROOT}/.claude/viber.yml`]: yaml, ...(runner ? { [`${ROOT}/.claude/checks/run.test.mts`]: "" } : {}) }), step });
      if (reported) ctx.state.outdated = [{ check: "no-foo", reason: "r" }];
      return listOf(ctx).filter((line) => line.endsWith("| Settle outdated checks"));
    };
    assert.deepEqual(entry("tests", "", true, true), ["pending | Settle outdated checks"]);
    assert.deepEqual(entry("checks", "", true, true), ["in_progress | Settle outdated checks"]);
    assert.deepEqual(entry("checks", "build:\n  checks: false\n", true, true), []);
    assert.deepEqual(entry("checks", "", false, true), []);
    assert.deepEqual(entry("checks", "", true, false), []);
  });
});
