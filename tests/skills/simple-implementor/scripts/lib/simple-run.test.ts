/*
 * runSimple: the order of the steps, the single retry of a blocked coder, the
 * lost agents, the interruption of a run, stale ids, the changed
 * file, the deviations, the review's numbers, the commit after each coder step,
 * the restore of the checks a coder changed, the checks a coder reports as outdated, the candidates for the log,
 * what END names as left uncommitted, the work directory the run keeps its state in, the
 * resume of an interrupted run from it, the recovery of one whose state is lost from its commits, and the abandoning of a run.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { mockupOf, mockupPaths, runSimple } from "../../../../../viber/skills/simple-implementor/scripts/lib/simple-run.ts";
import { reviewFindings } from "../../../../../viber/skills/simple-implementor/scripts/lib/simple-review.ts";
import { fakeFs, fakeGit, fakeRunner, keepTrail, pushCommit, ROOT, stageTimes, type FakeFs, type FakeGit } from "../../../../fake-ports.ts";

const PLAN = "/plans/plan.md";
const DIR = `${ROOT}/.temp/viber/s1/simple`;
const REVIEW = `${ROOT}/.temp/viber/s1/code-review/review.md`;
const OUTCOME = "docs/specs/2026/2026-11-28-15-04-05_first/P1/outcome.md";
const PROTO = "docs/specs/2026/2026-11-28-15-04-05_first/prototype.html";
const PHASES = "docs/specs/2026/2026-11-28-15-04-05_first/phases.md";
// Changed on purpose: the goal asks for all checks too, where their runner is installed, and for the lint of the changed files, where the root CLAUDE.md names a command.
const GOAL = "do the final test run your prompt file sets and repair what the change broke";
const LEFT_LINE = "Phase P1/P2 is built. Left to build: P2/P2 - Fix what the builds left unresolved. Run:";
/** The line of END naming the phase whose start holds what the run left. */
const recorded = (phase: string): string => `Recorded at the start of the phase ${phase}: its plan fixes them first.`;
const RECORDED = recorded("P2 - Fix what the builds left unresolved");
/** The phase `P<n>` the end appends for these lines, no unbuilt one left. */
const left = (n: number, ...lines: string[]): string => `\n### P${n} - Fix what the builds left unresolved\n\n${lines.map((line) => `- ${line}\n`).join("")}`;
const NOW = () => new Date(2026, 10, 28, 15, 4, 5);
const WORK = OUTCOME.replace("outcome.md", "work");
const LOG = ".claude/memory/log/2026-11-28-15-04-05_first-P1.md";
/** The run's own files, as the commit of every coder step names them. */
const WORK_FILES = `${WORK}/state.json ${WORK}/plan.md`;

function run() {
  const fs = fakeFs({ [PLAN]: "Plan: x\nFacts.\n\n## 1. First\nFiles: a.ts\n\n## 2. Second\n" });
  const git = fakeGit(["mine.ts", ".temp/x"]);
  const call = (...args: string[]) => runSimple([PLAN, "s1", ...args], ROOT, { fs, git, runner: fakeRunner(fs), tree: { root: () => ROOT, files: () => [] }, now: NOW });
  return { fs, git, call };
}

/** Stops the writer of the findings log and answers the finalizer and every commit block from `out` on, no commit made, up to END. */
function toEnd(call: (...args: string[]) => { stdout: string }, out: string): string {
  const awaited = /id: ((finalize|commit|memory)\.\d+)\n/;
  for (let block = awaited.exec(out); block !== null; block = awaited.exec(out)) out = call(block[1], block[2] === "memory" ? "STOPPED" : "DONE").stdout;
  return out;
}

/** Where the state of the session's run lies: in its work directory, from its closing commit on under .temp/. */
function statePath(fs: FakeFs): string {
  const work = fs.readText(`${DIR}/work.md`);
  return work === null || fs.exists(`${DIR}/state.json`) ? `${DIR}/state.json` : `${ROOT}/${work.trim()}/state.json`;
}

const state = (fs: FakeFs) => JSON.parse(fs.readText(statePath(fs)) ?? "null");

const RECORD = `${ROOT}/.temp/viber/records/r1`;

/** The hook recorded each path as written by an agent of the session. */
function hook(fs: FakeFs, ...paths: string[]): void {
  fs.writeText(RECORD, `${fs.readText(RECORD) ?? ""}${paths.map((path) => `${ROOT}/${path}\n`).join("")}`);
}

/** The printout of an interrupted run's END. */
const interrupted = (reason: string[], states: string[]): string =>
  ["END", "The run is interrupted and stays open.", ...reason, ...states, "To resume the run:", `/viber:simple-implementor "${WORK}/plan.md"`, "To abandon the run:", `/viber:simple-implementor abandon "${WORK}/plan.md"`, ""].join("\n");

const YAML = "branching:\n  types:\n    feature:\n      base: main\n      name: feature/{issue}-{slug}\n      target: main\n";
const SENTENCE = (branch: string) => `The branch ${branch} is ready for a pull request. Run:`;

