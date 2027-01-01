/*
 * memory-log.ts: the findings log read as one base, what of it the memory skill judges, and the bugs of one package.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { classNames, decisionFor, decisionLine, entryLine, isBug, packageOf, readLog, rewritten, runOf, triage, type Base, type Decision, type Entry, type EntryState, type Kind } from "../../../viber/scripts/lib/memory-log.ts";

const TODAY = "2027-01-01";
/** The day 180 days before TODAY. */
const LIMIT_DAY = "2026-07-05";
const change = (n: number): string => `2026-0${n}-01-10-00-00_change-${n}`;

interface Spec {
  class?: string;
  kind?: Kind;
  state?: EntryState;
  path?: string;
  date?: string;
  build?: string;
  critical?: boolean;
}

/** An entry line of the change `n`, its sentence the tag a test tells it by. */
const row = (tag: string, n: number, spec: Spec = {}): string =>
  `- ${[spec.class ?? "stale-cache-entry", spec.kind ?? "trap", spec.path ?? "src/a.ts", spec.state ?? "open", tag, spec.build ?? `${change(n)}-P1`, spec.date ?? "2026-12-01", ...(spec.critical ? ["critical"] : [])].join(" | ")}`;
const decided = (subject: string, kind: string, target: string, text: string, date: string): string => `- ${[subject, kind, target, text, date].join(" | ")}`;
const base = (...lines: string[]): Base => readLog([{ name: "log.md", text: `${lines.join("\n")}\n` }]);
const tags = (entries: Entry[]): string[] => entries.map((entry) => entry.sentence);
const sorted = (lines: string[], alive: (decision: Decision) => boolean = () => true): ReturnType<typeof triage> => triage(base(...lines), TODAY, alive);

