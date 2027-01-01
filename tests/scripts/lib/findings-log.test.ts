/*
 * findings-log.ts: the log file of a build, from its candidates and the lines the log writer answers them with.
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { isLogFile, judgeLog, logFile, logReport, startLog, type LogStep } from "../../../viber/scripts/lib/findings-log.ts";
import { isFinding, type Candidate } from "../../../viber/scripts/lib/log-candidates.ts";
import { readLog } from "../../../viber/scripts/lib/memory-log.ts";
import { fakeFs, type FakeFs } from "../../fake-ports.ts";

const CHANGE = "2026-12-31-20-34-37_login";
const RUN = { root: "/r", build: `${CHANGE}-P2`, work: "/r/docs/work" };
const LOG = "/r/.claude/memory/log";
const FILE = `${LOG}/${CHANGE}-P2.md`;
const NOW = new Date(2027, 0, 1, 0, 30);
const TAIL = `${CHANGE}-P2 | 2027-01-01`;

type FindingKind = "critical" | "minor" | "pre-existing" | "nit";
const finding = (text: string, state: "open" | "fixed" | "refuted" = "open", kind: FindingKind = "critical"): Candidate => ({ kind, review: "T1", text, state });
const coded = (kind: "test" | "cause" | "trap", text: string): Candidate => ({ kind, path: "src/a.ts", text });
const INSTRUCTION: Candidate = { kind: "instruction", path: "CLAUDE.md", quote: "Run make first", actual: "there is no Makefile" };

/** What a brief says: its lines and the candidates file it names. */
const briefOf = (fs: FakeFs, lines: string[]): string => [...lines, fs.readText(lines.find((line) => line.startsWith("candidates: "))?.slice(12) ?? "") ?? ""].join("\n");

/** Writes the writer's answer where the brief asks for it and judges it. */
function answered(fs: FakeFs, candidates: Candidate[], sent: { step: LogStep; lines: string[] }, answer: string[]): ReturnType<typeof judgeLog> {
  fs.writeText(sent.lines.find((line) => line.startsWith("out: "))?.slice(5) ?? "", `${answer.join("\n")}\n`);
  return judgeLog(fs, RUN, JSON.parse(JSON.stringify(sent.step)), candidates, NOW);
}

function judged(candidates: Candidate[], answer: string[], fs = fakeFs()): { fs: FakeFs; result: ReturnType<typeof judgeLog> } {
  const sent = startLog(fs, RUN, candidates);
  assert.ok(sent);
  return { fs, result: answered(fs, candidates, sent, answer) };
}

const entries = (fs: FakeFs): string[] => (fs.readText(FILE) ?? "").split("\n").filter((line) => line.startsWith("- "));
/** `<class> | <kind> | <state>` of each entry saved. */
const saved = (fs: FakeFs): string[] => entries(fs).map((line) => line.slice(2).split(" | ")).map(([name, kind, , state]) => `${name} | ${kind} | ${state}`);

for (const [build, file] of [
  [`docs/specs/2026/${CHANGE}/P1`, `${CHANGE}-P1.md`],
  [`/r/docs/specs/2026/${CHANGE}/P2-3`, `${CHANGE}-P2-3.md`],
  [`docs/specs/${CHANGE}`, `${CHANGE}.md`],
  [`${CHANGE}-P2`, `${CHANGE}-P2.md`],
])
  test(`the log file of ${build} is ${file}`, () => assert.equal(logFile(build), `.claude/memory/log/${file}`));

test("only a markdown file right in the log directory is a log file", () => {
  assert.deepEqual([".claude/memory/log.md", ".claude/memory/log/a.md", ".claude/memory/log/old/a.md", ".claude/memory/log/notes.txt"].filter(isLogFile), [".claude/memory/log/a.md"]);
});

test("the writer gets every candidate but the refuted ones", () => {
  const fs = fakeFs();
  const sent = startLog(fs, RUN, [finding("- Critical | a.ts:1 | kept"), finding("- Critical | b.ts:1 | disputed", "refuted"), coded("trap", "the API caps pages"), INSTRUCTION]);
  assert.ok(sent);
  const brief = briefOf(fs, sent.lines);
  for (const text of ["a.ts:1 | kept", "the API caps pages", "Run make first", "there is no Makefile"]) assert.ok(brief.includes(text), text);
  assert.ok(!brief.includes("disputed"));
});

