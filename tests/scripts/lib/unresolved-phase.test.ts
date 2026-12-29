/* The supplementary phase in unresolved-phase.ts: the text of a phases file and of an outcome. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { phasesFileOf } from "../../../viber/scripts/lib/phase-dir.ts";
import { withPhasesLine, withUnresolved, type Problem } from "../../../viber/scripts/lib/unresolved-phase.ts";

const RUN = { from: "P2", outcome: "# Outcome: a\n\n## Tasks\n", finished: true };
const TEST: Problem = { kind: "test", detail: "a.test.ts fails" };
const STOPPED: Problem = { kind: "stopped", detail: "QA" };
const TITLE = "Fix what the builds left unresolved";

describe("withUnresolved", () => {
  it("appends a new phase after the highest number, a fenced heading not counted", () => {
    const text = "### P1 - one (built)\n\n```\n### P9 - fenced\n```\n\n### P2 - two (built)\n\n- x\n\n";
    assert.equal(withUnresolved(text, [TEST, STOPPED], RUN), `${text.trimEnd()}\n\n### P3 - ${TITLE}\n\n- test | a.test.ts fails | from P2\n- stopped | QA | from P2\n`);
  });

  it("fills the unbuilt phase of that title wherever it stands, a line already there not added again", () => {
    const text = `### P1 - one (built)\n\n### P2 - ${TITLE}\n\n- test | a.test.ts fails | from P2\n\n### P3 - three\n\n- y\n`;
    const filled = text.replace("from P2\n", "from P2\n- stopped | QA | from P2\n");
    assert.equal(withUnresolved(text, [TEST, STOPPED], RUN), filled);
    assert.equal(withUnresolved(filled, [TEST, STOPPED], RUN), null);
  });

  it("a built phase of that title is followed by a new one, a line of the built one recorded again", () => {
    const text = `### P1 - one (built)\n\n### P2 - ${TITLE} (built)\n\n- stopped | QA | from P2\n`;
    assert.equal(withUnresolved(text, [STOPPED], RUN), `${text}\n### P3 - ${TITLE}\n\n- stopped | QA | from P2\n`);
  });

  it("folds a problem of several lines into one", () => {
    const text = withUnresolved("### P1 - one (built)\n", [{ kind: "important", detail: "a.ts:1 | broken\r\n  ```\n### P7 - x\n  ```\n" }], RUN);
    assert.equal(text, `### P1 - one (built)\n\n### P2 - ${TITLE}\n\n- important | a.ts:1 | broken \`\`\` ### P7 - x \`\`\` | from P2\n`);
  });

  it("closes a code block left open, so that a second call finds the phase", () => {
    const text = withUnresolved("### P1 - one (built)\n\n```\ncode\n", [TEST], RUN);
    assert.equal(text, `### P1 - one (built)\n\n\`\`\`\ncode\n\`\`\`\n\n### P2 - ${TITLE}\n\n- test | a.test.ts fails | from P2\n`);
    assert.equal(withUnresolved(text, [TEST], RUN), null);
  });

  it("closes a block left open with its own fence, and leaves a closed one that holds a shorter fence", () => {
    const added = `\n### P2 - ${TITLE}\n\n- test | a.test.ts fails | from P2\n`;
    const open = "### P1 - one (built)\n\n````md\n```\n";
    assert.equal(withUnresolved(open, [TEST], RUN), `${open}\`\`\`\`\n${added}`);
    assert.equal(withUnresolved(`${open}\`\`\`\`\n`, [TEST], RUN), `${open}\`\`\`\`\n${added}`);
  });

  it("no phases file: made for a problem or an unfinished run, P1 built only for a run closed in full", () => {
    const open = { ...RUN, finished: false };
    const phase = `\n### P2 - ${TITLE}\n\n- stopped | QA | from P2\n`;
    assert.equal(withUnresolved(null, [], RUN), null);
    assert.equal(withUnresolved(null, [STOPPED], RUN), `### P1 - Outcome: a (built)\n${phase}`);
    assert.equal(withUnresolved(null, [STOPPED], open), `### P1 - Outcome: a\n${phase}`);
    assert.equal(withUnresolved(null, [], open), "### P1 - Outcome: a\n");
  });

  it("keeps the line ends of a CRLF file", () => {
    assert.equal(withUnresolved("### P1 - one (built)\r\n", [STOPPED], RUN), `### P1 - one (built)\r\n\r\n### P2 - ${TITLE}\r\n\r\n- stopped | QA | from P2\r\n`);
  });
});

describe("withPhasesLine", () => {
  it("adds the line after the title, and after the Issue line when there is one", () => {
    assert.equal(withPhasesLine("# Outcome: a\n\n## Tasks\n", "docs/a/phases.md"), "# Outcome: a\n\nPhases: docs/a/phases.md\n\n## Tasks\n");
    assert.equal(withPhasesLine("# Outcome: a\n\nIssue: #4\n\n## Summary\n", "docs/a/phases.md"), "# Outcome: a\n\nIssue: #4\nPhases: docs/a/phases.md\n\n## Summary\n");
  });

  it("leaves an outcome that has the line; one quoted in a later section does not count", () => {
    const has = "# Outcome: a\n\nPhases: docs/a/phases.md\n\n## Tasks\n";
    assert.equal(withPhasesLine(has, "docs/a/phases.md"), has);
    assert.equal(withPhasesLine("# Outcome: a\n\n## Notes\n\nPhases: x\n", "docs/a/phases.md"), "# Outcome: a\n\nPhases: docs/a/phases.md\n\n## Notes\n\nPhases: x\n");
  });
});

describe("phasesFileOf", () => {
  it("beside a phase directory, inside a run directory of the old layout", () => {
    assert.equal(phasesFileOf("docs/specs/c/P1-2"), "docs/specs/c/phases.md");
    assert.equal(phasesFileOf("docs/specs/2026-01-01-00-00-00_a"), "docs/specs/2026-01-01-00-00-00_a/phases.md");
  });
});