describe("the lines of the log", () => {
  it("an entry of seven fields is read with its file and its line, not critical", () => {
    const raw = "- stale-cache-entry | cause | src/a.ts | fixed | The cache outlived the session | x-P2 | 2026-12-01";
    assert.deepEqual(readLog([{ name: "x-P2.md", text: `${raw}\n` }]), {
      entries: [{ file: "x-P2.md", raw, class: "stale-cache-entry", kind: "cause", path: "src/a.ts", state: "fixed", sentence: "The cache outlived the session", build: "x-P2", date: "2026-12-01", critical: false }],
      decisions: [],
    });
  });

  it("an eighth field `critical` marks the entry", () => {
    const [entry] = base(row("a", 1, { critical: true })).entries;
    assert.equal(entry.critical, true);
    assert.equal(entry.date, "2026-12-01");
  });

  it("an entry handed to a bug package is read, its path `-` too", () => {
    const [entry] = base(row("a", 1, { kind: "minor", state: "handed", path: "-" })).entries;
    assert.deepEqual([entry.state, entry.path], ["handed", "-"]);
  });

  it("the entries of every file are read in the order of the files, CRLF line ends tolerated", () => {
    const found = readLog([
      { name: "one.md", text: `${row("a", 1)}\r\n${row("b", 1)}\r\n` },
      { name: "two.md", text: row("c", 2) },
    ]);
    assert.deepEqual(found.entries.map((entry) => `${entry.file} ${entry.sentence}`), ["one.md a", "one.md b", "two.md c"]);
    assert.equal(found.entries[0].raw, row("a", 1));
  });

  for (const [kind, line, expected] of [
    ["rejected", "- stale-cache-entry | rejected | - | - | 2026-12-02", { subject: "stale-cache-entry", kind: "rejected", target: "-", text: "-", date: "2026-12-02" }],
    ["check", "- stale-cache-entry | check | no-stale-cache | - | 2026-12-02", { subject: "stale-cache-entry", kind: "check", target: "no-stale-cache", text: "-", date: "2026-12-02" }],
    ["linter", "- stale-cache-entry | linter | no-console | - | 2026-12-02", { subject: "stale-cache-entry", kind: "linter", target: "no-console", text: "-", date: "2026-12-02" }],
    ["uncheckable", "- stale-cache-entry | uncheckable | - | the text does not show it | 2026-12-02", { subject: "stale-cache-entry", kind: "uncheckable", target: "-", text: "the text does not show it", date: "2026-12-02" }],
    ["prose", "- stale-cache-entry | prose | src/CLAUDE.md | Never cache a session token. | 2026-12-02", { subject: "stale-cache-entry", kind: "prose", target: "src/CLAUDE.md", text: "Never cache a session token.", date: "2026-12-02" }],
    ["own", "- src/api/CLAUDE.md | own | - | - | 2026-12-02", { subject: "src/api/CLAUDE.md", kind: "own", target: "-", text: "-", date: "2026-12-02" }],
  ] as const)
    it(`a ${kind} decision is read`, () => assert.deepEqual(base(line), { entries: [], decisions: [expected] }));

  for (const [what, line] of [
    ["an unknown kind", "- stale-cache-entry | bug | src/a.ts | open | It broke | x-P1 | 2026-12-01"],
    ["an unknown state", "- stale-cache-entry | trap | src/a.ts | closed | It broke | x-P1 | 2026-12-01"],
    ["a date off the form", "- stale-cache-entry | trap | src/a.ts | open | It broke | x-P1 | 2026-12-1"],
    ["a date with a time", "- stale-cache-entry | trap | src/a.ts | open | It broke | x-P1 | 2026-12-01T10:00"],
    ["six fields", "- stale-cache-entry | trap | src/a.ts | open | It broke | 2026-12-01"],
    ["a ninth field", "- stale-cache-entry | trap | src/a.ts | open | It broke | x-P1 | 2026-12-01 | critical | more"],
    ["an eighth field that is not `critical`", "- stale-cache-entry | trap | src/a.ts | open | It broke | x-P1 | 2026-12-01 | urgent"],
    ["a class of one word", "- cache | trap | src/a.ts | open | It broke | x-P1 | 2026-12-01"],
    ["a class of six words", "- a-b-c-d-e-f | trap | src/a.ts | open | It broke | x-P1 | 2026-12-01"],
    ["an empty path", "- stale-cache-entry | trap |  | open | It broke | x-P1 | 2026-12-01"],
    ["an empty build", "- stale-cache-entry | trap | src/a.ts | open | It broke |  | 2026-12-01"],
    ["a decision of an unknown kind", "- stale-cache-entry | closed | - | - | 2026-12-02"],
    ["a decision of four fields", "- stale-cache-entry | rejected | - | 2026-12-02"],
    ["a decision of six fields", "- stale-cache-entry | rejected | - | - | - | 2026-12-02"],
    ["a decision with a date off the form", "- stale-cache-entry | rejected | - | - | yesterday"],
    ["a decision on a class of one word", "- cache | rejected | - | - | 2026-12-02"],
    ["a heading", "# Log"],
    ["a sentence", "Nothing happened in this build."],
  ])
    it(`a line with ${what} is skipped, the lines around it read`, () => {
      const found = base(row("before", 1), line, row("after", 1));
      assert.deepEqual(tags(found.entries), ["before", "after"]);
      assert.deepEqual(found.decisions, []);
    });

  it("a line an entry writes is read back as the same entry, the critical mark with it", () => {
    for (const critical of [false, true]) {
      const entry = { class: "stale-cache-entry", kind: "trap", path: "-", state: "handed", sentence: "The cache lied", build: `${change(1)}-P2-3`, date: "2026-12-01", critical } as const;
      const line = entryLine(entry);
      assert.deepEqual(readLog([{ name: "f.md", text: line }]).entries, [{ ...entry, file: "f.md", raw: line }]);
    }
  });

  it("a line a decision writes is read back as the same decision", () => {
    const decision: Decision = { subject: "stale-cache-entry", kind: "prose", target: ".claude/rules/viber/stale-cache-entry.md", text: "Never cache a session token, since it outlives the login.", date: "2026-12-02" };
    assert.deepEqual(base(decisionLine(decision)).decisions, [decision]);
  });

  it("a decision whose reason holds a `|` or a line break is still written as one line of five fields", () => {
    const line = decisionLine({ subject: "stale-cache-entry", kind: "uncheckable", target: "", text: "gate 2 | the text\ndoes not show it", date: "2026-12-02" });
    assert.ok(!line.includes("\n"));
    const [read] = base(line).decisions;
    assert.deepEqual([read.kind, read.target, read.date], ["uncheckable", "-", "2026-12-02"]);
    assert.match(read.text, /gate 2.*the text does not show it/);
  });
});

