/*
 * Characterization of the `before` filter of leftOf: the files the run answers for.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildTimeLine, decisionsOf, leftOf, markBuilt, phasesOf, renderOutcome } from "../../../../../viber/skills/spec-implementor/scripts/lib/build-state.ts";
import { fakeCtx, fakeFs, fakeGit, SPEC_DIR, WORK } from "../../../../fake-ports.ts";

describe("buildTimeLine", () => {
  const at = (s: number) => new Date(Date.UTC(2026, 0, 1) + s * 1000);
  it("hours, minutes and seconds from started; none with no started", () => {
    const started = at(0).toISOString();
    assert.deepEqual(buildTimeLine(started, at(42)), ["Build time: 42 s."]);
    assert.deepEqual(buildTimeLine(started, at(60)), ["Build time: 1 min 0 s."]);
    assert.deepEqual(buildTimeLine(started, at(3605)), ["Build time: 1 h 0 min 5 s."]);
    assert.deepEqual(buildTimeLine(undefined, at(5)), []);
  });
});

describe("leftOf", () => {
  const dirty = ["src/a.ts", "src/user.ts", "docs/_specs/run1/outcome.md", ".temp/x"];

  it("leaves out a path of before, the run directory and .temp/", () => {
    const ctx = fakeCtx({ git: fakeGit(dirty), before: ["src/user.ts"] });
    assert.deepEqual(leftOf(ctx), ["src/a.ts"]);
  });

  it("a state without before has no user files", () => {
    const ctx = fakeCtx({ git: fakeGit(dirty) });
    assert.equal(ctx.state.before, undefined);
    assert.deepEqual(leftOf(ctx), ["src/a.ts", "src/user.ts"]);
  });
});

describe("renderOutcome", () => {
  it("an issue: the Issue line under the title, a number as #<n>", () => {
    assert.equal(renderOutcome({ ...fakeCtx(), issue: "42" }), "# Outcome: Run\n\nIssue: #42\n\n## Tasks\n\n");
    assert.match(renderOutcome({ ...fakeCtx(), issue: "https://github.com/o/r/issues/4" }), /^Issue: https:\/\/github\.com\/o\/r\/issues\/4$/m);
  });

  it("no issue: no Issue line", () => {
    assert.equal(renderOutcome(fakeCtx()), "# Outcome: Run\n\n## Tasks\n\n");
  });
});

describe("renderOutcome phases", () => {
  it("copies the spec's Phases section verbatim to the end, up to the next section", () => {
    const fs = fakeFs({ [`${SPEC_DIR}/spec.md`]: "# S\n\n## Goal\n\ng\n\n## Phases\n\nShared\n\n### P1 - One\n- a\n\n" });
    assert.equal(renderOutcome(fakeCtx({ fs })), "# Outcome: Run\n\n## Tasks\n\n\n## Phases\n\nShared\n\n### P1 - One\n- a\n");
  });
});

describe("markBuilt", () => {
  it("no Phases section or every phase built: null", () => {
    assert.equal(markBuilt("# O\n\n### P1 - One\n"), null);
    assert.equal(markBuilt("## Phases\n\n### P1 - One (built)\n"), null);
  });

  it("marks only the first unbuilt heading inside the section", () => {
    assert.deepEqual(markBuilt("## Phases\n### P1 - A (built)\n### P2 - B\n### P3 - C\n## Next\n### P4 - D\n"), {
      text: "## Phases\n### P1 - A (built)\n### P2 - B (built)\n### P3 - C\n## Next\n### P4 - D\n",
      phase: "P2",
      next: true,
    });
    assert.equal(markBuilt("## Phases\n### P1 - A\n## Next\n### P2 - B\n")?.next, false);
  });

  it("a Phases section or a phase heading inside a code block is no phase", () => {
    assert.equal(markBuilt("## Contracts\n```\n## Phases\n### P1 - A\n```\n"), null);
    const text = "## Phases\n### P1 - A\n```\n### P2 - B\n## Next\n```\n### P3 - C\n";
    assert.deepEqual(markBuilt(text), { text: text.replace("P1 - A", "P1 - A (built)"), phase: "P1", next: true });
  });
});

describe("phasesOf", () => {
  it("skips a Phases heading inside a code block and runs past a fenced `## ` line", () => {
    assert.equal(phasesOf("## Contracts\n```\n## Phases\n### P1 - A\n```\n"), null);
    assert.deepEqual(phasesOf("```\n## Phases\n```\n## Phases\n### P1 - A\n```\n## X\n```\n## Next\n"), ["## Phases", "### P1 - A", "```", "## X", "```"]);
  });
});

describe("decisionsOf", () => {
  it("takes each DECISION line of the notes file once, as a decision note, and leaves out a known one", () => {
    const fs = fakeFs({ [`${WORK}/notes/T1.md`]: "tried x\nDECISION | the sort key | name, then id\r\n- DECISION | the cache | none \nDECISION | the sort key | name, then id\nDECISION | old | kept\n" });
    assert.deepEqual(decisionsOf(fakeCtx({ fs }), "notes/T1.md", ["- decision | old | kept"]), ["- decision | the sort key | name, then id", "- decision | the cache | none"]);
  });

  it("copies PROOF lines as proof notes", () => {
    const fs = fakeFs({
      [`${WORK}/notes/T2.md`]:
        "PROOF | DoD.2 | none | the guard exists at parse.ts:40\nDECISION | the cache | none\n- PROOF | DoD.2 | none | the guard exists at parse.ts:40\nPROOF | DoD.3 | none | known one\n",
    });
    assert.deepEqual(decisionsOf(fakeCtx({ fs }), "notes/T2.md", ["- proof | DoD.3 | none | known one"]), [
      "- proof | DoD.2 | none | the guard exists at parse.ts:40",
      "- decision | the cache | none",
    ]);
  });

  it("no notes file: none", () => {
    assert.deepEqual(decisionsOf(fakeCtx(), "notes/T1.md", []), []);
  });
});
