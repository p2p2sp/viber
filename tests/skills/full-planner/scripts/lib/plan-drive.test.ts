/*
 * The planning of one phase through `start` and `next`: which block each return
 * and each answer leads to. The files the agents would write are put into the fake file system.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { runDrive } from "../../../../../viber/skills/full-planner/scripts/lib/plan-drive.ts";
import { PLUGIN } from "../../../../../viber/scripts/lib/prompts.ts";

const ROOT = "/r";
const CHANGE = `${ROOT}/docs/specs/change`;
const INTENT = `${CHANGE}/P1/intent.md`;
const DIR = `${ROOT}/.temp/viber/change-P1`;
const DRAFT = `${DIR}/plan-draft.md`;
const CODE = `${DIR}/map-code.md`;
const TESTS = `${DIR}/map-tests.md`;
const PLAN = "/plans/p.md";
const HEAD = "# T\n\n## Requirements\n\n- R1: x\n\n## Out of scope\n\n- CSV export\n";
const DECISIONS = "\n## Decisions\n\n- D1: a over b\n";
const TASKS = "\n## Tasks\n\n### T1 - a\nDelivers: x\nCovers: R1\nFiles: src/a.ts, tests/a.test.ts\nBlocked-by: none\nTDD: optional\nTests: unit\nDoD:\n- done\nVerify: true\n";
const MAP = "src/a.ts | x | R1\n";

function planning(issue?: string, project: Record<string, string> = {}) {
  const files = new Map<string, string>([[INTENT, "An interview."], ...Object.entries(project)]);
  const held: string[] = [];
  const ports = {
    fs: {
      readText: (path: string) => files.get(path) ?? null,
      writeText: (path: string, text: string) => (files.set(path, text), true),
      list: (dir: string) => [...files.keys()].filter((path) => path.startsWith(`${dir}/`)).map((path) => path.slice(dir.length + 1)),
      remove: (path: string) => {
        for (const each of [...files.keys()]) if (each === path || each.startsWith(`${path}/`)) files.delete(each);
      },
      lock: (dir: string) => !held.includes(dir) && held.push(dir) > 0,
      unlock: (dir: string) => void held.splice(held.indexOf(dir), 1),
    },
    tree: { root: () => ROOT, files: () => ["src/a.ts", "tests/a.test.ts"] },
    clock: { now: () => new Date(0) },
  };
  let last = runDrive(["start", INTENT, ...(issue === undefined ? [] : [issue])], ROOT, ports);
  /** The id of the printed block that names `what`. */
  const id = (what: string): string => new RegExp(`${what}[^\\n]* id: (${what === "ASK" || what === "OPEN" ? "ask" : "[\\w-]+"}\\.\\d+)`).exec(last.stdout)?.[1] ?? assert.fail(`no ${what} in\n${last.stdout}`);
  const next = (at: string, ...lines: string[]): string => {
    last = runDrive(["next", INTENT, at, ...lines], ROOT, ports);
    assert.equal(last.stderr, "");
    return last.stdout;
  };
  const idOf = (prefix: string): string => new RegExp(`id: (${prefix}\\.\\d+)`).exec(last.stdout)?.[1] ?? assert.fail(`no ${prefix} in\n${last.stdout}`);
  const writer = (text: string, ...more: string[]): string => {
    files.set(DRAFT, text);
    return next(idOf("writer"), `DRAFT: ${DRAFT}`, ...more);
  };
  /** Both mappers of the last printout return, the code map holding `map`. */
  const maps = (map = MAP): string => {
    files.set(CODE, map);
    files.set(TESTS, "tests/a.test.ts | unit | R1\n");
    const [code, tests] = [idOf("code-map"), idOf("tests-map")];
    assert.equal(next(code, `MAP: ${CODE}`), "WAIT\n");
    return next(tests, `MAP: ${TESTS}`);
  };
  const review = (verdict: string): string => next(idOf("review"), `VERDICT: ${verdict}`, `REVIEW: ${DIR}/plan-review.md`);
  /** Up to the first review. */
  const landed = (): string => {
    writer(HEAD);
    maps();
    writer(HEAD + TASKS);
    return next(idOf("plan-mode"), PLAN);
  };
  return { files, held, ports, next, id, idOf, writer, maps, review, landed, out: () => last.stdout };
}