describe("classNames", () => {
  it("names each class once, sorted, those a decision settled included and a file of the user left out", () => {
    const found = base(
      row("a", 1, { class: "wrong-date-format" }),
      row("b", 2, { class: "wrong-date-format" }),
      row("c", 1, { class: "missing-null-check" }),
      decided("closed-for-good", "rejected", "-", "-", "2026-12-02"),
      decided("guarded-by-check", "check", "some-check", "-", "2026-12-02"),
      decided("linter-rule-given", "linter", "no-console", "-", "2026-12-02"),
      decided("check-was-refused", "uncheckable", "-", "no pattern", "2026-12-02"),
      decided("entry-holds-it", "prose", "src/CLAUDE.md", "Never do it.", "2026-12-02"),
      decided("src/api/CLAUDE.md", "own", "-", "-", "2026-12-02"),
    );
    assert.deepEqual(classNames(found), ["check-was-refused", "closed-for-good", "entry-holds-it", "guarded-by-check", "linter-rule-given", "missing-null-check", "wrong-date-format"]);
  });

  it("are none for an empty log", () => assert.deepEqual(classNames(base()), []));
});

describe("rewritten", () => {
  const [a, b, c] = [row("a", 1), row("b", 1), row("c", 1)];

  it("replaces a line and removes one mapped to null, the other lines as they are", () => {
    assert.equal(rewritten(`# Log\n${a}\n${b}\n${c}\n`, new Map([[a, row("a", 1, { state: "handed" })], [b, null]])), `# Log\n${row("a", 1, { state: "handed" })}\n${c}\n`);
  });

  it("keeps the CRLF line ends of the file", () => {
    assert.equal(rewritten(`${a}\r\n${b}\r\n${c}\r\n`, new Map([[b, null], [c, "- x"]])), `${a}\r\n- x\r\n`);
  });

  it("leaves nothing of a file whose every line is removed", () => {
    assert.equal(rewritten(`${a}\n${b}\n`, new Map([[a, null], [b, null]])).trim(), "");
  });

  for (const [what, text] of [
    ["LF", `${a}\n\n${b}\n`],
    ["CRLF", `${a}\r\n${b}\r\n`],
    ["no last line end", `${a}\n${b}`],
    ["mixed line ends", `${a}\r\n${b}\n`],
  ])
    it(`returns a text of ${what} as it is when none of the lines stands in it`, () => {
      assert.equal(rewritten(text, new Map([[c, null]])), text);
      assert.equal(rewritten(text, new Map()), text);
    });

  it("touches no line that only holds the text of an edit", () => {
    const text = `${a} \n  ${a}\n`;
    assert.equal(rewritten(text, new Map([[a, null]])), text);
  });
});

describe("runOf", () => {
  for (const [build, expected] of [
    [`${change(1)}-P2`, { change: change(1), phase: "P2" }],
    [`${change(1)}-P2-3`, { change: change(1), phase: "P2-3" }],
    [`${change(1)}-P12`, { change: change(1), phase: "P12" }],
    [`${change(1)}-P1-1`, { change: `${change(1)}-P1-1`, phase: null }],
    [`${change(1)}-P0`, { change: `${change(1)}-P0`, phase: null }],
    [change(1), { change: change(1), phase: null }],
    ["2026-01-01-10-00-00_fix-P2-P1", { change: "2026-01-01-10-00-00_fix-P2", phase: "P1" }],
  ] as const)
    it(`${build} is the change ${expected.change}, ${expected.phase === null ? "with no phase" : `phase ${expected.phase}`}`, () => assert.deepEqual(runOf(build), expected));
});

