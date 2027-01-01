/* What a build leaves unresolved in unresolved-phase.ts: the text of a phases file and of an outcome. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { phasesFileOf } from "../../../viber/scripts/lib/phase-dir.ts";
import { recordedLine, recordedLines, withPhasesLine, withUnresolved, type Problem } from "../../../viber/scripts/lib/unresolved-phase.ts";

const RUN = { from: "P2", phase: 2, outcome: "# Outcome: a\n\n## Tasks\n", finished: true };
const TEST: Problem = { kind: "test", detail: "a.test.ts fails" };
const STOPPED: Problem = { kind: "stopped", detail: "QA" };
const NIT: Problem = { kind: "Nit", detail: "a.ts:1 | a name" };
const MINOR: Problem = { kind: "Minor", detail: "a.ts:2 | a guard" };
const OLD: Problem = { kind: "pre_existing", detail: "b.ts:3 | an old bug" };
const TITLE = "Fix what the builds left unresolved";
const recorded = (phase: string): string => `Recorded at the start of the phase ${phase}: its plan fixes them first.`;
const LIST = "- test | a.test.ts fails | from P2\n- stopped | QA | from P2\n";

describe("recordedLines", () => {
  it("counts the problems the phase does not hold, and is empty when none is recorded", () => {
    const text = `### P2 - ${TITLE} (built)\n`;
    const all = [TEST, MINOR, NIT, OLD, OLD];
    const made = withUnresolved(text, all, RUN) ?? "";
    assert.deepEqual(recordedLines(made, all, "P2"), [recorded(`P3 - ${TITLE}`), "Not recorded there, so no plan fixes them: 1 Minor, 1 Nit, 2 pre_existing."]);
    assert.deepEqual(recordedLines(made, [TEST], "P2"), [recorded(`P3 - ${TITLE}`)]);
    assert.deepEqual(recordedLines(text, all, "P2"), []);
  });
});

describe("withUnresolved", () => {
  it("lists every kind but pre_existing at the start of the next unbuilt phase, a later one waiting untouched", () => {
    const text = "# Phases\n\n### P1 - one (built)\n\n- a\n\n### P2 - two (built)\n\n- b\n\n### P3 - three\n\n- c\n- d\n\n### P4 - four\n\n- e\n";
    const kinds: Problem["kind"][] = ["Critical", "important", "Minor", "Nit", "test", "conflict", "stopped", "unreviewed"];
    const list = kinds.map((kind) => `- ${kind} | x | from P2\n`).join("");
    const written = withUnresolved(text, [OLD, ...kinds.map((kind): Problem => ({ kind, detail: "x" }))], RUN);
    assert.equal(written, text.replace("three\n\n", `three\n\n${list}\n`));
    assert.equal(recordedLine(written ?? "", "P2"), recorded("P3 - three"));
    assert.equal(recordedLine(written ?? "", "P1"), null);
    assert.equal(recordedLine(text, "P2"), null);
  });

  it("a second build adds its lines after the list at the start and repeats no line of the phase", () => {
    const text = `### P1 - one (built)\n\n### P2 - two (built)\n\n### P3 - three\n\n- Nit | a.ts:1 | a name | from P1\n\n- c\n- stopped | QA | from P2\n`;
    const written = withUnresolved(text, [TEST, STOPPED, TEST], RUN);
    assert.equal(written, text.replace("from P1\n", "from P1\n- test | a.test.ts fails | from P2\n"));
    assert.equal(withUnresolved(written, [TEST, STOPPED], RUN), null);
  });

  it("one blank line after the heading and one after the list, whatever the phase held there", () => {
    const shaped = `### P3 - three\n\n${LIST}\n- c\n\n### P4 - four\n`;
    assert.equal(withUnresolved("### P3 - three\n- c\n\n### P4 - four\n", [TEST, STOPPED], RUN), shaped);
    assert.equal(withUnresolved("### P3 - three\n\n\n\n- c\n\n### P4 - four\n", [TEST, STOPPED], RUN), shaped);
    assert.equal(withUnresolved("### P3 - three\n- test | a.test.ts fails | from P2\n- c\n\n### P4 - four\n", [STOPPED], RUN), shaped);
    assert.equal(withUnresolved("### P3 - three\n### P4 - four\n", [TEST, STOPPED], RUN), `### P3 - three\n\n${LIST}\n### P4 - four\n`);
    assert.equal(withUnresolved("### P3 - three\n", [TEST, STOPPED], RUN), `### P3 - three\n\n${LIST}`);
  });

  it("no unbuilt phase left: a new one at the end after the highest number", () => {
    const text = "### P1 - one (built)\n\n### P2 - two (built)\n\n- x\n\n";
    assert.equal(withUnresolved(text, [TEST, STOPPED], RUN), `${text.trimEnd()}\n\n### P3 - ${TITLE}\n\n${LIST}`);
    assert.equal(recordedLine(withUnresolved(text, [TEST], RUN) ?? "", "P2"), recorded(`P3 - ${TITLE}`));
  });

  it("a Nit joins a list and opens no phase: alone with no unbuilt phase left it is not recorded", () => {
    const text = "### P1 - one (built)\n\n### P2 - two (built)\n";
    assert.equal(withUnresolved(text, [NIT], RUN), null);
    assert.equal(withUnresolved(text, [NIT, OLD], RUN), null);
    assert.equal(withUnresolved(null, [NIT], RUN), null);
    assert.equal(withUnresolved(text, [NIT, MINOR], RUN), `${text}\n### P3 - ${TITLE}\n\n- Nit | a.ts:1 | a name | from P2\n- Minor | a.ts:2 | a guard | from P2\n`);
    assert.equal(withUnresolved(`${text}\n### P3 - three\n`, [NIT], RUN), `${text}\n### P3 - three\n\n- Nit | a.ts:1 | a name | from P2\n`);
    assert.equal(withUnresolved(null, [NIT], { ...RUN, finished: false }), "### P1 - Outcome: a\n\n- Nit | a.ts:1 | a name | from P2\n");
  });

  it("pre_existing findings are never listed and open no phase", () => {
    assert.equal(withUnresolved("### P1 - one (built)\n", [OLD], RUN), null);
    assert.equal(withUnresolved("### P1 - one (built)\n\n### P2 - two\n", [OLD], RUN), null);
    assert.equal(withUnresolved(null, [OLD], RUN), null);
  });

  it("a fix phase lists neither its Nit nor its Minor findings, its failing test opens a further one", () => {
    const text = `### P1 - one (built)\n\n### P2 - ${TITLE} (built)\n\n- stopped | QA | from P1\n`;
    assert.equal(withUnresolved(text, [NIT, MINOR, OLD], RUN), null);
    assert.equal(withUnresolved(text, [NIT, TEST, MINOR], RUN), `${text}\n### P3 - ${TITLE}\n\n- test | a.test.ts fails | from P2\n`);
    // Another phase of that title does not make the run's own one of fixes, nor does a phase unknown.
    assert.equal(withUnresolved(text, [NIT, MINOR], { ...RUN, phase: 1 }), `${text}\n### P3 - ${TITLE}\n\n- Nit | a.ts:1 | a name | from P2\n- Minor | a.ts:2 | a guard | from P2\n`);
    assert.equal(withUnresolved(text, [MINOR], { ...RUN, phase: null }), `${text}\n### P3 - ${TITLE}\n\n- Minor | a.ts:2 | a guard | from P2\n`);
  });

  it("an unfinished fix phase, still the first unbuilt one, takes its own test at its start and no Nit", () => {
    const text = `### P1 - one (built)\n\n### P2 - ${TITLE}\n\n- stopped | QA | from P1\n`;
    assert.equal(withUnresolved(text, [NIT, TEST], { ...RUN, finished: false }), `${text}- test | a.test.ts fails | from P2\n`);
  });

  it("an unfinished run whose own phase is the first unbuilt one: the list stands at its start", () => {
    const text = "### P1 - one (built)\n\n### P2 - two\n\n- b\n\n### P3 - three\n";
    const written = withUnresolved(text, [NIT, STOPPED], { ...RUN, finished: false });
    assert.equal(written, text.replace("- b\n", "- Nit | a.ts:1 | a name | from P2\n- stopped | QA | from P2\n\n- b\n"));
    assert.equal(recordedLine(written ?? "", "P2"), recorded("P2 - two"));
  });

  it("a run abandoned after its close was cut off repeats no line that close recorded with its phase built", () => {
    const text = `### P1 - one (built)\n\n### P2 - two\n\n### P3 - ${TITLE}\n\n- stopped | QA | from P2\n`;
    assert.equal(withUnresolved(text, [STOPPED], { ...RUN, finished: false }), null);
    assert.equal(recordedLine(text, "P2"), recorded(`P3 - ${TITLE}`));
    assert.equal(withUnresolved(text, [STOPPED, TEST], { ...RUN, finished: false }), text.replace("two\n", "two\n\n- test | a.test.ts fails | from P2\n"));
  });

  it("folds a problem of several lines into one", () => {
    const text = withUnresolved("### P1 - one (built)\n", [{ kind: "important", detail: "a.ts:1 | broken\r\n  ```\n### P7 - x\n  ```\n" }], RUN);
    assert.equal(text, `### P1 - one (built)\n\n### P2 - ${TITLE}\n\n- important | a.ts:1 | broken \`\`\` ### P7 - x \`\`\` | from P2\n`);
  });

  it("a heading inside a code block is no phase: neither the next one nor the end of one, nor counted", () => {
    const text = "### P1 - one (built)\n\n```\n### P9 - fenced\n```\n\n### P2 - two\n\n```\n### P3 - quoted\n```\n- stopped | QA | from P2\n";
    assert.equal(withUnresolved(text, [TEST, STOPPED], RUN), text.replace("two\n\n", "two\n\n- test | a.test.ts fails | from P2\n\n"));
    assert.equal(withUnresolved(text.replace("P2 - two", "P2 - two (built)"), [TEST], RUN), `${text.replace("P2 - two", "P2 - two (built)")}\n### P3 - ${TITLE}\n\n- test | a.test.ts fails | from P2\n`);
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

  it("a block left open in the unbuilt phase is closed below the list at its start", () => {
    assert.equal(withUnresolved("### P1 - one\n\n- a\n```\ncode\n", [TEST], RUN), "### P1 - one\n\n- test | a.test.ts fails | from P2\n\n- a\n```\ncode\n```\n");
  });

  it("no phases file: made for a line to record or an unfinished run, P1 built only for a run closed in full", () => {
    const open = { ...RUN, finished: false };
    assert.equal(withUnresolved(null, [], RUN), null);
    assert.equal(withUnresolved(null, [STOPPED], RUN), `### P1 - Outcome: a (built)\n\n### P2 - ${TITLE}\n\n- stopped | QA | from P2\n`);
    assert.equal(withUnresolved(null, [STOPPED], open), "### P1 - Outcome: a\n\n- stopped | QA | from P2\n");
    assert.equal(withUnresolved(null, [], open), "### P1 - Outcome: a\n");
    assert.equal(withUnresolved(null, [OLD], open), "### P1 - Outcome: a\n");
  });

  it("keeps the line ends of a CRLF file", () => {
    assert.equal(withUnresolved("### P1 - one (built)\r\n", [STOPPED], RUN), `### P1 - one (built)\r\n\r\n### P2 - ${TITLE}\r\n\r\n- stopped | QA | from P2\r\n`);
    const written = withUnresolved("### P1 - one (built)\r\n\r\n### P2 - two\r\n\r\n- stopped | QA | from P1\r\n\r\n- b\r\n", [STOPPED, TEST], RUN);
    assert.equal(written, "### P1 - one (built)\r\n\r\n### P2 - two\r\n\r\n- stopped | QA | from P1\r\n- stopped | QA | from P2\r\n- test | a.test.ts fails | from P2\r\n\r\n- b\r\n");
    assert.equal(recordedLine(written ?? "", "P2"), recorded("P2 - two"));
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
