/*
 * runSimple at its close with `build.extensions`: the step between the writers
 * and the finalizer, its briefs and change list, the steps in order, the
 * ones of a step together, the entries not run, the returns, and the files the
 * commit after the finalizer takes.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { runSimple } from "../../../../../viber/skills/simple-implementor/scripts/lib/simple-run.ts";
import { fakeFs, fakeGit, fakeRunner, ROOT } from "../../../../fake-ports.ts";

const PLAN = "/plans/plan.md";
const DIR = `${ROOT}/.temp/viber/s1/simple`;
const OUTCOME = "docs/specs/2026/2026-11-28-15-04-05_only/P1/outcome.md";
const agent = (name: string): Record<string, string> => ({ [`${ROOT}/.claude/agents/${name}.md`]: "agent\n" });

/** A one-stage run with nothing dirty at start unless `before`; `close` runs it up to the return of the review, which finds nothing to fix and no change, so no writer is sent. */
function run(yaml: string, disk: Record<string, string> = {}, before: string[] = []) {
  const fs = fakeFs({ [PLAN]: "Facts.\n\n## 1. Only\n", [`${ROOT}/.claude/viber.yml`]: yaml, ...disk });
  const git = fakeGit([...before]);
  const call = (...args: string[]) => runSimple([PLAN, "s1", ...args], ROOT, { fs, git, runner: fakeRunner(fs), tree: { root: () => ROOT, files: () => [] }, now: () => new Date(2026, 10, 28, 15, 4, 5) }).stdout;
  const write = (path: string, text = "x") => {
    fs.writeText(`${ROOT}/${path}`, text);
    if (!git.dirtyPaths.includes(path)) git.dirtyPaths.push(path);
  };
  const close = () => {
    call("start", "r1");
    call("stage1.1", "DONE");
    call("tests.2", "DONE");
    return call("review.3", "FOUND", "0 0");
  };
  return { fs, git, call, write, close };
}

const brief = (name: string): string[] => [`spec: ${PLAN}`, `plan: ${PLAN}`, `outcome: ${ROOT}/${OUTCOME}`, `notes: ${DIR}/deviations.md`, `changes: ${DIR}/ext-changes.md`, `out: ${DIR}/ext/${name}`];