describe("decisionFor", () => {
  const of = (...lines: string[]): Decision | undefined => decisionFor(base(...lines).decisions, "stale-cache-entry");

  it("is undefined for a subject with no decision", () => {
    assert.equal(of(decided("another-class-name", "rejected", "-", "-", "2026-12-02")), undefined);
  });

  it("is the decision of the later date, whatever the order read", () => {
    const [early, late] = [decided("stale-cache-entry", "check", "a-check", "-", "2026-11-30"), decided("stale-cache-entry", "rejected", "-", "-", "2026-12-02")];
    assert.equal(of(early, late)?.kind, "rejected");
    assert.equal(of(late, early)?.kind, "rejected");
  });

  it("of two decisions of one day is the last read", () => {
    const [one, two] = [decided("stale-cache-entry", "check", "a-check", "-", "2026-12-02"), decided("stale-cache-entry", "rejected", "-", "-", "2026-12-02")];
    assert.equal(of(one, two)?.kind, "rejected");
    assert.equal(of(two, one)?.kind, "check");
  });
});

describe("isBug", () => {
  const is = (kind: Kind, state: EntryState): boolean => isBug(base(row("a", 1, { kind, state })).entries[0]);

  it("holds for an open or handed finding of the code and for no fixed one", () => {
    for (const kind of ["critical", "test", "minor", "pre-existing", "nit"] as const) {
      assert.ok(is(kind, "open"), `${kind} open`);
      assert.ok(is(kind, "handed"), `${kind} handed`);
      assert.ok(!is(kind, "fixed"), `${kind} fixed`);
    }
  });

  it("never holds for a cause, a trap or an instruction", () => {
    for (const kind of ["cause", "trap", "instruction"] as const) for (const state of ["open", "fixed", "handed"] as const) assert.ok(!is(kind, state), `${kind} ${state}`);
  });
});

describe("triage: the threshold", () => {
  it("a class seen in two changes waits, whatever their phases and attempts", () => {
    const found = sorted([row("a", 1), row("b", 1, { build: `${change(1)}-P2` }), row("c", 1, { build: `${change(1)}-P2-2` }), row("d", 2), row("e", 2, { build: `${change(2)}-P3` })]);
    assert.deepEqual(found.groups, []);
    assert.equal(found.waiting, 1);
  });

  it("a class seen in three changes is judged with all its entries, each change named once", () => {
    const found = sorted([row("a", 1), row("b", 1, { build: `${change(1)}-P2` }), row("c", 2, { build: `${change(2)}-P2-2` }), row("d", 3, { build: change(3) })]);
    assert.equal(found.groups.length, 1);
    const [group] = found.groups;
    assert.deepEqual([group.class, group.critical, group.refused, group.linter], ["stale-cache-entry", false, undefined, undefined]);
    assert.deepEqual(group.changes, [change(1), change(2), change(3)]);
    assert.deepEqual(tags(group.entries), ["a", "b", "c", "d"]);
    assert.equal(found.waiting, 0);
  });

  it("each class is counted by itself", () => {
    const found = sorted([row("a", 1), row("b", 2), row("c", 3, { class: "missing-null-check" }), row("d", 4, { class: "wrong-date-format" })]);
    assert.deepEqual(found.groups, []);
    assert.equal(found.waiting, 3);
  });

  it("an entry marked critical has its class judged below the threshold", () => {
    const found = sorted([row("a", 1, { critical: true }), row("b", 1, { class: "missing-null-check" })]);
    assert.deepEqual(found.groups.map((group) => [group.class, group.critical, group.changes.length]), [["stale-cache-entry", true, 1]]);
    assert.equal(found.waiting, 1);
  });

  it("instructions never form a group, in three changes either, and are listed apart", () => {
    const found = sorted([1, 2, 3].map((n) => row(`i${n}`, n, { kind: "instruction", path: "src/CLAUDE.md" })));
    assert.deepEqual(found.groups, []);
    assert.deepEqual(tags(found.instructions), ["i1", "i2", "i3"]);
    assert.deepEqual(found.bugs, []);
  });

  it("an instruction counts no change of its class and is no entry of its group", () => {
    const below = sorted([row("a", 1), row("b", 2), row("i", 3, { kind: "instruction" })]);
    assert.deepEqual(below.groups, []);
    const judged = sorted([row("a", 1), row("b", 2), row("c", 3), row("i", 4, { kind: "instruction" })]);
    assert.deepEqual(tags(judged.groups[0].entries), ["a", "b", "c"]);
    assert.deepEqual(judged.groups[0].changes, [change(1), change(2), change(3)]);
    assert.deepEqual(tags(judged.instructions), ["i"]);
  });
});