test("there is nothing to log without candidates or with refuted ones alone", () => {
  assert.equal(startLog(fakeFs(), RUN, []), null);
  assert.equal(startLog(fakeFs(), RUN, [finding("- Critical | a.ts:1 | x", "refuted")]), null);
});

test("the brief names the classes of every log file once and nothing else of them", () => {
  const fs = fakeFs({
    [`${LOG}/one-P1.md`]: "- stale-cache-entry | cause | src/secret.ts | fixed | The cache lied | one-P1 | 2026-12-01\n- missing-null-check | nit | - | open | Nobody looked | one-P1 | 2026-12-01\n",
    [`${LOG}/two.md`]: "- stale-cache-entry | trap | src/other.ts | open | Again it lied | two | 2026-12-02\r\n",
  });
  const sent = startLog(fs, RUN, [coded("trap", "x")]);
  assert.ok(sent);
  const brief = briefOf(fs, sent.lines);
  assert.equal(brief.match(/stale-cache-entry/g)?.length, 1);
  assert.equal(brief.match(/missing-null-check/g)?.length, 1);
  assert.doesNotMatch(brief, /secret|other\.ts|lied|looked|one-P1|2026-12-0/);
});

test("an entry is saved with the build and the local day, its path relative to the repository", () => {
  const { fs, result } = judged([coded("cause", "x")], ["- LOG | 1 | stale-cache-entry | cause | /r/src/a.ts:12 | fixed | The cache outlived the session \r"]);
  assert.equal(result.kind, "done");
  assert.deepEqual(entries(fs), [`- stale-cache-entry | cause | src/a.ts | fixed | The cache outlived the session | ${TAIL}`]);
});

test("an entry of a file whose path has curly braces or a semicolon is saved under that path", () => {
  const { fs } = judged([finding("x")], ["LOG | 1 | some-class | critical | {{cookiecutter.name}}/a;b.py | open | It broke"]);
  assert.deepEqual(entries(fs), [`- some-class | critical | {{cookiecutter.name}}/a;b.py | open | It broke | ${TAIL}`]);
});

for (const [candidate, written, state] of [
  [coded("cause", "x"), "open", "fixed"],
  [coded("test", "x"), "fixed", "open"],
  [coded("trap", "x"), "fixed", "open"],
  [INSTRUCTION, "fixed", "open"],
  [finding("- Critical | a.ts:1 | x", "fixed"), "open", "fixed"],
  [finding("- Nit | a.ts:1 | x", "open", "nit"), "fixed", "open"],
] as const)
  test(`the state of a ${candidate.kind} entry written as ${written} is saved as ${state}`, () => {
    const { fs } = judged([candidate], [`LOG | 1 | some-class | ${candidate.kind} | src/a.ts | ${written} | It broke`, "CORRECTION | 1 | Drop it"]);
    assert.deepEqual(saved(fs), [`some-class | ${candidate.kind} | ${state}`]);
  });

test("entries of one class and path become the first by kind, open before fixed in one kind; another path stays apart", () => {
  const candidates = [finding("a", "fixed", "minor"), finding("b", "open", "minor"), finding("c", "fixed"), coded("cause", "d"), finding("e", "fixed", "nit"), finding("f", "open", "nit")];
  const line = (at: number, name: string, kind: string, path: string): string => `LOG | ${at} | ${name} | ${kind} | ${path} | open | Sentence ${at}`;
  const { fs, result } = judged(candidates, [
    line(1, "first-class", "minor", "a.ts"),
    line(2, "first-class", "minor", "a.ts"),
    line(3, "second-class", "critical", "a.ts"),
    line(4, "second-class", "cause", "a.ts"),
    line(5, "first-class", "nit", "b.ts"),
    line(6, "first-class", "nit", "a.ts"),
  ]);
  assert.deepEqual(entries(fs), [
    `- second-class | cause | a.ts | fixed | Sentence 4 | ${TAIL}`,
    `- first-class | minor | a.ts | open | Sentence 2 | ${TAIL}`,
    `- first-class | nit | b.ts | fixed | Sentence 5 | ${TAIL}`,
  ]);
  assert.equal(logReport(candidates, result.step).missed, 0);
});

