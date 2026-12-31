/*
 * qaPaths: the record filter of the files the QA writer of a build wrote.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { qaPaths } from "../../../../../viber/skills/full-implementor/scripts/lib/build-growth.ts";
import { fakeCtx, fakeFs, fakeGit, NAME, OWNED, ROOT } from "../../../../fake-ports.ts";

describe("qaPaths: the files the QA writer's step takes (R14)", () => {
  const kept = `${ROOT}/.temp/viber/${NAME}/record.json`;
  const record = `${ROOT}/.temp/viber/records/s1`;
  const line = (path: string): string => `${ROOT}/${path}\n`;
  const QA = "docs/specs/run1/P1/qa.md";
  const SPEC = "docs/specs/run1/P1/spec.md";

  /** A record holding `early` when the step was entered and `late` after it; `withRecord` false leaves record.json out. */
  function recorded(early: string[], late: string[], dirty: string[], before?: string[], withRecord = true) {
    const fs = fakeFs(withRecord ? { [kept]: JSON.stringify({ record: "s1", marks: { writers: early.length } }), [record]: OWNED + [...early, ...late].map(line).join("") } : {});
    return fakeCtx({ fs, git: fakeGit(dirty), before });
  }

  it("R14.4: qa.md of the run directory recorded since the entry or named by FILES: is taken, one recorded before the entry or by neither is not, no other file ever", () => {
    assert.deepEqual(qaPaths(recorded([], [QA, SPEC], [QA, SPEC]), [SPEC]), [QA]);
    const early = recorded([QA], [], [QA, SPEC]);
    assert.deepEqual(qaPaths(early, [SPEC]), []);
    assert.deepEqual(qaPaths(early, [QA]), [QA]);
  });

  it("DoD.5: a file of before is never taken, whatever the record and FILES: say", () => {
    assert.deepEqual(qaPaths(recorded([], [QA], [QA], [QA]), [QA]), []);
  });

  it("DoD.6 (R7): with no readable record.json only the files FILES: named count", () => {
    const ctx = recorded([], [], [QA], undefined, false);
    assert.deepEqual(qaPaths(ctx, [QA]), [QA]);
    assert.deepEqual(qaPaths(ctx, []), []);
  });

  it("DoD.6: a record never marked at the entry of the step records nothing since", () => {
    const fs = fakeFs({ [kept]: JSON.stringify({ record: "s1" }), [record]: OWNED + line(QA) });
    assert.deepEqual(qaPaths(fakeCtx({ fs, git: fakeGit([QA]) }), []), []);
  });
});