describe("triage: the decisions", () => {
  const DAY = "2026-11-15";
  const around = [
    row("before", 1, { date: "2026-11-14" }),
    row("that day", 2, { date: DAY }),
    row("after", 3, { date: "2026-11-16" }),
    row("old defect", 1, { kind: "minor", date: "2026-11-01" }),
    row("old fixed defect", 1, { kind: "critical", state: "fixed", date: "2026-11-01" }),
  ];

  it("a class closed for good: every entry is settled, whatever its date, bar an open defect, which stays a bug", () => {
    const found = sorted([
      decided("stale-cache-entry", "rejected", "-", "-", DAY),
      row("trap", 1, { date: "2026-11-01" }),
      row("fixed", 2, { kind: "critical", state: "fixed", date: "2026-11-01" }),
      row("open", 3, { kind: "minor", date: "2026-11-01" }),
      row("handed", 4, { kind: "nit", state: "handed", date: "2026-12-20" }),
      row("later", 5, { kind: "cause", state: "fixed", date: "2026-12-20" }),
    ]);
    assert.deepEqual(tags(found.settled), ["trap", "fixed", "later"]);
    assert.deepEqual(tags(found.bugs), ["handed", "open"]);
    assert.deepEqual([found.groups, found.recurred, found.waiting, found.dead], [[], [], 0, []]);
  });

  for (const [kind, target, text] of [
    ["check", "no-stale-cache", "-"],
    ["prose", "src/CLAUDE.md", "Never cache a session token."],
  ])
    it(`a class a ${kind} decision settled: the entries dated up to its day are settled, a later one is a recurrence`, () => {
      const found = sorted([decided("stale-cache-entry", kind, target, text, DAY), ...around]);
      assert.deepEqual(tags(found.settled), ["before", "that day", "old fixed defect"]);
      assert.equal(found.recurred.length, 1);
      assert.deepEqual([found.recurred[0].decision.kind, found.recurred[0].decision.target, found.recurred[0].decision.text], [kind, target, text]);
      assert.deepEqual(tags(found.recurred[0].entries), ["after"]);
      assert.deepEqual(tags(found.bugs), ["old defect"]);
      assert.deepEqual([found.groups, found.waiting], [[], 0]);
    });

  it("a class a linter rule settled: a later entry is judged below the threshold, with the rule proposed", () => {
    const found = sorted([decided("stale-cache-entry", "linter", "no-stale-cache", "-", DAY), ...around]);
    assert.deepEqual(tags(found.settled), ["before", "that day", "old fixed defect"]);
    assert.deepEqual(found.groups.map((group) => [group.class, group.linter, tags(group.entries).join()]), [["stale-cache-entry", "no-stale-cache", "after"]]);
    assert.deepEqual(found.recurred, []);
    assert.deepEqual(tags(found.bugs), ["old defect"]);
  });

  it("a settled class with no later entry is neither judged nor waiting", () => {
    for (const kind of ["check", "prose", "linter"]) {
      const found = sorted([decided("stale-cache-entry", kind, "x", "y", DAY), row("a", 1, { date: DAY }), row("b", 2, { date: "2026-10-01" })]);
      assert.deepEqual([found.groups, found.recurred, found.waiting], [[], [], 0], kind);
      assert.deepEqual(tags(found.settled), ["a", "b"], kind);
    }
  });

  it("a later instruction alone is no recurrence", () => {
    const found = sorted([decided("stale-cache-entry", "check", "x", "-", DAY), row("i", 1, { kind: "instruction", date: "2026-12-01" })]);
    assert.deepEqual(found.recurred, []);
    assert.deepEqual(tags(found.instructions), ["i"]);
  });

  it("a class whose check was refused: nothing is settled and its group carries the reason", () => {
    const found = sorted([decided("stale-cache-entry", "uncheckable", "-", "the text does not show it", DAY), row("a", 1, { date: "2026-11-01" }), row("b", 2, { date: DAY }), row("c", 3, { date: "2026-12-01" })]);
    assert.deepEqual(found.settled, []);
    assert.deepEqual(found.groups.map((group) => [group.refused, tags(group.entries).join()]), [["the text does not show it", "a,b,c"]]);
  });

  it("a class whose check was refused still waits below the threshold", () => {
    const found = sorted([decided("stale-cache-entry", "uncheckable", "-", "no", DAY), row("a", 1), row("b", 2)]);
    assert.deepEqual([found.groups, found.waiting, found.settled], [[], 1, []]);
  });

  for (const [kind, target, text] of [
    ["check", "gone-check", "-"],
    ["prose", "src/CLAUDE.md", "A sentence that is gone."],
  ])
    it(`a ${kind} decision whose subject is gone is dead and settles nothing: its class is judged as any other`, () => {
      const asked: string[] = [];
      const found = sorted([decided("stale-cache-entry", kind, target, text, DAY), row("a", 1, { date: "2026-11-01" }), row("b", 2, { date: "2026-11-02" }), row("c", 3, { date: "2026-11-03" })], (decision) => {
        asked.push(decision.target);
        return false;
      });
      assert.deepEqual(asked, [target]);
      assert.deepEqual(found.dead.map((decision) => decision.subject), ["stale-cache-entry"]);
      assert.deepEqual(found.settled, []);
      assert.deepEqual(found.groups.map((group) => [tags(group.entries).join(), group.refused, group.linter]), [["a,b,c", undefined, undefined]]);
      assert.deepEqual(found.recurred, []);
    });

  it("a file of the user that is gone makes its decision dead", () => {
    const line = decided("src/api/CLAUDE.md", "own", "-", "-", DAY);
    assert.deepEqual(sorted([line], () => false).dead.map((decision) => decision.subject), ["src/api/CLAUDE.md"]);
    assert.deepEqual(sorted([line], () => true).dead, []);
  });

  it("a closed class, a linter rule and a refused check name nothing that can be gone: never dead", () => {
    const found = sorted([decided("closed-for-good", "rejected", "-", "-", DAY), decided("linter-rule-given", "linter", "no-console", "-", DAY), decided("check-was-refused", "uncheckable", "-", "no", DAY), row("a", 1, { class: "closed-for-good" })], () => false);
    assert.deepEqual(found.dead, []);
    assert.deepEqual(tags(found.settled), ["a"]);
  });

  it("only the decision that holds for a class counts: a later closing outweighs an earlier check, dead or not", () => {
    const found = sorted([decided("stale-cache-entry", "check", "gone-check", "-", "2026-10-01"), decided("stale-cache-entry", "rejected", "-", "-", DAY), row("a", 1, { date: "2026-12-01" })], (decision) => decision.target !== "gone-check");
    assert.deepEqual(found.dead, []);
    assert.deepEqual(tags(found.settled), ["a"]);
    assert.deepEqual(found.recurred, []);
  });

  it("of two decisions of one day the last read holds", () => {
    const found = sorted([decided("stale-cache-entry", "rejected", "-", "-", DAY), decided("stale-cache-entry", "check", "a-check", "-", DAY), row("a", 1, { date: "2026-12-01" })]);
    assert.deepEqual(found.settled, []);
    assert.deepEqual(found.recurred.map((each) => tags(each.entries).join()), ["a"]);
  });
});