describe("runSimple, the pull request hint at the end", () => {
  interface Opts {
    yaml?: string | null;
    branch?: string | null;
    plan?: string;
    tests?: "DONE" | "STOPPED";
    fix?: "STOPPED";
    failed?: boolean;
  }

  /** A one-stage run to END; the END lines. */
  const ending = ({ yaml = YAML, branch = "feature/12-thing", plan = "Facts.\n", tests = "DONE", fix, failed = false }: Opts = {}): string[] => {
    const { fs, git, call } = run();
    fs.writeText(PLAN, `${plan}\n## 1. First\n`);
    if (yaml !== null) fs.writeText(`${ROOT}/.claude/viber.yml`, yaml);
    git.branchName = branch;
    call("start", "r1");
    let out: string;
    if (failed) {
      fs.writeText(`${DIR}/blocked/stage1.md`, "No way.\n");
      call("stage1.1", "BLOCKED");
      out = call("stage1.2", "BLOCKED").stdout;
    } else {
      call("stage1.1", "DONE");
      call("tests.2", tests);
      out = fix === undefined ? call("review.3", "FOUND", "0 0").stdout : call("review.3", "FOUND", "5 2").stdout;
      if (fix !== undefined) out = call("fix.4", "STOPPED").stdout;
    }
    return toEnd(call, out).trimEnd().split("\n");
  };

  it("a run closed in full on a branch of a type: the two lines last, after the commit and uncommitted lines, the bare command with no issue", () => {
    const end = ending();
    assert.deepEqual(end.slice(-7), ["The writers' files are not committed.", ...stageTimes("1. First | 0 s"), SENTENCE("feature/12-thing"), "/viber:pr-create"]);
  });

  it("an uncommitted file does not hold the hint back, and the hint stays after the Left uncommitted line", () => {
    const { fs, git, call } = run();
    fs.writeText(`${ROOT}/.claude/viber.yml`, YAML);
    fs.writeText(PLAN, "## 1. First\n");
    git.branchName = "feature/12-thing";
    call("start", "r1");
    call("stage1.1", "DONE", "src/a.ts");
    call("tests.2", "DONE");
    git.dirtyPaths.push("src/a.ts");
    const end = toEnd(call, call("review.3", "FOUND", "0 0").stdout).trimEnd().split("\n");
    assert.ok(end.some((line) => line.startsWith("Left uncommitted")));
    assert.deepEqual(end.slice(-2), [SENTENCE("feature/12-thing"), "/viber:pr-create"]);
  });

  it("the plan's issue: one number reads #<n>, one link stays as it is", () => {
    assert.equal(ending({ plan: "Issue: 12\n" }).at(-1), "/viber:pr-create #12");
    assert.equal(ending({ plan: "Issue: #12\n" }).at(-1), "/viber:pr-create #12");
    assert.equal(ending({ plan: "Issue: https://github.com/o/r/issues/7\n" }).at(-1), "/viber:pr-create https://github.com/o/r/issues/7");
  });

  it("several issues or free text: the bare command, the outcome's Issue line written as before", () => {
    for (const issue of ["#12 #15", "#12, #15", "12 and 15", "see the tracker", "https://github.com/o/r/pull/7", "https://github.com/o/r/issues/7 #8"]) {
      assert.equal(ending({ plan: `Issue: ${issue}\n` }).at(-1), "/viber:pr-create", issue);
    }
    const { fs, call } = run();
    fs.writeText(PLAN, "Issue: #12 #15\n\n## 1. First\n");
    call("start", "r1");
    call("stage1.1", "DONE");
    call("tests.2", "DONE");
    call("review.3", "FOUND", "0 0");
    assert.match(fs.readText(`${ROOT}/${OUTCOME}`) ?? "", /^# Outcome: .*\n\nIssue: #12 #15\n/);
  });

  // Changed on purpose: a stopped step is recorded in a phase added for it, on which END ends instead of the hint.
  it("the final tests the user stopped: no hint, the stopped line stays in END, the intent command last", () => {
    const end = ending({ tests: "STOPPED" });
    assert.ok(end.includes("- tests | stopped by the user"));
    assert.deepEqual(end.slice(-2), [LEFT_LINE, `/viber:intent ${OUTCOME}`]);
  });

  // Changed on purpose: as above.
  it("the fix of the findings the user stopped: no hint, the stopped line stays in END, the intent command last", () => {
    const end = ending({ fix: "STOPPED" });
    assert.ok(end.includes("- fix | stopped by the user"));
    assert.deepEqual(end.slice(-2), [LEFT_LINE, `/viber:intent ${OUTCOME}`]);
  });

  it("the last phase built: the hint", () => {
    // Changed on purpose: the run of P1 has no phase left after it; one left unbuilt is always named.
    assert.equal(ending({ plan: "## Phases\n\n### P1 - One\n\n### P2 - Two (built)\n" }).at(-1), "/viber:pr-create");
    assert.equal(ending({ plan: "## Phases\n\n### P1 - One\n" }).at(-1), "/viber:pr-create");
  });

  it("a phase left: no hint, the intent command last", () => {
    const end = ending({ plan: "## Phases\n\n### P1 - One\n\n### P2 - Two\n" });
    assert.ok(!end.some((line) => line.includes("pr-create")));
    // Changed on purpose: the phase line counts the phases (P<n>/P<t>).
    assert.deepEqual(end.slice(-2), ["Phase P1/P2 is built. Left to build: P2/P2 - Two. Run:", `/viber:intent ${OUTCOME}`]);
  });

  it("a failed stage: no hint, no intent command", () => {
    const end = ending({ failed: true });
    assert.ok(!end.some((line) => line.includes("pr-create") || line.includes("/viber:intent")));
  });

  it("no branching group, a detached HEAD, a branch of no type: no line of the hint", () => {
    for (const opts of [{ yaml: null }, { yaml: "build:\n  qa: true\n" }, { branch: null }, { branch: "main" }, { branch: "chore/x" }]) {
      const end = ending(opts);
      assert.deepEqual(end.slice(-5), ["The writers' files are not committed.", ...stageTimes("1. First | 0 s")]);
      assert.ok(!end.some((line) => line.includes("pr-create") || line.includes("is ready for a pull request")));
    }
  });
});

describe("runSimple, what the final test run and the fix are handed", () => {
  const stageBlock = (out: string): string => out.slice(out.indexOf("DISPATCH"));

  it("with a gate listed in viber.yml the tests and fix dispatches name that file on a gates: line after before:, a stage dispatch never", () => {
    const { fs, call } = run();
    fs.writeText(`${ROOT}/.claude/viber.yml`, "build:\n  gates:\n    - npx knip\n");
    assert.ok(!/^gates:/m.test(call("start", "r1").stdout));
    assert.ok(!/^gates:/m.test(call("stage1.1", "DONE").stdout));
    const gates = new RegExp(`\\nbefore: [^\\n]*\\ngates: ${ROOT}/\\.claude/viber\\.yml\\nreport: `);
    assert.match(stageBlock(call("stage2.2", "DONE").stdout), gates);
    call("tests.3", "DONE");
    assert.match(stageBlock(call("review.4", "FOUND", "5 2").stdout), gates);
  });

  it("the tests and fix dispatches carry base: and before:, a stage dispatch carries neither; before.md lists the user's files a line each", () => {
    const { fs, call } = run();
    assert.ok(!/^(base|before):/m.test(call("start", "r1").stdout));
    assert.equal(fs.readText(`${DIR}/before.md`), "mine.ts\n");
    assert.ok(!/^(base|before):/m.test(call("stage1.1", "DONE").stdout));
    const tests = stageBlock(call("stage2.2", "DONE").stdout);
    // Changed on purpose: the tests and fix dispatches carry the report file of their own after before:.
    assert.match(tests, /\nbase: base000\nbefore: .*\/simple\/before\.md\nreport: .*\/simple\/report\/tests\.3\.md\n$/);
    call("tests.3", "DONE");
    assert.match(stageBlock(call("review.4", "FOUND", "5 2").stdout), /\nbase: base000\nbefore: .*\/simple\/before\.md\nreport: .*\/simple\/report\/fix\.5\.md\n$/);
  });

  it("the second try of the tests dispatch carries them too", () => {
    const { call } = run();
    call("start", "r1");
    call("stage1.1", "DONE");
    call("stage2.2", "DONE");
    assert.match(stageBlock(call("tests.3", "BLOCKED").stdout), /id: tests\.4\n.*\nbase: base000\nbefore: .*\/simple\/before\.md\nreport: .*\/simple\/report\/tests\.4\.md\n$/s);
  });
});

describe("runSimple, the lists of the final test run", () => {
  const REPORT_A = "- Missing | unit | the root CLAUDE.md names none\n- Not started | billing | Docker is off\nJUDGED | a: 1 | old | fails at the base too\n";
  // Changed on purpose: the final test run runs only the touched tests again, so the report's Missing and Not started lines are ignored.
  const SENTENCES = ["Failures not repaired: a: 1 (old: fails at the base too)."];
  const NOTES = ["- tests | not repaired | a: 1 | old | fails at the base too"];

  /** A one-stage run started; the END lines of what the steps after `start` say. */
  const one = (steps: (call: (...args: string[]) => { stdout: string }, fs: FakeFs) => string, setup: (fs: FakeFs, git: FakeGit) => void = () => {}) => {
    const { fs, git, call } = run();
    fs.writeText(PLAN, "## 1. First\n");
    setup(fs, git);
    call("start", "r1");
    const end = toEnd(call, steps(call, fs)).trimEnd().split("\n");
    return { end, fs, outcome: fs.readText(`${ROOT}/${OUTCOME}`) ?? "" };
  };
  const report = (fs: FakeFs, id: string, text: string): void => void fs.writeText(`${DIR}/report/${id}.md`, text);

  it("a finished run: the three sentences after the test line, the three lists in the outcome's notes, no other change to the run", () => {
    const { end, outcome } = one((call, fs) => {
      call("stage1.1", "DONE");
      report(fs, "tests.2", REPORT_A);
      call("tests.2", "DONE");
      return call("review.3", "FOUND", "0 0").stdout;
    });
    const at = end.indexOf("The final test run is done: the test files the change touched ran and what the change broke was fixed.");
    assert.deepEqual(end.slice(at + 1, at + 2), SENTENCES);
    assert.ok(outcome.includes(`## Notes\n\n${NOTES.join("\n")}\n`));
    // Changed on purpose: failures judged leave no phase, so END names no intent command.
    assert.equal(end.at(-5), "The writers' files are not committed.");
    assert.equal(end.at(-1), "| Total time | 0 s |");
  });

  it("both tries of the step: the failures of both, the other lists of the last report", () => {
    const { end } = one((call, fs) => {
      call("stage1.1", "DONE");
      report(fs, "tests.2", "- Not started | billing | Docker is off\nJUDGED | a: 1 | old | first try\n");
      call("tests.2", "BLOCKED");
      report(fs, "tests.3", "JUDGED | b: 2 | parallel | other session\nJUDGED | a: 1 | unstable | passed alone\n");
      call("tests.3", "DONE");
      return call("review.4", "FOUND", "0 0").stdout;
    });
    assert.ok(end.includes("Failures not repaired: a: 1 (old: first try); b: 2 (parallel: other session)."));
    assert.ok(!end.some((line) => line.startsWith("Integration tests did not run")));
  });

  it("a dispatch that wrote no report leaves the lists as they were", () => {
    const { end } = one((call, fs) => {
      call("stage1.1", "DONE");
      report(fs, "tests.2", REPORT_A);
      call("tests.2", "BLOCKED");
      call("tests.3", "DONE");
      return call("review.4", "FOUND", "0 0").stdout;
    });
    assert.ok(end.includes(SENTENCES[0]));
  });

  it("the final test run and the fix: the failures of both, the other lists from the last run", () => {
    const { end, outcome } = one((call, fs) => {
      call("stage1.1", "DONE");
      report(fs, "tests.2", REPORT_A);
      call("tests.2", "DONE");
      call("review.3", "FOUND", "5 2");
      report(fs, "fix.4", "JUDGED | b: 2 | parallel | other session\n");
      return call("fix.4", "DONE").stdout;
    });
    assert.ok(end.includes("Failures not repaired: a: 1 (old: fails at the base too); b: 2 (parallel: other session)."));
    assert.ok(!end.some((line) => line.startsWith("The root CLAUDE.md names no command") || line.startsWith("Integration tests did not run")));
    assert.ok(outcome.includes("- tests | not repaired | b: 2 | parallel | other session"));
  });

  // Changed on purpose: a final test run that did not finish ends the run no more, the review follows.
  it("two BLOCKED of the final test run: the sentences and the notes, the stages all done", () => {
    const { end, outcome } = one((call, fs) => {
      call("stage1.1", "DONE");
      report(fs, "tests.2", REPORT_A);
      call("tests.2", "BLOCKED");
      call("tests.3", "BLOCKED");
      return call("review.4", "FOUND", "0 0").stdout;
    });
    assert.ok(end.includes("The final test run did not finish after a second try."));
    assert.deepEqual(end.filter((line) => SENTENCES.includes(line)), SENTENCES);
    assert.ok(!outcome.includes("## Unfinished"));
    assert.ok(outcome.includes(`## Notes\n\n- tests | The final test run did not finish after a second try.\n  No reason was written.\n${NOTES.join("\n")}\n`));
  });

  it("two BLOCKED of the fix: the sentences of the lists of both steps", () => {
    const { end } = one((call, fs) => {
      call("stage1.1", "DONE");
      report(fs, "tests.2", REPORT_A);
      call("tests.2", "DONE");
      call("review.3", "FOUND", "5 2");
      call("fix.4", "BLOCKED");
      return call("fix.5", "BLOCKED").stdout;
    });
    assert.ok(end.includes("The fix of the findings did not finish after a second try."));
    assert.deepEqual(end.filter((line) => SENTENCES.includes(line)), SENTENCES);
  });

  it("the final test run the user stopped: the sentences, the stopped line and the notes", () => {
    const { end, outcome } = one((call, fs) => {
      call("stage1.1", "DONE");
      report(fs, "tests.2", REPORT_A);
      call("tests.2", "STOPPED");
      return call("review.3", "FOUND", "0 0").stdout;
    });
    assert.deepEqual(end.filter((line) => SENTENCES.includes(line)), SENTENCES);
    assert.ok(end.includes("- tests | stopped by the user"));
    assert.ok(outcome.includes(`- tests | stopped by the user\n${NOTES.join("\n")}\n`));
  });

  it("the fix the user stopped: the sentences", () => {
    const { end } = one((call, fs) => {
      call("stage1.1", "DONE");
      report(fs, "tests.2", REPORT_A);
      call("tests.2", "DONE");
      call("review.3", "FOUND", "5 2");
      return call("fix.4", "STOPPED").stdout;
    });
    assert.deepEqual(end.filter((line) => SENTENCES.includes(line)), SENTENCES);
  });

  it("a run interrupted at an earlier stage: no sentence, no note", () => {
    const { end, outcome } = one((call, fs) => {
      report(fs, "stage1.1", REPORT_A);
      fs.writeText(`${DIR}/blocked/stage1.md`, "No way.\n");
      call("stage1.1", "BLOCKED");
      return call("stage1.2", "BLOCKED").stdout;
    });
    assert.ok(!end.some((line) => SENTENCES.includes(line)));
    assert.ok(!outcome.includes("- tests |"));
  });

  it("a state saved without the lists goes on as one with empty lists", () => {
    const { fs, call } = run();
    fs.writeText(PLAN, "## 1. First\n");
    call("start", "r1");
    call("stage1.1", "DONE");
    const saved = state(fs);
    for (const key of ["missing", "notStarted", "judged"]) delete saved[key];
    fs.writeText(statePath(fs), JSON.stringify(saved));
    call("tests.2", "DONE");
    const end = toEnd(call, call("review.3", "FOUND", "0 0").stdout);
    assert.match(end, /^END\n/);
    assert.ok(!end.includes("The root CLAUDE.md names no command"));
  });

  it("a run with lists still gets the pull request hint and its phase built", () => {
    const { end, outcome, fs } = one(
      (call, fs) => {
        call("stage1.1", "DONE");
        report(fs, "tests.2", REPORT_A);
        call("tests.2", "DONE");
        return call("review.3", "FOUND", "0 0").stdout;
      },
      (fs, git) => {
        fs.writeText(PLAN, "## Phases\n\n### P1 - One\n\n## 1. First\n");
        fs.writeText(`${ROOT}/.claude/viber.yml`, YAML);
        git.branchName = "feature/12-thing";
      },
    );
    // Changed on purpose: failures judged leave no phase, so the hint ends END.
    assert.equal(end.at(-1), "/viber:pr-create");
    // Changed on purpose: the phase is marked in the change's phases.md, not in the outcome.
    assert.ok(outcome.includes(`Phases: ${PHASES}`));
    assert.ok(fs.readText(`${ROOT}/${PHASES}`)?.includes("### P1 - One (built)"));
  });
});

describe("runSimple", () => {
  it("start: every entry, the block of stage 1, the user's files as before", () => {
    const { fs, call } = run();
    assert.equal(
      call("start", "r1").stdout,
      [
        "TASKS",
        "in_progress | T1 - First",
        "pending | T2 - Second",
        "pending | Final test run",
        "pending | Code review",
        "pending | Fix review findings",
        // Changed on purpose: one entry for the finalizer and the commit after it, as in the build.
        "pending | Finalize",
        "",
        "DISPATCH: viber:simple-coder | id: stage1.1",
        `prompts: ${DIR}/prompts/stage1.1.md`,
        // Changed on purpose: a stage's coder is handed its cut of the plan, not the plan.
        `stage: ${DIR}/stages/stage1.md`,
        `changed: ${DIR}/changed.md`,
        `blocked: ${DIR}/blocked/stage1.md`,
        // Changed on purpose: a coder is handed the file for the assumptions it broke.
        `deviations: ${DIR}/deviations.md`,
        // Changed on purpose: a stage coder is handed a report file too, for the outdated checks.
        `report: ${DIR}/report/stage1.1.md`,
        "",
      ].join("\n"),
    );
    assert.deepEqual(state(fs).before, ["mine.ts"]);
    assert.equal(state(fs).base, "base000");
  });

  it("start: the plan's failing test is no file of before, so a commit takes it", () => {
    const { fs, git, call } = run();
    fs.writeText(PLAN, "Plan: x\n- Test: `./tests/bug.test.ts`\n\n## 1. First\nFiles: a.ts, tests/bug.test.ts\n");
    git.dirtyPaths.push("tests/bug.test.ts");
    call("start", "r1");
    assert.deepEqual(state(fs).before, ["mine.ts"]);
  });

  it("start: the plan's failing test heads the changed list, so the final test run runs it though no stage names it", () => {
    const { fs, call } = run();
    fs.writeText(PLAN, "Plan: x\n- Test: `./tests/bug.test.ts`\n\n## 1. First\nFiles: a.ts\n");
    call("start", "r1");
    call("stage1.1", "DONE", "a.ts");
    assert.equal(fs.readText(`${DIR}/changed.md`), "tests/bug.test.ts\na.ts\n");
  });

  it("start: no record id, or one that can name no file, is refused and no build runs", () => {
    const { fs, call } = run();
    assert.deepEqual(call("start"), { stdout: "", stderr: "simple.sh: start takes the record id: simple.sh <plan> <session-id> start <record-id>\n", exit: 2 });
    assert.deepEqual(call("start", ".."), { stdout: "", stderr: "simple.sh: .. is no record id\n", exit: 2 });
    assert.equal(state(fs), null);
  });

  it("start: a record that cannot be written is refused", () => {
    const { fs, call } = run();
    const write = fs.writeText;
    fs.writeText = (path, text) => path !== RECORD && write(path, text);
    assert.deepEqual(call("start", "r1"), { stdout: "", stderr: `simple.sh: cannot write ${RECORD}\n`, exit: 2 });
  });

  it("start opens the record anew, END closes it", () => {
    const { fs, call } = run();
    fs.writeText(PLAN, "## 1. First\n");
    fs.writeText(RECORD, `${ROOT}/old.ts\n`);
    call("start", "r1");
    assert.equal(fs.readText(RECORD), "");
    call("stage1.1", "DONE");
    call("tests.2", "DONE");
    toEnd(call, call("review.3", "FOUND", "0 0").stdout);
    assert.equal(fs.readText(RECORD), null);
  });

  it("a Files entry naming a directory or a glob commits nothing below it by itself; a recorded path below it is committed", () => {
    const { fs, git, call } = run();
    fs.writeText(PLAN, "## 1. First\nFiles: src/gen/, src/*.ts\n");
    call("start", "r1");
    git.dirtyPaths.push("src/gen/a.ts", "src/b.ts", "src/gen/c.ts");
    hook(fs, "src/gen/c.ts");
    assert.equal(call("stage1.1", "DONE").stdout, `SKILL: viber:commit | id: commit.2\nsrc/gen/c.ts ${WORK_FILES}\n`);
  });

  it("a state saved with no record id: the commit takes only what FILES and the plan name", () => {
    const { fs, git, call } = run();
    call("start", "r1");
    const { record, ...old } = state(fs);
    assert.equal(record, "r1");
    fs.writeText(statePath(fs), JSON.stringify(old));
    git.dirtyPaths.push("src/a.ts", "a.ts", "src/c.ts");
    hook(fs, "src/c.ts");
    assert.equal(call("stage1.1", "DONE", "src/a.ts").stdout, `SKILL: viber:commit | id: commit.2\nsrc/a.ts a.ts ${WORK_FILES}\n`);
  });

  it("a plan with no stage heading is refused", () => {
    const { fs, call } = run();
    fs.writeText(PLAN, "Facts only.\n");
    assert.deepEqual(call("start", "r1"), { stdout: "", stderr: `simple.sh: ${PLAN} holds no stage heading '## <n>. <goal>'\n`, exit: 2 });
  });

  it("every coder of a plan with a Root cause: line runs at high effort, one of any other plan on its own", () => {
    const { fs, call } = run();
    assert.match(call("start", "r1").stdout, /DISPATCH: viber:simple-coder \| id: stage1\.1\n/);
    fs.writeText(PLAN, "Root cause: off by one\n\n## 1. First\n");
    assert.match(call("start", "r1").stdout, /DISPATCH: viber:simple-coder \| id: stage1\.1 \| effort: high\n/);
    assert.match(call("stage1.1", "DONE").stdout, /DISPATCH: viber:simple-coder \| id: tests\.2 \| effort: high\n/);
    assert.match(call("tests.2", "DONE").stdout, /SKILL: code-review \| id: review\.3\n/);
    assert.match(call("review.3", "FOUND", "1 1").stdout, /DISPATCH: viber:simple-coder \| id: fix\.4 \| effort: high\n/);
  });

  it("stages in order, then the test run, the review, the fix, the end", () => {
    const { git, call } = run();
    call("start", "r1");
    assert.match(call("stage1.1", "DONE").stdout, /^TASKS\ncompleted \| T1 - First\nin_progress \| T2 - Second\n\nDISPATCH: viber:simple-coder \| id: stage2\.2\n/);
    // Changed on purpose: the final test run is the touched test files again, handed the commit the run started from and the file of the user's own paths.
    // Changed on purpose: the final test run is handed the report file of its own.
    // Changed on purpose: it and the fix are handed the plan too, to tell a check broken on purpose from a mistake.
    assert.match(call("stage2.2", "DONE").stdout, new RegExp(`DISPATCH: viber:simple-coder \\| id: tests\\.3\\nprompts: .*\\nplan: .*\\nchanged: .*\\nblocked: .*/blocked/tests\\.md\\ndeviations: .*\\ngoal: ${GOAL.replace(/[.()]/g, "\\$&")}\\nbase: base000\\nbefore: ${DIR}/before\\.md\\nreport: ${DIR}/report/tests\\.3\\.md\\n$`));
    assert.equal(
      call("tests.3", "DONE").stdout,
      // Changed on purpose: the request spells out the format of the result file.
      // Changed on purpose: the stages are committed by now, so the review is told where the change starts.
      `TASKS\ncompleted | Final test run\nin_progress | Code review\n\nSKILL: code-review | id: review.4\nhigh --include-pre-existing --include-nits review the diff that git diff base000 prints (the commits of the run and the work tree, without the files of the run itself under ${WORK}/), write the result to one markdown file at ${REVIEW}, one line for each finding as \`- <severity> | <path>:<line> | <problem>\`, <severity> one of important, pre_existing or nit, <path> repo-relative, \`-\` in place of <path>:<line> when no one file holds it, <problem> what is wrong and the fix, any further line of the finding indented under it, and return only the number of findings and the number of them that are important\n`,
    );
    assert.equal(
      call("review.4", "FOUND", "5 2").stdout,
      // Changed on purpose: the fix has an entry of its own and a report file.
      `TASKS\ncompleted | Code review\nin_progress | Fix review findings\n\nDISPATCH: viber:simple-coder | id: fix.5\nprompts: ${DIR}/prompts/fix.5.md\nplan: ${PLAN}\nchanged: ${DIR}/changed.md\nblocked: ${DIR}/blocked/fix.md\ndeviations: ${DIR}/deviations.md\nfindings: ${REVIEW}\ngoal: fix every important finding, then ${GOAL}\nbase: base000\nbefore: ${DIR}/before.md\nreport: ${DIR}/report/fix.5.md\n`,
    );
    // Changed on purpose: every completed run ends with the finalizer of its outcome, then the commit of that outcome.
    assert.equal(
      call("fix.5", "DONE").stdout,
      [
        "TASKS",
        "completed | Fix review findings",
        "in_progress | Finalize",
        "",
        "DISPATCH: viber:finalizer | id: finalize.6",
        `plan: ${PLAN}`,
        `outcome: ${ROOT}/${OUTCOME}`,
        `changes: ${DIR}/outcome-changes.md`,
        `deviations: ${DIR}/deviations.md`,
        "",
      ].join("\n"),
    );
    assert.equal(call("finalize.6", "DONE").stdout, `SKILL: viber:commit | id: commit.7\n${OUTCOME}\n`);
    made(git, [], "4444444dddd");
    assert.equal(
      call("commit.7", "DONE").stdout,
      [
        "END",
        "Stages done: 2 of 2.",
        // Changed on purpose: the sentence after the final test run, and the one after the fix of the findings.
        "The final test run is done: the test files the change touched ran and what the change broke was fixed.",
        `Review findings: 5, important: 2. Review file: ${REVIEW}`,
        "The important findings were fixed, and the final test run ran once more.",
        "The writers' files are committed: 4444444.",
        // Changed on purpose: the build time and the stages' times close END.
        ...stageTimes("1. First | 0 s", "2. Second | 0 s"),
        "",
      ].join("\n"),
    );
  });

  it("a result in the format reads as its findings, the nit ones told apart, the indented lines of one kept with it", () => {
    const text = "# Review\r\n\r\n- important | src/a.ts:12 | `a | b` is never true\r\n  Fix: use &&.\r\n- nit | src/b.ts:3 | unclear name\n\n- pre_existing | - | no timeout on the call\n\nTotal: 3\n  not of a finding\n";
    assert.deepEqual(reviewFindings(text), [
      { severity: "important", file: "src/a.ts:12", problem: "`a | b` is never true\n  Fix: use &&." },
      { severity: "nit", file: "src/b.ts:3", problem: "unclear name" },
      { severity: "pre_existing", file: "-", problem: "no timeout on the call" },
    ]);
  });

  for (const [what, text] of [
    ["a missing file", null],
    ["free text", "## important\n\nsrc/a.ts:12 is wrong\n"],
    ["a severity of another name", "- critical | src/a.ts:12 | wrong\n"],
    ["a line lacking a field", "- important | src/a.ts:12\n- important | | wrong\n"],
  ] as const) it(`no finding in ${what}`, () => assert.deepEqual(reviewFindings(text), []));

  it("no important finding: no fix, the end lists each finding left on a line of its own", () => {
    const { fs, call } = run();
    call("start", "r1");
    call("stage1.1", "DONE");
    call("stage2.2", "DONE");
    call("tests.3", "DONE");
    fs.writeText(REVIEW, "- nit | src/a.ts:1 | a name\n  the quoted line\n- pre_existing | - | old leak\n");
    const out = toEnd(call, call("review.4", "FOUND", "2 0").stdout);
    assert.match(out, /^END\n/);
    assert.ok(out.includes(`Review findings: 2, important: 0. Review file: ${REVIEW}\nNo finding needed a fix.\nFindings left unresolved:\n- nit | src/a.ts:1 | a name the quoted line\n- pre_existing | - | old leak\n`));
  });

  it("a review that gave no numbers: no fix, the end says so", () => {
    const { call } = run();
    call("start", "r1");
    call("stage1.1", "DONE");
    call("stage2.2", "DONE");
    call("tests.3", "DONE");
    const out = toEnd(call, call("review.4", "FOUND").stdout);
    assert.match(out, /^END\n/);
    assert.match(out, /The review gave no numbers, so no finding was fixed\./);
    assert.doesNotMatch(out, /fix\.\d/);
  });

  it("each stage is timed from its first coder to its close, a second try and its commit counted in", () => {
    const fs = fakeFs({ [PLAN]: "## 1. First\n\n## 2. Second\n" });
    const git = fakeGit([]);
    let seconds = 0;
    const call = (after: number, ...args: string[]) => {
      seconds += after;
      return runSimple([PLAN, "s1", ...args], ROOT, { fs, git, runner: fakeRunner(fs), tree: { root: () => ROOT, files: () => [] }, now: () => new Date(Date.UTC(2026, 0, 1) + seconds * 1000) }).stdout;
    };
    call(0, "start", "r1");
    git.dirtyPaths.push("src/a.ts");
    assert.equal(call(60, "stage1.1", "DONE", "src/a.ts"), `SKILL: viber:commit | id: commit.2\nsrc/a.ts ${state(fs).phaseDir}/work/state.json ${state(fs).phaseDir}/work/plan.md\n`);
    made(git, ["src/a.ts"], "1111111aaaa");
    call(5, "commit.2", "DONE");
    call(30, "stage2.3", "BLOCKED");
    call(40, "stage2.4", "DONE");
    assert.deepEqual(state(fs).times, [
      { started: "2026-01-01T00:00:00.000Z", ended: "2026-01-01T00:01:05.000Z" },
      { started: "2026-01-01T00:01:05.000Z", ended: "2026-01-01T00:02:15.000Z" },
    ]);
    call(0, "tests.5", "DONE");
    const end = toEnd((...args) => ({ stdout: call(0, ...args) }), call(0, "review.6", "FOUND", "0 0")).split("\n");
    assert.deepEqual(end.slice(-6, -1), ["| Stage | Time |", "| --- | --- |", "| 1. First | 1 min 5 s |", "| 2. Second | 1 min 10 s |", "| Total time | 2 min 15 s |"]);
  });

  // Changed on purpose: a stage not completed interrupts the run, which writes no outcome; a lost return is no try.
  it("BLOCKED: the same block once more under a new id; a second one interrupts the run with the reason of the blocked file", () => {
    const { fs, call } = run();
    call("start", "r1");
    // Changed on purpose: a stage's block ends on its report file, for the outdated checks.
    assert.match(call("stage1.1", "BLOCKED").stdout, /^DISPATCH: viber:simple-coder \| id: stage1\.2\nprompts: .*\nstage: .*\/stages\/stage1\.md\n.*\nblocked: .*\/blocked\/stage1\.md\ndeviations: .*\nreport: .*\/report\/stage1\.2\.md\n$/);
    fs.writeText(`${DIR}/blocked/stage1.md`, "The API is missing.\n\nNo way around it.\n");
    assert.equal(call("stage1.2", "BLOCKED").stdout, interrupted(["Stage 1 did not finish after a second try.", "The API is missing.", "No way around it."], ["T1 - First: not completed", "T2 - Second: todo"]));
    assert.equal(fs.exists(`${ROOT}/${OUTCOME}`), false);
  });

  // Changed on purpose: a stopped final test run or fix is noted and the next step follows, the run closing in full.
  it("tests STOPPED: no second try, what it left is committed, the review follows, the note stands under ## Notes, no test sentence, the run closes in full", () => {
    const { fs, git, call } = run();
    fs.writeText(PLAN, "Facts.\n\n## Phases\n\n### P1 - One\n\n## 1. First\n");
    call("start", "r1");
    call("stage1.1", "DONE");
    git.dirtyPaths.push("src/t.ts");
    hook(fs, "src/t.ts");
    assert.equal(call("tests.2", "STOPPED").stdout, `SKILL: viber:commit | id: commit.3\nsrc/t.ts ${WORK_FILES}\n`);
    made(git, ["src/t.ts"], "3333333ccc");
    assert.match(call("commit.3", "DONE").stdout, /SKILL: code-review \| id: review\.4\n/);
    const next = call("review.4", "FOUND", "0 0").stdout;
    assert.match(next, /DISPATCH: viber:finalizer \| id: finalize\.5\n/);
    const outcome = fs.readText(`${ROOT}/${OUTCOME}`) ?? "";
    assert.match(outcome, /## Notes\n\n- tests \| stopped by the user\n/);
    assert.doesNotMatch(outcome, /## Unfinished/);
    const end = toEnd(call, next);
    assert.doesNotMatch(end, /The final test run is done/);
    assert.match(end, /The fixes of the final test run are committed: 3333333\./);
    // Changed on purpose: the phase is marked in the change's phases.md.
    assert.match(fs.readText(`${ROOT}/${PHASES}`) ?? "", /### P1 - One \(built\)/);
  });

  it("tests STOPPED after a first BLOCKED: still no second try", () => {
    const { call } = run();
    call("start", "r1");
    call("stage1.1", "DONE");
    call("stage2.2", "DONE");
    call("tests.3", "BLOCKED");
    assert.match(call("tests.4", "STOPPED").stdout, /SKILL: code-review \| id: review\.5\n/);
  });

  it("fix STOPPED: no second try, what it left is committed, the next step follows, the note stands under ## Notes, END says the findings were not fixed, the run closes in full", () => {
    const { fs, git, call } = run();
    fs.writeText(PLAN, "Facts.\n\n## Phases\n\n### P1 - One\n\n## 1. First\n");
    call("start", "r1");
    call("stage1.1", "DONE");
    call("tests.2", "DONE");
    call("review.3", "FOUND", "5 2");
    git.dirtyPaths.push("src/f.ts");
    hook(fs, "src/f.ts");
    assert.equal(call("fix.4", "STOPPED").stdout, `SKILL: viber:commit | id: commit.5\nsrc/f.ts ${WORK_FILES}\n`);
    made(git, ["src/f.ts"], "4444444ddd");
    git.changesText = "A\tsrc/f.ts";
    const next = call("commit.5", "DONE").stdout;
    assert.match(next, /DISPATCH: viber:finalizer \| id: finalize\.6\n/);
    assert.doesNotMatch(next, /simple-coder/);
    const end = toEnd(call, next);
    const outcome = fs.readText(`${ROOT}/${OUTCOME}`) ?? "";
    assert.match(outcome, /## Notes\n\n- fix \| stopped by the user\n/);
    assert.doesNotMatch(outcome, /## Unfinished/);
    // Changed on purpose: the phase is marked in the change's phases.md.
    assert.match(fs.readText(`${ROOT}/${PHASES}`) ?? "", /### P1 - One \(built\)/);
    assert.match(end, /The findings were not fixed\./);
    assert.doesNotMatch(end, /The findings were fixed/);
    assert.match(end, /The fix of the findings is committed: 4444444\./);
  });

  it("fix STOPPED with nothing left in the tree: the next step at once", () => {
    const { call } = run();
    call("start", "r1");
    call("stage1.1", "DONE");
    call("stage2.2", "DONE");
    call("tests.3", "DONE");
    call("review.4", "FOUND", "1 1");
    assert.doesNotMatch(call("fix.5", "STOPPED").stdout, /simple-coder|viber:commit/);
  });

  it("the deviations a coder wrote are named under END", () => {
    const { fs, call } = run();
    call("start", "r1");
    fs.writeText(`${DIR}/deviations.md`, "project files unchanged | added a reference to X.Contracts\n\n");
    call("stage1.1", "DONE");
    call("stage2.2", "DONE");
    call("tests.3", "DONE");
    assert.match(toEnd(call, call("review.4", "FOUND", "0 0").stdout), /\nStages done: 2 of 2\.\nSettled by the build, off the plan:\n {2}project files unchanged \| added a reference to X\.Contracts\nThe final/);
  });

  it("a return of an id not awaited changes nothing", () => {
    const { fs, call } = run();
    call("start", "r1");
    call("stage1.1", "LOST");
    const saved = fs.readText(statePath(fs));
    assert.equal(call("stage1.1", "DONE", "x.ts").stdout, "WAIT\n");
    assert.equal(fs.readText(statePath(fs)), saved);
    assert.equal(fs.readText(`${DIR}/changed.md`), "");
  });

  it("FILES of every awaited return accumulate in the changed file, .temp/ dropped", () => {
    const { fs, call } = run();
    call("start", "r1");
    call("stage1.1", "LOST", "src\\a.ts, .temp/viber/s1/x.md");
    call("stage1.2", "DONE", `${ROOT}/src/a.ts,./src/b.ts`);
    assert.equal(fs.readText(`${DIR}/changed.md`), "src/a.ts\nsrc/b.ts\n");
  });

  /** The commit skill made the commit awaited: its paths leave the dirty ones, HEAD moves to `sha`. */
  function made(git: FakeGit, paths: string[], sha: string): void {
    git.dirtyPaths = git.dirtyPaths.filter((path) => !paths.includes(path));
    git.head = () => sha;
  }

  // Changed on purpose: every coder step is committed on its own, before the next step.
  it("each stage is committed before the next: the run's files (reported, recorded by the hook, named by the plan), none changed before the run; a path a commit did not take rides along", () => {
    const { fs, git, call } = run();
    call("start", "r1");
    git.dirtyPaths.push("src/a.ts", "my file.ts", "stray.log", "src/gen.ts", "a.ts");
    hook(fs, "src/gen.ts");
    // The stage's entry stays in_progress through its commit: no TASKS block.
    // Changed on purpose: only the run's files are committed, a file no agent of the run wrote stays.
    assert.equal(call("stage1.1", "DONE", "src/a.ts, mine.ts, my file.ts").stdout, `SKILL: viber:commit | id: commit.2\nsrc/a.ts src/gen.ts a.ts ${WORK_FILES}\n`);
    assert.equal(call("stage1.1", "DONE").stdout, "WAIT\n");
    made(git, ["src/a.ts", "src/gen.ts", "a.ts"], "1111111aaaa");
    assert.match(call("commit.2", "DONE").stdout, /^TASKS\ncompleted \| T1 - First\nin_progress \| T2 - Second\n\nDISPATCH: viber:simple-coder \| id: stage2\.3\n/);
    git.dirtyPaths.push("src/b.ts");
    assert.equal(call("stage2.3", "DONE", "src/b.ts").stdout, `SKILL: viber:commit | id: commit.4\nsrc/b.ts ${WORK_FILES}\n`);
    // HEAD did not move: stage 2 is not committed, its file goes with the next commit.
    assert.match(call("commit.4", "LOST").stdout, /DISPATCH: viber:simple-coder \| id: tests\.5\n/);
    assert.equal(call("tests.5", "DONE").stdout, `SKILL: viber:commit | id: commit.6\nsrc/b.ts ${WORK_FILES}\n`);
    made(git, ["src/b.ts"], "2222222bbbb");
    assert.match(call("commit.6", "DONE").stdout, /^TASKS\ncompleted \| Final test run\nin_progress \| Code review\n\nSKILL: code-review \| id: review\.7\n/);
    git.changesText = "A\tsrc/a.ts\nA\tsrc/b.ts";
    assert.equal(
      toEnd(call, call("review.7", "FOUND", "0 0").stdout),
      [
        "END",
        "Stages done: 2 of 2.",
        // Changed on purpose: the final test run's sentence and its commit line.
        "The final test run is done: the test files the change touched ran and what the change broke was fixed.",
        `Review findings: 0, important: 0. Review file: ${REVIEW}`,
        "No finding needed a fix.",
        "Stage 1 is committed: 1111111.",
        "Stage 2 is not committed.",
        "The fixes of the final test run are committed: 2222222.",
        // Changed on purpose: the outcome is committed at the close.
        "The writers' files are not committed.",
        "Left uncommitted: my file.ts",
        "Left uncommitted, changed before the run too: mine.ts",
        // Changed on purpose: a file no agent of the run wrote is named apart, never committed.
        "Left uncommitted, written by no agent of this run: stray.log",
        // Changed on purpose: the build time and the stages' times close END.
        ...stageTimes("1. First | 0 s", "2. Second | 0 s"),
        "",
      ].join("\n"),
    );
  });

  it("the fix of the findings is committed before the close", () => {
    const { git, call } = run();
    call("start", "r1");
    call("stage1.1", "DONE");
    call("stage2.2", "DONE");
    call("tests.3", "DONE");
    call("review.4", "FOUND", "2 1");
    git.dirtyPaths.push("src/a.ts");
    assert.equal(call("fix.5", "DONE", "src/a.ts").stdout, `SKILL: viber:commit | id: commit.6\nsrc/a.ts ${WORK_FILES}\n`);
    made(git, ["src/a.ts"], "3333333cccc");
    assert.match(toEnd(call, call("commit.6", "DONE").stdout), /^END\n(.*\n)*The important findings were fixed, and the final test run ran once more\.\nThe fix of the findings is committed: 3333333\.\nThe writers' files are not committed\.\n(\|.*\n)+\| Total time \| 0 s \|\n$/);
  });

  // Changed on purpose: a final test run that returned no DONE twice no longer ends the run: its reason is noted and goes to the next phase.
  it("the final test run that did not finish twice: what it left is committed, the review follows, the phase is built, its reason one line of the phase added, which END names", () => {
    const { fs, git, call } = run();
    fs.writeText(PLAN, "## 1. First\n");
    call("start", "r1");
    call("stage1.1", "DONE");
    fs.writeText(`${DIR}/blocked/tests.md`, "a.test.ts fails:\n```\nboom\n");
    assert.match(call("tests.2", "BLOCKED").stdout, /^DISPATCH: viber:simple-coder \| id: tests\.3\n/);
    git.dirtyPaths.push("src/t.ts");
    assert.equal(call("tests.3", "BLOCKED", "src/t.ts").stdout, `SKILL: viber:commit | id: commit.4\nsrc/t.ts ${WORK_FILES}\n`);
    made(git, ["src/t.ts"], "3333333ccc");
    assert.match(call("commit.4", "DONE").stdout, /^TASKS\ncompleted \| Final test run\nin_progress \| Code review\n\nSKILL: code-review \| id: review\.5\n/);
    const end = toEnd(call, call("review.5", "FOUND", "0 0").stdout);
    const outcome = fs.readText(`${ROOT}/${OUTCOME}`) ?? "";
    assert.ok(outcome.endsWith("## Notes\n\n- tests | The final test run did not finish after a second try.\n  a.test.ts fails:\n  ```\n  boom\n"));
    assert.ok(outcome.includes(`\nPhases: ${PHASES}\n`));
    assert.equal(fs.readText(`${ROOT}/${PHASES}`), `### P1 - Outcome: 2026-11-28-15-04-05_first/P1 (built)\n${left(2, "test | The final test run did not finish after a second try. a.test.ts fails: ``` boom | from P1")}`);
    assert.equal(
      end,
      `END\nStages done: 1 of 1.\nThe final test run did not finish after a second try.\na.test.ts fails:\n\`\`\`\nboom\nReview findings: 0, important: 0. Review file: ${REVIEW}\nNo finding needed a fix.\n${RECORDED}\nThe fixes of the final test run are committed: 3333333.\nThe writers' files are not committed.\n${stageTimes("1. First | 0 s").join("\n")}\n${LEFT_LINE}\n/viber:intent ${OUTCOME}\n`,
    );
  });

  // Changed on purpose: the plan's `## Phases` go to the change's phases.md on start, the outcome names it by a `Phases:` line and the mark goes there.
  it("the outcome: title, the plan's issue, the Phases line, the stages; phases.md written on start from the plan's Phases, a full close marks the phase built there and ends on the intent command", () => {
    const { fs, call } = run();
    fs.writeText(PLAN, "Plan: x\nIssue: 42\n\n## Phases\n\nShared.\n\n### P1 - One\n- a\n\n### P2 - Two\n- b\n\n## 1. First\n");
    call("start", "r1");
    assert.equal(fs.readText(`${ROOT}/${PHASES}`), "Shared.\n\n### P1 - One\n- a\n\n### P2 - Two\n- b\n");
    call("stage1.1", "DONE");
    call("tests.2", "DONE");
    call("review.3", "FOUND", "0 0");
    assert.equal(fs.readText(`${ROOT}/${OUTCOME}`), `# Outcome: 2026-11-28-15-04-05_first/P1\n\nIssue: #42\nPhases: ${PHASES}\n\n## Stages\n\n- T1 - First: done\n`);
    const out = toEnd(call, call("finalize.4", "DONE").stdout);
    assert.equal(fs.readText(`${ROOT}/${PHASES}`), "Shared.\n\n### P1 - One (built)\n- a\n\n### P2 - Two\n- b\n");
    assert.deepEqual(out.split("\n").slice(-3, -1), ["Phase P1/P2 is built. Left to build: P2/P2 - Two. Run:", `/viber:intent ${OUTCOME}`]);
  });

  it("phases.md written on start is the run's: the first stage's commit takes it, a phases file of before is never committed", () => {
    const { fs, git, call } = run();
    fs.writeText(PLAN, "## Phases\n\n### P1 - One\n\n## 1. First\n");
    call("start", "r1");
    git.dirtyPaths.push(PHASES);
    assert.equal(call("stage1.1", "DONE").stdout, `SKILL: viber:commit | id: commit.2\n${PHASES} ${WORK_FILES}\n`);
    const before = run();
    before.git.dirtyPaths.push(PHASES);
    before.fs.writeText(PLAN, "## Phases\n\n### P1 - One\n\n## 1. First\n");
    before.call("start", "r1");
    assert.doesNotMatch(before.call("stage1.1", "DONE").stdout, /viber:commit/);
  });

  it("the outcome directory: the goal's diacritics fold to ASCII letters", () => {
    const { fs, call } = run();
    fs.writeText(PLAN, "## 1. Przepływ pełny: Zażółć gęślą jaźń\n");
    call("start", "r1");
    call("stage1.1", "DONE");
    call("tests.2", "DONE");
    call("review.3", "FOUND", "0 0");
    assert.equal(state(fs).outcome, "docs/specs/2026/2026-11-28-15-04-05_przeplyw-pelny-zazolc-gesla/P1/outcome.md");
  });

  it("a state saved without the lead line: a run closed in full with a phase left does not say the build did not finish", () => {
    const { fs, git, call } = run();
    fs.writeText(PLAN, "## Phases\n\n### P1 - One\n\n### P2 - Two\n\n## 1. First\n");
    call("start", "r1");
    call("stage1.1", "DONE");
    call("tests.2", "DONE");
    call("review.3", "FOUND", "0 0");
    git.dirtyPaths.push(OUTCOME);
    const out = call("finalize.4", "DONE").stdout;
    assert.match(out, /^SKILL: viber:commit \| id: commit\.5\n/);
    const { lead, ...old } = state(fs);
    // Changed on purpose: the phase line counts the phases (P<n>/P<t>).
    assert.equal(lead, "Phase P1/P2 is built. Left to build: P2/P2 - Two. Run:");
    fs.writeText(statePath(fs), JSON.stringify(old));
    assert.deepEqual(toEnd(call, out).split("\n").slice(-3, -1), ["A phase is left to build. Run:", `/viber:intent ${OUTCOME}`]);
  });

  const CHANGE = "docs/specs/c";

  /** A one-stage run of a later phase of the change docs/specs/c, whose tree holds `files`. */
  function later(plan: string, files: string[], disk: Record<string, string> = {}) {
    const fs = fakeFs({ [PLAN]: plan, ...Object.fromEntries(Object.entries(disk).map(([path, text]) => [`${ROOT}/${path}`, text])) });
    const git = fakeGit([]);
    const call = (...args: string[]) => runSimple([PLAN, "s1", ...args], ROOT, { fs, git, runner: fakeRunner(fs), tree: { root: () => ROOT, files: () => files }, now: NOW });
    return { fs, git, call };
  }

  /** Runs a started one-stage run to END; the END text. */
  const close = (call: (...args: string[]) => { stdout: string }): string => {
    call("stage1.1", "DONE");
    call("tests.2", "DONE");
    return toEnd(call, call("review.3", "FOUND", "0 0").stdout);
  };

  // Changed on purpose: a later phase names its change's phases file by a `Phases:` line; its phase directory is chosen beside the others.
  it("a Phases line: the first unbuilt phase's directory, its heading marked built in that file, the last one built ends with no intent command", () => {
    const { fs, call } = later(`Phases: ${CHANGE}/phases.md\n\n## 1. First\n`, [`${CHANGE}/phases.md`, `${CHANGE}/P1/outcome.md`], { [`${CHANGE}/phases.md`]: "### P1 - One (built)\n\n### P2 - Two\n", [`${CHANGE}/P1/outcome.md`]: "o" });
    call("start", "r1");
    const end = close(call);
    assert.equal(state(fs).outcome, `${CHANGE}/P2/outcome.md`);
    assert.match(fs.readText(`${ROOT}/${CHANGE}/P2/outcome.md`) ?? "", /^# Outcome: c\/P2\n\nPhases: docs\/specs\/c\/phases\.md\n/);
    assert.equal(fs.readText(`${ROOT}/${CHANGE}/phases.md`), "### P1 - One (built)\n\n### P2 - Two (built)\n");
    assert.doesNotMatch(end, /viber:intent/);
  });

  it("a Phases line, absolute, of a phase tried before: the retry directory P<n>-<k>, that phase marked built", () => {
    const { fs, call } = later(`Phases: ${ROOT}/${CHANGE}/phases.md\n\n## 1. First\n`, [`${CHANGE}/P1/outcome.md`, `${CHANGE}/P2/outcome.md`], { [`${CHANGE}/phases.md`]: "### P1 - One (built)\n### P2 - Two\n### P3 - Three\n" });
    call("start", "r1");
    const end = close(call);
    assert.equal(state(fs).outcome, `${CHANGE}/P2-2/outcome.md`);
    assert.equal(fs.readText(`${ROOT}/${CHANGE}/phases.md`), "### P1 - One (built)\n### P2 - Two (built)\n### P3 - Three\n");
    assert.deepEqual(end.split("\n").slice(-3, -1), ["Phase P2/P3 is built. Left to build: P3/P3 - Three. Run:", `/viber:intent ${CHANGE}/P2-2/outcome.md`]);
  });

  it("a Phases line while a phase directory of the change still holds work/: refused, no build runs", () => {
    const { fs, call } = later(`Phases: ${CHANGE}/phases.md\n\n## 1. First\n`, [`${CHANGE}/P1/work/state.json`], { [`${CHANGE}/phases.md`]: "### P1 - One\n### P2 - Two\n", [`${CHANGE}/P1/work/state.json`]: "{}" });
    assert.deepEqual(call("start", "r1"), { stdout: "", stderr: `the run is still open: ${CHANGE}/P1/outcome.md\n`, exit: 2 });
    assert.equal(state(fs), null);
  });

  it("a start in a change with an open run names the command that resumes it, by a Phases or an Understanding line", () => {
    const file = `${CHANGE}/P1/intent.md`;
    const disk = { [file]: "u", [`${CHANGE}/P1/outcome.md`]: "o", [`${CHANGE}/phases.md`]: "### P1 - One\n", [`${CHANGE}/P1/work/plan.md`]: "## Tasks\n\n### T1 - One\n" };
    for (const line of [`Phases: ${CHANGE}/phases.md`, `Understanding: ${file}`]) {
      const { fs, call } = later(`${line}\n\n## 1. First\n`, Object.keys(disk), disk);
      assert.deepEqual(call("start", "r1"), { stdout: "", stderr: `the run is still open: ${CHANGE}/P1/outcome.md - resume it with /viber:full-implementor "${CHANGE}/P1/work/plan.md"\n`, exit: 2 });
      assert.equal(state(fs), null);
    }
  });

  it("a Phases line naming no file and no Gaps of line: refused", () => {
    const { call } = later(`Phases: ${CHANGE}/phases.md\n\n## 1. First\n`, [`${CHANGE}/P1/outcome.md`]);
    assert.deepEqual(call("start", "r1"), { stdout: "", stderr: `cannot read the phases file: ${CHANGE}/phases.md\n`, exit: 2 });
  });

  it("a Gaps of line: a change never split gets phases.md with P1 built and the phase of gaps, its directory beside P1, committed with the first stage and marked built at the close", () => {
    const { fs, git, call } = later(`Phases: ${CHANGE}/phases.md\nGaps of: Outcome: c/P1\n\n## 1. Fix the gaps\n`, [`${CHANGE}/P1/outcome.md`], { [`${CHANGE}/P1/outcome.md`]: "o" });
    call("start", "r1");
    assert.equal(fs.readText(`${ROOT}/${CHANGE}/phases.md`), "### P1 - Outcome: c/P1 (built)\n\n### P2 - Fix the gaps\n\n- Fix the gaps\n");
    git.dirtyPaths.push(`${CHANGE}/phases.md`);
    assert.equal(call("stage1.1", "DONE").stdout, `SKILL: viber:commit | id: commit.2\n${CHANGE}/phases.md ${CHANGE}/P2/work/state.json ${CHANGE}/P2/work/plan.md\n`);
    git.dirtyPaths.length = 0;
    call("commit.2", "DONE");
    call("tests.3", "DONE");
    const end = toEnd(call, call("review.4", "FOUND", "0 0").stdout);
    assert.equal(state(fs).outcome, `${CHANGE}/P2/outcome.md`);
    assert.match(fs.readText(`${ROOT}/${CHANGE}/phases.md`) ?? "", /### P2 - Fix the gaps \(built\)\n/);
    assert.doesNotMatch(end, /viber:intent/);
  });

  it("a Gaps of line beside a P dir with no heading: the heading numbered from the headings alone, its directory a retry", () => {
    const { fs, call } = later(`Phases: ${CHANGE}/phases.md\nGaps of: Old\n\n## 1. Fix\n`, [`${CHANGE}/P1/outcome.md`, `${CHANGE}/P2/prototype.html`], { [`${CHANGE}/phases.md`]: "### P1 - One (built)\n", [`${CHANGE}/P2/prototype.html`]: "m" });
    call("start", "r1");
    assert.equal(fs.readText(`${ROOT}/${CHANGE}/phases.md`), "### P1 - One (built)\n\n### P2 - Fix\n\n- Fix\n");
    assert.equal(state(fs).phaseDir, `${CHANGE}/P2-2`);
  });

  it("a Phases line of a change of the old layout: phases.md written from its outcome's ## Phases section", () => {
    const { fs, call } = later(`Phases: ${CHANGE}/phases.md\n\n## 1. First\n`, [`${CHANGE}/outcome.md`], { [`${CHANGE}/outcome.md`]: "# Outcome: c\n\n## Phases\n\n### P1 - One (built)\n\n### P2 - Two\n" });
    call("start", "r1");
    assert.equal(fs.readText(`${ROOT}/${CHANGE}/phases.md`), "### P1 - One (built)\n\n### P2 - Two\n");
    assert.equal(state(fs).phaseDir, `${CHANGE}/P2`);
  });

  it("a Gaps of line while a phase is left unbuilt: the file is left, that phase is built", () => {
    const { fs, call } = later(`Phases: ${CHANGE}/phases.md\nGaps of: Old\n\n## 1. First\n`, [`${CHANGE}/P1/outcome.md`, `${CHANGE}/P2/outcome.md`], { [`${CHANGE}/phases.md`]: "### P1 - One (built)\n### P2 - Gaps\n" });
    call("start", "r1");
    assert.equal(fs.readText(`${ROOT}/${CHANGE}/phases.md`), "### P1 - One (built)\n### P2 - Gaps\n");
    assert.equal(state(fs).phaseDir, `${CHANGE}/P2-2`);
  });

  it("an Understanding line: the run writes beside that file, none of before, and commits it with the outcome", () => {
    const file = `${CHANGE}/P1/intent.md`;
    const { fs, git, call } = later(`Understanding: ${ROOT}/${file}\n\n## Phases\n\n### P1 - One\n\n## 1. First\n`, [file], { [file]: "u" });
    git.dirtyPaths.push(file, "mine.ts");
    call("start", "r1");
    assert.deepEqual(state(fs).before, ["mine.ts"]);
    assert.equal(fs.readText(`${ROOT}/${CHANGE}/phases.md`), "### P1 - One\n");
    assert.match(call("stage1.1", "DONE").stdout, /id: tests\.2\n/);
    call("tests.2", "DONE");
    call("review.3", "FOUND", "0 0");
    assert.equal(call("finalize.4", "DONE").stdout.split("\n").at(-2), `${CHANGE}/P1/outcome.md ${file}`);
  });

  it("an Understanding line beside a Phases line: its directory, no retry one for the file alone", () => {
    const file = `${CHANGE}/P2/intent.md`;
    const disk = { [file]: "u", [`${CHANGE}/phases.md`]: "### P1 - One (built)\n### P2 - Two\n" };
    const { fs, call } = later(`Phases: ${CHANGE}/phases.md\nUnderstanding: ${file}\n\n## 1. First\n`, [file], disk);
    call("start", "r1");
    assert.equal(state(fs).phaseDir, `${CHANGE}/P2`);
  });

  it("an Understanding line of a phase already closed, the plan run again: the directory chosen as without the line", () => {
    const file = `${CHANGE}/P2/intent.md`;
    const disk = { [file]: "u", [`${CHANGE}/P2/outcome.md`]: "o", [`${CHANGE}/phases.md`]: "### P1 - One (built)\n### P2 - Two\n" };
    const again = later(`Phases: ${CHANGE}/phases.md\nUnderstanding: ${file}\n\n## 1. First\n`, [file], disk);
    again.call("start", "r1");
    assert.equal(state(again.fs).phaseDir, `${CHANGE}/P2-2`);
    assert.equal(state(again.fs).understanding, undefined);
    const fresh = later(`Understanding: ${file}\n\n## 1. First\n`, [file], disk);
    fresh.call("start", "r1");
    assert.equal(`${state(fresh.fs).phaseDir}/outcome.md`, OUTCOME);
  });

  it("an Understanding line refused: unreadable, in no phase directory, in another change than the phases file, an open run", () => {
    const refusal = (plan: string, disk: Record<string, string>): string => {
      const { fs, call } = later(`${plan}\n\n## 1. First\n`, Object.keys(disk), disk);
      const done = call("start", "r1");
      assert.deepEqual({ stdout: done.stdout, exit: done.exit, state: state(fs) }, { stdout: "", exit: 2, state: null });
      return done.stderr;
    };
    const file = `${CHANGE}/P1/intent.md`;
    assert.equal(refusal(`Understanding: ${file}`, {}), `cannot read the understanding: ${file}\n`);
    assert.equal(refusal("Understanding: docs/intent.md", { "docs/intent.md": "u" }), "the understanding lies in no phase directory of a change: docs/intent.md\n");
    assert.equal(refusal(`Understanding: ${file}\nPhases: docs/specs/d/phases.md`, { [file]: "u", "docs/specs/d/phases.md": "### P1 - One\n" }), `the understanding lies in another change than the phases file: ${file}\n`);
    assert.equal(refusal(`Understanding: ${file}`, { [file]: "u", [`${CHANGE}/P1/work/state.json`]: "{}" }), `the run is still open: ${CHANGE}/P1/outcome.md\n`);
  });

  // Changed on purpose: the change keeps one mockup, beside its phase directories.
  it("a Mockup line: kept once in the change on start, handed to the stage and fix coders, not the test run, named to the review, committed with the outcome", () => {
    const { fs, git, call } = run();
    fs.writeText(PLAN, "Plan: x\nMockup: .temp\\viber\\ui-prototype\\m.html\n\n## 1. First\n");
    fs.writeText(`${ROOT}/.temp/viber/ui-prototype/m.html`, "<main>M</main>\n");
    const copy = `${ROOT}/${PROTO}`;
    // Changed on purpose: a stage's block ends on its report file, for the outdated checks.
    assert.ok(call("start", "r1").stdout.endsWith(`deviations: ${DIR}/deviations.md\nmockup: ${copy}\nreport: ${DIR}/report/stage1.1.md\n`));
    assert.equal(fs.readText(copy), "<main>M</main>\n");
    assert.doesNotMatch(call("stage1.1", "DONE").stdout, /mockup:/);
    // Changed on purpose: the review line names the notes comment and the wider binding list.
    assert.ok(
      call("tests.2", "DONE").stdout.includes(
        `indented under it, check the diff against the mockup ${copy} (that file itself is not under review), its viber:notes comment first when it has one: every element without data-mock binds its structure, order, texts, states, interactions, layout, proportions and visual hierarchy, not its exact sizes and colours; a Keep: item of the notes binds as shown, a Free: item nothing; the plan wins over the notes, the notes over the markup, and return only`,
      ),
    );
    assert.ok(call("review.3", "FOUND", "1 1").stdout.includes(`deviations: ${DIR}/deviations.md\nmockup: ${copy}\nfindings: `));
    assert.match(call("fix.4", "DONE").stdout, /DISPATCH: viber:finalizer/);
    assert.equal(fs.exists(`${ROOT}/${OUTCOME.replace("outcome.md", "prototype.html")}`), false);
    git.dirtyPaths.push(PROTO);
    assert.equal(call("finalize.5", "DONE").stdout.split("\n").at(-2), `${OUTCOME} ${PROTO}`);
  });

  it("a later phase naming the change's mockup writes no copy; another mockup replaces it", () => {
    const { fs, git, call } = run();
    const change = PROTO.replace("/prototype.html", "");
    fs.writeText(`${ROOT}/${change}/phases.md`, "### P1 - One (built)\n\n### P2 - Two\n");
    fs.writeText(`${ROOT}/${PROTO}`, "<p>1</p>");
    git.dirtyPaths.push(PROTO);
    const writes: string[] = [];
    const write = fs.writeText;
    fs.writeText = (path, text) => (writes.push(path), write(path, text));
    write(PLAN, `Phases: ${change}/phases.md\nMockup: ${PROTO}\n\n## 1. First\n`);
    assert.ok(call("start", "r1").stdout.includes(`\nmockup: ${ROOT}/${PROTO}\n`));
    assert.deepEqual(writes.filter((path) => path.endsWith("prototype.html")), []);
    assert.deepEqual(state(fs).before, ["mine.ts"]);
    write(`${ROOT}/new.html`, "<p>2</p>");
    write(PLAN, `Phases: ${change}/phases.md\nMockup: new.html\n\n## 1. First\n`);
    call("start", "r1");
    assert.deepEqual(writes.filter((path) => path.endsWith("prototype.html")), [`${ROOT}/${PROTO}`]);
    assert.equal(fs.readText(`${ROOT}/${PROTO}`), "<p>2</p>");
  });

  it("a stage's coder is handed its own cut, and the mockup only with a Screen line", () => {
    const { fs, call } = run();
    fs.writeText(PLAN, "Mockup: m.html\n- shared\n\n## 1. First\n- only one\n\n## 2. Second\nScreen: the list\n- only two\n");
    fs.writeText(`${ROOT}/m.html`, "<p>");
    assert.doesNotMatch(call("start", "r1").stdout, /mockup:|plan:/);
    const one = fs.readText(`${DIR}/stages/stage1.md`) ?? "";
    assert.ok(one.includes("- shared") && one.includes("- only one") && !one.includes("- only two"));
    assert.match(call("stage1.1", "DONE").stdout, /\nstage: .*\/stages\/stage2\.md\n[^]*\nmockup: /);
    assert.ok(!(fs.readText(`${DIR}/stages/stage2.md`) ?? "").includes("- only one"));
  });

  it("a Mockup line that cannot be read fails the start, no build runs", () => {
    const { fs, call } = run();
    fs.writeText(PLAN, "Mockup: gone.html\n\n## 1. First\n");
    assert.deepEqual(call("start", "r1"), { stdout: "", stderr: "cannot read the mockup: gone.html\n", exit: 2 });
    assert.equal(state(fs), null);
  });

  it("a run started by an earlier version: its copy moves to the change and is handed on", () => {
    const { fs, call } = run();
    call("start", "r1");
    fs.writeText(`${DIR}/prototype.html`, "<p>o</p>");
    assert.ok(call("stage1.1", "BLOCKED").stdout.includes(`\nmockup: ${ROOT}/${PROTO}\n`));
    assert.equal(fs.readText(`${ROOT}/${PROTO}`), "<p>o</p>");
  });

  it("a plan with a code block never closed fails the start", () => {
    const { fs, call } = run();
    fs.writeText(PLAN, "## 1. First\n```\n\n## 2. Second\n");
    assert.deepEqual(call("start", "r1"), { stdout: "", stderr: `simple.sh: ${PLAN} holds a code block that is never closed\n`, exit: 2 });
  });

  it("an interrupted run keeps the mockup in the change too", () => {
    const { fs, call } = run();
    fs.writeText(PLAN, `Mockup: ${ROOT}/m.html\n\n## 1. First\n`);
    fs.writeText(`${ROOT}/m.html`, "<p>x</p>");
    call("start", "r1");
    call("stage1.1", "BLOCKED");
    assert.match(call("stage1.2", "BLOCKED").stdout, /^END\n/);
    assert.equal(fs.readText(`${ROOT}/${PROTO}`), "<p>x</p>");
  });

  it("a Git Bash drive path that does not read as it is is read in its drive form", () => {
    const { fs, call } = run();
    fs.writeText(PLAN, "Mockup: /c/p/m.html\n\n## 1. First\n");
    fs.writeText("C:/p/m.html", "<p>d</p>");
    call("start", "r1");
    assert.equal(fs.readText(`${ROOT}/${PROTO}`), "<p>d</p>");
  });

  it("no Mockup line: no mockup line, no copy, no prototype.html", () => {
    const { fs, call } = run();
    assert.doesNotMatch(call("start", "r1").stdout, /mockup/);
    assert.equal(fs.exists(`${ROOT}/${PROTO}`), false);
  });
});

describe("runSimple, what the run leaves unresolved", () => {
  const A = "- important | src/a.ts:3 | broken loop\n  the quoted line";
  const B = "- important | src/b.ts:4 | lost write";
  const OLD = "- pre_existing | src/c.ts:7 | old leak";
  const NIT = "- nit | src/d.ts:1 | a name";
  const KEPT = "- code review | not fixed, pre_existing:\n  - pre_existing | src/c.ts:7 | old leak\n- code review | not fixed, nit:\n  - nit | src/d.ts:1 | a name\n";
  const A_LEFT = "important | src/a.ts:3 | broken loop the quoted line | from P1";
  const B_LEFT = "important | src/b.ts:4 | lost write | from P1";
  const NIT_LEFT = "Nit | src/d.ts:1 | a name | from P1";

  /** A one-stage run of a change of one phase whose review wrote its file: the review awaited as `review.3`. */
  function atReview(tests: "DONE" | "BLOCKED" = "DONE") {
    const each = run();
    each.fs.writeText(PLAN, "## Phases\n\n### P1 - One\n\n## 1. First\n");
    each.call("start", "r1");
    each.call("stage1.1", "DONE");
    each.call("tests.2", tests);
    if (tests !== "DONE") each.call("tests.3", tests);
    each.fs.writeText(REVIEW, `${[A, B, OLD, NIT].join("\n")}\n`);
    return each;
  }
  const texts = (fs: FakeFs) => ({ outcome: fs.readText(`${ROOT}/${OUTCOME}`) ?? "", phases: fs.readText(`${ROOT}/${PHASES}`) });
  const built = (...lines: string[]): string => `### P1 - One (built)\n${lines.length === 0 ? "" : left(2, ...lines)}`;

  it("a fix returning DONE: a finding it reports unfixed is left with its reason, a disputed one only noted and off the register, the rest fixed", () => {
    const { fs, call } = atReview();
    fs.writeText(REVIEW, `${[A, B, "- important | src/e.ts:1 | third", OLD, NIT].join("\n")}\n`);
    call("review.3", "FOUND", "5 3");
    fs.writeText(`${DIR}/report/fix.4.md`, "UNFIXED | `src/a.ts:3` | needs a new API\nDISPUTE | src/b.ts:4 | the write is awaited\n");
    const end = toEnd(call, call("fix.4", "DONE").stdout);
    const { outcome, phases } = texts(fs);
    assert.ok(outcome.endsWith(`## Notes\n\n${KEPT}- code review | fixed, not reviewed again:\n  - important | src/e.ts:1 | third\n- code review | not fixed, left by the coder:\n  - important | src/a.ts:3 | broken loop\n    the quoted line\n- code review | not fixed, disputed by the coder:\n  - important | src/b.ts:4 | lost write\n- unfixed | \`src/a.ts:3\` | needs a new API\n- dispute | src/b.ts:4 | the write is awaited\n`));
    assert.equal(phases, built(A_LEFT, NIT_LEFT));
    assert.deepEqual(state(fs).findings.map(({ text }: { text: string }) => text), [A, "- important | src/e.ts:1 | third", OLD]);
    assert.ok(end.includes("\nThe important findings were fixed, bar those the outcome notes as not fixed, and the final test run ran once more.\n"));
  });

  it("END lists the findings a fix left, nits and pre_existing included, none it fixed or disputed, and the disputed one is not missing from the log", () => {
    const { fs, call } = atReview();
    fs.writeText(REVIEW, `${[A, B, "- important | src/e.ts:1 | third", OLD, NIT].join("\n")}\n`);
    call("review.3", "FOUND", "5 3");
    fs.writeText(`${DIR}/report/fix.4.md`, "UNFIXED | src/a.ts:3 | needs a new API\nDISPUTE | src/b.ts:4 | the write is awaited\n");
    const end = toEnd(call, call("fix.4", "DONE").stdout);
    assert.ok(end.includes(`\nFindings left unresolved:\n- important | src/a.ts:3 | broken loop the quoted line\n${OLD}\n${NIT}\n${RECORDED}\n`));
    assert.doesNotMatch(end, /lost write|third/);
    assert.match(end, /^Findings that did not get into the findings log: 4\.$/m);
  });

  it("a fix returning no DONE twice: every important finding and its reason are left, the next step follows, the phase is built", () => {
    const { fs, git, call } = atReview();
    call("review.3", "FOUND", "4 2");
    fs.writeText(`${DIR}/blocked/fix.md`, "b.test.ts fails\n");
    call("fix.4", "BLOCKED");
    git.changesText = "A\tsrc/a.ts";
    const out = call("fix.5", "BLOCKED").stdout;
    assert.match(out, /DISPATCH: viber:memory-writer \| id: memory\.6\n/);
    const end = toEnd(call, out);
    const { outcome, phases } = texts(fs);
    assert.ok(outcome.includes(`${KEPT}- code review | not fixed, the coder returned BLOCKED:\n  - important | src/a.ts:3`));
    assert.ok(outcome.includes("- tests | The fix of the findings did not finish after a second try.\n  b.test.ts fails\n"));
    assert.equal(phases, built(A_LEFT, B_LEFT, NIT_LEFT, "test | The fix of the findings did not finish after a second try. b.test.ts fails | from P1"));
    assert.match(end, /\nThe findings were not fixed\.\nThe fix of the findings did not finish after a second try\.\nb\.test\.ts fails\n/);
    assert.ok(end.endsWith(`${LEFT_LINE}\n/viber:intent ${OUTCOME}\n`));
  });

  it("a fix the user stopped: its findings are left and no entry of the stop; those counted and not readable are named by their number", () => {
    const { fs, call } = atReview();
    call("review.3", "FOUND", "5 3");
    const end = toEnd(call, call("fix.4", "STOPPED").stdout);
    assert.equal(texts(fs).phases, built(A_LEFT, B_LEFT, "important | - | findings the review counted and its file does not hold readable: 1 | from P1", NIT_LEFT));
    assert.ok(end.includes(`\nFindings left unresolved:\n- important | src/a.ts:3 | broken loop the quoted line\n${B}\n${OLD}\n${NIT}\n- important | - | findings the review counted and its file does not hold readable: 1\n`));
  });

  it("a review that gave no numbers: the important findings of its file are left, nothing else", () => {
    const { fs, call } = atReview();
    toEnd(call, call("review.3", "FOUND").stdout);
    const { outcome, phases } = texts(fs);
    assert.ok(outcome.includes("- code review | not fixed, the review returned no numbers:\n  - important | src/a.ts:3"));
    assert.equal(phases, built(A_LEFT, B_LEFT, NIT_LEFT));
  });

  it("an open nit with a phase waiting: listed as Nit at the start of that phase, which END names, the pre_existing finding in END only", () => {
    const { fs, call } = run();
    fs.writeText(PLAN, "## Phases\n\n### P1 - One\n\n### P2 - Two\n\n- b\n\n## 1. First\n");
    call("start", "r1");
    call("stage1.1", "DONE");
    call("tests.2", "DONE");
    fs.writeText(REVIEW, `${OLD}\n${NIT}\n`);
    const end = toEnd(call, call("review.3", "FOUND", "2 0").stdout);
    assert.equal(texts(fs).phases, `### P1 - One (built)\n\n### P2 - Two\n\n- ${NIT_LEFT}\n\n- b\n`);
    assert.ok(end.includes(`\nFindings left unresolved:\n${OLD}\n${NIT}\n${recorded("P2 - Two")}\nNot recorded there, so no plan fixes them: 1 pre_existing.\n`));
    assert.ok(end.endsWith(`Phase P1/P2 is built. Left to build: P2/P2 - Two. Run:\n/viber:intent ${OUTCOME}\n`));
  });

  it("a pre_existing finding alone: END lists it, nothing is recorded and no phase is opened", () => {
    const { fs, call } = atReview();
    fs.writeText(REVIEW, `${OLD}\n`);
    const end = toEnd(call, call("review.3", "FOUND", "1 0").stdout);
    assert.equal(texts(fs).phases, built());
    assert.ok(end.includes(`\nFindings left unresolved:\n${OLD}\n`));
    assert.doesNotMatch(end, /Recorded at the start|\/viber:intent/);
  });

  it("a fix phase lists no nit of its own: nothing is recorded, no further phase opened", () => {
    const { fs, call } = run();
    fs.writeText(PLAN, "## Phases\n\n### P1 - Fix what the builds left unresolved\n\n- stopped | tests | from P0\n\n## 1. First\n");
    call("start", "r1");
    call("stage1.1", "DONE");
    call("tests.2", "DONE");
    fs.writeText(REVIEW, `${NIT}\n`);
    const end = toEnd(call, call("review.3", "FOUND", "1 0").stdout);
    assert.equal(texts(fs).phases, "### P1 - Fix what the builds left unresolved (built)\n\n- stopped | tests | from P0\n");
    assert.ok(end.includes(`\nFindings left unresolved:\n${NIT}\n`));
    assert.doesNotMatch(end, /Recorded at the start|\/viber:intent/);
  });

  it("a review that returned nothing: noted, and left as a step without its review", () => {
    const { fs, call } = atReview();
    fs.files.delete(REVIEW);
    toEnd(call, call("review.3", "FOUND").stdout);
    assert.ok(texts(fs).outcome.endsWith("## Notes\n\n- code review | returned no result\n"));
    assert.equal(texts(fs).phases, `${built()}${left(2, "unreviewed | code review | from P1")}`);
  });

  it("a review the user stopped: nothing of its file is read, the next step follows, the stop is left", () => {
    const { fs, call } = atReview();
    const out = call("review.3", "STOPPED").stdout;
    assert.match(out, /DISPATCH: viber:finalizer /);
    const end = toEnd(call, out);
    assert.ok(texts(fs).outcome.endsWith("## Notes\n\n- code review | stopped by the user\n"));
    assert.equal(texts(fs).phases, built("stopped | code review | from P1"));
    assert.ok(end.includes("\n- code review | stopped by the user\n"));
  });

  it("an important finding the numbers do not count is fixed all the same", () => {
    assert.match(atReview().call("review.3", "FOUND", "4 0").stdout, /DISPATCH: viber:simple-coder \| id: fix\.4\n/);
  });

  it("a fix returning DONE after a final test run that did not finish clears its entry, the fix having two tries of its own", () => {
    const { fs, call } = atReview("BLOCKED");
    call("review.4", "FOUND", "4 2");
    assert.match(call("fix.5", "BLOCKED").stdout, /id: fix\.6\n/);
    const end = toEnd(call, call("fix.6", "DONE").stdout);
    // The nit alone opens no phase.
    assert.equal(texts(fs).phases, built());
    assert.doesNotMatch(texts(fs).outcome, /- tests \|/);
    assert.doesNotMatch(end, /did not finish/);
  });

  it("the user stops the second try of the final test run: the reason of the first stays known beside the stop", () => {
    const { fs, call } = run();
    fs.writeText(PLAN, "## Phases\n\n### P1 - One\n\n## 1. First\n");
    call("start", "r1");
    call("stage1.1", "DONE");
    fs.writeText(`${DIR}/blocked/tests.md`, "a.test.ts fails\n");
    call("tests.2", "BLOCKED");
    call("tests.3", "STOPPED");
    toEnd(call, call("review.4", "FOUND", "0 0").stdout);
    assert.equal(texts(fs).phases, built("test | The first try of the final test run did not finish. a.test.ts fails | from P1", "stopped | tests | from P1"));
  });

  it("the user stops the second try of the fix: the tests its first try left broken stay known beside the findings", () => {
    const { fs, call } = atReview();
    call("review.3", "FOUND", "4 2");
    fs.writeText(`${DIR}/blocked/fix.md`, "b.test.ts fails\n");
    call("fix.4", "BLOCKED");
    const end = toEnd(call, call("fix.5", "STOPPED").stdout);
    const { outcome, phases } = texts(fs);
    assert.ok(outcome.includes("- tests | The first try of the fix of the findings did not finish.\n  b.test.ts fails\n"));
    assert.equal(phases, built(A_LEFT, B_LEFT, NIT_LEFT, "test | The first try of the fix of the findings did not finish. b.test.ts fails | from P1"));
    assert.match(end, /\nThe first try of the fix of the findings did not finish\.\nb\.test\.ts fails\n/);
  });

  // Changed on purpose: only a state of an earlier version holds a stage that did not finish at its close.
  it("a run an earlier version was closing with a stage that did not finish still closes, its phase unbuilt in the phases file it creates", () => {
    const { fs, git, call } = run();
    call("start", "r1");
    fs.writeText(`${ROOT}/${OUTCOME}`, "# Outcome: 2026-11-28-15-04-05_first/P1\n\n## Stages\n\n- T1 - First: todo\n");
    fs.writeText(statePath(fs), JSON.stringify({ ...state(fs), step: "finalize", open: "finalize.2", seq: 2, outcome: OUTCOME, failed: ["Stage 1 was stopped by the user."] }));
    git.dirtyPaths.push(PHASES);
    const out = call("finalize.2", "DONE").stdout;
    assert.equal(out, `SKILL: viber:commit | id: commit.3\n${OUTCOME} ${PHASES}\n`);
    assert.equal(texts(fs).phases, "### P1 - Outcome: 2026-11-28-15-04-05_first/P1\n");
    assert.ok(texts(fs).outcome.includes(`\nPhases: ${PHASES}\n`));
    assert.deepEqual(toEnd(call, out).split("\n").slice(-3, -1), ["The build did not finish. To go on from its outcome, run:", `/viber:intent ${OUTCOME}`]);
  });

  it("the end run again after an interruption adds nothing and prints the same closing lines", () => {
    const { fs, call } = run();
    fs.writeText(PLAN, "## 1. First\n");
    call("start", "r1");
    call("stage1.1", "DONE");
    call("tests.2", "STOPPED");
    call("review.3", "FOUND", "0 0");
    const saved = fs.readText(statePath(fs)) ?? "";
    const end = toEnd(call, call("finalize.4", "DONE").stdout);
    const first = texts(fs);
    fs.writeText(statePath(fs), saved);
    assert.equal(toEnd(call, call("finalize.4", "DONE").stdout), end);
    assert.deepEqual(texts(fs), first);
  });
});

describe("runSimple, a coder's changes to checks", () => {
  const C = ".claude/checks";
  const EDITED = `${C}/defs/edited.mts`;
  const NEW = `${C}/defs/new.mts`;
  const NOTES = `- checks | restored to HEAD | ${EDITED}\n- checks | restored to HEAD | ${NEW}\n`;
  const RESTORED = `Changes of a coder to checks restored to HEAD: ${EDITED}, ${NEW}.`;

  /** A started run of the plan; `write` is what a coder does before it returns: files changed, in the record and in the tree. */
  function started(plan = "## 1. First\nFiles: src/a.ts\n", before: string[] = []) {
    const { fs, git, call } = run();
    fs.writeText(PLAN, plan);
    git.dirtyPaths = [...before];
    git.heads.set(EDITED, 1);
    // As git does: a file HEAD holds is no longer dirty, one it lacks is gone.
    git.restore = (_root, paths) => {
      if (!git.restoreOk) return false;
      git.dirtyPaths = git.dirtyPaths.filter((path) => !paths.includes(path));
      for (const path of paths) if (git.sizeAtHead(ROOT, path) === null) fs.remove(`${ROOT}/${path}`);
      return true;
    };
    call("start", "r1");
    const write = (...paths: string[]): void => {
      for (const path of paths) fs.writeText(`${ROOT}/${path}`, "x");
      git.dirtyPaths.push(...paths);
      hook(fs, ...paths);
    };
    return { fs, git, call, write };
  }

  /** The paths of the commit a printout asks for, the run's own state and plan left out. */
  const asked = (out: string): string | undefined => /SKILL: viber:commit \| id: \S+\n(.*)/.exec(out)?.[1].split(" ").filter((path) => !path.includes("/work/")).join(" ");

  /** A run whose coder of `step` is awaited. */
  function at(step: string) {
    const each = started();
    if (step !== "stage1.1") each.call("stage1.1", "DONE");
    if (step === "fix.4") {
      each.call("tests.2", "DONE");
      each.call("review.3", "FOUND", "1 1");
    }
    return each;
  }

  for (const step of ["stage1.1", "tests.2", "fix.4"]) {
    it(`${step}: at HEAD, a new one removed, before the commit is asked for`, () => {
      const { fs, git, call, write } = at(step);
      write("src/a.ts", EDITED, NEW);
      assert.equal(asked(call(step, "DONE", `src/a.ts, ./${EDITED}, ${ROOT}/${NEW}`).stdout), "src/a.ts");
      assert.deepEqual(git.dirtyPaths, ["src/a.ts"]);
      assert.equal(fs.exists(`${ROOT}/${NEW}`), false);
      assert.equal(fs.readText(`${DIR}/changed.md`), "src/a.ts\n");
    });
  }

  for (const word of ["BLOCKED", "LOST", "STOPPED"]) {
    it(`a return ${word}: at HEAD too`, () => {
      const { git, call, write } = started();
      write(EDITED);
      call("stage1.1", word);
      assert.deepEqual(git.dirtyPaths, []);
    });
  }

  it("a project document is neither committed nor restored, though the plan names it", () => {
    const { git, call, write } = started("## 1. First\nFiles: src/a.ts, PROJECT.PRODUCT.md\n");
    write("src/a.ts", "PROJECT.PRODUCT.md");
    assert.equal(asked(call("stage1.1", "DONE", "src/a.ts, PROJECT.PRODUCT.md").stdout), "src/a.ts");
    assert.ok(git.dirtyPaths.includes("PROJECT.PRODUCT.md"));
  });

  it("a file no agent wrote is left", () => {
    const { fs, git, call, write } = started();
    write(EDITED);
    fs.writeText(`${ROOT}/${NEW}`, "the user's");
    git.dirtyPaths.push(NEW);
    call("stage1.1", "DONE");
    assert.deepEqual(git.dirtyPaths, [NEW]);
    assert.equal(fs.exists(`${ROOT}/${NEW}`), true);
  });

  it("a file that differed before the run is left", () => {
    const { git, call, write } = started(undefined, [`${C}/defs/user.mts`]);
    write(EDITED);
    call("stage1.1", "DONE");
    assert.deepEqual(git.dirtyPaths, [`${C}/defs/user.mts`]);
  });

  for (const [how, plan] of [
    ["in a Files: line of a later stage", `## 1. First\n\n## 2. Second\nFiles: \`./${EDITED}\`\n`],
    ["in a fact", `The check \`${EDITED}\` is out of date.\n\n## 1. First\n`],
    ["in a goal, at the end of a sentence", `## 1. Correct ${EDITED}.\n`],
    ["with a line", `The check ${EDITED}:12 is old.\n\n## 1. First\n`],
    ["with a line range, at the end of a sentence", `Correct \`${EDITED}:12-14\`, see ${EDITED}:12-14.\n\n## 1. First\n`],
    ["with a line anchor", `The check ${EDITED}#L3 is old.\n\n## 1. First\n`],
    ["in bold", `Fix **${EDITED}** now.\n\n## 1. First\n`],
    ["in bold by underscores", `Fix __${EDITED}__ now.\n\n## 1. First\n`],
    ["in brackets", `Fix [${EDITED}] now.\n\n## 1. First\n`],
  ]) {
    it(`a file the plan names ${how} is left and committed`, () => {
      const { git, call, write } = started(plan);
      write(EDITED, NEW);
      assert.equal(asked(call("stage1.1", "DONE", `${EDITED}, ${NEW}`).stdout), EDITED);
      assert.deepEqual(git.dirtyPaths, [EDITED]);
    });
  }

  it("a glob, a directory or a longer path in the plan names no file", () => {
    const { git, call, write } = started(`Not ${EDITED}.bak or lib/${EDITED}.\n\n## 1. First\nFiles: ${C}/defs/*.mts, ${C}/\n`);
    write(EDITED);
    call("stage1.1", "DONE");
    assert.deepEqual(git.dirtyPaths, []);
  });

  it("END and the outcome name each restored file once, and the run has no gap", () => {
    const { fs, call, write } = started();
    write(EDITED, NEW);
    call("stage1.1", "DONE");
    write(EDITED);
    call("tests.2", "DONE");
    const end = toEnd(call, call("review.3", "FOUND", "0 0").stdout).trimEnd().split("\n");
    assert.deepEqual(end.filter((line) => line.includes(C)), [RESTORED]);
    assert.ok(!end.some((line) => line.startsWith("/viber:intent")));
    assert.ok((fs.readText(`${ROOT}/${OUTCOME}`) ?? "").includes(`## Notes\n\n${NOTES}`));
  });

  it("one git refuses to restore is in no commit, and END and the outcome name it", () => {
    const { fs, git, call, write } = started();
    git.restoreOk = false;
    write("src/a.ts", EDITED);
    const out = call("stage1.1", "DONE", `src/a.ts, ${EDITED}`).stdout;
    assert.equal(asked(out), "src/a.ts");
    git.dirtyPaths = [EDITED];
    call("commit.2", "DONE");
    call("tests.3", "DONE");
    const end = toEnd(call, call("review.4", "FOUND").stdout);
    assert.ok(end.includes(`Changes of a coder to checks git could not restore: ${EDITED}.\n`));
    assert.ok((fs.readText(`${ROOT}/${OUTCOME}`) ?? "").includes(`- checks | git could not restore it to HEAD, the change is left in the tree | ${EDITED}\n`));
  });
});

describe("runSimple, a check reported as outdated", () => {
  const CHECK = `${ROOT}/.claude/checks/defs/no-foo.mts`;
  const LINE = "OUTDATED | no-foo | the plan orders foo\n";
  const KEPT = [{ check: "no-foo", reason: "the plan orders foo" }];
  const COMMAND = '/viber:memory check "The check no-foo is outdated, correct or remove it: the plan orders foo"';
  const SAID = `The check no-foo is outdated and was left as it is (the plan orders foo). To settle it, run: ${COMMAND}`;
  const NOTE = `- checks | outdated, left as it is | no-foo | the plan orders foo | ${COMMAND}\n`;

  /** A started one-stage run with `build.checks: false` on a branch the hint knows. */
  function started() {
    const { fs, git, call } = run();
    fs.writeText(PLAN, "## 1. First\n");
    fs.writeText(`${ROOT}/.claude/viber.yml`, `${YAML}build:\n  checks: false\n`);
    fs.writeText(CHECK, "check");
    git.branchName = "feature/12-thing";
    call("start", "r1");
    const report = (id: string, text: string): void => void fs.writeText(`${DIR}/report/${id}.md`, text);
    return { fs, call, report };
  }

  for (const [step, next] of [["stage1.1", "tests.2"], ["tests.2", "review.3"], ["fix.4", "finalize.5"]]) {
    it(`reported by ${step}: kept, the next step follows, END and the outcome name it, the check is untouched and the run has no gap`, () => {
      const { fs, call, report } = started();
      report(step, LINE);
      let out = "";
      for (const args of [["stage1.1", "DONE"], ["tests.2", "DONE"], ["review.3", "FOUND", "1 1"], ["fix.4", "DONE"]]) {
        out = call(...args).stdout;
        if (args[0] === step) {
          assert.ok(out.includes(`| id: ${next}\n`));
          assert.deepEqual(state(fs).outdated, KEPT);
        }
      }
      const end = toEnd(call, out).trimEnd().split("\n");
      assert.ok(end.includes(SAID));
      assert.equal(end.at(-1), "/viber:pr-create");
      assert.ok((fs.readText(`${ROOT}/${OUTCOME}`) ?? "").includes(NOTE));
      assert.equal(fs.readText(CHECK), "check");
    });
  }

  it("the coders after the report are told of the check and of the plan that ordered the change, those before it of no check", () => {
    const { call, report } = started();
    report("stage1.1", LINE);
    const tests = call("stage1.1", "DONE").stdout;
    call("tests.2", "DONE");
    for (const out of [tests, call("review.3", "FOUND", "1 1").stdout]) assert.ok(out.includes(`\nplan: ${PLAN}\n`) && out.includes("\noutdated: no-foo\n"));
    assert.doesNotMatch(started().call("stage1.1", "DONE").stdout, /^outdated:/m);
  });

  it("reported by two coders: kept once, the first reason", () => {
    const { fs, call, report } = started();
    report("stage1.1", LINE);
    call("stage1.1", "DONE");
    report("tests.2", "OUTDATED | no-foo | said again\n");
    call("tests.2", "DONE");
    assert.deepEqual(state(fs).outdated, KEPT);
  });

  it("reported by a first try that did not finish: named the same", () => {
    const { fs, call, report } = started();
    report("stage1.1", LINE);
    call("stage1.1", "BLOCKED");
    call("stage1.2", "DONE");
    call("tests.3", "DONE");
    assert.ok(toEnd(call, call("review.4", "FOUND", "0 0").stdout).includes(`${SAID}\n`));
    assert.ok((fs.readText(`${ROOT}/${OUTCOME}`) ?? "").includes(NOTE));
  });
});

describe("runSimple, the candidates for the log", () => {
  const A = "- important | src/a.ts:3 | broken loop\n  the quoted line";
  const B = "- important | src/b.ts:4 | lost write";
  const C = "- important | src/e.ts:1 | third";
  const OLD = "- pre_existing | src/c.ts:7 | old leak";
  const NIT = "- nit | src/d.ts:1 | a name";
  const finding = (text: string, kind: string, state: string) => ({ kind, review: "review", text, state });
  const STANDING = [finding(OLD, "pre-existing", "open"), finding(NIT, "nit", "open")];
  const REPORT = `CAUSE | ${ROOT}/src/a.ts | the index began at 1\n- TRAP | - | the runner hides skipped tests\nINSTRUCTION | CLAUDE.md | Use a | b. | It uses c.\n`;
  const REPORTED = [
    { kind: "cause", path: "src/a.ts", text: "the index began at 1" },
    { kind: "trap", path: "-", text: "the runner hides skipped tests" },
    { kind: "instruction", path: "CLAUDE.md", quote: "Use a | b.", actual: "It uses c." },
  ];
  const FIX = "UNFIXED | src/a.ts:3 | needs a new API\nDISPUTE | src/b.ts:4 | the write is awaited\n";
  const SETTLED = [finding(A, "critical", "open"), finding(B, "critical", "refuted"), finding(C, "critical", "fixed"), ...STANDING];

  /** A one-stage run, the review awaited as `review.3`, its file written. */
  function atReview(plan = "## 1. First\n") {
    const each = run();
    each.fs.writeText(PLAN, plan);
    each.call("start", "r1");
    each.call("stage1.1", "DONE");
    each.call("tests.2", "DONE");
    each.fs.writeText(REVIEW, `${[A, B, C, OLD, NIT].join("\n")}\n`);
    return { ...each, report: (id: string, text: string): void => void each.fs.writeText(`${DIR}/report/${id}.md`, text) };
  }
  /** The next call finds the state as a version without the field saved it. */
  const aged = (fs: FakeFs): void => void fs.writeText(statePath(fs), JSON.stringify({ ...state(fs), candidates: undefined }));
  const again = (fs: FakeFs, git: FakeGit) => (...args: string[]) => runSimple([`${WORK}/plan.md`, "s2", ...args], ROOT, { fs, git, runner: fakeRunner(fs), tree: { root: () => ROOT, files: () => [] }, now: NOW });

  it("every finding of the review stands once, open, then each important one as the report of the fix says", () => {
    const { fs, call, report } = atReview();
    call("review.3", "FOUND", "5 3");
    assert.deepEqual(state(fs).candidates, [finding(A, "critical", "open"), finding(B, "critical", "open"), finding(C, "critical", "open"), ...STANDING]);
    report("fix.4", FIX);
    call("fix.4", "DONE");
    assert.deepEqual(state(fs).candidates, SETTLED);
  });

  for (const [how, returns] of [["stopped", [["fix.4", "STOPPED"]]], ["not finished", [["fix.4", "BLOCKED"], ["fix.5", "BLOCKED"]]]] as const)
    it(`a fix ${how} leaves every important finding open`, () => {
      const { fs, call, report } = atReview();
      call("review.3", "FOUND", "5 3");
      for (const [id, word] of returns) {
        report(id, FIX);
        call(id, word);
      }
      assert.deepEqual(state(fs).candidates, [finding(A, "critical", "open"), finding(B, "critical", "open"), finding(C, "critical", "open"), ...STANDING]);
    });

  it("a review that gave no numbers, so that no fix is sent, leaves its findings open", () => {
    const { fs, call } = atReview();
    call("review.3", "FOUND");
    assert.deepEqual(state(fs).candidates, [finding(A, "critical", "open"), finding(B, "critical", "open"), finding(C, "critical", "open"), ...STANDING]);
  });

  for (const step of ["stage1.1", "tests.2", "fix.4"])
    for (const word of ["DONE", "BLOCKED", "STOPPED", "LOST"])
      it(`the lines in the report of ${step} are kept on ${word}`, () => {
        const { fs, call } = run();
        fs.writeText(PLAN, "## 1. First\n");
        call("start", "r1");
        for (const args of [["stage1.1", "DONE"], ["tests.2", "DONE"], ["review.3", "FOUND", "1 1"]]) if (args[0] < step || step === "fix.4") call(...args);
        fs.writeText(`${DIR}/report/${step}.md`, REPORT);
        call(step, word);
        assert.deepEqual(state(fs).candidates, REPORTED);
      });

  it("the root cause of the plan is one cause over every call of the run", () => {
    const { fs, call } = atReview("Root cause: the cache is never cleared\n\n## 1. First\n");
    call("review.3", "FOUND", "0 0");
    assert.deepEqual((state(fs).candidates ?? []).filter(({ kind }: { kind: string }) => kind === "cause"), [{ kind: "cause", path: "-", text: "the cache is never cleared" }]);
  });

  it("an interruption and a resume leave them as they were, none added twice", () => {
    const { fs, git, call, report } = atReview("Root cause: the cache is never cleared\n\n## 1. First\n");
    call("review.3", "FOUND", "5 3");
    report("fix.4", `${REPORT}JUDGED | a: 1 | old | base\n`);
    call("stop", "");
    call("fix.4", "STOPPED");
    const before = state(fs).candidates;
    assert.equal(before?.length, 1 + 5 + REPORTED.length + 1);
    const next = again(fs, git);
    assert.match(next("start", "r2").stdout, /id: fix\.5\b/);
    const resumed = () => JSON.parse(fs.readText(`${ROOT}/${WORK}/state.json`) ?? "null").candidates;
    assert.deepEqual(resumed(), before);
    fs.writeText(`${ROOT}/.temp/viber/s2/simple/report/fix.5.md`, `${REPORT}JUDGED | a: 1 | old | base\n`);
    next("fix.5", "BLOCKED");
    assert.deepEqual(resumed(), before);
  });

  it("a state of an earlier version gives the findings it holds, each in the state its notes tell, and its judged tests", () => {
    const { fs, git, call, report } = atReview();
    call("review.3", "FOUND", "5 3");
    report("fix.4", `${FIX}${REPORT}JUDGED | a: 1 | old | base\nJUDGED | b: 2 | parallel | other session\n`);
    call("fix.4", "DONE");
    const held = [...SETTLED, { kind: "test", path: "-", text: "a: 1 | old | base" }];
    aged(fs);
    call("stop", "");
    assert.deepEqual(state(fs).candidates, held);
    call("finalize.5", "STOPPED");
    aged(fs);
    again(fs, git)("start", "r2");
    assert.deepEqual(JSON.parse(fs.readText(`${ROOT}/${WORK}/state.json`) ?? "null").candidates, held);
  });

  it("a state of an earlier version saved before the fix gives its findings as open, those the fix then leaves as it says", () => {
    const { fs, call, report } = atReview();
    call("review.3", "FOUND", "5 3");
    aged(fs);
    report("fix.4", FIX);
    call("fix.4", "DONE");
    assert.deepEqual(state(fs).candidates, SETTLED);
  });
});

describe("runSimple, the work directory of the run", () => {
  const STATE = `${ROOT}/${WORK}/state.json`;
  const COPY = `${ROOT}/${WORK}/plan.md`;

  /** The commit skill made the commit: HEAD moves, the paths no longer differ from it. */
  function made(git: FakeGit, sha: string, paths: string): void {
    git.head = () => sha;
    git.dirtyPaths = git.dirtyPaths.filter((path) => !paths.split(" ").includes(path));
    git.heads.clear();
  }

  /** A one-stage run up to its finalizer, awaited as `finalize.5`, the state and the plan committed with the stage. */
  function finalizing() {
    const ran = run();
    const { fs, git, call } = ran;
    fs.writeText(PLAN, "## 1. First\n");
    call("start", "r1");
    git.dirtyPaths.push("src/a.ts", ...WORK_FILES.split(" "));
    call("stage1.1", "DONE", "src/a.ts");
    made(git, "1111111aaaa", `src/a.ts ${WORK}/plan.md`);
    for (const path of WORK_FILES.split(" ")) git.heads.set(path, 1);
    call("commit.2", "DONE");
    call("tests.3", "DONE");
    assert.match(call("review.4", "FOUND", "0 0").stdout, /id: finalize\.5\n/);
    git.dirtyPaths.push(OUTCOME);
    return ran;
  }

  /** As finalizing, the closing commit asked for as `commit.6`: the removal of the committed files differs from HEAD. */
  function closing() {
    const ran = finalizing();
    const asked = ran.call("finalize.5", "DONE").stdout;
    ran.git.dirtyPaths = ran.git.dirtyPaths.filter((path) => !path.startsWith(`${WORK}/`)).concat(WORK_FILES.split(" "));
    return { ...ran, asked };
  }

  const CLOSING = `SKILL: viber:commit | id: commit.6\n${OUTCOME} ${WORK_FILES}\n`;
  const COMMITTED = /\nStage 1 is committed: 1111111\.\nThe writers' files are committed: 2222222\.\n\| Stage \|/;

  it("start writes the plan and the state there and the next call goes on from them", () => {
    const { fs, call } = run();
    call("start", "r1");
    assert.equal(fs.readText(COPY), fs.readText(PLAN));
    assert.equal(JSON.parse(fs.readText(STATE) ?? "{}").open, "stage1.1");
    assert.equal(fs.exists(`${DIR}/state.json`), false);
    assert.match(call("stage1.1", "DONE").stdout, /id: stage2\.2\n/);
    assert.equal(JSON.parse(fs.readText(STATE) ?? "{}").open, "stage2.2");
  });

  it("any other file there is handed to no commit and not named by END, though a coder reports it", () => {
    const { git, call } = run();
    call("start", "r1");
    git.dirtyPaths.push("src/a.ts", `${WORK}/state.json`, `${WORK}/plan.md`, `${WORK}/draft.md`);
    assert.equal(call("stage1.1", "DONE", `src/a.ts, ${WORK}/draft.md`).stdout, `SKILL: viber:commit | id: commit.2\nsrc/a.ts ${WORK_FILES}\n`);
    made(git, "1111111aaaa", `src/a.ts ${WORK_FILES}`);
    call("commit.2", "DONE");
    call("stage2.3", "DONE");
    call("tests.4", "DONE");
    const out = call("review.5", "FOUND", "0 0").stdout;
    const end = toEnd(call, out);
    assert.match(end, /^END\n/);
    assert.ok(!end.includes(`${WORK}/`));
  });

  it("a run done in full: the closing commit takes the removal of the directory, gone once it is asked for", () => {
    const { fs, git, call, asked } = closing();
    assert.equal(asked, CLOSING);
    assert.equal(fs.exists(`${ROOT}/${WORK}`), false);
    made(git, "2222222bbbb", `${OUTCOME} ${WORK_FILES}`);
    const end = call("commit.6", "DONE").stdout;
    assert.match(end, COMMITTED);
    assert.ok(!end.includes("Left uncommitted: "));
    assert.equal(fs.exists(`${ROOT}/${WORK}`), false);
  });

  it("the closing commit asked for by a call that was killed: the finalizer's return taken again asks for the same one", () => {
    const { fs, git, call } = closing();
    // Killed before the directory was gone.
    fs.writeText(STATE, "{}");
    assert.equal(call("finalize.5", "DONE").stdout, CLOSING);
    assert.equal(fs.exists(`${ROOT}/${WORK}`), false);
    made(git, "2222222bbbb", `${OUTCOME} ${WORK_FILES}`);
    assert.match(call("commit.6", "DONE").stdout, COMMITTED);
  });

  it("the closing commit asked for by a call killed before the directory was gone: a foreign commit since then is not taken for it", () => {
    const { fs, git, call } = closing();
    fs.writeText(STATE, "{}");
    fs.writeText(COPY, "## 1. First\n");
    git.head = () => "3333333cccc";
    assert.equal(call("finalize.5", "DONE").stdout, CLOSING);
    assert.equal(fs.exists(`${ROOT}/${WORK}`), false);
    made(git, "2222222bbbb", `${OUTCOME} ${WORK_FILES}`);
    assert.match(call("commit.6", "DONE").stdout, COMMITTED);
  });

  it("the closing commit made before its return was read: any call that comes again ends the run with no second one", () => {
    for (const id of ["finalize.5", "commit.6"]) {
      const { fs, git, call } = closing();
      made(git, "2222222bbbb", `${OUTCOME} ${WORK_FILES}`);
      const saved = new Map(fs.files);
      const end = call(id, "DONE").stdout;
      assert.match(end, COMMITTED);
      // Killed before anything of that call was saved.
      fs.files.clear();
      for (const [path, text] of saved) fs.files.set(path, text);
      assert.equal(call(id, "DONE").stdout, end);
      assert.equal(call(id, "DONE").stdout, end);
    }
  });

  it("the closing commit not made: asked for once more, then END names what is left", () => {
    const { call } = closing();
    assert.equal(call("commit.6", "DONE").stdout, CLOSING);
    const end = call("commit.6", "DONE").stdout;
    assert.match(end, /\nThe writers' files are not committed\.\n/);
    assert.ok(end.includes(`\nLeft uncommitted: ${OUTCOME}, ${WORK}/state.json, ${WORK}/plan.md\n`));
    const second = closing();
    // Another commit moved HEAD meanwhile: not the one that takes the removal.
    second.git.head = () => "3333333cccc";
    assert.equal(second.call("commit.6", "DONE").stdout, CLOSING);
    made(second.git, "2222222bbbb", `${OUTCOME} ${WORK_FILES}`);
    assert.match(second.call("commit.6", "DONE").stdout, COMMITTED);
  });

  for (const args of [["start", "r2"], ["abandon"]])
    it(`its session over with the closing commit asked for and not made: ${args[0]} in another one makes it and prints END`, () => {
      const { fs, git } = closing();
      const s2 = () => runSimple([COPY, "s2", ...args], ROOT, { fs, git, runner: fakeRunner(fs), tree: { root: () => ROOT, files: () => [] }, now: NOW });
      const { stdout } = s2();
      assert.match(stdout, /^END\nStages done: 1 of 1\.\n[^]*\nStage 1 is committed: 1111111\.\n\| Stage \|/);
      assert.ok(!stdout.includes("Left uncommitted: "));
      assert.deepEqual(git.commits, [{ message: "chore(viber): close 2026-11-28-15-04-05_first/P1", paths: [OUTCOME, ...WORK_FILES.split(" ")] }]);
      assert.equal(fs.exists(RECORD), false);
      assert.equal(s2().stderr, `simple.sh: cannot read the plan ${COPY}\n`);
    });

  it("closed by its own session it leaves nothing to another one", () => {
    const { fs, git, call } = closing();
    made(git, "2222222bbbb", `${OUTCOME} ${WORK_FILES}`);
    call("commit.6", "DONE");
    assert.equal(runSimple([COPY, "s2", "start", "r2"], ROOT, { fs, git, runner: fakeRunner(fs), tree: { root: () => ROOT, files: () => [] }, now: NOW }).exit, 2);
  });

  it("a run saved by an earlier version under .temp/ goes on from the work directory", () => {
    const { fs, call } = run();
    call("start", "r1");
    const saved = fs.readText(statePath(fs)) ?? "";
    fs.remove(`${ROOT}/${WORK}`);
    fs.remove(`${DIR}/work.md`);
    fs.writeText(`${DIR}/state.json`, saved);
    assert.match(call("stage1.1", "DONE").stdout, /id: stage2\.2\n/);
    assert.equal(JSON.parse(fs.readText(STATE) ?? "{}").open, "stage2.2");
    assert.equal(fs.readText(COPY), fs.readText(PLAN));
    assert.equal(fs.exists(`${DIR}/state.json`), false);
  });
});

describe("runSimple, an interrupted run", () => {
  const STOP = "The user stopped the run.";
  const DISPATCHED = /DISPATCH|SKILL/;

  /** The commit skill made the commit awaited: its paths leave the dirty ones, HEAD moves to `sha`. */
  function made(git: FakeGit, paths: string[], sha: string): void {
    git.dirtyPaths = git.dirtyPaths.filter((path) => !paths.includes(path));
    git.head = () => sha;
  }

  /** A started two-stage run of a change of one phase. */
  function started() {
    const each = run();
    each.fs.writeText(PLAN, "## Phases\n\n### P1 - One\n\n## 1. First\nFiles: a.ts\n\n## 2. Second\n");
    each.call("start", "r1");
    return each;
  }

  /** A started run whose first stage changed src/a.ts and src/b.ts, of which its commit took the first alone: stage2.3 is awaited. */
  function halfTaken() {
    const each = started();
    each.git.dirtyPaths.push("src/a.ts", "src/b.ts");
    each.call("stage1.1", "DONE", "src/a.ts, src/b.ts");
    made(each.git, ["src/a.ts"], "1111111aaaa");
    assert.match(each.call("commit.2", "DONE").stdout, /id: stage2\.3\n/);
    return each;
  }

  const STEPS: string[][] = [["stage1.1", "DONE"], ["stage2.2", "DONE"], ["tests.3", "DONE"], ["review.4", "FOUND", "2 1"], ["fix.5", "DONE"], ["finalize.6", "DONE"]];
  for (const [index, [id]] of STEPS.slice(0, -1).entries()) {
    it(`a stop naming nothing at ${id}: its id to stop, then END with no step after it, the work directory kept, the phase unmarked`, () => {
      const { fs, call } = started();
      for (const args of STEPS.slice(0, index)) call(...args);
      assert.equal(call("stop", "").stdout, `STOP\n${id}\n`);
      const states = index === 0 ? ["T1 - First: not completed", "T2 - Second: todo"] : index === 1 ? ["T1 - First: done", "T2 - Second: not completed"] : ["T1 - First: done", "T2 - Second: done"];
      assert.equal(call(id, "STOPPED").stdout, interrupted([STOP], states));
      assert.ok(fs.exists(`${ROOT}/${WORK}/state.json`) && fs.exists(`${ROOT}/${WORK}/plan.md`));
      assert.doesNotMatch(fs.readText(`${ROOT}/${PHASES}`) ?? "", /\(built\)/);
      assert.equal(fs.readText(RECORD), null);
    });
  }

  it("a stop naming nothing at the finalizer: END, no closing commit, the phase unmarked", () => {
    const { fs, call } = started();
    for (const args of STEPS.slice(0, -1)) call(...args);
    assert.equal(call("stop", "").stdout, "STOP\nfinalize.6\n");
    assert.equal(call("finalize.6", "STOPPED").stdout, interrupted([STOP], ["T1 - First: done", "T2 - Second: done"]));
    assert.ok(fs.exists(`${ROOT}/${WORK}/plan.md`));
    assert.doesNotMatch(fs.readText(`${ROOT}/${PHASES}`) ?? "", /\(built\)/);
  });

  it("a stop once the closing commit is asked for stops nothing: every step is over", () => {
    const { call } = started();
    for (const args of STEPS) call(...args);
    assert.equal(call("stop", "").stdout, "SAY: Nothing stopped.\n");
    assert.match(call("commit.7", "DONE").stdout, /^END\nStages done: 2 of 2\.\n/);
  });

  it("a result that crosses the stop counts as that of a stopped agent, and a call after END prints it again", () => {
    const { git, call } = started();
    call("stop", "");
    git.dirtyPaths.push("src/a.ts");
    const end = call("stage1.1", "DONE", "src/a.ts").stdout;
    assert.equal(end, interrupted([STOP], ["T1 - First: not completed", "T2 - Second: todo"]));
    assert.equal(call("stage1.1", "DONE", "src/a.ts").stdout, end);
  });

  for (const [how, reason, end] of [
    ["stopped by its name", "Stage 1 was stopped by the user.", (call: (...args: string[]) => { stdout: string }) => {
      assert.equal(call("stop", "T1").stdout, "STOP\nstage1.1\n");
      return call("stage1.1", "STOPPED", "src/half.ts").stdout;
    }],
    ["not completed after two attempts", "Stage 1 did not finish after a second try.\nNo reason was written.", (call: (...args: string[]) => { stdout: string }) => {
      assert.match(call("stage1.1", "BLOCKED", "src/half.ts").stdout, /id: stage1\.2\n/);
      return call("stage1.2", "BLOCKED").stdout;
    }],
  ] as const) {
    it(`a stage ${how}: END at once, what its coder left handed to no commit, no outcome, the phase unmarked`, () => {
      const { fs, git, call } = started();
      git.dirtyPaths.push("a.ts", "src/half.ts", "src/recorded.ts");
      hook(fs, "src/recorded.ts");
      assert.equal(end(call), interrupted(reason.split("\n"), ["T1 - First: not completed", "T2 - Second: todo"]));
      assert.equal(fs.exists(`${ROOT}/${OUTCOME}`), false);
      assert.ok(fs.exists(`${ROOT}/${WORK}/state.json`));
      assert.equal(fs.readText(`${ROOT}/${PHASES}`), "### P1 - One\n");
    });
  }

  const lostTwice = (what: string): string => `${what} was not completed: its agent was lost twice in a row.`;

  it("a lost stage coder is sent again and its stage still gets two failed attempts", () => {
    const { call } = started();
    assert.match(call("stage1.1", "LOST").stdout, /^DISPATCH: viber:simple-coder \| id: stage1\.2\n/);
    assert.match(call("stage1.2", "BLOCKED").stdout, /^DISPATCH: viber:simple-coder \| id: stage1\.3\n/);
    assert.match(call("stage1.3", "LOST").stdout, /^DISPATCH: viber:simple-coder \| id: stage1\.4\n/);
    assert.equal(call("stage1.4", "BLOCKED").stdout, interrupted(["Stage 1 did not finish after a second try.", "No reason was written."], ["T1 - First: not completed", "T2 - Second: todo"]));
  });

  for (const [index, name, what] of [[0, "stage1", "Stage 1"], [2, "tests", 'The step "tests"'], [3, "review", 'The step "code review"'], [4, "fix", 'The step "fix"'], [5, "finalize", 'The step "finalizer"']] as const) {
    it(`${name} lost twice in a row: sent again after the first, the run interrupted at its step after the second`, () => {
      const { fs, call } = started();
      for (const args of STEPS.slice(0, index)) call(...args);
      const seq = index + 1;
      const again = call(`${name}.${seq}`, "LOST").stdout;
      assert.match(again, new RegExp(`^(DISPATCH|SKILL): .* \\| id: ${name}\\.${seq + 1}\n`));
      const states = index === 0 ? ["T1 - First: not completed", "T2 - Second: todo"] : ["T1 - First: done", "T2 - Second: done"];
      assert.equal(call(`${name}.${seq + 1}`, "LOST").stdout, interrupted([lostTwice(what)], states));
      assert.equal(state(fs).step, name.replace(/\d$/, ""));
    });
  }

  it("another return between two losses starts the count anew", () => {
    const { call } = started();
    call("stage1.1", "LOST");
    call("stage1.2", "BLOCKED");
    assert.match(call("stage1.3", "LOST").stdout, /id: stage1\.4\n/);
    assert.match(call("stage1.4", "LOST").stdout, /^END\n/);
  });

  it("the file a lost review left is not read as that of the next one", () => {
    const { fs, call } = started();
    for (const args of STEPS.slice(0, 3)) call(...args);
    fs.writeText(REVIEW, "- important | src/a.ts:3 | half\n");
    call("review.4", "LOST");
    assert.match(call("review.5", "FOUND", "0 0").stdout, /DISPATCH: viber:finalizer /);
  });

  it("a file of a completed stage its commit did not take is handed to a commit before END, the half-done one is not", () => {
    for (const stop of ["", "T2"]) {
      const { git, call } = halfTaken();
      git.dirtyPaths.push("src/half.ts");
      call("stop", stop);
      assert.equal(call("stage2.3", "STOPPED", "src/half.ts").stdout, `SKILL: viber:commit | id: commit.4\nsrc/b.ts ${WORK_FILES}\n`);
      made(git, ["src/b.ts"], "2222222bbbb");
      assert.equal(call("commit.4", "DONE").stdout, interrupted([stop === "" ? STOP : "Stage 2 was stopped by the user."], ["T1 - First: done", "T2 - Second: not completed"]));
    }
  });

  it("that commit is asked for once: END follows it though git did not make it", () => {
    const { call } = halfTaken();
    call("stop", "");
    call("stage2.3", "STOPPED");
    const end = call("commit.4", "DONE").stdout;
    assert.match(end, /^END\n/);
    assert.equal(call("commit.4", "DONE").stdout, end);
  });

  it("a stop while the commit of a stage is awaited: the stage is done, its files are handed over again when git did not take them", () => {
    const { git, call } = started();
    git.dirtyPaths.push("src/a.ts");
    call("stage1.1", "DONE", "src/a.ts");
    assert.equal(call("stop", "").stdout, "STOP\ncommit.2\n");
    assert.equal(call("commit.2", "STOPPED").stdout, `SKILL: viber:commit | id: commit.3\nsrc/a.ts ${WORK_FILES}\n`);
    made(git, ["src/a.ts"], "1111111aaaa");
    const end = call("commit.3", "DONE").stdout;
    assert.equal(end, interrupted([STOP], ["T1 - First: done", "T2 - Second: todo"]));
    assert.doesNotMatch(end, DISPATCHED);
  });

  it("a stop naming tests skips that step alone, the run goes on to its full close", () => {
    const { fs, call } = started();
    for (const args of STEPS.slice(0, 2)) call(...args);
    assert.equal(call("stop", "tests").stdout, "STOP\ntests.3\n");
    assert.match(call("tests.3", "STOPPED").stdout, /SKILL: code-review \| id: review\.4\n/);
    assert.match(toEnd(call, call("review.4", "FOUND", "0 0").stdout), /^END\nStages done: 2 of 2\.\n/);
    assert.match(fs.readText(`${ROOT}/${PHASES}`) ?? "", /### P1 - One \(built\)/);
    assert.equal(fs.exists(`${ROOT}/${WORK}`), false);
  });
});

describe("runSimple, a run resumed from its work directory", () => {
  const COPY = `${WORK}/plan.md`;
  const DIR2 = `${ROOT}/.temp/viber/s2/simple`;

  /** The calls of another session with the path of the resume command, on the files and git given. */
  const session2 = (fs: FakeFs, git: FakeGit) => (...args: string[]) => runSimple([COPY, "s2", ...args], ROOT, { fs, git, runner: fakeRunner(fs), tree: { root: () => ROOT, files: () => [] }, now: NOW });

  /** The commit skill made a commit of the paths: they no longer differ from HEAD. */
  function made(git: FakeGit, sha: string, paths: string): void {
    git.head = () => sha;
    git.dirtyPaths = git.dirtyPaths.filter((path) => !paths.split(" ").includes(path));
  }

  /** A run whose first stage changed src/a.ts, its commit asked for as commit.2; `plan` its plan. */
  function committing(plan: string) {
    const ran = run();
    ran.fs.writeText(PLAN, plan);
    ran.fs.writeText(`${ROOT}/m.html`, "<p>");
    ran.call("start", "r1");
    ran.git.dirtyPaths.push("src/a.ts");
    return ran;
  }

  const TWO = "## 1. First\n\n## 2. Second\nFiles: src/plan.ts\n";

  /** That run with its first stage committed, awaiting stage2.3. */
  function second(plan = TWO) {
    const ran = committing(plan);
    ran.call("stage1.1", "DONE", "src/a.ts");
    made(ran.git, "1111111aaaa", "src/a.ts");
    assert.match(ran.call("commit.2", "DONE").stdout, /id: stage2\.3\n/);
    return { ...ran, again: session2(ran.fs, ran.git) };
  }

  /** The checkout of the first stage's commit on another computer: the files that commit holds, nothing else. */
  function clone(plan = TWO) {
    const { fs, git, call } = committing(plan);
    git.dirtyPaths.push(...(plan.includes("Mockup:") ? [PROTO] : []));
    const paths = call("stage1.1", "DONE", "src/a.ts").stdout.trim().split("\n").at(-1) ?? "";
    const held = Object.fromEntries(paths.split(" ").flatMap((path) => (fs.exists(`${ROOT}/${path}`) ? [[`${ROOT}/${path}`, fs.readText(`${ROOT}/${path}`) ?? ""]] : [])));
    const there = { fs: fakeFs(held), git: fakeGit() };
    there.git.head = () => "1111111aaaa";
    return { ...there, paths, again: session2(there.fs, there.git) };
  }

  it("goes on in another session at the uncompleted stage, the completed one neither sent nor committed again", () => {
    const { call, git, again } = second();
    call("stop", "");
    call("stage2.3", "STOPPED");
    const out = again("start", "r2").stdout;
    assert.match(out, /^TASKS\ncompleted \| T1 - First\nin_progress \| T2 - Second\n/);
    assert.deepEqual(out.match(/(?:DISPATCH|SKILL): .*/g), ["DISPATCH: viber:simple-coder | id: stage2.4"]);
    git.dirtyPaths.push("src/b.ts");
    assert.equal(again("stage2.4", "DONE", "src/b.ts").stdout, `SKILL: viber:commit | id: commit.5\nsrc/b.ts ${WORK_FILES}\n`);
  });

  it("goes on from the files of a stage commit alone: that stage is completed, the later coders are told its files", () => {
    const { fs, again } = clone();
    const out = again("start", "r2").stdout;
    assert.deepEqual(out.match(/(?:DISPATCH|SKILL): .*/g), ["DISPATCH: viber:simple-coder | id: stage2.3"]);
    assert.ok(out.includes(`\nchanged: ${DIR2}/changed.md\n`));
    assert.deepEqual(fs.readText(`${DIR2}/changed.md`)?.split("\n").filter((line) => line !== ""), ["src/a.ts"]);
    assert.match(again("stage2.3", "DONE").stdout, /id: tests\.4\n/);
    assert.match(fs.readText(`${DIR2}/changed.md`) ?? "", /^src\/a\.ts$/m);
  });

  it("the commit of the first stage takes the mockup, so a resume from its files hands on one that exists", () => {
    const { fs, paths, again } = clone(`Mockup: m.html\n\n${TWO}`);
    assert.ok(paths.split(" ").includes(PROTO));
    assert.ok(again("start", "r2").stdout.includes(`\nmockup: ${ROOT}/${PROTO}\n`));
    assert.equal(fs.readText(`${ROOT}/${PROTO}`), "<p>");
  });

  it("on another computer a file changed there is the user's, one changed only where the run began is not", () => {
    const { git, again } = clone();
    git.dirtyPaths.push("theirs.ts");
    assert.doesNotMatch(again("start", "r2").stdout, /half-done:/);
    git.dirtyPaths.push("mine.ts");
    assert.equal(again("stage2.3", "DONE", "theirs.ts, mine.ts").stdout, `SKILL: viber:commit | id: commit.4\nmine.ts ${WORK_FILES}\n`);
  });

  it("the coder of the uncompleted stage is told the files the interrupted one left, reported, recorded or planned, on its second try too, the next step is not", () => {
    const { fs, git, call, again } = second();
    git.dirtyPaths.push("src/said.ts", "src/hooked.ts", "src/plan.ts", "notes.txt");
    hook(fs, "src/hooked.ts", "mine.ts", "src/clean.ts");
    call("stop", "T2");
    call("stage2.3", "STOPPED", "src/said.ts");
    // Changed by the user once the run was interrupted: no coder left it.
    git.dirtyPaths.push("src/a.ts");
    const half = (out: string): string[] => (/^half-done: (.*)$/m.exec(out)?.[1] ?? "").split(", ").filter((path) => path !== "").sort();
    const left = ["src/hooked.ts", "src/plan.ts", "src/said.ts"];
    const out = again("start", "r2").stdout;
    assert.deepEqual(half(out), left);
    assert.match(fs.readText(`${DIR2}/prompts/stage2.4.md`) ?? "", /^## Half-done files$/m);
    assert.deepEqual(half(again("stage2.4", "BLOCKED").stdout), left);
    again("stage2.5", "DONE");
    assert.doesNotMatch(again("commit.6", "DONE").stdout, /half-done:/);
  });

  it("with no file left there is neither a half-done line nor its instruction", () => {
    const { fs, call, again } = second();
    call("stop", "");
    call("stage2.3", "STOPPED");
    const out = again("start", "r2").stdout;
    assert.match(out, /id: stage2\.4\n/);
    assert.doesNotMatch(out, /half-done:/);
    assert.doesNotMatch(fs.readText(`${DIR2}/prompts/stage2.4.md`) ?? "?", /half-done/i);
  });

  it("a session that died with no END: the files its record holds are told, over a second death too", () => {
    const { fs, git, again } = second();
    git.dirtyPaths.push("src/hooked.ts");
    hook(fs, "src/hooked.ts");
    assert.match(again("start", "r2").stdout, /^half-done: src\/hooked\.ts$/m);
    assert.match(again("start", "r3").stdout, /^half-done: src\/hooked\.ts$/m);
  });

  it("a session that died with no END, resumed where another run left its files: nothing of that run is taken over", () => {
    const { fs, again } = second();
    fs.writeText(`${DIR2}/work.md`, "docs/specs/2026/2026-11-01-10-00-00_other/P1/work\n");
    fs.writeText(`${DIR2}/deviations.md`, "OTHER RUN: used Redis instead of Postgres\n");
    fs.writeText(`${DIR2}/report/stage2.3.md`, "OUTDATED | no-redis | R9 orders it\n");
    const told = /^outdated: .*$/m.exec(again("start", "r2").stdout);
    assert.deepEqual([told, fs.readText(`${DIR2}/deviations.md`)], [null, null]);
  });

  it("goes back to an earlier session after the later one died: the deviations of both are kept", () => {
    const { fs, git, call, again } = second();
    fs.writeText(`${DIR}/deviations.md`, "FROM S1\n");
    call("stop", "");
    call("stage2.3", "STOPPED");
    again("start", "r2");
    fs.writeText(`${DIR2}/deviations.md`, "FROM S1\nFROM S2\n");
    again("stage2.4", "BLOCKED");
    runSimple([COPY, "s1", "start", "r3"], ROOT, { fs, git, runner: fakeRunner(fs), tree: { root: () => ROOT, files: () => [] }, now: NOW });
    assert.equal(fs.readText(`${DIR}/deviations.md`), "FROM S1\nFROM S2\n");
  });

  it("leaves the record of the run its first session began after the interruption", () => {
    const { fs, call, again } = second();
    call("stop", "");
    call("stage2.3", "STOPPED");
    hook(fs, "src/other.ts");
    again("start", "r2");
    assert.equal(fs.readText(RECORD), `${ROOT}/src/other.ts\n`);
  });

  it("the resumed stage is not completed only after two more failed attempts", () => {
    const { call, again } = second();
    call("stage2.3", "BLOCKED");
    call("stage2.4", "BLOCKED");
    assert.match(again("start", "r2").stdout, /id: stage2\.5\n/);
    assert.match(again("stage2.5", "BLOCKED").stdout, /^DISPATCH: viber:simple-coder \| id: stage2\.6\n/);
    assert.match(again("stage2.6", "BLOCKED").stdout, /^END\n[^]*Stage 2 did not finish after a second try\.\n/);
  });

  it("the commit of the resumed stage takes its half-done files, unreported and changed by the user since, and no file of the user", () => {
    const { fs, git, call, again } = second();
    git.dirtyPaths.push("src/hooked.ts", "notes.txt");
    hook(fs, "src/hooked.ts");
    fs.writeText(`${ROOT}/src/hooked.ts`, "half");
    call("stop", "");
    call("stage2.3", "STOPPED");
    fs.writeText(`${ROOT}/src/hooked.ts`, "half, corrected");
    again("start", "r2");
    git.dirtyPaths.push("src/new.ts");
    assert.equal(again("stage2.4", "DONE", "src/new.ts").stdout, `SKILL: viber:commit | id: commit.5\nsrc/hooked.ts src/new.ts ${WORK_FILES}\n`);
    assert.equal(fs.readText(`${ROOT}/src/hooked.ts`), "half, corrected");
  });

  it("goes on to its END though the closing commit removed the plan the calls name", () => {
    const { fs, git, call, again } = second();
    call("stop", "");
    call("stage2.3", "STOPPED");
    again("start", "r2");
    again("stage2.4", "DONE");
    again("tests.5", "DONE");
    git.dirtyPaths.push(OUTCOME);
    const out = again("review.6", "FOUND", "0 0").stdout;
    const end = toEnd(again, out);
    assert.match(end, /^END\nStages done: 2 of 2\.\n/);
    assert.equal(fs.exists(`${ROOT}/${COPY}`), false);
  });
});

describe("runSimple, a run resumed at a final step", () => {
  const FINDING = "- important | src/a.ts:3 | off by one\n- nit | src/a.ts:9 | a name\n";
  const YAML_PATH = `${ROOT}/.claude/viber.yml`;

  /** A run of one stage over sessions s1, s2, ...: git commits what it is asked to, `made` its commits, the user's file mine.ts differs from the start. */
  function final() {
    const fs = fakeFs({ [PLAN]: "## 1. First\n", [`${ROOT}/mine.ts`]: "u" });
    const git = fakeGit(["mine.ts"]);
    const made: string[][] = [];
    git.head = () => `sha${made.length}`;
    git.changes = (_root, base) => made.slice(Number(base.slice("sha".length))).flatMap((paths) => paths.map((path) => `M\t${path}`)).join("\n");
    const open = new Map<string, string>();
    let session = 1;
    const call = (...args: string[]): string => {
      const plan = session === 1 ? PLAN : `${ROOT}/${WORK}/plan.md`;
      const { stdout, stderr } = runSimple([plan, `s${session}`, ...args], ROOT, { fs, git, runner: fakeRunner(fs), tree: { root: () => ROOT, files: () => [] }, now: NOW });
      assert.equal(stderr, "");
      for (const [, name, seq] of stdout.matchAll(/ \| id: (\S+)\.(\d+)$/gm)) open.set(name, `${name}.${seq}`);
      return stdout;
    };
    const commit = (...paths: string[]): void => {
      made.push(paths);
      git.dirtyPaths = git.dirtyPaths.filter((path) => !paths.includes(path));
    };
    /** Answers each commit asked for, made, and returns what follows the last. */
    const commits = (out: string): string => {
      for (let asked = /SKILL: viber:commit \| id: (\S+)\n(.*)\n/.exec(out); asked !== null; asked = /SKILL: viber:commit \| id: (\S+)\n(.*)\n/.exec(out)) {
        commit(...asked[2].split(" "));
        out = call(asked[1], "DONE");
      }
      return out;
    };
    const back = (name: string, word: string, ...files: string[]): string => commits(call(open.get(name) ?? "", word, ...files));
    const write = (path: string, text: string): void => {
      fs.writeText(`${ROOT}/${path}`, text);
      if (!git.dirtyPaths.includes(path)) git.dirtyPaths.push(path);
    };
    /** An agent of the run writes the file: the hook records it. */
    const record = (path: string, text: string): void => {
      write(path, text);
      const file = `${ROOT}/.temp/viber/records/r${session}`;
      fs.writeText(file, `${fs.readText(file) ?? ""}${ROOT}/${path}\n`);
    };
    const interrupt = (): string => {
      const [, ...ids] = call("stop", "").trim().split("\n");
      return ids.map((id) => commits(call(id, "STOPPED"))).at(-1) ?? "";
    };
    /** The next session takes the run on. */
    const start = (): string => {
      session += 1;
      return call("start", `r${session}`);
    };
    /** Runs up to the dispatch of `step`: the stage and, past it, the fix commit a file each. */
    const upTo = (step: "tests" | "review" | "fix" | "ext.help" | "memory" | "finalize"): string => {
      if (step === "ext.help") {
        fs.writeText(YAML_PATH, "build:\n  extensions:\n    help:\n");
        fs.writeText(`${ROOT}/.claude/agents/help.md`, "agent");
      }
      call("start", "r1");
      record("src/a.ts", "a");
      let out = back("stage1", "DONE");
      if (step === "tests") return out;
      out = back("tests", "DONE");
      if (step === "review") return out;
      fs.writeText(`${ROOT}/.temp/viber/s1/code-review/review.md`, FINDING);
      out = back("review", "FOUND", "2 1");
      if (step === "fix") return out;
      record("src/a.ts", "fixed");
      out = back("fix", "DONE");
      return step === "finalize" ? back("memory", "STOPPED") : out;
    };
    return { fs, git, made, call, commit, back, write, record, interrupt, start, upTo };
  }

  const sent = (out: string): string[] => [...out.matchAll(/^(?:DISPATCH|SKILL): .* \| id: (\S+)\.\d+$/gm)].map(([, name]) => name);
  const half = (out: string): string[] => (/^half-done: (.*)$/m.exec(out)?.[1] ?? "").split(", ").filter((path) => path !== "").sort();

  for (const step of ["tests", "review", "fix", "ext.help", "memory", "finalize"] as const)
    for (const how of ["stopped", "left by a session that died"])
      it(`${how} at ${step}: that step alone is sent, none before it`, () => {
        const { upTo, interrupt, start } = final();
        assert.deepEqual(sent(upTo(step)), [step]);
        if (how === "stopped") interrupt();
        assert.deepEqual(sent(start()), [step]);
      });

  for (const step of ["tests", "fix"] as const) {
    it(`an interrupted repair of ${step} goes on from its files, which no commit holds until its coder returns DONE`, () => {
      const { upTo, made, record, write, interrupt, start, back, git } = final();
      upTo(step);
      record("src/a.ts", "half");
      record("src/new.ts", "half");
      const before = made.length;
      interrupt();
      write("src/a.ts", "half, corrected by the user");
      const out = start();
      assert.deepEqual([sent(out), half(out)], [[step], ["src/a.ts", "src/new.ts"]]);
      assert.equal(made.length, before);
      back(step, "DONE");
      assert.deepEqual(made[before].filter((path) => path.startsWith("src/")).sort(), ["src/a.ts", "src/new.ts"]);
      assert.deepEqual(git.dirtyPaths, ["mine.ts"]);
    });

    it(`an interrupted repair of ${step} is given up only after two more failed attempts`, () => {
      const { upTo, back, interrupt, start } = final();
      upTo(step);
      back(step, "BLOCKED");
      interrupt();
      start();
      assert.deepEqual(sent(back(step, "BLOCKED")), [step]);
      assert.deepEqual(sent(back(step, "BLOCKED")), [step === "tests" ? "review" : "memory"]);
    });
  }

  it("the resumed fix is handed the findings of the review, whatever another run left in the session", () => {
    const { fs, upTo, interrupt, start } = final();
    upTo("fix");
    interrupt();
    const file = `${ROOT}/.temp/viber/s2/code-review/review.md`;
    fs.writeText(file, "- important | src/z.ts:1 | of another run\n");
    assert.ok(start().includes(`\nfindings: ${file}\n`));
    assert.equal(fs.readText(file), FINDING);
  });

  it("a file the commit before left out and the interrupted repair then changed is handed to no commit before its DONE", () => {
    const { git, made, call, record, start, back } = final();
    call("start", "r1");
    record("src/a.ts", "a");
    // git did not take src/a.ts.
    const asked = /id: (commit\.\d+)\n/.exec(call("stage1.1", "DONE"))?.[1] ?? "";
    made.push([]);
    assert.deepEqual(sent(call(asked, "DONE")), ["tests"]);
    record("src/a.ts", "half");
    call("stop", "");
    assert.match(call("tests.3", "STOPPED"), /^END\n/);
    assert.deepEqual(half(start()), ["src/a.ts"]);
    back("tests", "DONE");
    assert.ok(made.at(-1)?.includes("src/a.ts"));
    assert.deepEqual(git.dirtyPaths, ["mine.ts"]);
  });

  type Final = ReturnType<typeof final>;
  for (const [name, change] of [
    ["a commit", ({ write, commit }) => (write("src/b.ts", "b"), commit("src/b.ts"))],
    ["an uncommitted edit", ({ write }) => write("src/a.ts", "edited")],
    ["a further edit of a file that differed then", ({ write }) => write("mine.ts", "u2")],
  ] as Array<[string, (run: Final) => void]>)
    for (const step of ["review", "ext.help", "memory", "finalize"] as const)
      it(`${name} after the last test run, interrupted at ${step}: the final test run is sent once, then that step`, () => {
        const run = final();
        run.upTo(step);
        run.interrupt();
        change(run);
        assert.deepEqual(sent(run.start()), ["tests"]);
        assert.deepEqual(sent(run.back("tests", "DONE")), [step]);
        run.interrupt();
        assert.deepEqual(sent(run.start()), [step]);
      });

  for (const [name, change] of [
    ["the commit of a file as it stood", ({ commit }) => commit("mine.ts")],
    ["a memory file", ({ write }) => write("src/CLAUDE.md", "m")],
    ["a project rule", ({ write }) => write(".claude/rules/viber/src.md", "r")],
    ["a check", ({ write }) => write(".claude/checks/defs/no-foo.mts", "c")],
    ["the findings log", ({ write }) => write(LOG, "l")],
    ["a file of the run", ({ write }) => (write(OUTCOME, "o"), write(PHASES, "p"))],
  ] as Array<[string, (run: Final) => void]>)
    it(`${name} changed after the last test run: no test run is sent`, () => {
      const run = final();
      run.upTo("finalize");
      run.interrupt();
      change(run);
      assert.deepEqual(sent(run.start()), ["finalize"]);
    });

  it("a fix that did not finish left untested code: the final test run is sent once more", () => {
    const { upTo, record, back, interrupt, start } = final();
    upTo("fix");
    record("src/a.ts", "broken");
    back("fix", "BLOCKED");
    assert.deepEqual(sent(back("fix", "BLOCKED")), ["memory"]);
    interrupt();
    assert.deepEqual(sent(start()), ["tests"]);
  });

  it("a final test run the user stopped is not sent again", () => {
    const { upTo, back, interrupt, start, write } = final();
    upTo("tests");
    back("tests", "STOPPED");
    interrupt();
    write("src/a.ts", "edited");
    assert.deepEqual(sent(start()), ["review"]);
  });

  it("the repeated final test run, interrupted too, commits its repair and none of the files of the extension", () => {
    const { upTo, record, write, back, interrupt, start, made } = final();
    upTo("ext.help");
    record("src/CLAUDE.md", "m");
    interrupt();
    write("src/b.ts", "edited");
    assert.deepEqual(half(start()), []);
    record("src/a.ts", "repaired");
    interrupt();
    const again = start();
    assert.deepEqual([sent(again), half(again)], [["tests"], ["src/a.ts"]]);
    const out = back("tests", "DONE");
    assert.deepEqual(sent(out), ["ext.help"]);
    assert.deepEqual(made.at(-1)?.filter((path) => path.startsWith("src/")), ["src/a.ts"]);
    back("ext.help", "WRITTEN", "src/CLAUDE.md");
    back("memory", "STOPPED");
    back("finalize", "DONE");
    assert.ok(made.at(-1)?.includes("src/CLAUDE.md"));
  });

  it("a session that died while the repeated final test run was committed: the run goes on at the interrupted step and its files stay its own", () => {
    const { upTo, record, write, back, call, commit, interrupt, start, made } = final();
    upTo("ext.help");
    record("src/CLAUDE.md", "m");
    interrupt();
    write("src/b.ts", "edited");
    const id = /id: (tests\.\d+)\n/.exec(start())?.[1] ?? "";
    record("src/a.ts", "repaired");
    const asked = call(id, "DONE").trim().split("\n").at(-1) ?? "";
    commit(...asked.split(" "));
    assert.deepEqual(sent(start()), ["ext.help"]);
    back("ext.help", "WRITTEN", "src/CLAUDE.md");
    back("memory", "STOPPED");
    back("finalize", "DONE");
    assert.ok(made.at(-1)?.includes("src/CLAUDE.md"));
  });

  it("the repeated final test run does not commit the findings log, though its coder names it; the closing commit does", () => {
    const { fs, upTo, write, back, interrupt, start, made } = final();
    upTo("memory");
    fs.writeText(`${DIR}/log-entries.md`, "LOG | 1 | off-by-one-loop | critical | src/a.ts | fixed | The loop began one too far.\nSKIP | 2 | a name\n");
    assert.deepEqual(sent(back("memory", "WRITTEN")), ["finalize"]);
    write(LOG, fs.readText(`${ROOT}/${LOG}`) ?? "");
    interrupt();
    write("src/b.ts", "edited");
    assert.deepEqual(sent(start()), ["tests"]);
    assert.deepEqual(sent(back("tests", "DONE", `src/b.ts, ${LOG}`)), ["finalize"]);
    assert.ok(made.every((paths) => !paths.includes(LOG)));
    back("finalize", "DONE");
    assert.ok(made.at(-1)?.includes(LOG));
  });

  it("a candidate the repeated final test run reports reaches the writer, though its first return was judged before", () => {
    const { fs, upTo, write, back, interrupt, start } = final();
    upTo("memory");
    fs.writeText(`${DIR}/log-entries.md`, "SKIP | 2 | a name\n");
    assert.deepEqual(sent(back("memory", "WRITTEN")), ["memory"]);
    interrupt();
    write("src/b.ts", "edited");
    const id = /id: (tests\.\d+)\n/.exec(start())?.[1];
    fs.writeText(`${ROOT}/.temp/viber/s2/simple/report/${id}.md`, "TRAP | src/b.ts | the cache outlives the test\n");
    assert.deepEqual(sent(back("tests", "DONE")), ["memory"]);
    assert.match(fs.readText(`${ROOT}/.temp/viber/s2/simple/log-candidates.md`) ?? "", /the cache outlives the test/);
  });

  it("what the repeated final test run reports after the writer: END counts it as missing from the log, the outcome holds its instruction as not verified", () => {
    const { fs, upTo, write, back, interrupt, start } = final();
    upTo("memory");
    fs.writeText(`${DIR}/log-entries.md`, "LOG | 1 | off-by-one-loop | critical | src/a.ts | fixed | The loop began one too far.\nSKIP | 2 | a name\n");
    assert.deepEqual(sent(back("memory", "WRITTEN")), ["finalize"]);
    interrupt();
    write("src/b.ts", "edited");
    const id = /id: (tests\.\d+)\n/.exec(start())?.[1];
    fs.writeText(`${ROOT}/.temp/viber/s2/simple/report/${id}.md`, "TRAP | src/b.ts | the cache outlives the test\nINSTRUCTION | CLAUDE.md | Use tabs | spaces are used\n");
    assert.deepEqual(sent(back("tests", "DONE")), ["finalize"]);
    assert.match(fs.readText(`${ROOT}/${OUTCOME}`) ?? "", /^- instruction \| not verified, reported by a coder \| CLAUDE\.md \| Use tabs \| actual state: spaces are used$/m);
    assert.match(back("finalize", "DONE"), /^Findings that did not get into the findings log: 2\.$/m);
  });

  it("a repeated final test run that did not finish stands in the outcome written before the interruption", () => {
    const { fs, upTo, write, back, interrupt, start } = final();
    upTo("finalize");
    interrupt();
    write("src/a.ts", "edited");
    start();
    fs.writeText(`${ROOT}/.temp/viber/s2/simple/blocked/tests.md`, "b.test.ts fails\n");
    back("tests", "BLOCKED");
    assert.deepEqual(sent(back("tests", "BLOCKED")), ["finalize"]);
    const outcome = fs.readText(`${ROOT}/${OUTCOME}`) ?? "";
    assert.match(outcome, /\n- tests \| The final test run did not finish after a second try\.\n\s+b\.test\.ts fails\n/);
    assert.match(outcome, /\n- code review \| fixed, not reviewed again:\n/);
  });

  it("the start lists the steps completed before the interruption as completed, a repeated final test run in progress", () => {
    const list = (step: "review" | "finalize", edited: boolean): string[] => {
      const { upTo, interrupt, write, start } = final();
      upTo(step);
      interrupt();
      if (edited) write("src/a.ts", "edited");
      return start().split("\n\n")[0].split("\n").slice(1).map((line) => line.split(" | ")[0]);
    };
    const [done, now, todo] = ["completed", "in_progress", "pending"];
    // The stage, the final test run, the review, the fix, the findings log once there is a finding, the finalizer.
    assert.deepEqual(list("review", false), [done, done, now, todo, todo]);
    assert.deepEqual(list("finalize", false), [done, done, done, done, done, now]);
    assert.deepEqual(list("finalize", true), [done, now, done, done, done, todo]);
  });
});

describe("runSimple, a run recovered from its commits", () => {
  const COPY = `${WORK}/plan.md`;
  const THREE = "## 1. First\n\n## 2. Second\nFiles: src/plan.ts\n\n## 3. Third\n";

  /** A run of three stages over sessions s1, s2, ... on a branch that keeps what each commit holds; the user's mine.ts differs from the start. */
  function lost() {
    const fs = fakeFs({ [PLAN]: THREE, [`${ROOT}/mine.ts`]: "u" });
    const git = fakeGit(["mine.ts"]);
    keepTrail(git, fs);
    git.head = () => git.trail[0]?.sha ?? "base000";
    let clock = NOW().getTime() - 1000;
    let session = 1;
    const result = (...args: string[]) =>
      runSimple([session === 1 ? PLAN : `${ROOT}/${COPY}`, `s${session}`, ...args], ROOT, { fs, git, runner: fakeRunner(fs), tree: { root: () => ROOT, files: () => [] }, now: () => new Date((clock += 1000)) });
    const call = (...args: string[]): string => {
      const { stdout, stderr } = result(...args);
      assert.equal(stderr, "");
      return stdout;
    };
    call("start", "r1");
    const work = fs.readText(`${DIR}/work.md`)?.trim() ?? "";
    const stateOf = () => JSON.parse(fs.readText(`${ROOT}/${work}/state.json`) ?? "null");
    /** An agent of the session writes the files: the hook records them. */
    const write = (...paths: string[]): void => {
      const record = `${ROOT}/.temp/viber/records/r${session}`;
      for (const path of paths) {
        fs.writeText(`${ROOT}/${path}`, `${path} ${clock}`);
        if (!git.dirtyPaths.includes(path)) git.dirtyPaths.push(path);
        fs.writeText(record, `${fs.readText(record) ?? ""}${ROOT}/${path}\n`);
      }
    };
    /** Makes the commit a printout asks for, without the paths `but`, under a subject of its own, and returns what its return prints. */
    const commit = (out: string, ...but: string[]): string => {
      const [, id, paths] = /SKILL: viber:commit \| id: (\S+)\n(.*)\n/.exec(out) ?? [];
      git.commit(ROOT, "feat: some words", paths.split(" ").filter((path) => !but.includes(path)));
      return call(id, "DONE");
    };
    /** The coder in flight wrote the files and returned `DONE`, its commit made. */
    const done = (...files: string[]): string => {
      write(...files);
      const out = call(stateOf().open, "DONE", files.join(", "));
      return files.length === 0 ? out : commit(out);
    };
    const lose = (): void => void fs.files.delete(`${ROOT}/${work}/state.json`);
    /** The next session takes the run on. */
    const next = (): ReturnType<typeof result> => {
      session += 1;
      return result("start", `r${session}`);
    };
    const start = (): string => {
      const { stdout, stderr } = next();
      assert.equal(stderr, "");
      return stdout;
    };
    return { fs, git, call, stateOf, write, commit, done, lose, next, start, work, file: `${ROOT}/${work}/state.json` };
  }
  type Lost = ReturnType<typeof lost>;

  const ids = (out: string): string[] => [...out.matchAll(/^(?:DISPATCH|SKILL): \S+ \| id: (\S+)/gm)].map(([, id]) => id);
  const sent = (out: string): string[] => ids(out).map((id) => id.replace(/\.\d+$/, ""));
  const half = (out: string): string[] => (/^half-done: (.*)$/m.exec(out)?.[1] ?? "").split(", ").filter((path) => path !== "").sort();

  for (const [name, damage] of [
    ["missing", ({ lose }) => lose()],
    ["cut off", ({ fs, file }) => void fs.writeText(file, (fs.readText(file) ?? "").slice(0, 200))],
    ["the text of a merge conflict", ({ fs, file }) => void fs.writeText(file, `<<<<<<< HEAD\n${fs.readText(file)}=======\n{}\n>>>>>>> other\n`)],
    ["empty", ({ fs, file }) => void fs.writeText(file, "")],
    ["JSON that is no state", ({ fs, file }) => void fs.writeText(file, '{ "step": "stage" }')],
    ["committed broken", ({ fs, git, file, work }) => (fs.writeText(file, "{"), void pushCommit(git, "wip", { [`${work}/state.json`]: "{" }))],
    ["removed by a commit", ({ git, lose, work }) => (lose(), void pushCommit(git, "wip", { [`${work}/state.json`]: null }))],
  ] as Array<[string, (run: Lost) => void]>)
    it(`with the state file ${name}, start keeps the committed stage, sends the next anew and says which it recovered`, () => {
      const run = lost();
      run.done("src/a.ts");
      damage(run);
      const out = run.start();
      assert.match(out, /^SAY: The state file of the run could not be used\. Recovered from its commits: T1 - First\. The other stages are built anew\.\n\nTASKS\ncompleted \| T1 - First\nin_progress \| T2 - Second\npending \| T3 - Third\n/);
      assert.deepEqual(sent(out), ["stage2"]);
      assert.equal(run.stateOf().base, "base000");
      assert.deepEqual(sent(run.done("src/b.ts")), ["stage3"]);
    });

  it("with every stage committed the run goes on at its final steps", () => {
    const { done, lose, start } = lost();
    for (const path of ["src/a.ts", "src/b.ts", "src/c.ts"]) done(path);
    lose();
    const out = start();
    assert.match(out, /^SAY: [^\n]* Recovered from its commits: T1 - First, T2 - Second, T3 - Third\. The run goes on at its final steps\.\n/);
    assert.deepEqual(sent(out), ["tests"]);
  });

  it("a stage that changed nothing has no commit and is recovered from the state a later commit carries", () => {
    const { done, lose, start } = lost();
    done();
    done("src/b.ts");
    lose();
    assert.deepEqual(sent(start()), ["stage3"]);
  });

  for (const [name, commit] of [
    ["an interruption, which takes a file the stage before left", ({ call, write, commit: make, stateOf }) => {
      write("src/a.ts", "src/b.ts");
      make(call(stateOf().open, "DONE"), "src/b.ts");
      const id = stateOf().open;
      call("stop", "");
      assert.match(make(call(id, "STOPPED")), /^END\n/);
    }],
    ["the user, made while a later stage was built", ({ done, git, work }) => {
      done("src/a.ts");
      git.commit(ROOT, "Stage 2 is done", [`${work}/state.json`]);
    }],
    ["another run, further on", ({ done, git, stateOf }) => {
      done("src/a.ts");
      pushCommit(git, "Stage 2 is done", { "docs/specs/2026/other/P1/work/state.json": JSON.stringify({ ...stateOf(), stage: 2 }), "src/z.ts": "z" });
    }],
    ["a revert of the second stage", ({ done, git, work }) => {
      done("src/a.ts");
      const first = git.trail[0].files.get(`${work}/state.json`) ?? "";
      done("src/b.ts");
      pushCommit(git, "Revert", { [`${work}/state.json`]: first, "src/b.ts": null });
    }],
  ] as Array<[string, (run: Lost) => void]>)
    it(`a commit of ${name}: the second stage is not taken as completed`, () => {
      const run = lost();
      commit(run);
      run.lose();
      const out = run.start();
      assert.match(out, /Recovered from its commits: T1 - First\. /);
      assert.deepEqual(sent(out), ["stage2"]);
    });

  const NONE = /^SAY: The state file of the run could not be used, and its commits hold no completed stage\. Every stage is built anew\.\n/;

  it("with no commit of the run it begins at the first stage, the user's file handed to no commit", () => {
    const { write, call, lose, start, stateOf, git } = lost();
    lose();
    const out = start();
    assert.match(out, NONE);
    assert.deepEqual(sent(out), ["stage1"]);
    write("mine.ts", "src/a.ts");
    assert.match(call(stateOf().open, "DONE", "mine.ts, src/a.ts"), /\nsrc\/a\.ts docs\S+ docs\S+\n$/);
    assert.deepEqual([stateOf().base, git.trail], ["base000", []]);
  });

  it("the commits of an earlier run closed in the same directory recover nothing", () => {
    const { fs, git, done, lose, start, work, stateOf } = lost();
    done("src/a.ts");
    pushCommit(git, "docs: outcome", { [`${work}/state.json`]: null, [`${work}/plan.md`]: null });
    lose();
    assert.ok(fs.exists(`${ROOT}/${work}/plan.md`));
    const out = start();
    assert.match(out, NONE);
    assert.deepEqual([sent(out), stateOf().base], [["stage1"], git.trail[0].sha]);
  });

  it("no dispatch after a recovery carries an id issued before it, a second recovery with no commit between them included", () => {
    const { call, done, lose, start, stateOf } = lost();
    const issued = ["stage1.1", ...ids(done("src/a.ts"))];
    for (let time = 0; time < 2; time++) {
      issued.push(...ids(call(stateOf().open, "BLOCKED")), ...ids(call(stateOf().open, "LOST")));
      lose();
      issued.push(...ids(start()));
    }
    issued.push(...ids(done("src/b.ts")), ...ids(done("src/c.ts")));
    lose();
    issued.push(...ids(start()));
    assert.ok(issued.includes("stage2.5"));
    assert.equal(issued.filter((id) => id.startsWith("tests.")).length, 2);
    assert.deepEqual(issued, [...new Set(issued)]);
  });

  it("the coder after a recovery is told the files the one at work left, a file of the stage before among them, and its commit takes them", () => {
    const { call, write, done, lose, start, stateOf, git } = lost();
    done("src/a.ts");
    write("src/a.ts", "src/half.ts", "mine.ts");
    git.dirtyPaths.push("src/plan.ts", "notes.txt");
    lose();
    const left = ["src/a.ts", "src/half.ts", "src/plan.ts"];
    assert.deepEqual(half(start()), left);
    const paths = call(stateOf().open, "DONE").trim().split("\n").at(-1)?.split(" ") ?? [];
    assert.deepEqual(paths.filter((path) => path.startsWith("src/") || !path.includes("/")).sort(), left);
  });

  it("the first stage, at work when the state was lost before any commit, goes on from its files in the same session", () => {
    const { fs, git, call, write, lose, work } = lost();
    write("src/hooked.ts");
    git.dirtyPaths.push("src/said.ts");
    call("stage1.1", "BLOCKED", "src/said.ts");
    lose();
    const { stdout } = runSimple([`${ROOT}/${work}/plan.md`, "s1", "start", "r1"], ROOT, { fs, git, runner: fakeRunner(fs), tree: { root: () => ROOT, files: () => [] }, now: NOW });
    assert.deepEqual([sent(stdout), half(stdout)], [["stage1"], ["src/hooked.ts", "src/said.ts"]]);
    assert.equal(fs.readText(`${DIR}/before.md`), "mine.ts\n");
  });

  it("what a coder at work when the state was lost changed in a check goes back to HEAD", () => {
    const { git, write, done, lose, start } = lost();
    done("src/a.ts");
    write(".claude/checks/defs/no-foo.mts");
    lose();
    start();
    assert.deepEqual(git.restores.flat(), [".claude/checks/defs/no-foo.mts"]);
  });

  it("a stage a rebase gave a new commit is recovered with that one", () => {
    const { git, done, lose, start, stateOf } = lost();
    done("src/a.ts");
    done("src/b.ts");
    const old = git.trail[1].sha;
    git.gone.push(old);
    git.trail[1].sha = `eeeeeee${"0".repeat(33)}`;
    lose();
    assert.deepEqual(sent(start()), ["stage3"]);
    assert.ok(!JSON.stringify(stateOf().shas).includes(old));
  });

  describe("abandoned", () => {
    const START = "The run is abandoned. Its code stays and its phase counts as not built.\n";
    const LAST = `Outcome: ${OUTCOME}\nThe build did not finish. To go on from its outcome, run:\n/viber:intent ${OUTCOME}\n`;
    const PHASE = "### P1 - Outcome: 2026-11-28-15-04-05_first/P1\n";

    /** `from`: a call of a session by the path the END of an interrupted run names. */
    function abandoning({ fs, git }: Lost) {
      const { dirty } = git;
      // The run's own files outside its work directory differ from HEAD as soon as they are written.
      git.dirty = (root, paths) => {
        const own = [OUTCOME, PHASES].filter((path) => paths.includes(".") && fs.exists(`${ROOT}/${path}`) && git.trail[0]?.files.get(path) !== fs.readText(`${ROOT}/${path}`));
        return [...new Set([...dirty(root, paths), ...own])];
      };
      const from = (session: string, ...args: string[]) => runSimple([`${ROOT}/${COPY}`, session, ...args], ROOT, { fs, git, runner: fakeRunner(fs), tree: { root: () => ROOT, files: () => [] }, now: NOW });
      const abandon = (session = "s2"): string => {
        const { stdout, stderr } = from(session, "abandon");
        assert.equal(stderr, "");
        return stdout;
      };
      return { from, abandon };
    }

    /** The first stage committed, the second at work with a half-done file. */
    function open() {
      const all = lost();
      all.done("src/a.ts");
      all.write("src/b.ts");
      return { ...all, ...abandoning(all), made: all.git.commits.length };
    }

    /** Every stage done and the run at its review. */
    function reviewed() {
      const all = lost();
      for (const path of ["src/a.ts", "src/b.ts", "src/c.ts"]) all.done(path);
      all.call(all.stateOf().open, "STOPPED");
      return { ...all, ...abandoning(all) };
    }

    for (const lose of [false, true])
      it(`tells the completed and the other stages in the outcome and commits it with the removed work directory, no agent sent, ${lose ? "its state file unusable" : "its state file whole"}`, () => {
        const all = open();
        if (lose) all.fs.writeText(all.file, "{");
        const states = ["T1 - First: done", "T2 - Second: not completed", "T3 - Third: todo"];
        const told = lose ? "The state file of the run could not be used: the completed stages were read from its commits.\n" : "";
        assert.equal(all.abandon(), `END\n${START}${told}${states.join("\n")}\nLeft uncommitted: src/b.ts\n${LAST}`);
        const outcome = all.fs.readText(`${ROOT}/${OUTCOME}`) ?? "";
        assert.ok(outcome.includes(`## Stages\n\n${states.map((line) => `- ${line}\n`).join("")}`));
        assert.ok(outcome.includes("- run | abandoned by the user, its phase is not built\n"));
        assert.equal(all.fs.exists(`${ROOT}/${WORK}`), false);
        assert.deepEqual(all.git.commits.slice(all.made).map(({ message }) => message), ["chore(viber): abandon 2026-11-28-15-04-05_first/P1"]);
        const head = all.git.trail[0].files;
        assert.equal(head.get(OUTCOME), outcome);
        assert.deepEqual([...head.keys()].filter((path) => path.startsWith(`${WORK}/`)), []);
      });

    it("leaves the code and the half-done files as they were, none of them in its commit", () => {
      const all = open();
      all.write(".claude/checks/defs/no-foo.mts");
      const others = () => [...all.fs.files].filter(([path]) => !path.startsWith(`${ROOT}/docs/`) && !path.startsWith(`${ROOT}/.temp/`));
      const before = others();
      all.abandon("s1");
      assert.deepEqual(others(), before);
      assert.deepEqual(all.git.dirtyPaths, ["mine.ts", "src/b.ts", ".claude/checks/defs/no-foo.mts"]);
      assert.deepEqual(all.git.restores, []);
      assert.deepEqual([...all.git.trail[0].files.keys()].filter((path) => !path.startsWith("docs/")), ["src/a.ts"]);
    });

    it("creates the phases file of a change with none, its phase unbuilt, names it in the outcome and commits it", () => {
      const all = open();
      all.abandon();
      assert.equal(all.fs.readText(`${ROOT}/${PHASES}`), PHASE);
      assert.ok((all.fs.readText(`${ROOT}/${OUTCOME}`) ?? "").includes(`\nPhases: ${PHASES}\n`));
      assert.equal(all.git.trail[0].files.get(PHASES), PHASE);
    });

    it("has a phase its cut-off close marked built unbuilt again and keeps what the run left unresolved", () => {
      const all = reviewed();
      const { fs } = all;
      let out = all.call(all.stateOf().open, "FOUND", "0 0");
      while (!out.includes("id: finalize.")) out = all.call(all.stateOf().waiting[0], "NONE");
      const { writeText } = fs;
      fs.writeText = (path, text) => {
        if (path === `${DIR}/state.json`) throw new Error("killed");
        return writeText(path, text);
      };
      assert.throws(() => all.call(all.stateOf().open, "DONE"), /killed/);
      fs.writeText = writeText;
      assert.match(fs.readText(`${ROOT}/${PHASES}`) ?? "", /\(built\)/);
      assert.equal(all.from("s2", "abandon").exit, 0);
      assert.equal(fs.readText(`${ROOT}/${PHASES}`), `${PHASE}${left(2, "stopped | tests | from P1")}`);
    });

    it("past the stages the outcome names the step it ends at, and the findings no fix took", () => {
      const all = reviewed();
      all.fs.writeText(REVIEW, "- important | src/a.ts:1 | wrong sum\n");
      assert.match(all.call(all.stateOf().open, "FOUND", "1 1"), /id: fix\./);
      all.abandon();
      const outcome = all.fs.readText(`${ROOT}/${OUTCOME}`) ?? "";
      assert.match(outcome, /^- run \| not completed from the step "fix" on$/m);
      assert.match(outcome, /^- code review \| not fixed, the run was abandoned:\n {2}- important \| src\/a\.ts:1 \| wrong sum$/m);
      assert.match(all.fs.readText(`${ROOT}/${PHASES}`) ?? "", /^- important \| .*wrong sum \| from P1$/m);
    });

    for (const made of [true, false])
      it(`a stage whose commit was awaited is told as ${made ? "done once git made it" : "not completed while git has not made it"}`, () => {
        const all = open();
        const [, paths] = /SKILL: viber:commit \| id: \S+\n(.*)\n/.exec(all.call(all.stateOf().open, "DONE", "src/b.ts")) ?? [];
        if (made) all.git.commit(ROOT, "feat: some words", paths.split(" "));
        assert.match(all.abandon(), made ? /^T2 - Second: done$/m : /^T2 - Second: not completed$/m);
      });

    for (const held of [false, true])
      it(`leaves no findings log, one written before the interruption and ${held ? "committed by the user" : "in no commit"} neither`, () => {
        const all = reviewed();
        all.fs.writeText(REVIEW, "- nit | src/a.ts:1 | a name\n- nit | src/b.ts:1 | another name\n");
        assert.match(all.call(all.stateOf().open, "FOUND", "2 0"), /id: memory\./);
        all.fs.writeText(`${DIR}/log-entries.md`, "LOG | 1 | unclear-variable-name | nit | src/a.ts | open | The name hides what the value is.\n");
        assert.match(all.call(all.stateOf().open, "WRITTEN"), /id: memory\./);
        assert.ok(all.fs.exists(`${ROOT}/${LOG}`));
        if (held) {
          all.git.commit(ROOT, "the user's", [LOG]);
          const { dirty } = all.git;
          all.git.dirty = (root, paths) => [...dirty(root, paths), ...(all.fs.exists(`${ROOT}/${LOG}`) ? [] : [LOG])];
        }
        all.abandon();
        assert.ok(!all.fs.exists(`${ROOT}/${LOG}`));
        assert.equal(all.git.trail[0].files.has(LOG), false);
      });

    it("the outcome keeps the correction of an instruction the writer confirmed before", () => {
      const all = reviewed();
      all.fs.writeText(all.file, JSON.stringify({ ...all.stateOf(), candidates: [{ kind: "instruction", path: "CLAUDE.md", quote: "Run npm test", actual: "the script is gone" }] }));
      assert.match(all.call(all.stateOf().open, "FOUND", "0 0"), /id: memory\./);
      all.fs.writeText(`${DIR}/log-entries.md`, "LOG | 1 | dead-test-script | instruction | CLAUDE.md | open | The named script is gone.\nCORRECTION | 1 | Run node --test\n");
      assert.match(all.call(all.stateOf().open, "WRITTEN"), /id: finalize\./);
      all.abandon();
      assert.match(all.fs.readText(`${ROOT}/${OUTCOME}`) ?? "", /^- instruction \| CLAUDE\.md \| Run npm test \| correction: Run node --test$/m);
    });

    it("refuses a start and another abandoning by the same path, nothing changed", () => {
      const all = open();
      all.abandon("s1");
      const before = [new Map(all.fs.files), all.git.commits.length];
      for (const session of ["s1", "s2"])
        for (const args of [["start", "r2"], ["abandon"]]) assert.deepEqual(all.from(session, ...args), { stdout: "", stderr: `simple.sh: cannot read the plan ${ROOT}/${COPY}\n`, exit: 2 });
      assert.deepEqual([new Map(all.fs.files), all.git.commits.length], before);
    });

    for (const args of [["abandon"], ["start", "r2"]])
      it(`killed in its commit is finished by the next ${args[0]}`, () => {
        const all = open();
        const { commit } = all.git;
        all.git.commit = () => {
          throw new Error("killed");
        };
        assert.throws(() => all.abandon(), /killed/);
        all.git.commit = commit;
        assert.ok(all.from("s2", ...args).stdout.startsWith(`END\n${START}`));
        assert.equal(all.git.trail[0].subject, "chore(viber): abandon 2026-11-28-15-04-05_first/P1");
        assert.equal(all.from("s2", ...args).exit, 2);
      });

    it("goes through for a run whose commits are not on the branch and names them", () => {
      const all = open();
      all.git.gone.push(all.git.trail[0].sha);
      assert.match(all.abandon(), /^Not on this branch: the commit 0000001 of T1 - First\.$/m);
    });

    it("leaves the record of the run its session began after the interruption", () => {
      const all = open();
      const id = all.stateOf().open;
      runSimple([PLAN, "s1", "stop", ""], ROOT, { fs: all.fs, git: all.git, runner: fakeRunner(all.fs), tree: { root: () => ROOT, files: () => [] }, now: NOW });
      runSimple([PLAN, "s1", id, "STOPPED"], ROOT, { fs: all.fs, git: all.git, runner: fakeRunner(all.fs), tree: { root: () => ROOT, files: () => [] }, now: NOW });
      hook(all.fs, "src/other.ts");
      all.git.dirtyPaths.push("src/other.ts");
      assert.match(all.abandon(), /^Left uncommitted: src\/b\.ts$/m);
      assert.equal(all.fs.readText(RECORD), `${ROOT}/src/other.ts\n`);
    });

    it("refuses a plan that is no run's", () => {
      const { fs } = run();
      const { exit, stderr } = runSimple([PLAN, "s1", "abandon"], ROOT, { fs, git: fakeGit(), runner: fakeRunner(fs), tree: { root: () => ROOT, files: () => [] }, now: NOW });
      assert.deepEqual([exit, stderr], [2, `simple.sh: ${PLAN} is no work/plan.md of a run\n`]);
    });
  });

  describe("whose commits are not on the branch", () => {
    const refusal = (what: string) => ({ stdout: "", stderr: `simple.sh: not on this branch: ${what}. Check out the branch of the run or fetch its commits (git fetch --unshallow in a shallow clone), then start it again\n`, exit: 2 });
    /** Two stages committed, then the commits `gone` picks taken off the branch: what the start answers, nothing written. */
    function reset(gone: (shas: string[]) => string[], damaged: boolean) {
      const { fs, git, done, lose, next } = lost();
      done("src/a.ts");
      done("src/b.ts");
      git.gone.push(...gone(git.trail.map(({ sha }) => sha).reverse()));
      git.trail = git.trail.filter(({ sha }) => !git.gone.includes(sha));
      if (damaged) lose();
      const before = new Map(fs.files);
      const answer = next();
      assert.deepEqual(fs.files, before);
      return answer;
    }

    for (const damaged of [false, true]) {
      const how = damaged ? "with the state file lost too" : "with its state file";
      it(`start refuses and names the commit of a completed stage, ${how}`, () => {
        assert.deepEqual(reset(([first]) => [first], damaged), refusal("the commit 0000001 of T1 - First"));
      });

      it(`start refuses and names the commit the run began at, ${how}`, () => {
        assert.deepEqual(reset(() => ["base000"], damaged), refusal("the commit base000 the run began at"));
      });
    }

    it("start names each that is missing", () => {
      assert.deepEqual(reset((shas) => ["base000", ...shas], false), refusal("the commit base000 the run began at, the commit 0000001 of T1 - First, the commit 0000002 of T2 - Second"));
    });
  });
});

describe("mockupOf", () => {
  it("takes off a bullet and one pair of backticks, quotes or angle brackets", () => {
    for (const line of ["Mockup: a/m.html", "- Mockup: a/m.html", "* Mockup: a/m.html", "Mockup: `a/m.html`", 'Mockup: "a/m.html"', "Mockup: 'a/m.html'", "Mockup: <a/m.html>", "- Mockup: `a\\m.html`"]) {
      assert.equal(mockupOf(`Plan: x\n${line}\n\n## 1. First\n`), "a/m.html", line);
    }
  });

  it("reads no line under a heading, and a value with one mark only as it is", () => {
    assert.equal(mockupOf("## 1. First\nMockup: a.html\n"), null);
    assert.equal(mockupOf("Mockup: `a.html\n"), "`a.html");
  });

  it("reads past a code block: neither a heading nor a field in it counts", () => {
    assert.equal(mockupOf("````md\n```\n## Title\nMockup: sample.html\n````\nMockup: m.html\n\n## 1. First\n"), "m.html");
  });
});

describe("mockupPaths", () => {
  it("a relative path against the root, an absolute one as it is, a drive path in both forms", () => {
    assert.deepEqual(mockupPaths("a/m.html", "/r"), ["/r/a/m.html"]);
    assert.deepEqual(mockupPaths("C:/a/m.html", "/r"), ["C:/a/m.html"]);
    assert.deepEqual(mockupPaths("/home/a/m.html", "/r"), ["/home/a/m.html"]);
    assert.deepEqual(mockupPaths("/c/a/m.html", "/r"), ["/c/a/m.html", "C:/a/m.html"]);
  });
});