test("of more than ten entries the first ten of the order are saved and the others are missed", () => {
  const candidates = [
    finding("a", "open", "nit"),
    finding("b", "open", "pre-existing"),
    finding("c", "open", "minor"),
    coded("test", "d"),
    finding("e", "fixed"),
    finding("f", "fixed"),
    coded("trap", "g"),
    coded("trap", "h"),
    coded("cause", "i"),
    coded("cause", "j"),
    INSTRUCTION,
    finding("l"),
  ];
  const { fs, result } = judged(candidates, [...candidates.map((each, at) => `LOG | ${at + 1} | class-${at + 1} | ${each.kind} | a.ts | open | It broke`), "CORRECTION | 11 | Drop it"]);
  assert.deepEqual(saved(fs), [
    "class-12 | critical | open",
    "class-11 | instruction | open",
    "class-9 | cause | fixed",
    "class-10 | cause | fixed",
    "class-7 | trap | open",
    "class-8 | trap | open",
    "class-5 | critical | fixed",
    "class-6 | critical | fixed",
    "class-4 | test | open",
    "class-3 | minor | open",
  ]);
  assert.equal(logReport(candidates, result.step).missed, 2);
});

test("more than ten open critical entries are all saved and nothing else", () => {
  const candidates = [coded("trap", "t"), ...Array.from({ length: 11 }, (_, at) => finding(`c${at}`))];
  const { fs, result } = judged(candidates, candidates.map((each, at) => `LOG | ${at + 1} | class-${at + 1} | ${each.kind} | a.ts | open | It broke`));
  assert.equal(saved(fs).length, 11);
  assert.ok(saved(fs).every((entry) => entry.endsWith("critical | open")));
  assert.equal(logReport(candidates, result.step).missed, 1);
});

test("a sentence of 160 characters is saved", () => {
  const { fs } = judged([coded("trap", "x")], [`LOG | 1 | some-class | trap | - | open | ${"ż".repeat(160)}`]);
  assert.equal(entries(fs).length, 1);
});

for (const [what, rest] of [
  ["a sentence of 161 characters", `some-class | trap | - | open | ${"a".repeat(161)}`],
  ["a backtick", "some-class | trap | - | open | The `cache` broke"],
  ["a curly brace", "some-class | trap | - | open | The {cache broke"],
  ["a semicolon", "some-class | trap | - | open | It broke; twice"],
  ["an arrow", "some-class | trap | - | open | A => B broke"],
  ["a call", "some-class | trap | - | open | The run() broke"],
  ["a | in its sentence", "some-class | trap | - | open | It broke | twice"],
  ["an unknown kind", "some-class | bug | - | open | It broke"],
  ["an unknown state", "some-class | trap | - | closed | It broke"],
  ["a field too few", "some-class | trap | open | It broke"],
  ["an empty sentence", "some-class | trap | - | open | "],
  ["a class of one word", "cache | trap | - | open | It broke"],
  ["a class of six words", "a-b-c-d-e-f | trap | - | open | It broke"],
  ["a path outside the repository", "some-class | trap | /home/me/a.ts | open | It broke"],
])
  test(`an entry with ${what} is not saved and goes back`, () => {
    const { fs, result } = judged([coded("trap", "x")], [`LOG | 1 | ${rest}`]);
    assert.equal(result.kind, "again");
    assert.equal(fs.readText(FILE), null);
  });

test("the first return saves the valid entries and sends the others back with their reasons, the second skips what is still wrong", () => {
  const fs = fakeFs();
  const candidates = [coded("trap", "valid one"), coded("trap", "long one"), coded("trap", "code one"), coded("trap", "silent one")];
  const first = judged(candidates, ["LOG | 1 | first-class | trap | - | open | It broke", `LOG | 2 | second-class | trap | - | open | ${"a".repeat(170)}`, "LOG | 3 | third-class | trap | - | open | It broke; twice"], fs).result;
  assert.deepEqual(saved(fs), ["first-class | trap | open"]);
  assert.ok(first.kind === "again");
  const brief = briefOf(fs, first.lines);
  for (const text of ["long one", "a".repeat(170), "170 characters", "code one", "It broke; twice", "code characters", "silent one"]) assert.ok(brief.includes(text), text);
  assert.ok(!brief.includes("valid one"));
  assert.equal(logReport(candidates, first.step).missed, 3);

  const second = answered(fs, candidates, first, ["LOG | 2 | second-class | trap | - | open | It is short", "LOG | 3 | third-class | trap | - | open | It broke; again"]);
  assert.equal(second.kind, "done");
  assert.deepEqual(saved(fs), ["first-class | trap | open", "second-class | trap | open"]);
  assert.equal(logReport(candidates, second.step).missed, 2);
});