describe("triage: old nits", () => {
  it("the nit of a class seen in one change leaves the log once it is older than 180 days", () => {
    const found = sorted([row("old", 1, { kind: "nit", date: "2026-07-04" })]);
    assert.deepEqual(tags(found.expired), ["old"]);
    assert.deepEqual([found.bugs, found.settled], [[], []]);
  });

  it("an old nit handed to a bug package stays, a bug still", () => {
    const found = sorted([row("handed", 1, { kind: "nit", state: "handed", date: "2025-01-01" }), row("open", 1, { kind: "nit", date: "2025-01-01", class: "other-nit-class" })]);
    assert.deepEqual(tags(found.expired), ["open"]);
    assert.deepEqual(tags(found.bugs), ["handed"]);
  });

  it("a nit of exactly 180 days stays", () => {
    const found = sorted([row("at the limit", 1, { kind: "nit", date: LIMIT_DAY })]);
    assert.deepEqual(found.expired, []);
    assert.deepEqual(tags(found.bugs), ["at the limit"]);
  });

  it("a nit of a class seen in two changes stays, however old", () => {
    const found = sorted([row("one", 1, { kind: "nit", date: "2025-01-01" }), row("two", 2, { kind: "nit", date: "2025-02-01" })]);
    assert.deepEqual(found.expired, []);
    assert.deepEqual(tags(found.bugs).sort(), ["one", "two"]);
  });

  it("two phases of one change are one change: their old nits leave", () => {
    const found = sorted([row("one", 1, { kind: "nit", date: "2025-01-01" }), row("two", 1, { kind: "nit", date: "2025-02-01", build: `${change(1)}-P2` })]);
    assert.deepEqual(tags(found.expired), ["one", "two"]);
  });

  it("no other kind leaves by its age", () => {
    const found = sorted((["critical", "test", "minor", "pre-existing", "trap", "cause", "instruction"] as const).map((kind, at) => row(kind, 1, { kind, class: `old-class-${at + 1}`, date: "2025-01-01" })));
    assert.deepEqual(found.expired, []);
    assert.deepEqual(tags(found.bugs), ["critical", "test", "minor", "pre-existing"]);
  });
});