describe("a plan with nothing to ask", () => {
  it("goes writer, maps, writer, plan mode, landing, review, exit", () => {
    const run = planning("#7");
    assert.match(run.out(), new RegExp(`^DISPATCH: viber:plan-writer \\| id: writer\\.1\\nprompts: ${DIR}/prompts/writer\\.1\\.md\\nintent: ${INTENT}\\nphases: ${DIR}/phase\\.md\\ntemplate: .*/full-planner/references/plan-template\\.md\\ndraft: ${DRAFT}\\n$`));
    assert.match(run.writer(HEAD), /^DISPATCH: viber:plan-mapper \| id: code-map\.2\ndraft: .*\nlens: .*lens-code\.md\nmap: .*map-code\.md\n\nDISPATCH: viber:plan-mapper \| id: tests-map\.3\n/);
    assert.match(run.maps(), new RegExp(`^DISPATCH: viber:plan-writer[^]*code-map: ${CODE}\\ntests-map: ${TESTS}\\n$`));
    assert.match(run.writer(HEAD + TASKS), /^PLAN MODE \| id: plan-mode\.\d+\n$/);
    const landed = run.next(run.idOf("plan-mode"), PLAN);
    assert.match(landed, /^LANDED: \/plans\/p\.md\n\nDISPATCH: viber:full-plan-reviewer/);
    assert.doesNotMatch(landed, /changed:/);
    assert.match(run.files.get(PLAN) ?? "", /\nIssue: #7\n/);
    assert.match(run.review("PASS"), /^EXIT \| id: exit\.\d+\n$/);
  });
});

// A project that enabled no kind of verification pays for none: no agent of the planner is handed a byte on it.
describe("verification", () => {
  const CONFIG = `${ROOT}/.claude/viber.yml`;
  const RUNNER = `${ROOT}/.claude/verification/run.test.mts`;
  const listed = (...kinds: string[]): string => `build:\n  verification:\n${kinds.map((kind) => `    - ${kind}\n`).join("")}`;
  /** A whole planning: every printout, and the prompts file of every dispatch. */
  const whole = (project: Record<string, string>) => {
    const run = planning(undefined, project);
    const printed = [run.out(), run.writer(HEAD), run.maps(), run.writer(HEAD + TASKS), run.next(run.idOf("plan-mode"), PLAN), run.review("PASS")];
    const prompts = Object.fromEntries([...run.files].filter(([path]) => path.startsWith(`${DIR}/prompts/`)));
    return { printed, prompts };
  };
  const tasksWriter = (run: ReturnType<typeof whole>): string => `${run.printed[2]}${run.prompts[`${DIR}/prompts/writer.4.md`]}`;
  const reviewer = (run: ReturnType<typeof whole>): string => `${run.printed[4]}${run.prompts[`${DIR}/prompts/review.6.md`] ?? ""}`;

  it("off, with an empty list or with no runner: every dispatch and every prompts file is that of a project without the key", () => {
    const plain = whole({});
    assert.deepEqual(Object.keys(plain.prompts), [`${DIR}/prompts/writer.1.md`, `${DIR}/prompts/writer.4.md`, `${DIR}/prompts/review.6.md`]);
    assert.doesNotMatch(JSON.stringify(plain).replaceAll(PLUGIN, ""), /verification/i);
    for (const project of [{ [RUNNER]: "x" }, { [CONFIG]: listed(), [RUNNER]: "x" }, { [CONFIG]: "build:\n  verification: [property, fuzz]\n", [RUNNER]: "x" }] as Array<Record<string, string>>) assert.deepEqual(whole(project), plain);
    const unrun = whole({ [CONFIG]: listed("property", "fuzz") });
    assert.deepEqual(unrun.prompts, plain.prompts);
    assert.deepEqual(unrun.printed.slice(0, 5), plain.printed.slice(0, 5));
  });

  it("a gate listed in viber.yml: the writer of the tasks alone is named the file and handed the rule keeping gates out of Verify", () => {
    const run = whole({ [CONFIG]: "build:\n  gates:\n    - npx knip\n" });
    assert.match(tasksWriter(run), new RegExp(`\\ngates: ${CONFIG}\\n[^]*\\n## Gates\\n`));
    for (const other of [`${run.printed[0]}${run.prompts[`${DIR}/prompts/writer.1.md`]}`, reviewer(run)]) assert.doesNotMatch(other, /gates/i);
    assert.doesNotMatch(JSON.stringify(whole({ [CONFIG]: "build:\n  gates:\n" })).replaceAll(PLUGIN, ""), /gates:/);
  });

  it("listed with no runner: the planning ends on one line naming the skill that installs it", () => {
    const { printed } = whole({ [CONFIG]: listed("property", "fuzz") });
    assert.match(printed[5], /^SAY\n[^\n]* property, fuzz [^\n]*\/viber:verification[^\n]*\n\nEXIT \| id: exit\.\d+\n$/);
  });

  it("enabled: the writer of the tasks and the reviewer are named the kinds and handed their rules, the writer of the sections neither", () => {
    const run = whole({ [CONFIG]: listed("property", "fuzz"), [RUNNER]: "x" });
    assert.doesNotMatch(`${run.printed[0]}${run.prompts[`${DIR}/prompts/writer.1.md`]}`, /verification/i);
    for (const agent of [tasksWriter(run), reviewer(run)]) {
      assert.match(agent, /\nverification: property, fuzz\n/);
      assert.match(agent, /\n## Verification tasks\n[^]*\n- `property`: [^]*\n- `fuzz`: /);
    }
    assert.match(run.printed[5], /^EXIT \| id: exit\.\d+\n$/);
  });

  it("enabled for one kind: the rules of the other are handed to nobody", () => {
    const run = whole({ [CONFIG]: listed("fuzz"), [RUNNER]: "x" });
    for (const agent of [tasksWriter(run), reviewer(run)]) {
      assert.match(agent, /\nverification: fuzz\n[^]*\n- `fuzz`: /);
      assert.doesNotMatch(agent, /property/);
    }
  });

  it("each of the five kinds alone: its rule is the only one of a kind any agent is handed", () => {
    const KINDS = ["property", "fuzz", "contract", "smoke", "e2e"];
    for (const kind of KINDS) {
      const run = whole({ [CONFIG]: listed(kind), [RUNNER]: "x" });
      for (const agent of [tasksWriter(run), reviewer(run)]) {
        assert.ok(agent.includes(`\nverification: ${kind}\n`), kind);
        assert.deepEqual([...agent.matchAll(/^- `([a-z0-9]+)`: /gm)].map((match) => match[1]), [kind]);
      }
      for (const other of KINDS.filter((name) => name !== kind)) assert.ok(!JSON.stringify(run).includes(`\`${other}\``), `${other} beside ${kind}`);
    }
  });

  it("enabled without e2e and smoke: no agent reads of an end-to-end test project or of a deployed environment", () => {
    const run = whole({ [CONFIG]: listed("property", "fuzz", "contract"), [RUNNER]: "x" });
    assert.doesNotMatch(JSON.stringify(run).replaceAll(PLUGIN, ""), /e2e|end-to-end|smoke|deployed environment/i);
  });

  it("all five listed with no runner: every dispatch is that of a project without the key, the last line names them", () => {
    const unrun = whole({ [CONFIG]: listed("property", "fuzz", "contract", "smoke", "e2e") });
    const plain = whole({});
    assert.deepEqual(unrun.prompts, plain.prompts);
    assert.deepEqual(unrun.printed.slice(0, 5), plain.printed.slice(0, 5));
    assert.match(unrun.printed[5], /^SAY\n[^\n]* property, fuzz, contract, smoke, e2e [^\n]*\/viber:verification[^\n]*\n\nEXIT \| id: exit\.\d+\n$/);
  });
});

describe("a second start on the same intent", () => {
  it("goes on from the ids of the first, so a late return of its writer changes nothing", () => {
    const run = planning();
    run.files.set(DRAFT, HEAD);
    assert.match(runDrive(["start", INTENT], ROOT, run.ports).stdout, /\| id: writer\.2\n/);
    run.files.set(DRAFT, HEAD);
    assert.equal(run.next("writer.1", `DRAFT: ${DRAFT}`), "WAIT\n");
    assert.match(run.next("writer.2", `DRAFT: ${DRAFT}`), /^DISPATCH: viber:plan-mapper \| id: code-map\.3\n/);
  });
});

describe("a check that fails", () => {
  it("is a message to the writer at work, twice, then a new writer", () => {
    const run = planning();
    const broken = "# T\n\n## Requirements\n\n- R1: x\n";
    assert.match(run.writer(broken), /^MESSAGE: viber:plan-writer \| id: writer\.2\nprompts: .*\nfix:\nFIX: mandatory section 'Out of scope' is missing\n$/);
    assert.match(run.writer(broken), /^MESSAGE: /);
    assert.match(run.writer(broken), /^DISPATCH: viber:plan-writer[^]*\nintent: [^]*\nfix:\n/);
    run.writer(broken);
    assert.match(run.writer(broken), /^END\nFIX: .*\nDraft: /);
  });

  it("a message that brings no draft goes to a new writer with every line, once more after that, then ends", () => {
    const run = planning();
    run.writer("# T\n");
    assert.match(run.next(run.idOf("writer"), "LOST"), /^DISPATCH: viber:plan-writer[^]*\nintent: [^]*\nfix:\n/);
    assert.match(run.next(run.idOf("writer"), "LOST"), /^DISPATCH: viber:plan-writer/);
    assert.equal(run.next(run.idOf("writer"), "LOST"), "END\nviber:plan-writer returned no result twice.\n");
  });

  it("a gap goes to the user, the answer to the record and the writer", () => {
    const run = planning();
    assert.match(run.writer(HEAD.replace("- R1: x", "- R1: x [?] which day?")), /^OPEN \| id: ask\.2\nOPEN: line 5: /);
    assert.match(run.next("ask.2", "Monday"), /^RECORD\n.*which day\? -> Monday\n\nMESSAGE: viber:plan-writer[^]*\nanswers:\n.* -> Monday\n$/);
  });
});

// Changed on purpose: the maps are made once a run, no answer and no check sends a mapper again.
describe("a conflict with the code", () => {
  const CONFLICT = `${MAP}conflict | src/a.ts | returns null | R1\n`;
  it("kept as settled goes on to the tasks", () => {
    const run = planning();
    run.writer(HEAD);
    assert.match(run.maps(CONFLICT), /^ASK \| id: ask\.\d+\nheader: Conflict\nquestion: .*src\/a\.ts \| returns null \| R1.*\noption: Follow the code \| .*\noption: Keep the requirement \| /);
    assert.match(run.next(run.idOf("ask"), "Keep the requirement"), /^DISPATCH: viber:plan-writer[^]*code-map: /);
    assert.match(run.writer(HEAD + TASKS), /^PLAN MODE/);
  });

  it("settled for the code rewords the requirement, then the tasks follow with no second map", () => {
    const run = planning();
    run.writer(HEAD);
    run.maps(CONFLICT);
    assert.match(run.next(run.idOf("ask"), "Follow the code"), /^RECORD\n[^]*viber:plan-writer[^]*\nfix:\nCONFLICT: .* -> Follow the code\n$/);
    assert.match(run.writer(HEAD), /^DISPATCH: viber:plan-writer[^]*code-map: [^]*tests-map: [^\n]*\n$/);
  });

  it("settled for the code stages the decision records of the reworded draft before the tasks", () => {
    const run = planning();
    run.writer(HEAD + DECISIONS);
    const adr = run.idOf("adr");
    run.maps(CONFLICT);
    run.next(adr, "ADR: 0");
    run.next(run.idOf("ask"), "Follow the code");
    assert.match(run.writer(HEAD + DECISIONS), /^DISPATCH: viber:adr [^]*stamp: \d{14}\n$/);
    assert.match(run.next(run.idOf("adr"), "ADR: 0"), /^DISPATCH: viber:plan-writer[^]*code-map: /);
  });
});

it("an answer that takes a requirement away leaves the numbers of the others, so the map still names them", () => {
  const run = planning();
  const three = HEAD.replace("- R1: x\n", "- R1: x\n- R2: y\n- R3: z\n");
  run.writer(three);
  run.maps(`${MAP}conflict | src/a.ts | returns null | R2\n`);
  run.next(run.idOf("ask"), "drop it");
  assert.match(run.writer(three.replace("- R2: y\n", "")), /^DISPATCH: viber:plan-writer[^]*code-map: /);
});

describe("staged decision records", () => {
  const RECORD = "# Use a\n\nStatus: accepted (2026-01-01)\n\nWe use a.\n\nRejected: b - slow\n";
  it("are asked about once each, the refused ones removed", () => {
    const run = planning();
    assert.match(run.writer(HEAD + DECISIONS), /DISPATCH: viber:adr \| id: adr\.\d+\ndraft: .*\nintent: .*\nout: .*\/adr\nstamp: \d{14}\n$/);
    run.files.set(`${DIR}/adr/1-a.md`, RECORD);
    const adr = run.idOf("adr");
    assert.equal(run.maps(), "WAIT\n");
    assert.match(run.next(adr, "ADR: 1"), /header: ADR\nquestion: Use a: We use a\. Rejected option: b - slow\. Save this record\?\n/);
    assert.match(run.next(run.idOf("ask"), "Drop"), /^DISPATCH: viber:plan-writer/);
    assert.equal(run.files.has(`${DIR}/adr/1-a.md`), false);
  });

  it("are asked about again on words that pick neither option, nothing removed", () => {
    const run = planning();
    run.writer(HEAD + DECISIONS);
    run.files.set(`${DIR}/adr/1-a.md`, RECORD);
    const adr = run.idOf("adr");
    run.maps();
    run.next(adr, "ADR: 1");
    assert.match(run.next(run.idOf("ask"), "save it under another name"), /^ASK \| id: ask\.\d+\nheader: ADR\n/);
    assert.equal(run.files.has(`${DIR}/adr/1-a.md`), true);
    assert.match(run.next(run.idOf("ask"), "Save"), /^DISPATCH: viber:plan-writer/);
  });
});

describe("a failed review", () => {
  it("is answered by the writer and reviewed again on what changed", () => {
    const run = planning();
    run.landed();
    assert.match(run.review("FAIL"), new RegExp(`viber:plan-writer[^]*\\nreview: ${DIR}/plan-review\\.md\\n$`));
    assert.match(run.writer(HEAD + TASKS.replace("- done", "- ended")), /^LANDED: [^]*viber:full-plan-reviewer[^]*\nchanged: T1\n$/);
  });

  it("with nothing changed after it asks the user", () => {
    const run = planning();
    run.landed();
    run.review("FAIL");
    assert.match(run.writer(HEAD + TASKS), /ASK \| id: ask\.\d+\nheader: Review\n/);
    assert.match(run.next(run.idOf("ask"), "Stop"), /^END\nThe plan stays unapproved: \/plans\/p\.md\n$/);
  });

  it("words of the user's own go to the record and, beside the review, to the writer; the next failure asks at once", () => {
    const run = planning();
    run.landed();
    run.review("FAIL");
    run.writer(HEAD + TASKS);
    assert.match(run.next(run.idOf("ask"), "fix it, but keep T1"), new RegExp(`^RECORD\\nfix it, but keep T1\\n\\n[^]*viber:plan-writer[^]*\\nreview: ${DIR}/plan-review\\.md\\nfix:\\nfix it, but keep T1\\n$`));
    assert.match(run.writer(HEAD + TASKS.replace("- done", "- kept")), /^LANDED: [^]*viber:full-plan-reviewer/);
    assert.match(run.review("FAIL"), /^ASK /);
  });

  it("ends on a dismissed question", () => {
    const run = planning();
    run.landed();
    run.review("FAIL");
    run.writer(HEAD + TASKS);
    assert.match(run.next(run.idOf("ask"), "DISMISSED"), /^END\nThe plan stays unapproved: /);
  });

  // Changed on purpose: two rounds of the writer, not five.
  it("the third asks the user, and so does each one after a fix again", () => {
    const run = planning();
    run.landed();
    for (let i = 0; i < 2; i++) {
      run.review("FAIL");
      run.writer(HEAD + TASKS.replace("- done", `- done ${i}`));
    }
    assert.match(run.review("FAIL"), /^ASK /);
    assert.match(run.next(run.idOf("ask"), "Fix again"), /viber:plan-writer/);
    run.writer(HEAD + TASKS.replace("- done", "- last"));
    assert.match(run.review("FAIL"), /^ASK /);
  });
});

it("a plan the user rejects goes back to the writer with their words, is landed and reviewed again", () => {
  const run = planning();
  run.landed();
  run.review("PASS");
  assert.match(run.next("reject", "add a log line"), /^RECORD\nadd a log line\n\n[^]*viber:plan-writer[^]*\nfix:\nadd a log line\n$/);
  assert.match(run.writer(HEAD + TASKS.replace("- done", "- logged")), /^LANDED: [^]*\nchanged: T1\n$/);
  assert.match(run.review("PASS"), /^EXIT/);
});

describe("a map past its limit", () => {
  // Two R's, so no one alone holds the map past it.
  const BIG = Array.from({ length: 130 }, (_, i) => `+src/n${i}.ts | x | R${(i % 2) + 1}\n`).join("");
  const TWO = HEAD.replace("- R1: x\n", "- R1: x\n- R2: y\n");
  it("planned whole is not asked about again", () => {
    const run = planning();
    run.writer(TWO);
    assert.match(run.maps(BIG), /^ASK [^]*header: Plan size\nquestion: OVER: the code map holds 130 entries/);
    assert.match(run.next(run.idOf("ask"), "Plan it whole"), /^DISPATCH: viber:plan-writer/);
  });

  it("is asked about after the conflicts are settled", () => {
    const run = planning();
    run.writer(TWO);
    assert.match(run.maps(`${BIG}conflict | src/a.ts | returns null | R1\n`), /^ASK [^]*header: Conflict/);
    run.next(run.idOf("ask"), "Follow the code");
    assert.match(run.writer(TWO), /^ASK [^]*header: Plan size/);
  });

  it("split leaves a later phase and plans the tasks on the cut map", () => {
    const run = planning();
    run.writer(TWO);
    run.maps(BIG);
    assert.match(run.next(run.idOf("ask"), "Split the plan"), /viber:plan-writer[^]*\nsplit:\nOVER: [^]*\nBUDGET: [^]*\nSIZE: R1 /);
    run.files.set(`${DIR}/phase.md`, "### P1 - a\n\n- x\n\n### P2 - b\n\n- y\n");
    const out = run.writer(HEAD);
    assert.match(out, /^SAY\nPlanned now: P1 - a\. Waiting in the phases file: P2 - b\.\n\nRECORD\nThe plan is split: phase "P2 - b" holds what was put off\.\n\nDISPATCH: viber:plan-writer[^]*code-map: /);
    assert.doesNotMatch(run.files.get(CODE) ?? "", /R2/);
    assert.equal(run.files.get(`${CHANGE}/phases.md`), "### P1 - a\n\n- x\n\n### P2 - b\n\n- y\n");
    assert.equal(run.files.get(`${DIR}/phase.md`), "### P1 - a\n\n- x\n\n## Later phases, titles only\n\n- P2 - b\n");
    run.writer(HEAD + TASKS);
    assert.match(run.next(run.idOf("plan-mode"), PLAN), new RegExp(`viber:full-plan-reviewer[^]*\\nphases: ${DIR}/phase\\.md\\n`));
  });

  it("a writer replacing one that took no fix of the split is handed the lines of the split again", () => {
    const run = planning();
    run.writer(TWO);
    run.maps(BIG);
    run.next(run.idOf("ask"), "Split the plan");
    assert.match(run.writer(HEAD), /^MESSAGE: viber:plan-writer[^]*\nfix:\nFIX: /);
    assert.match(run.next(run.idOf("writer"), "LOST"), /^DISPATCH: viber:plan-writer[^]*\nintent: [^]*\nfix:\nFIX: [^]*\nsplit:\nOVER: [^]*\nBUDGET: [^]*\nSIZE: R1 /);
  });
});

describe("a dismissed question", () => {
  const CONFLICTS = `${MAP}conflict | src/a.ts | returns null | R1\nconflict | src/a.ts | throws | R1\n`;
  it("is asked once more, alone, and settles nothing by itself", () => {
    const run = planning();
    run.writer(HEAD);
    run.maps(CONFLICTS);
    const again = run.next(run.idOf("ask"), "DISMISSED", "Keep the requirement");
    assert.match(again, /^ASK \| id: ask\.\d+\nheader: Conflict\nquestion: [^\n]*returns null/);
    assert.doesNotMatch(again, /throws|RECORD/);
    assert.match(run.next(run.idOf("ask"), "Follow the code"), /\nfix:\nCONFLICT: [^\n]*returns null[^\n]* -> Follow the code\n$/);
  });

  it("one dismissed for the first time beside one asked again does not end the run", () => {
    const run = planning();
    run.writer(HEAD);
    run.maps(MAP + Array.from({ length: 5 }, (_, i) => `conflict | src/a.ts | case ${i} | R1\n`).join(""));
    const keep = "Keep the requirement";
    assert.match(run.next(run.idOf("ask"), "DISMISSED", keep, keep, keep), /^ASK [^]*case 0[^]*case 4/);
    assert.match(run.next(run.idOf("ask"), keep, "DISMISSED"), /^ASK [^]*case 4/);
    assert.match(run.next(run.idOf("ask"), "DISMISSED"), /^END\nA question was dismissed twice/);
  });

  it("ends the run the second time, nothing recorded", () => {
    const run = planning();
    run.writer(HEAD.replace("- R1: x", "- R1: x [?] which day?"));
    assert.match(run.next("ask.2", "DISMISSED"), /^OPEN \| id: ask\.2\nOPEN: line 5: /);
    assert.equal(run.next("ask.2", "DISMISSED"), `END\nA question was dismissed twice, so the plan is not finished.\nDraft: ${DRAFT}\n`);
  });
});

it("a call while another one holds the run is refused and changes nothing, each gives its lock back", () => {
  const run = planning();
  assert.equal(run.held.length, 0);
  const before = run.files.get(`${DIR}/planner.json`);
  run.held.push(`${DIR}/planner.lock`);
  assert.deepEqual(runDrive(["next", INTENT, "writer.1", "LOST"], ROOT, run.ports), { stdout: "", stderr: `plan.sh: another call holds ${DIR}/planner.lock\n`, exit: 2 });
  assert.equal(run.files.get(`${DIR}/planner.json`), before);
});

it("a return nothing awaits changes nothing", () => {
  const run = planning();
  assert.equal(run.next("writer.9", "DRAFT: /x"), "WAIT\n");
});