test("the corrected entries fall under the same limit as the earlier ones", () => {
  const fs = fakeFs();
  const candidates = [...Array.from({ length: 10 }, (_, at) => finding(`n${at}`, "open", "nit")), finding("late")];
  const first = judged(candidates, candidates.slice(0, 10).map((_, at) => `LOG | ${at + 1} | class-${at + 1} | nit | - | open | It broke`), fs).result;
  assert.ok(first.kind === "again");
  const second = answered(fs, candidates, first, ["LOG | 11 | class-11 | critical | - | open | It broke"]);
  assert.equal(saved(fs).length, 10);
  assert.equal(saved(fs)[0], "class-11 | critical | open");
  assert.equal(logReport(candidates, second.step).missed, 1);
});

test("what the writer names as left out is neither sent back nor missed", () => {
  const candidates = [coded("trap", "x"), finding("y")];
  const { fs, result } = judged(candidates, ["SKIP | 1 | a comment says it", "LOG | 2 | some-class | critical | - | open | It broke"]);
  assert.equal(result.kind, "done");
  assert.equal(saved(fs).length, 1);
  assert.equal(logReport(candidates, result.step).missed, 0);
});

test("saving a build again replaces its file, with no entry left removes it, and leaves those of other builds", () => {
  const other = "- old-class | nit | - | open | It broke | other-P1 | 2026-12-01\n";
  const fs = fakeFs({ [`${LOG}/other-P1.md`]: other, [FILE]: "- gone-class | nit | - | open | It broke | x | 2026-12-01\n" });
  judged([coded("trap", "x")], ["LOG | 1 | new-class | trap | - | open | It broke"], fs);
  assert.deepEqual(saved(fs), ["new-class | trap | open"]);
  judged([coded("trap", "x")], ["SKIP | 1 | a comment says it"], fs);
  assert.equal(fs.readText(FILE), null);
  assert.equal(fs.readText(`${LOG}/other-P1.md`), other);
});

test("entries the disk refused are missed", () => {
  const fs = fakeFs();
  const { writeText } = fs;
  fs.writeText = (path, text) => path !== FILE && writeText(path, text);
  const candidates = [coded("trap", "x")];
  assert.equal(logReport(candidates, judged(candidates, ["LOG | 1 | some-class | trap | - | open | It broke"], fs).result.step).missed, 1);
});

test("with no return of the writer every candidate not refuted is missed and each instruction is unchecked", () => {
  const unchecked = [{ checked: false, path: "CLAUDE.md", quote: "Run make first", actual: "there is no Makefile" }];
  assert.deepEqual(logReport([INSTRUCTION, finding("a"), finding("b", "refuted")], null), { instructions: unchecked, missed: 2 });
});

test("a confirmed instruction is reported with its correction although its entry was rejected, an untrue one is neither reported nor missed", () => {
  const fs = fakeFs();
  const candidates: Candidate[] = [INSTRUCTION, { ...INSTRUCTION, quote: "Use tabs" }];
  const first = judged(candidates, ["LOG | 1 | some-class | instruction | CLAUDE.md | open | Broke; twice", "CORRECTION | 1 | Run `npm ci | tee` first", "SKIP | 2 | the code uses tabs"], fs).result;
  assert.ok(first.kind === "again");
  const report = { instructions: [{ checked: true, path: "CLAUDE.md", quote: "Run make first", correction: "Run `npm ci | tee` first" }], missed: 1 };
  assert.deepEqual(logReport(candidates, first.step), report);
  assert.deepEqual(logReport(candidates, answered(fs, candidates, first, []).step), report);
});

test("a logged instruction without a correction goes back once, then is reported as unchecked", () => {
  const fs = fakeFs();
  const candidates = [INSTRUCTION];
  const first = judged(candidates, ["LOG | 1 | some-class | instruction | CLAUDE.md | open | It names a missing file"], fs).result;
  assert.ok(first.kind === "again");
  assert.equal(saved(fs).length, 1);
  const corrected = answered(fs, candidates, first, ["CORRECTION | 1 | Drop it"]);
  assert.deepEqual(logReport(candidates, corrected.step), { instructions: [{ checked: true, path: "CLAUDE.md", quote: "Run make first", correction: "Drop it" }], missed: 0 });
  const silent = answered(fs, candidates, first, []);
  assert.deepEqual(logReport(candidates, silent.step), { instructions: [{ checked: false, path: "CLAUDE.md", quote: "Run make first", actual: "there is no Makefile" }], missed: 0 });
  const untrue = answered(fs, candidates, first, ["SKIP | 1 | the Makefile is there"]);
  assert.deepEqual(logReport(candidates, untrue.step), { instructions: [], missed: 0 });
  assert.equal(fs.readText(FILE), null);
});