describe("triage: the order", () => {
  const thrice = (name: string, kind: Kind, changes: number, spec: Spec = {}): string[] => Array.from({ length: changes }, (_, at) => row(`${name} ${at + 1}`, at + 1, { class: name, kind, state: "fixed", ...spec }));

  it("the classes come critical first, then by the gravest kind, then by the number of changes", () => {
    const lines = [
      ...thrice("nit-in-five", "nit", 5),
      ...thrice("trap-in-three", "trap", 3),
      ...thrice("minor-in-three", "minor", 3),
      ...thrice("trap-in-four", "trap", 4),
      ...thrice("cause-in-three", "cause", 3),
      ...thrice("finding-in-three", "critical", 3),
      ...thrice("test-in-three", "test", 3),
      row("marked", 1, { class: "marked-as-critical", critical: true }),
      ...thrice("old-code-three", "pre-existing", 3),
    ];
    const expected = ["marked-as-critical", "finding-in-three", "cause-in-three", "trap-in-four", "trap-in-three", "test-in-three", "minor-in-three", "old-code-three", "nit-in-five"];
    assert.deepEqual(sorted(lines).groups.map((group) => group.class), expected);
    assert.deepEqual(sorted([...lines].reverse()).groups.map((group) => group.class), expected);
  });

  it("a class is as grave as its gravest entry", () => {
    const lines = [...thrice("mostly-nits-here", "nit", 3), row("the cause", 4, { class: "mostly-nits-here", kind: "cause", state: "fixed" }), ...thrice("only-traps-here", "trap", 6)];
    assert.deepEqual(sorted(lines).groups.map((group) => group.class), ["mostly-nits-here", "only-traps-here"]);
  });

  it("the bugs come handed first, then by kind: critical, test, minor, pre-existing, nit", () => {
    const lines = [
      row("nit", 1, { kind: "nit" }),
      row("old code", 1, { kind: "pre-existing" }),
      row("handed nit", 1, { kind: "nit", state: "handed" }),
      row("minor", 1, { kind: "minor" }),
      row("test", 1, { kind: "test" }),
      row("handed minor", 1, { kind: "minor", state: "handed" }),
      row("critical", 1, { kind: "critical" }),
      row("fixed", 1, { kind: "critical", state: "fixed" }),
      row("trap", 1, { kind: "trap" }),
    ];
    const expected = ["handed minor", "handed nit", "critical", "test", "minor", "old code", "nit"];
    assert.deepEqual(tags(sorted(lines).bugs), expected);
    assert.deepEqual(tags(sorted([...lines].reverse()).bugs), expected);
  });

  it("the bugs of a class below the threshold are bugs all the same", () => {
    const found = sorted([row("a", 1, { kind: "minor" })]);
    assert.deepEqual([tags(found.bugs), found.groups, found.waiting], [["a"], [], 1]);
  });
});

