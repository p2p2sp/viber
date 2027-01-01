/*
 * log-candidates.ts: what a build keeps for its log, read from findings, judgements and the lines of a coder's notes.
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { findingCandidates, judgedTests, reportedIn, settledAs, withCandidates, type Candidate } from "../../../viber/scripts/lib/log-candidates.ts";

const BUG = "- Critical | a.ts:1 | Bug | x | y";
const TRAP: Candidate = { kind: "trap", path: "-", text: "the API caps pages at 50" };

test("the severities of the reviews become the kinds of the log, important and Critical one kind", () => {
  const texts = [BUG, "- important | a.ts:2 | b", "- Minor | a.ts:3 | Docs | c | d", "- pre_existing | a.ts:4 | e", "- Nit | a.ts:5 | f", "- nit | a.ts:6 | g"];
  const found = findingCandidates("final", texts);
  assert.deepEqual(found.map(({ kind }) => kind), ["critical", "critical", "minor", "pre-existing", "nit", "nit"]);
  assert.deepEqual(found[0], { kind: "critical", review: "final", text: BUG, state: "open" });
});

test("a candidate stands once, the later state of a finding in place of the earlier, the same finding of another review beside it", () => {
  const known = withCandidates([], [...findingCandidates("T1", [`${BUG}\n  quote`]), TRAP]);
  const all = withCandidates(known, [TRAP, ...findingCandidates("T1", [BUG], "fixed"), ...findingCandidates("T2", [BUG])]);
  assert.deepEqual(all, [{ kind: "critical", review: "T1", text: BUG, state: "fixed" }, TRAP, { kind: "critical", review: "T2", text: BUG, state: "open" }]);
});

test("a repair settles the open findings it was handed, never one settled before", () => {
  const known = [...findingCandidates("T1", [BUG], "refuted"), ...findingCandidates("T2", [BUG]), ...findingCandidates("T2", ["- Nit | b.ts:1 | n"])];
  assert.deepEqual(settledAs(known, [BUG], "fixed").map((each) => "state" in each && each.state), ["refuted", "fixed", "open"]);
});

test("the three line forms are read with a bullet, blanks and a carriage return around them", () => {
  const text = "- CAUSE | src/a.ts | the cache outlives the session \r\n  TRAP|-|the API caps pages at 50\r\n* INSTRUCTION | ./docs\\CLAUDE.md | run `a | b` first | b is gone\r\n";
  assert.deepEqual(reportedIn(text), [
    { kind: "cause", path: "src/a.ts", text: "the cache outlives the session" },
    TRAP,
    { kind: "instruction", path: "docs/CLAUDE.md", quote: "run `a | b` first", actual: "b is gone" },
  ]);
});

test("a line off the form is skipped, a decision is none", () => {
  const text = "CAUSE | src/a.ts\nTRAP | | no path\nTRAP | - |\nINSTRUCTION | CLAUDE.md | quote alone\nINSTRUCTION | - | q | a\nDECISION | open | chosen\nthe CAUSE | a.ts | in prose\n";
  assert.deepEqual(reportedIn(text), []);
});

test("the tests judged old or unstable are kept, a parallel one is not", () => {
  const judged = ["A | old | fails at base", "B | parallel | another session", "C | unstable | passes alone"];
  assert.deepEqual(judgedTests(judged), [
    { kind: "test", path: "-", text: "A | old | fails at base" },
    { kind: "test", path: "-", text: "C | unstable | passes alone" },
  ]);
});