test("the brief names the classes the memory skill settled, each once, and no file of the user", () => {
  const fs = fakeFs({
    [`${LOG}/one-P1.md`]: "- stale-cache-entry | trap | src/a.ts | open | The cache lied | one-P1 | 2026-12-01\n",
    [`${LOG}/decisions-2026-12-02-10-00-00.md`]: [
      "- closed-for-good | rejected | - | - | 2026-12-02",
      "- guarded-by-check | check | some-check | - | 2026-12-02",
      "- linter-rule-given | linter | no-console | - | 2026-12-02",
      "- check-was-refused | uncheckable | - | the text does not show it | 2026-12-02",
      "- entry-holds-it | prose | src/CLAUDE.md | Never cache a session token. | 2026-12-02",
      "- stale-cache-entry | uncheckable | - | no pattern | 2026-12-02",
      "- src/api/CLAUDE.md | own | - | - | 2026-12-02",
      "",
    ].join("\n"),
  });
  const sent = startLog(fs, RUN, [coded("trap", "x")]);
  assert.ok(sent);
  assert.deepEqual(sent.lines.find((line) => line.startsWith("classes: ")), "classes: check-was-refused, closed-for-good, entry-holds-it, guarded-by-check, linter-rule-given, stale-cache-entry");
  assert.doesNotMatch(briefOf(fs, sent.lines), /some-check|no-console|session token|does not show|src\/api/);
});

test("the brief says `none` for a log that holds only a file of the user", () => {
  const fs = fakeFs({ [`${LOG}/decisions-2026-12-02-10-00-00.md`]: "- src/api/CLAUDE.md | own | - | - | 2026-12-02\n" });
  assert.ok(startLog(fs, RUN, [coded("trap", "x")])?.lines.includes("classes: none"));
});

for (const kind of ["trap", "cause"] as const)
  test(`a CRITICAL line marks the entry of a ${kind} as critical, in an eighth field the log reads back`, () => {
    const { fs, result } = judged([coded(kind, "x")], [`LOG | 1 | some-class | ${kind} | src/a.ts | open | The API drops rows past the page cap`, "- CRITICAL | 1 \r"]);
    assert.equal(result.kind, "done");
    assert.deepEqual(entries(fs), [`- some-class | ${kind} | src/a.ts | ${kind === "cause" ? "fixed" : "open"} | The API drops rows past the page cap | ${TAIL} | critical`]);
    const [entry] = readLog([{ name: "f.md", text: fs.readText(FILE) ?? "" }]).entries;
    assert.deepEqual([entry.critical, entry.date, entry.build], [true, "2027-01-01", `${CHANGE}-P2`]);
  });

for (const candidate of [coded("test", "x"), INSTRUCTION, finding("a"), finding("b", "fixed"), finding("c", "open", "minor"), finding("d", "open", "pre-existing"), finding("e", "open", "nit")])
  test(`a CRITICAL line beside the entry of ${isFinding(candidate) ? `a finding ${candidate.state}, ` : "kind "}${candidate.kind} is ignored`, () => {
    const { fs, result } = judged([candidate], [`LOG | 1 | some-class | ${candidate.kind} | src/a.ts | open | It broke`, "CRITICAL | 1", "CORRECTION | 1 | Drop it"]);
    assert.equal(result.kind, "done");
    assert.equal(entries(fs).length, 1);
    assert.ok(entries(fs)[0].endsWith(` | ${TAIL}`), entries(fs)[0]);
  });

test("a CRITICAL line marks its own number alone, and none without a LOG line", () => {
  const candidates = [coded("trap", "a"), coded("trap", "b"), coded("trap", "c")];
  const { fs } = judged(candidates, ["LOG | 1 | first-class | trap | - | open | It broke", "LOG | 2 | second-class | trap | - | open | It broke", "CRITICAL | 2", "CRITICAL | 3", "SKIP | 3 | a comment says it"]);
  assert.deepEqual(entries(fs), [`- second-class | trap | - | open | It broke | ${TAIL} | critical`, `- first-class | trap | - | open | It broke | ${TAIL}`]);
});