describe("packageOf", () => {
  const pack = (paths: string[], limit: number): [string, string] => {
    const bugs = base(...paths.map((path, at) => row(`b${at + 1}`, 1, { kind: "minor", path }))).entries;
    const found = packageOf(bugs, limit);
    return [found.area, tags(found.bugs).join(" ")];
  };

  it("is empty with no bug", () => assert.deepEqual(pack([], 10), ["", ""]));

  it("takes the widest directory around the first bug, in the order given", () => {
    assert.deepEqual(pack(["src/a/x.ts", "src/b/y.ts", "lib/z.ts", "src/a/deep/w.ts", "src/v.ts"], 10), ["src", "b1 b2 b4 b5"]);
  });

  it("never takes the repository root: bugs of two top directories are two packages", () => {
    assert.deepEqual(pack(["src/a.ts", "lib/b.ts", "src/c.ts"], 10), ["src", "b1 b3"]);
    assert.deepEqual(pack(["lib/b.ts", "src/a.ts", "src/c.ts"], 10), ["lib", "b1"]);
  });

  it("narrows to the directory that holds no more bugs than the limit", () => {
    assert.deepEqual(pack(["src/a/x.ts", "src/a/y.ts", "src/b/z.ts", "src/c/w.ts"], 3), ["src/a", "b1 b2"]);
    assert.deepEqual(pack(["a/b/c/x.ts", "a/b/d/y.ts", "a/e/z.ts", "a/f/w.ts"], 2), ["a/b", "b1 b2"]);
    assert.deepEqual(pack(["a/b/c/x.ts", "a/b/d/y.ts", "a/e/z.ts", "a/f/w.ts"], 4), ["a", "b1 b2 b3 b4"]);
  });

  it("a directory whose name only starts like the area is outside it", () => {
    assert.deepEqual(pack(["src/api/x.ts", "src/api-v2/y.ts", "src/z.ts", "src/apis.ts"], 1), ["src/api", "b1"]);
  });

  it("an area whose own directory holds more bugs than the limit gives its first ones", () => {
    assert.deepEqual(pack(["src/a/1.ts", "src/a/2.ts", "src/b/0.ts", "src/a/3.ts", "src/a/4.ts", "src/a/5.ts"], 3), ["src/a", "b1 b2 b4"]);
  });

  it("bugs with no path share a package only with their like", () => {
    assert.deepEqual(pack(["-", "src/a.ts", "-", "README.md"], 10), ["-", "b1 b3"]);
    assert.deepEqual(pack(["-", "-", "-"], 2), ["-", "b1 b2"]);
  });

  it("bugs in files of the root share a package only with their like", () => {
    assert.deepEqual(pack(["README.md", "-", "src/a.ts", "package.json"], 10), [".", "b1 b4"]);
    assert.deepEqual(pack(["a.md", "b.md", "c.md"], 2), [".", "b1 b2"]);
  });

  it("a package of a directory holds no bug of the root and none without a path", () => {
    assert.deepEqual(pack(["src/a.ts", "-", "README.md", "src/b.ts"], 10), ["src", "b1 b4"]);
  });
});