describe("runSimple extensions", () => {
  it("one extension: sent after the writers with the build's brief, the outcome written first; its file rides in the commit after the finalizer", () => {
    const { fs, git, call, write } = run("build:\n  extensions:\n    help-builder:\n", agent("help-builder"));
    assert.match(call("start", "r1"), /\npending \| Update project rules\npending \| Run extensions\npending \| Finalize\n/);
    call("stage1.1", "DONE");
    call("tests.2", "DONE");
    assert.equal(
      call("review.3", "FOUND", "0 0"),
      ["TASKS", "completed | Code review", "completed | Fix review findings", "completed | Update project memory", "completed | Update project rules", "in_progress | Run extensions", "", "DISPATCH: help-builder | id: ext.help-builder.4", ...brief("help-builder"), ""].join("\n"),
    );
    assert.match(fs.readText(`${ROOT}/${OUTCOME}`) ?? "", /^# Outcome: /);
    write("docs/help.md");
    assert.equal(call("ext.help-builder.4", "WRITTEN", "docs/help.md"), `TASKS\ncompleted | Run extensions\nin_progress | Finalize\n\nDISPATCH: viber:finalizer | id: finalize.5\nplan: ${PLAN}\noutcome: ${ROOT}/${OUTCOME}\nchanges: ${DIR}/outcome-changes.md\ndeviations: ${DIR}/deviations.md\n`);
    assert.equal(call("finalize.5", "DONE"), `SKILL: viber:commit | id: commit.6\ndocs/help.md ${OUTCOME}\n`);
    git.dirtyPaths = [];
    git.head = () => "2222222bbbb";
    assert.match(call("commit.6", "DONE"), /^END\n(.*\n)*- extension help-builder \| written \| docs\/help\.md\nThe writers' files are committed: 2222222\.\n(\|.*\n)+\| Total time \| 0 s \|\n$/);
  });

  it("the steps run one after the other, the agents of a step together; a later step lists what an earlier one wrote, never the outcome", () => {
    const yaml = "build:\n  extensions:\n    first!:\n    a-one:\n    a-two:\n";
    const { fs, call, write, close } = run(yaml, { ...agent("first"), ...agent("a-one"), ...agent("a-two") });
    assert.match(close(), /\nDISPATCH: first \| id: ext\.first\.4\n/);
    assert.equal(fs.readText(`${DIR}/ext-changes.md`), "");
    write("docs/first.md");
    const both = call("ext.first.4", "WRITTEN", "docs/first.md");
    assert.equal(both, [`DISPATCH: a-one | id: ext.a-one.5`, ...brief("a-one"), "", "DISPATCH: a-two | id: ext.a-two.6", ...brief("a-two"), ""].join("\n"));
    assert.equal(fs.readText(`${DIR}/ext-changes.md`), "A\tdocs/first.md\n");
    assert.equal(call("ext.a-two.6", "NONE"), "WAIT\n");
    assert.equal(call("ext.a-two.6", "NONE"), "WAIT\n");
    assert.match(call("ext.a-one.5", "NONE"), /\nDISPATCH: viber:finalizer \| id: finalize\.7\n/);
  });

  it("an entry that is no agent name or has no agent file is noted and not run; with none to run, straight to the finalizer", () => {
    const { call, close } = run('build:\n  extensions:\n    "quoted":\n    absent:\n');
    const out = close();
    assert.match(out, /\ncompleted \| Run extensions\nin_progress \| Finalize\n\nDISPATCH: viber:finalizer \| id: finalize\.4\n/);
    call("finalize.4", "DONE");
    assert.match(call("commit.5", "DONE"), /\n- extensions \| no agent name, not run \| "quoted"\n- extensions \| no \.claude\/agents file, not run \| absent\n/);
  });

  it("the returns: FAIL is noted, a file of before and a path that is no file of the repository are left out of the commit", () => {
    const yaml = "build:\n  extensions:\n    one:\n    two:\n";
    const { call, write, close } = run(yaml, { ...agent("one"), ...agent("two"), [`${ROOT}/mine.md`]: "u" }, ["mine.md"]);
    close();
    write("docs/two.md");
    call("ext.one.4", "FAIL");
    call("ext.two.5", "WRITTEN", "docs/two.md, mine.md, ../out.md");
    assert.match(call("finalize.6", "DONE"), new RegExp(`^SKILL: viber:commit \\| id: commit\\.7\\ndocs/two\\.md ${OUTCOME}\\n$`));
    assert.match(
      call("commit.7", "DONE"),
      /\n- extension one \| returned FAIL\n- extension two \| written \| docs\/two\.md\n- extension two \| not committed, the user's file before the run \| mine\.md\n- extension two \| left in the tree, outside what this step may write \| \.\.\/out\.md\n/,
    );
  });

  it("a project document an extension wrote is left out of the commit and named by END", () => {
    const { call, write, close } = run("build:\n  extensions:\n    one:\n", agent("one"));
    close();
    write("docs/one.md");
    write("PROJECT.PRODUCT.md");
    call("ext.one.4", "WRITTEN", "docs/one.md, PROJECT.PRODUCT.md");
    assert.match(call("finalize.5", "DONE"), new RegExp(`^SKILL: viber:commit \\| id: commit\\.6\\ndocs/one\\.md ${OUTCOME}\\n$`));
    assert.match(call("commit.6", "DONE"), /\nLeft uncommitted, project documents only the user commits: PROJECT\.PRODUCT\.md\n/);
  });

  it("a stage that did not finish runs no extension", () => {
    const { call } = run("build:\n  extensions:\n    one:\n", agent("one"));
    call("start", "r1");
    call("stage1.1", "BLOCKED");
    assert.match(call("stage1.2", "BLOCKED"), /^END\nThe run is interrupted/);
  });

  it("a stop naming nothing while two extensions run: both to stop, END once each came back, no later step", () => {
    const { fs, call, close } = run("build:\n  extensions:\n    a-one:\n    a-two:\n    last!:\n", { ...agent("a-one"), ...agent("a-two"), ...agent("last") });
    close();
    assert.equal(call("stop", ""), "STOP\next.a-one.4\next.a-two.5\n");
    assert.equal(call("ext.a-two.5", "STOPPED"), "WAIT\n");
    assert.match(call("ext.a-one.4", "STOPPED"), /^END\nThe run is interrupted and stays open\.\nThe user stopped the run\.\nT1 - Only: done\n/);
    assert.ok(fs.exists(`${ROOT}/${OUTCOME.replace("outcome.md", "work/state.json")}`));
  });

  it("one extension of a step had returned when the run was interrupted: the resume sends the other alone, then the later step", () => {
    const { fs, git, call, write, close } = run("build:\n  extensions:\n    a-one:\n    a-two:\n    last!:\n", { ...agent("a-one"), ...agent("a-two"), ...agent("last") });
    close();
    call("ext.a-one.4", "NONE");
    call("stop", "");
    call("ext.a-two.5", "STOPPED");
    const again = (...args: string[]) => runSimple([`${ROOT}/${OUTCOME.replace("outcome.md", "work/plan.md")}`, "s2", ...args], ROOT, { fs, git, runner: fakeRunner(fs), tree: { root: () => ROOT, files: () => [] }, now: () => new Date(2026, 10, 28, 15, 4, 5) }).stdout;
    const out = again("start", "r2");
    assert.deepEqual(out.match(/DISPATCH: .*/g), ["DISPATCH: a-two | id: ext.a-two.6"]);
    assert.equal(fs.readText(`${ROOT}/.temp/viber/s2/simple/ext-changes.md`), "");
    write("docs/two.md");
    assert.match(again("ext.a-two.6", "WRITTEN", "docs/two.md"), /^DISPATCH: last \| id: ext\.last\.7\n/);
    assert.match(again("ext.last.7", "NONE"), /id: finalize\.8\n/);
    assert.match(again("finalize.8", "DONE"), /\ndocs\/two\.md /);
  });

  it("a lost extension is sent again alone; a second loss in a row stops the other and interrupts the run", () => {
    const { call, close } = run("build:\n  extensions:\n    a-one:\n    a-two:\n", { ...agent("a-one"), ...agent("a-two") });
    close();
    assert.equal(call("ext.a-one.4", "LOST"), ["DISPATCH: a-one | id: ext.a-one.6", ...brief("a-one"), ""].join("\n"));
    assert.equal(call("ext.a-one.6", "LOST"), "STOP\next.a-two.5\n");
    assert.match(call("ext.a-two.5", "NONE"), /^END\nThe run is interrupted and stays open\.\nThe step "extension a-one" was not completed: its agent was lost twice in a row\.\nT1 - Only: done\n/);
  });

  it("a stopped extension: only its out: directory is removed, none of its files is committed, the note stands under ## Notes of the outcome written before it was sent and in END", () => {
    const { fs, git, call, write, close } = run("build:\n  extensions:\n    help-builder:\n", agent("help-builder"));
    close();
    write("docs/help.md");
    write(".temp/viber/s1/simple/ext/help-builder/draft.md");
    fs.writeText(`${DIR}/ext/other/keep.md`, "k");
    assert.match(call("ext.help-builder.4", "STOPPED", "docs/help.md"), /^TASKS\ncompleted \| Run extensions\nin_progress \| Finalize\n\nDISPATCH: viber:finalizer \| id: finalize\.5\n/);
    assert.equal(fs.exists(`${DIR}/ext/help-builder`), false);
    assert.equal(fs.exists(`${DIR}/ext/other/keep.md`), true);
    assert.equal(fs.readText(`${ROOT}/docs/help.md`), "x");
    assert.match(fs.readText(`${ROOT}/${OUTCOME}`) ?? "", /\n## Notes\n\n- extension help-builder \| stopped by the user\n$/);
    assert.equal(call("finalize.5", "DONE"), `SKILL: viber:commit | id: commit.6\n${OUTCOME}\n`);
    git.dirtyPaths = [];
    const end = call("commit.6", "DONE");
    assert.match(end, /^END\n/);
    assert.match(end, /\n- extension help-builder \| stopped by the user\n/);
    assert.doesNotMatch(end, /\| written \|/);
  });

  it("a stopped extension of a step of two: the other is handled as ever, the finalizer follows the last return", () => {
    const yaml = "build:\n  extensions:\n    a-one:\n    a-two:\n";
    const { fs, call, write, close } = run(yaml, { ...agent("a-one"), ...agent("a-two") });
    close();
    fs.writeText(`${DIR}/ext/a-one/x.md`, "1");
    fs.writeText(`${DIR}/ext/a-two/y.md`, "2");
    write("docs/two.md");
    assert.equal(call("ext.a-one.4", "STOPPED"), "WAIT\n");
    assert.equal(fs.exists(`${DIR}/ext/a-one`), false);
    assert.match(call("ext.a-two.5", "WRITTEN", "docs/two.md"), /\nDISPATCH: viber:finalizer \| id: finalize\.6\n/);
    assert.equal(fs.exists(`${DIR}/ext/a-two/y.md`), true);
    assert.equal(call("finalize.6", "DONE"), `SKILL: viber:commit | id: commit.7\ndocs/two.md ${OUTCOME}\n`);
  });

  it("a stopped extension after a stopped test run: its line follows the earlier note under the one ## Notes, the next step follows", () => {
    const { fs, call } = run("build:\n  extensions:\n    first!:\n    second:\n", { ...agent("first"), ...agent("second") });
    call("start", "r1");
    call("stage1.1", "DONE");
    call("tests.2", "STOPPED");
    assert.match(call("review.3", "FOUND", "0 0"), /\nDISPATCH: first \| id: ext\.first\.4\n/);
    assert.match(call("ext.first.4", "STOPPED"), /^DISPATCH: second \| id: ext\.second\.5\n/);
    assert.match(fs.readText(`${ROOT}/${OUTCOME}`) ?? "", /## Notes\n\n- tests \| stopped by the user\n- extension first \| stopped by the user\n$/);
    assert.match(call("ext.second.5", "STOPPED"), /\nDISPATCH: viber:finalizer \| id: finalize\.6\n/);
    assert.match(fs.readText(`${ROOT}/${OUTCOME}`) ?? "", /## Notes\n\n- tests \| stopped by the user\n- extension first \| stopped by the user\n- extension second \| stopped by the user\n$/);
  });

  // Changed on purpose: the stop is recorded in the supplementary phase, on which END ends; the phases live in phases.md, the outcome names it.
  it("a run whose only stop was an extension closes in full: the note stands under ## Notes, the phase is marked built in phases.md, the supplementary phase left, no unfinished line", () => {
    const plan = "Facts.\n\n## Phases\n\n### P1 - One\n\n## 1. Only\n";
    const { fs, call, close } = run("build:\n  extensions:\n    help-builder:\n", { ...agent("help-builder"), [PLAN]: plan });
    close();
    call("ext.help-builder.4", "STOPPED");
    assert.match(fs.readText(`${ROOT}/${OUTCOME}`) ?? "", /\n## Notes\n\n- extension help-builder \| stopped by the user\n$/);
    call("finalize.5", "DONE");
    const end = call("commit.6", "DONE");
    const outcome = fs.readText(`${ROOT}/${OUTCOME}`) ?? "";
    assert.match(fs.readText(`${ROOT}/docs/specs/2026/2026-11-28-15-04-05_only/phases.md`) ?? "", /### P1 - One \(built\)/);
    assert.doesNotMatch(outcome, /## Unfinished/);
    assert.doesNotMatch(end, /did not finish/);
    assert.ok(end.trimEnd().endsWith(`Phase P1/P2 is built. Left to build: P2/P2 - Fix what the builds left unresolved. Run:\n/viber:intent ${OUTCOME}`));
  });
});
