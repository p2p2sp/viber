/*
 * runSimple at its close with `build.extensions`: the step between the writers
 * and the finalizer, its briefs and change list, the steps in order, the
 * parallel ones together, the entries not run, the returns, and the files the
 * commit after the finalizer takes.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { runSimple } from "../../../../../viber/skills/simple-implementor/scripts/lib/simple-run.ts";
import { fakeFs, fakeGit, ROOT } from "../../../../fake-ports.ts";

const PLAN = "/plans/plan.md";
const DIR = `${ROOT}/.temp/viber/s1/simple`;
const OUTCOME = "docs/specs/2026-11-28-15-04-05_only/outcome.md";
const agent = (name: string): Record<string, string> => ({ [`${ROOT}/.claude/agents/${name}.md`]: "agent\n" });

/** A one-stage run with nothing dirty at start unless `before`; `close` runs it up to the return of the review, which finds nothing to fix and no change, so no writer is sent. */
function run(yaml: string, disk: Record<string, string> = {}, before: string[] = []) {
  const fs = fakeFs({ [PLAN]: "Facts.\n\n## 1. Only\n", [`${ROOT}/.claude/viber.yml`]: yaml, ...disk });
  const git = fakeGit([...before]);
  const call = (...args: string[]) => runSimple([PLAN, "s1", ...args], ROOT, "/refs", { fs, git, tree: { root: () => ROOT, files: () => [] }, now: () => new Date(2026, 10, 28, 15, 4, 5) }).stdout;
  const write = (path: string, text = "x") => {
    fs.writeText(`${ROOT}/${path}`, text);
    if (!git.dirtyPaths.includes(path)) git.dirtyPaths.push(path);
  };
  const close = () => {
    call("start");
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
    assert.match(call("start"), /\npending \| Update project rules\npending \| Run extensions\npending \| Write the outcome\n/);
    call("stage1.1", "DONE");
    call("tests.2", "DONE");
    assert.equal(
      call("review.3", "FOUND", "0 0"),
      ["TASKS", "completed | Code review", "completed | Fix review findings", "completed | Update project memory", "completed | Update project rules", "in_progress | Run extensions", "", "DISPATCH: help-builder | id: ext.help-builder.4", ...brief("help-builder"), ""].join("\n"),
    );
    assert.match(fs.readText(`${ROOT}/${OUTCOME}`) ?? "", /^# Outcome: /);
    write("docs/help.md");
    assert.equal(call("ext.help-builder.4", "WRITTEN", "docs/help.md"), `TASKS\ncompleted | Run extensions\nin_progress | Write the outcome\n\nDISPATCH: viber:finalizer | id: finalize.5\nplan: ${PLAN}\noutcome: ${ROOT}/${OUTCOME}\nchanges: ${DIR}/outcome-changes.md\ndeviations: ${DIR}/deviations.md\n`);
    assert.equal(call("finalize.5", "DONE"), `TASKS\ncompleted | Write the outcome\nin_progress | Commit memory and rules\n\nSKILL: viber:commit | id: commit.6\ndocs/help.md ${OUTCOME}\n`);
    git.dirtyPaths = [];
    git.head = () => "2222222bbbb";
    assert.match(call("commit.6", "DONE"), /^END\n(.*\n)*- extension help-builder \| written \| docs\/help\.md\nThe writers' files are committed: 2222222\.\n$/);
  });

  it("the steps run one after the other, the parallel ones of a step together; a later step lists what an earlier one wrote, never the outcome", () => {
    const yaml = "build:\n  extensions:\n    first:\n    a-one:\n      parallel: true\n    a-two:\n      parallel: true\n";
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
    assert.match(out, /\ncompleted \| Run extensions\nin_progress \| Write the outcome\n\nDISPATCH: viber:finalizer \| id: finalize\.4\n/);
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
    assert.match(call("finalize.6", "DONE"), new RegExp(`\\nSKILL: viber:commit \\| id: commit\\.7\\ndocs/two\\.md ${OUTCOME}\\n$`));
    assert.match(
      call("commit.7", "DONE"),
      /\n- extension one \| returned FAIL\n- extension two \| written \| docs\/two\.md\n- extension two \| not committed, the user's file before the run \| mine\.md\n- extension two \| left in the tree, outside what this step may write \| \.\.\/out\.md\n/,
    );
  });

  it("a step that did not finish runs no extension", () => {
    const { call } = run("build:\n  extensions:\n    one:\n", agent("one"));
    call("start");
    call("stage1.1", "BLOCKED");
    const out = call("stage1.2", "BLOCKED");
    assert.doesNotMatch(out, /DISPATCH: one/);
    assert.match(out, /\nDISPATCH: viber:finalizer \| id: finalize\.3\n/);
  });
});
