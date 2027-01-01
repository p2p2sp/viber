/*
 * Characterization of the config read of listOf: the close entries follow
 * build.qa, build.checks and build.extensions of .claude/viber.yml.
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

  it("the final test run repeated on a resume: the steps before the interrupted one and a writer that had returned stay completed", () => {
    const entries = (step: "writers" | "finalize", names: string[]): string[] => {
      const ctx = fakeCtx({ fs: fakeFs({ [`${ROOT}/.claude/viber.yml`]: "build:\n  qa: true\n" }), step: "tests" });
      ctx.state.close.resume = { step, names };
      return listOf(ctx);
    };
    const listed = (qa: string): string[] => ["completed | Final review", "in_progress | Final test run", `${qa} | Write QA scenarios`, "pending | Finalize"];
    assert.deepEqual(entries("writers", ["qa"]), listed("pending"));
    assert.deepEqual(entries("writers", ["checks"]), listed("completed"));
    assert.deepEqual(entries("finalize", ["finalize"]), listed("completed"));
  });

  it("no config: no QA writer, no extensions", () => {
    assert.deepEqual(list(null), ["pending | Final review", "pending | Final test run", "pending | Finalize"]);
  });

  it("reads <root>/.claude/viber.yml", () => {
    assert.deepEqual(list("build:\n  rules: true\n  qa: true\n  extensions:\n    my-agent:\n"), [
      "pending | Final review",
      "pending | Final test run",
      "pending | Write QA scenarios",
      "pending | Run extensions",
      "pending | Finalize",
    ]);
  });

  it("the findings log: listed between the extensions and the finalizer with a candidate that is not refuted and build.memory on, only then", () => {
    const entries = (yaml: string, state: "open" | "refuted", step: "extensions" | "log" | "finalize" = "log"): string[] => {
      const ctx = fakeCtx({ fs: fakeFs({ [`${ROOT}/.claude/viber.yml`]: `build:\n  extensions:\n    my-agent:\n${yaml}` }), step });
      ctx.state.candidates = [{ kind: "minor", review: "T1", text: "- Minor | a | b | c | d", state }];
      return listOf(ctx).slice(2);
    };
    const listed = (...[ext, log, end]: string[]): string[] => [`${ext} | Run extensions`, `${log} | Write findings log`, `${end} | Finalize`];
    assert.deepEqual(entries("", "open", "extensions"), listed("in_progress", "pending", "pending"));
    assert.deepEqual(entries("", "open"), listed("completed", "in_progress", "pending"));
    assert.deepEqual(entries("", "open", "finalize"), listed("completed", "completed", "in_progress"));
    for (const without of [entries("  memory: false\n", "open", "finalize"), entries("", "refuted", "finalize")]) assert.deepEqual(without, ["completed | Run extensions", "in_progress | Finalize"]);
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