test("an entry marked critical is chosen right after the open critical ones, before an instruction, a cause and a trap", () => {
  const candidates = [coded("trap", "plain"), ...Array.from({ length: 8 }, (_, at) => coded("cause", `c${at}`)), INSTRUCTION, finding("open one"), coded("trap", "marked"), coded("cause", "marked too")];
  const { fs, result } = judged(candidates, [...candidates.map((each, at) => `LOG | ${at + 1} | class-${at + 1} | ${each.kind} | a.ts | open | It broke`), "CORRECTION | 10 | Drop it", "CRITICAL | 12", "CRITICAL | 13"]);
  assert.deepEqual(saved(fs), [
    "class-11 | critical | open",
    "class-12 | trap | open",
    "class-13 | cause | fixed",
    "class-10 | instruction | open",
    ...[2, 3, 4, 5, 6, 7].map((at) => `class-${at} | cause | fixed`),
  ]);
  assert.deepEqual(entries(fs).map((line) => line.endsWith(" | critical")), [false, true, true, false, false, false, false, false, false, false]);
  assert.equal(logReport(candidates, result.step).missed, 3);
});

test("entries marked critical do not raise the limit of ten", () => {
  const candidates = Array.from({ length: 12 }, (_, at) => coded("trap", `t${at}`));
  const { fs } = judged(candidates, candidates.flatMap((_, at) => [`LOG | ${at + 1} | class-${at + 1} | trap | a.ts | open | It broke`, `CRITICAL | ${at + 1}`]));
  assert.equal(entries(fs).length, 10);
});

test("of a marked and an unmarked entry of one class and path the marked one is kept", () => {
  const candidates = [coded("cause", "a"), coded("trap", "b")];
  const { fs } = judged(candidates, ["LOG | 1 | some-class | cause | a.ts | fixed | Sentence 1", "LOG | 2 | some-class | trap | a.ts | open | Sentence 2", "CRITICAL | 2"]);
  assert.deepEqual(entries(fs), [`- some-class | trap | a.ts | open | Sentence 2 | ${TAIL} | critical`]);
});

test("the mark of a saved entry is kept when the second try answers other candidates", () => {
  const fs = fakeFs();
  const candidates = [coded("trap", "marked"), coded("trap", "late")];
  const first = judged(candidates, ["LOG | 1 | first-class | trap | - | open | It broke", "CRITICAL | 1", "LOG | 2 | second-class | trap | - | open | It broke; twice"], fs).result;
  assert.ok(first.kind === "again");
  assert.deepEqual(entries(fs), [`- first-class | trap | - | open | It broke | ${TAIL} | critical`]);
  assert.ok(!briefOf(fs, first.lines).includes("marked"));
  answered(fs, candidates, first, ["LOG | 2 | second-class | trap | - | open | It broke twice"]);
  assert.deepEqual(entries(fs), [`- first-class | trap | - | open | It broke | ${TAIL} | critical`, `- second-class | trap | - | open | It broke twice | ${TAIL}`]);
});

test("the mark beside a LOG line that was rejected is kept when the second try corrects that line alone", () => {
  const fs = fakeFs();
  const candidates = [coded("trap", "x")];
  const first = judged(candidates, ["LOG | 1 | some-class | trap | - | open | It broke; twice", "CRITICAL | 1"], fs).result;
  assert.ok(first.kind === "again");
  const second = answered(fs, candidates, first, ["LOG | 1 | some-class | trap | - | open | It broke twice"]);
  assert.equal(second.kind, "done");
  assert.deepEqual(entries(fs), [`- some-class | trap | - | open | It broke twice | ${TAIL} | critical`]);
});

test("a mark given on the second try alone holds too", () => {
  const fs = fakeFs();
  const candidates = [coded("cause", "x")];
  const first = judged(candidates, ["LOG | 1 | some-class | cause | - | fixed | It broke; twice"], fs).result;
  assert.ok(first.kind === "again");
  answered(fs, candidates, first, ["LOG | 1 | some-class | cause | - | fixed | It broke twice", "CRITICAL | 1"]);
  assert.deepEqual(entries(fs), [`- some-class | cause | - | fixed | It broke twice | ${TAIL} | critical`]);
});
