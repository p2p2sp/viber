/*
 * runSimple at its close: the gates of the memory and rules writers, the change
 * list they are handed, their returns in either order, the limits with their
 * send-back and restore, their losses, the protected files, the commit of the writers' files,
 * the check-writer on the checks reported as outdated and on the findings of the
 * review, with the register of recurring problems, and the END lines.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { runSimple } from "../../../../../viber/skills/simple-implementor/scripts/lib/simple-run.ts";
import { fakeFs, fakeGit, fakeRunner, ROOT, stageTimes } from "../../../../fake-ports.ts";

const PLAN = "/plans/plan.md";
const DIR = `${ROOT}/.temp/viber/s1/simple`;
const RULE = ".claude/rules/viber/src.md";
const RULE_TEXT = '---\npaths:\n  - "src/**"\n---\n\n# Src\n';
const CHECK_RULE = ".claude/rules/viber/check-no-foo.md";
const OUTCOME = "docs/specs/2026/2026-11-28-15-04-05_only/P1/outcome.md";

/**
 * A one-stage run with `before` dirty at start; `close` returns the review with no finding above nit, so the writers step is
 * entered. With `made` each commit of a coder step is made; without, HEAD stays and the coder's files are still dirty there.
 */
function run(opts: { before?: string[]; files?: string[]; disk?: Record<string, string> } = {}) {
  const fs = fakeFs({ [PLAN]: "Facts.\n\n## 1. Only\n", ...opts.disk });
  const git = fakeGit([...(opts.before ?? [])]);
  const call = (...args: string[]) => runSimple([PLAN, "s1", ...args], ROOT, { fs, git, runner: fakeRunner(fs), tree: { root: () => ROOT, files: () => opts.files ?? [] }, now: () => new Date(2026, 10, 28, 15, 4, 5) });
  const record = `${ROOT}/.temp/viber/records/r1`;
  /** A coder of the run writes the file: the hook records it. */
  const write = (path: string, text: string) => {
    fs.writeText(`${ROOT}/${path}`, text);
    if (!git.dirtyPaths.includes(path)) git.dirtyPaths.push(path);
    fs.writeText(record, `${fs.readText(record) ?? ""}${ROOT}/${path}\n`);
  };
  /** Answers the finalizer and every commit block of `out` and the ones that follow. With `made` a commit's paths leave the dirty ones, join what the run committed and HEAD moves; without, HEAD stays where it was. */
  const commits = (out: string, made: boolean): string => {
    for (let block = /id: ((?:commit|finalize)\.\d+)\n(.*)\n/.exec(out); block !== null; block = /id: ((?:commit|finalize)\.\d+)\n(.*)\n/.exec(out)) {
      if (made && block[1].startsWith("commit.")) {
        const paths = block[2].split(" ");
        git.dirtyPaths = git.dirtyPaths.filter((path) => !paths.includes(path));
        git.changesText += paths.map((path) => `A\t${path}\n`).join("");
        git.head = () => "1111111aaaa";
      }
      out = call(block[1], "DONE").stdout;
    }
    return out;
  };
  const close = (stageFiles = "", dirty: string[] = [], text = "x", made = true) => {
    call("start", "r1");
    for (const path of dirty) write(path, text);
    const tests = commits(call("stage1.1", "DONE", stageFiles).stdout, made);
    const review = commits(call(/id: (tests\.\d+)/.exec(tests)![1], "DONE").stdout, made);
    return call(/id: (review\.\d+)/.exec(review)![1], "FOUND", "1 0").stdout;
  };
  /** The user edits the file in parallel: no agent of the run wrote it, the hook records nothing. */
  const edit = (path: string, text: string) => {
    fs.writeText(`${ROOT}/${path}`, text);
    if (!git.dirtyPaths.includes(path)) git.dirtyPaths.push(path);
  };
  /** Answers the finalizer and every commit block of `out` and the ones that follow, up to END; no commit is made. */
  const end = (out: string): string => commits(out, false);
  return { fs, git, call, write, edit, commits, close, end };
}

const bothRules = { files: [RULE], disk: { [`${ROOT}/${RULE}`]: RULE_TEXT } };

describe("runSimple writers", () => {
  it("no change at the close: no writer sent, straight to the outcome and END", () => {
    const { close, end } = run({ before: ["mine.ts"] });
    const out = close();
    assert.doesNotMatch(out, /memory-writer|rules-writer|in_progress \| Update/);
    assert.match(out, /DISPATCH: viber:finalizer/);
    assert.match(end(out), /^END\n/);
  });

  it("a stop naming nothing while both writers run: both to stop, END once each came back, their files left in the tree", () => {
    const { git, call, write, close } = run(bothRules);
    assert.match(close("src/a.ts", ["src/a.ts"]), /id: memory\.5\n[^]*id: rules\.6\n/);
    write("src/CLAUDE.md", "m");
    assert.equal(call("stop", "").stdout, "STOP\nmemory.5\nrules.6\n");
    assert.equal(call("rules.6", "STOPPED").stdout, "WAIT\n");
    assert.match(call("memory.5", "UPDATED", "src/CLAUDE.md").stdout, /^END\nThe run is interrupted and stays open\.\nThe user stopped the run\.\nT1 - Only: done\n/);
    assert.deepEqual(git.restores, []);
    assert.ok(git.dirtyPaths.includes("src/CLAUDE.md"));
  });

  it("a lost writer is sent again alone, its earlier writes as W; a second loss in a row stops the other and interrupts the run", () => {
    const { fs, call, write, close } = run(bothRules);
    close("src/a.ts", ["src/a.ts"]);
    write("src/CLAUDE.md", "m");
    const again = call("memory.5", "LOST").stdout;
    assert.match(again, /^DISPATCH: viber:memory-writer \| id: memory\.7\n/);
    assert.doesNotMatch(again, /rules-writer|take off/);
    assert.equal(fs.readText(`${DIR}/memory-changes.md`)?.split("\n").at(-2), "W\tsrc/CLAUDE.md");
    assert.equal(call("memory.7", "LOST").stdout, "STOP\nrules.6\n");
    assert.match(call("rules.6", "STOPPED").stdout, /^END\nThe run is interrupted and stays open\.\nThe step "memory" was not completed: its agent was lost twice in a row\.\nT1 - Only: done\n/);
  });

  /** The calls of session s2 that take the run on. */
  const session2 = ({ fs, git }: ReturnType<typeof run>) => (...args: string[]): string =>
    runSimple([`${ROOT}/${OUTCOME.replace("outcome.md", "work/plan.md")}`, "s2", ...args], ROOT, { fs, git, runner: fakeRunner(fs), tree: { root: () => ROOT, files: () => [RULE] }, now: () => new Date(2026, 10, 28, 15, 4, 5) }).stdout;

  for (const died of [false, true])
    it(`one writer had returned, ${died ? "its session died" : "the run was interrupted"}: the resume sends the other alone, told what the interrupted one wrote, and the commit takes the files of both`, () => {
      const each = run(bothRules);
      const { fs, git, call, write, close } = each;
      close("src/a.ts", ["src/a.ts"]);
      git.changesText = "";
      git.heads.set(RULE, RULE_TEXT.length);
      write(RULE, `${RULE_TEXT}- r\n`);
      call("rules.6", "UPDATED", RULE);
      write("src/CLAUDE.md", "m");
      // Edited by the user: no agent wrote it.
      each.edit("lib/CLAUDE.md", "u");
      if (!died) {
        call("stop", "");
        call("memory.5", "STOPPED");
      }
      const again = session2(each);
      const out = again("start", "r2");
      assert.deepEqual(out.match(/DISPATCH: .*/g), ["DISPATCH: viber:memory-writer | id: memory.7"]);
      assert.match(out, /\nin_progress \| Update project memory\ncompleted \| Update project rules\n/);
      assert.deepEqual(fs.readText(`${ROOT}/.temp/viber/s2/simple/memory-changes.md`)?.split("\n").filter((line) => line.startsWith("W\t")), ["W\tsrc/CLAUDE.md"]);
      assert.match(again("memory.7", "NONE"), /id: finalize\.8\n/);
      assert.equal(again("finalize.8", "DONE").trim().split("\n").at(-1)?.split(" ").slice(0, 2).join(" "), `src/CLAUDE.md ${RULE}`);
    });

  it("a memory file a coder changed goes back to its text before the writers when the resumed writer is stopped", () => {
    const each = run();
    const { fs, call, write, close } = each;
    close("src/a.ts", ["src/a.ts", "src/CLAUDE.md"], "by the coder", false);
    write("src/CLAUDE.md", "half");
    call(/memory\.\d+/.exec(call("stop", "").stdout)?.[0] ?? "", "STOPPED");
    const again = session2(each);
    const id = /id: (memory\.\d+)\n/.exec(again("start", "r2"))?.[1] ?? "";
    again(id, "STOPPED");
    assert.equal(fs.readText(`${ROOT}/src/CLAUDE.md`), "by the coder");
  });

  it("the user's edit of a memory file a coder committed is not the writer's after a session that died: the resumed writer stopped, it stays", () => {
    const each = run();
    const { fs, git, edit, close } = each;
    close("", ["src/CLAUDE.md"]);
    edit("src/CLAUDE.md", "by the user");
    const again = session2(each);
    const id = /id: (memory\.\d+)\n/.exec(again("start", "r2"))?.[1] ?? "";
    assert.match(again(id, "STOPPED"), /DISPATCH: viber:finalizer/);
    assert.deepEqual(git.restores, []);
    assert.doesNotMatch(fs.readText(`${ROOT}/.temp/viber/s2/simple/memory-changes.md`) ?? "", /^W\t/m);
  });

  it("one loss each of two writers interrupts nothing, the second in a row of one does though the other returned between", () => {
    const { call, close } = run(bothRules);
    close("src/a.ts", ["src/a.ts"]);
    call("memory.5", "LOST");
    assert.match(call("rules.6", "LOST").stdout, /^DISPATCH: viber:rules-writer \| id: rules\.8\n/);
    assert.equal(call("memory.7", "NONE").stdout.includes("DISPATCH"), false);
    assert.match(call("rules.8", "LOST").stdout, /^END\n(.*\n)The step "rules" was not completed/);
  });

  it("a writer's overrun between two losses starts the count anew, and one lost on its retry is told again what to take off", () => {
    const { call, write, close } = run();
    close("src/a.ts", ["src/a.ts"]);
    call("memory.5", "LOST");
    write("src/CLAUDE.md", "m".repeat(700));
    assert.match(call("memory.6", "UPDATED", "src/CLAUDE.md").stdout, /id: memory\.7\n[^]*\ntake off: 400 bytes\n$/);
    write("src/CLAUDE.md", "m".repeat(500));
    assert.match(call("memory.7", "LOST").stdout, /id: memory\.8\n[^]*\ntake off: 200 bytes\n$/);
  });

  it("the change list: not in before, or in before and reported in FILES; .temp/ dropped; only the memory writer without a matching rule", () => {
    const { fs, git, close } = run({ before: ["mine.ts", "both.ts"] });
    git.heads.set("both.ts", 3);
    const out = close("both.ts", ["both.ts", "src/a.ts", ".temp/viber/s1/x.md"]);
    assert.equal(
      out,
      [
        "TASKS",
        "completed | Code review",
        // Changed on purpose: the fix has an entry of its own, completed when no finding needs it.
        "completed | Fix review findings",
        // Changed on purpose: an entry a writer, the rules one completed when no rule matches.
        "in_progress | Update project memory",
        "completed | Update project rules",
        "",
        // Changed on purpose: the stage's commit takes the file no coder reported, so the ids move by one.
        "DISPATCH: viber:memory-writer | id: memory.5",
        `spec: ${PLAN}`,
        `changes: ${DIR}/memory-changes.md`,
        `deviations: ${DIR}/deviations.md`,
        `suggest: ${DIR}/suggest.md`,
        "",
      ].join("\n"),
    );
    assert.equal(fs.readText(`${DIR}/memory-changes.md`), "A\tsrc/a.ts\nM\tboth.ts\n");
  });

  // Changed on purpose: the stages are committed before the writers run, so their list opens with what those commits hold.
  it("the change list opens with what the commits of the run hold, then the run's paths that still differ from HEAD, no other dirty path", () => {
    const { fs, call, write, edit, commits } = run();
    call("start", "r1");
    write("src/a.ts", "x");
    write("src/b.ts", "x");
    // Changed on purpose: a file the user edits in parallel is no path of the run, so neither a commit nor the list takes it.
    edit("stray.ts", "x");
    const tests = commits(call("stage1.1", "DONE", "src/a.ts, src/b.ts").stdout, true);
    // Left in the tree by the test run: recorded by the hook, not committed.
    write("src/c.ts", "x");
    const review = call(/id: (tests\.\d+)/.exec(tests)![1], "DONE").stdout;
    call(/id: (commit\.\d+)/.exec(review)![1], "DONE");
    call("review.5", "FOUND", "1 0");
    assert.equal(fs.readText(`${DIR}/memory-changes.md`), "A\tsrc/a.ts\nA\tsrc/b.ts\nA\tsrc/c.ts\n");
  });

  it("a memory file the user edits in parallel and no agent of the run writes is never measured, listed as W, restored or committed", () => {
    const { fs, git, call, write, edit, close, end } = run();
    close("src/a.ts", ["src/a.ts"]);
    edit("docs/CLAUDE.md", "u".repeat(900));
    write("src/CLAUDE.md", "m".repeat(400));
    const back = call("memory.5", "UPDATED", "src/CLAUDE.md").stdout;
    // 400 bytes of the writer's own node, 100 over the limit of 300: the user's 900 bytes count nothing.
    assert.match(back, /take off: 100 bytes\n$/);
    assert.equal(fs.readText(`${DIR}/memory-changes.md`), "A\tsrc/a.ts\nW\tsrc/CLAUDE.md\n");
    const out = end(call("memory.6", "UPDATED", "src/CLAUDE.md").stdout);
    assert.deepEqual(git.restores, [["src/CLAUDE.md"]]);
    assert.equal(fs.readText(`${ROOT}/docs/CLAUDE.md`), "u".repeat(900));
    assert.match(out, /\nLeft uncommitted, written by no agent of this run: docs\/CLAUDE\.md\n(\|.*\n)+\| Total time \| 0 s \|\n$/);
  });

  it("a node a coder wrote and the stage committed, edited by the user while the writer runs, is never measured or committed", () => {
    const { fs, call, edit, close } = run();
    close("src/CLAUDE.md", ["src/CLAUDE.md"]);
    edit("src/CLAUDE.md", "u".repeat(900));
    // 900 bytes of the user's would be 600 over the limit: the writer is not sent back and the node stays out of its commit.
    assert.match(call("memory.5", "NONE").stdout, /DISPATCH: viber:finalizer \| id: finalize\.6\n/);
    assert.equal(call("finalize.6", "DONE").stdout, `SKILL: viber:commit | id: commit.7\n${OUTCOME}\n`);
    assert.equal(fs.readText(`${ROOT}/src/CLAUDE.md`), "u".repeat(900));
  });

  it("a node the writer reported and the hook did not record is the run's: measured and committed", () => {
    const { call, edit, close } = run();
    close("src/a.ts", ["src/a.ts"]);
    edit("src/CLAUDE.md", "m");
    assert.match(call("memory.5", "UPDATED", "src/CLAUDE.md").stdout, /DISPATCH: viber:finalizer \| id: finalize\.6\n/);
    assert.equal(call("finalize.6", "DONE").stdout, `SKILL: viber:commit | id: commit.7\nsrc/CLAUDE.md ${OUTCOME}\n`);
  });

  it("build.rules: false: no rules writer though a rule matches", () => {
    const { close } = run({ files: [RULE], disk: { [`${ROOT}/${RULE}`]: RULE_TEXT, [`${ROOT}/.claude/viber.yml`]: "build:\n  rules: false\n" } });
    const out = close("src/a.ts", ["src/a.ts"]);
    assert.match(out, /memory-writer/);
    assert.doesNotMatch(out, /rules-writer|Update project rules/);
  });

  it("only the rule file of a check matches: no rules writer", () => {
    const { close } = run({ files: [CHECK_RULE], disk: { [`${ROOT}/${CHECK_RULE}`]: RULE_TEXT } });
    const out = close("src/a.ts", ["src/a.ts"]);
    assert.match(out, /memory-writer/);
    assert.doesNotMatch(out, /DISPATCH: viber:rules-writer/);
  });

  it("the rule file of a check the rules writer names is left out of the commit of the writers' files", () => {
    const { git, call, write, close, end } = run(bothRules);
    git.heads.set(RULE, RULE_TEXT.length);
    git.heads.set(CHECK_RULE, 10);
    close("src/a.ts", ["src/a.ts"]);
    call("memory.5", "NONE");
    write(RULE, "r");
    write(CHECK_RULE, "changed");
    call("rules.6", "UPDATED", `${RULE}, ${CHECK_RULE}`);
    const commit = call("finalize.7", "DONE").stdout;
    assert.equal(commit, `SKILL: viber:commit | id: commit.8\n${RULE} ${OUTCOME}\n`);
    assert.ok(end(commit).includes(`- rules | left in the tree, outside what this step may write | ${CHECK_RULE}\n`));
  });

  it("the growth of the rule file of a check counts nothing, that of any other viber rule does", () => {
    const { fs, call, write, close } = run(bothRules);
    close("src/a.ts", ["src/a.ts"]);
    write(CHECK_RULE, "c".repeat(5000));
    write(RULE, "r".repeat(300));
    assert.match(call("rules.6", "UPDATED", `${RULE}, ${CHECK_RULE}`).stdout, /take off: 100 bytes\n/);
    assert.equal(fs.readText(`${DIR}/rules-changes.md`), `A\tsrc/a.ts\nW\t${RULE}\n`);
  });

  it("both in one printout; rules first, then memory: WAIT, then the outcome", () => {
    const { fs, call, close } = run(bothRules);
    const out = close("src/a.ts", ["src/a.ts"]);
    assert.match(out, /DISPATCH: viber:memory-writer \| id: memory\.5\n.*\n.*\n.*\n.*\n\nDISPATCH: viber:rules-writer \| id: rules\.6\n/);
    assert.match(out, new RegExp(`id: rules\\.6\\nspec: ${PLAN}\\nchanges: ${DIR}/rules-changes\\.md\\nrules notes: ${DIR}/rules\\.md\\n$`));
    assert.equal(fs.readText(`${DIR}/rules-changes.md`), "A\tsrc/a.ts\n");
    // Changed on purpose: each writer has its own entry, completed on its return.
    assert.equal(call("rules.6", "NONE").stdout, "TASKS\ncompleted | Update project rules\n\nWAIT\n");
    // Changed on purpose: no writer's file, the outcome alone is committed at the close.
    const last = call("memory.5", "NONE").stdout;
    assert.match(last, /DISPATCH: viber:finalizer \| id: finalize\.7\n/);
    assert.equal(call("finalize.7", "DONE").stdout, `SKILL: viber:commit | id: commit.8\n${OUTCOME}\n`);
    assert.match(call("commit.8", "DONE").stdout, /^END\n(.*\n)*- memory \| nothing to update\nStage 1 is committed: 1111111\.\nThe writers' files are not committed\.\n(\|.*\n)+\| Total time \| 0 s \|\n$/);
  });

  it("memory first, then rules: WAIT, then the commit of the writers' files", () => {
    const { call, write, close } = run(bothRules);
    close("src/a.ts", ["src/a.ts"]);
    write("src/CLAUDE.md", "m");
    // Changed on purpose: each writer has its own entry, completed on its return.
    assert.equal(call("memory.5", "UPDATED", "src/CLAUDE.md").stdout, "TASKS\ncompleted | Update project memory\n\nWAIT\n");
    assert.equal(call("memory.5", "UPDATED", "src/CLAUDE.md").stdout, "WAIT\n");
    // Changed on purpose: the finalizer writes the outcome before the close commits the writers' files and the outcome, the stage being committed already.
    assert.match(call("rules.6", "NONE").stdout, /^TASKS\ncompleted \| Update project rules\nin_progress \| Finalize\n\nDISPATCH: viber:finalizer \| id: finalize\.7\n/);
    assert.equal(call("finalize.7", "DONE").stdout, `SKILL: viber:commit | id: commit.8\nsrc/CLAUDE.md ${OUTCOME}\n`);
  });

  it("an overrun sends the writer once more with take off and W lines; a second restores its own files only", () => {
    const { fs, git, call, write, close, end } = run({ before: ["docs/CLAUDE.md"] });
    fs.writeText(`${ROOT}/docs/CLAUDE.md`, "u".repeat(900));
    close("lib/CLAUDE.md", ["lib/CLAUDE.md"]);
    // Changed on purpose: a coder's memory file is now measured from its entry, so the writer leaves it alone here.
    write("src/CLAUDE.md", "m".repeat(700));
    const back = call("memory.5", "UPDATED", "src/CLAUDE.md").stdout;
    // Changed on purpose: the limit is 300 bytes, so 700 bytes of growth is 400 over.
    assert.match(back, /^DISPATCH: viber:memory-writer \| id: memory\.6\n.*\n.*\n.*\n.*\ntake off: 400 bytes\n$/);
    assert.equal(fs.readText(`${DIR}/memory-changes.md`), "A\tlib/CLAUDE.md\nW\tsrc/CLAUDE.md\n");
    write("src/CLAUDE.md", "m".repeat(650));
    const out = end(call("memory.6", "UPDATED", "src/CLAUDE.md").stdout);
    assert.deepEqual(git.restores, [["src/CLAUDE.md"]]);
    // Changed on purpose: the commits' lines follow the writers' ones, the stage's commit first; the excesses are against 300 bytes.
    assert.match(out, /\n- memory \| 400 bytes over the limit, the writer dispatched once more\n- memory \| 350 bytes over the limit after the retry, the nodes are restored to HEAD, any changed before the writers ran left as they are\nStage 1 is committed: 1111111\.\n/);
  });

  // Changed on purpose: only `before` is protected; a coder's file the writer did not touch counts nothing, but is the writer's to report.
  it("the user's files are never measured nor reported as the writer's; an untouched coder's file counts nothing", () => {
    const { fs, git, call, write, close, end } = run({ before: ["docs/CLAUDE.md"] });
    fs.writeText(`${ROOT}/docs/CLAUDE.md`, "u".repeat(900));
    // No commit of the coder steps is made: the coder's node is still dirty on entering the writers step.
    close("lib/CLAUDE.md", ["lib/CLAUDE.md"], "c".repeat(900), false);
    write("src/CLAUDE.md", "m".repeat(100));
    call("memory.6", "UPDATED", "src/CLAUDE.md, lib/CLAUDE.md, docs/CLAUDE.md");
    const sent = call("finalize.7", "DONE").stdout;
    assert.deepEqual(git.restores, []);
    // Changed on purpose: the writers' commit holds the writer's node and the outcome alone: not the coder's untouched one, not the user's.
    assert.match(sent, /^SKILL: viber:commit \| id: commit\.8\nsrc\/CLAUDE\.md docs\/specs\/2026\/2026-11-28-15-04-05_only\/P1\/outcome\.md\n$/);
    const out = end(sent);
    // Changed on purpose: the writer's FILES named the user's file, so END names it as changed before the run too; it is still never committed.
    assert.match(
      out,
      /\n- memory \| updated \| src\/CLAUDE\.md, lib\/CLAUDE\.md\nStage 1 is not committed\.\nThe fixes of the final test run are not committed\.\nThe writers' files are not committed\.\nLeft uncommitted: lib\/CLAUDE\.md, src\/CLAUDE\.md\nLeft uncommitted, changed before the run too: docs\/CLAUDE\.md\n(\|.*\n)+\| Total time \| 0 s \|\n$/,
    );
  });

  it("a coder's memory file grows from its size on entering the writers step, not from HEAD", () => {
    const { call, write, close, end } = run();
    close("lib/CLAUDE.md", ["lib/CLAUDE.md"], "k".repeat(900), false);
    // Changed on purpose: 200 bytes of growth stays under the limit of 300; 500 would be an overrun.
    write("lib/CLAUDE.md", "k".repeat(1100));
    const out = end(call("memory.6", "UPDATED", "lib/CLAUDE.md").stdout);
    // Changed on purpose: a node both a coder and the writer changed is the writers' commit.
    assert.match(out, /\n- memory \| updated \| lib\/CLAUDE\.md\nStage 1 is not committed\.\nThe fixes of the final test run are not committed\.\nThe writers' files are not committed\.\nLeft uncommitted: lib\/CLAUDE\.md\n(\|.*\n)+\| Total time \| 0 s \|\n$/);
  });

  it("over the limit only through a coder's file: sent back with take off and that file as W", () => {
    const { fs, call, write, close } = run();
    close("lib/CLAUDE.md", ["lib/CLAUDE.md"], "k".repeat(900), false);
    write("lib/CLAUDE.md", "k".repeat(1600));
    const back = call("memory.6", "UPDATED", "lib/CLAUDE.md").stdout;
    // Changed on purpose: 700 bytes of growth from the entry size is 400 over the limit of 300.
    assert.match(back, /^DISPATCH: viber:memory-writer \| id: memory\.7\n.*\n.*\n.*\n.*\ntake off: 400 bytes\n$/);
    assert.equal(fs.readText(`${DIR}/memory-changes.md`), "A\tlib/CLAUDE.md\nW\tlib/CLAUDE.md\n");
  });

  it("a second overrun puts a coder's file back to its entry content and the others back to HEAD; before untouched", () => {
    const { fs, git, call, write, close, end } = run({ before: ["docs/CLAUDE.md"] });
    fs.writeText(`${ROOT}/docs/CLAUDE.md`, "u".repeat(900));
    close("lib/CLAUDE.md", ["lib/CLAUDE.md"], "k".repeat(900), false);
    // Changed on purpose: 400 bytes from the coder's entry size and 300 of the writer's own are 700 together, 400 over the limit of 300.
    write("lib/CLAUDE.md", "k".repeat(1300));
    write("src/CLAUDE.md", "m".repeat(300));
    call("memory.6", "UPDATED", "lib/CLAUDE.md, src/CLAUDE.md");
    const out = end(call("memory.7", "UPDATED", "lib/CLAUDE.md, src/CLAUDE.md").stdout);
    assert.deepEqual(git.restores, [["src/CLAUDE.md"]]);
    assert.equal(fs.readText(`${ROOT}/lib/CLAUDE.md`), "k".repeat(900));
    assert.equal(fs.readText(`${ROOT}/docs/CLAUDE.md`), "u".repeat(900));
    assert.ok(!fs.removed.includes(`${ROOT}/docs/CLAUDE.md`));
    assert.match(
      out,
      /\n- memory \| 400 bytes over the limit after the retry, the nodes are restored to HEAD, those a coder of this run changed to their state before the writers, any changed before the run left as they are\nStage 1 is not committed\.\n/,
    );
  });

  it("a coder's file absent on entering the writers step is removed on restore", () => {
    const { fs, git, call, write } = run();
    git.heads.set("lib/CLAUDE.md", 50);
    call("start", "r1");
    git.dirtyPaths.push("lib/CLAUDE.md");
    // No commit of the coder steps is made: the deletion is still in the tree on entering the writers step.
    call("stage1.1", "DONE", "lib/CLAUDE.md");
    call("commit.2", "DONE");
    call("tests.3", "DONE");
    call("commit.4", "DONE");
    call("review.5", "FOUND", "1 0");
    // Changed on purpose: the file counts whole against the limit of 300, so 700 bytes is 400 over.
    write("lib/CLAUDE.md", "w".repeat(700));
    assert.match(call("memory.6", "UPDATED", "lib/CLAUDE.md").stdout, /take off: 400 bytes\n$/);
    call("memory.7", "UPDATED", "lib/CLAUDE.md");
    assert.deepEqual(git.restores, []);
    assert.equal(fs.readText(`${ROOT}/lib/CLAUDE.md`), null);
    assert.ok(fs.removed.includes(`${ROOT}/lib/CLAUDE.md`));
  });

  it("END: suggestions and rule notes under their headers, a path outside what the writer may write noted, an emptied rule removed, the stage's commit and the writers' one", () => {
    const { fs, git, call, write, close } = run(bothRules);
    git.heads.set(RULE, RULE_TEXT.length);
    close("src/a.ts", ["src/a.ts"]);
    fs.writeText(`${DIR}/suggest.md`, "- Add the parser.\n");
    write("src/CLAUDE.md", "m");
    call("memory.5", "UPDATED", "src/CLAUDE.md, src/a.ts");
    fs.writeText(`${DIR}/rules.md`, `- ${RULE} | stale\n`);
    write(RULE, "");
    // Changed on purpose: one commit at the close, the writers' files, the removed rule among them, and the outcome; the stage has its own.
    call("rules.6", "UPDATED", RULE);
    assert.equal(call("finalize.7", "DONE").stdout, `SKILL: viber:commit | id: commit.8\nsrc/CLAUDE.md ${RULE} ${OUTCOME}\n`);
    assert.ok(fs.removed.includes(`${ROOT}/${RULE}`));
    git.dirtyPaths = [];
    git.head = () => "2222222bbbb";
    assert.equal(
      call("commit.8", "DONE").stdout,
      [
        "END",
        "Stages done: 1 of 1.",
        // Changed on purpose: the sentence after the final test run.
        "The final test run is done: the test files the change touched ran and what the change broke was fixed.",
        `Review findings: 1, important: 0. Review file: ${ROOT}/.temp/viber/s1/code-review/review.md`,
        "No finding needed a fix.",
        "- memory | suggested for the root CLAUDE.md and the project documents:",
        "  - Add the parser.",
        "- memory | updated | src/CLAUDE.md",
        "- memory | left in the tree, outside what this step may write | src/a.ts",
        "- rules | notes:",
        `  - ${RULE} | stale`,
        `- rules | updated | ${RULE}`,
        "Stage 1 is committed: 1111111.",
        "The writers' files are committed: 2222222.",
        // Changed on purpose: the build time and the stages' times close END.
        ...stageTimes("1. Only | 0 s"),
        "",
      ].join("\n"),
    );
  });

  it("END: the hint closes the lines after the commits of the stage and of the writers", () => {
    const yaml = "branching:\n  types:\n    feature:\n      base: main\n      name: feature/{slug}\n      target: main\n";
    const { fs, git, call, write, close } = run({ disk: { [`${ROOT}/.claude/viber.yml`]: yaml } });
    git.branchName = "feature/thing";
    fs.writeText(PLAN, "Issue: 7\n\n## 1. Only\n");
    close("src/a.ts", ["src/a.ts"]);
    write("src/CLAUDE.md", "m");
    call("memory.5", "UPDATED", "src/CLAUDE.md");
    assert.match(call("finalize.6", "DONE").stdout, /id: commit\.7\n/);
    git.dirtyPaths = [];
    git.head = () => "2222222bbbb";
    const end = call("commit.7", "DONE").stdout.trimEnd().split("\n");
    assert.deepEqual(end.slice(-7), ["The writers' files are committed: 2222222.", ...stageTimes("1. Only | 0 s"), "The branch feature/thing is ready for a pull request. Run:", "/viber:pr-create #7"]);
  });
});

describe("runSimple, the check-writer on the checks reported as outdated", () => {
  const RUNNER = ".claude/checks/run.test.mts";
  const FOO = ".claude/checks/defs/no-foo.mts";
  const BAR = ".claude/checks/defs/no-bar.mts";
  const YAML = `${ROOT}/.claude/viber.yml`;
  const LEFT = "The check no-foo is outdated and was left as it is";
  const at = (path: string): string => `${ROOT}/${path}`;
  const ruleFile = (id: string): string => `.claude/rules/viber/check-${id}.md`;
  const FOO_RULE = ruleFile("no-foo");
  const BAR_RULE = ruleFile("no-bar");
  /** The text of a rule file; `**` is the `files` of a check of the fake runner that states none. */
  const ruleText = (line = "Never foo.", paths = "**"): string => `---\npaths: ${paths}\n---\n${line}\n`;

  /** A one-stage run whose stage wrote `report`, that no-foo is outdated by default, which the code violates, its rule file beside it; `review` awaited. */
  function atReview(files: Record<string, string> = {}, before: string[] = [], report = "OUTDATED | no-foo | the plan orders foo\n") {
    const fs = fakeFs({ [PLAN]: "Facts.\n\n## 1. Only\n", [at(RUNNER)]: "runner", [at(FOO)]: "violated", [at(FOO_RULE)]: ruleText(), ...files });
    const git = fakeGit([], { [RUNNER]: 1, [FOO]: 1, [BAR]: 1 });
    // Every file of a check, and every viber rule, that differs from its text of now counts as dirty, as git has it.
    const head = new Map(fs.files);
    git.dirty = (_root, paths) =>
      [...new Set([...before, ...[...head.keys(), ...fs.files.keys()].filter((path) => (path.startsWith(at(".claude/checks/")) || path.startsWith(at(".claude/rules/viber/"))) && head.get(path) !== fs.files.get(path)).map((path) => path.slice(ROOT.length + 1))])].filter((path) =>
        paths.some((each) => each === "." || path === each || path.startsWith(`${each}/`)),
      );
    const call = (...args: string[]) => runSimple([PLAN, "s1", ...args], ROOT, { fs, git, runner: fakeRunner(fs), tree: { root: () => ROOT, files: () => [...fs.files.keys()].filter((path) => path.startsWith(at(".claude/rules/"))).map((path) => path.slice(ROOT.length + 1)) }, now: () => new Date(2026, 10, 28, 15, 4, 5) }).stdout;
    call("start", "r1");
    fs.writeText(`${DIR}/report/stage1.1.md`, report);
    const outs = [call("stage1.1", "DONE"), call("tests.2", "DONE")];
    return { fs, git, call, outs };
  }

  /** The same run with the check-writer awaited, its block in `out`. */
  function sent(files: Record<string, string> = {}, before: string[] = []) {
    const each = atReview(files, before);
    const out = each.call("review.3", "FOUND", "0 0");
    assert.match(out, /DISPATCH: viber:check-writer \| id: checks\.4\n/);
    return { ...each, out };
  }

  /** One return of the writer, which left `text` in no-foo (null: removed with its rule file) and `note` in its note. */
  function back(run: ReturnType<typeof sent>, id: string, text: string | null, note: string, word = "DONE", ...named: string[]): string {
    if (text === null) for (const path of [FOO, FOO_RULE]) run.fs.files.delete(at(path));
    else run.fs.writeText(at(FOO), text);
    run.fs.writeText(`${DIR}/checks.md`, note);
    return run.call(id, word, ...named);
  }

  const outcome = (run: ReturnType<typeof atReview>): string => run.fs.readText(at(OUTCOME)) ?? "";

  /** The rest of the run after `out`: the paths of its one commit and END. */
  function closed(run: ReturnType<typeof atReview>, out: string): { commit: string[]; end: string[] } {
    const asked = run.call(/id: (finalize\.\d+)\n/.exec(out)![1], "DONE");
    const [, id, paths] = /^SKILL: viber:commit \| id: (commit\.\d+)\n(.*)\n$/.exec(asked)!;
    const end = run.call(id, "DONE");
    assert.match(end, /^END\n/);
    return { commit: paths.split(" "), end: end.trimEnd().split("\n") };
  }

  it("is sent once after the last coder step, never earlier, with each report in its brief and an entry in the task list", () => {
    const run = sent();
    assert.ok(run.outs.every((out) => !out.includes("check-writer")));
    assert.match(run.outs[0], /\npending \| Settle outdated checks\n/);
    assert.match(run.out, /\nin_progress \| Settle outdated checks\n/);
    assert.ok(run.out.endsWith(`id: checks.4\nprompts: ${DIR}/prompts/checks.4.md\nbrief: ${DIR}/checks-brief.md\n`));
    assert.equal(
      run.fs.readText(`${DIR}/checks-brief.md`),
      [`root: ${ROOT}`, `runner: ${at(RUNNER)}`, `spec: ${PLAN}`, `changes: ${DIR}/checks-changes.md`, "outdated: no-foo | the plan orders foo", `note: ${DIR}/checks.md`, ""].join("\n"),
    );
    assert.match(back(run, "checks.4", "allows foo", "ruled: no-foo | corrected | known: 0 | a\n"), /^TASKS\ncompleted \| Settle outdated checks\nin_progress \| Finalize\n\nDISPATCH: viber:finalizer/);
  });

  describe("beside the memory writer", () => {
    /** The writers awaited, memory as `memory.4`; the extension `ext-a` follows them. */
    function beside(files: Record<string, string> = {}) {
      const run = atReview({ [YAML]: "build:\n  extensions:\n    ext-a:\n", [at(".claude/agents/ext-a.md")]: "agent", ...files });
      run.git.changesText = "M\tlib/x.ts\n";
      return { ...run, out: run.call("review.3", "FOUND", "0 0") };
    }

    it("without a rules writer is sent with it, awaited alone once memory is back, before the extensions", () => {
      const run = beside();
      assert.match(run.out, /\nin_progress \| Settle outdated checks\n(.*\n)*DISPATCH: viber:memory-writer \| id: memory\.4\n(.*\n)*DISPATCH: viber:check-writer \| id: checks\.5\n/);
      const next = run.call("memory.4", "NONE");
      assert.doesNotMatch(next, /DISPATCH/);
      assert.match(back(run, "checks.5", "allows foo", "ruled: no-foo | corrected | known: 0 | a\n"), /DISPATCH: ext-a /);
    });

    it("with a rules writer is sent on its return, memory still at work", () => {
      const run = beside({ [at(".claude/rules/viber/a.md")]: "---\npaths:\n  - lib/**\n---\nA rule.\n" });
      assert.match(run.out, /DISPATCH: viber:rules-writer \| id: rules\.5\n/);
      assert.doesNotMatch(run.out, /check-writer/);
      assert.match(run.call("rules.5", "NONE"), /\nin_progress \| Settle outdated checks\n\nDISPATCH: viber:check-writer \| id: checks\.6\n/);
    });

    it("back before memory: kept, judged on its return", () => {
      const run = beside();
      assert.equal(back(run, "checks.5", "allows foo", "ruled: no-foo | corrected | known: 0 | a\n"), "WAIT\n");
      assert.match(run.call("memory.4", "NONE"), /completed \| Settle outdated checks\n(.*\n)*DISPATCH: ext-a /);
      assert.ok(outcome(run).includes("- checks | corrected | no-foo | old violations: 0 | a\n"));
    });

    it("stopped before memory is back: its files go back after it", () => {
      const run = beside();
      run.fs.writeText(at(FOO), "allows foo");
      run.call("checks.5", "STOPPED");
      assert.match(run.call("memory.4", "NONE"), /DISPATCH: ext-a /);
      assert.equal(run.fs.readText(at(FOO)), "violated");
      assert.ok(outcome(run).includes("- checks | stopped by the user\n"));
    });
  });

  const unsent: Array<[string, (run: ReturnType<typeof atReview>) => void]> = [
    ["build.checks: false", ({ fs }) => void fs.writeText(YAML, "build:\n  checks: false\n")],
    ["no runner", ({ fs }) => void fs.files.delete(at(RUNNER))],
    ["a report naming no check", ({ fs }) => void fs.files.delete(at(FOO))],
  ];
  for (const [name, change] of unsent) {
    it(`${name}: not sent, the finalizer follows, the report left to the user`, () => {
      const run = atReview();
      change(run);
      const out = run.call("review.3", "FOUND", "0 0");
      assert.match(out, /DISPATCH: viber:finalizer/);
      assert.ok(closed(run, out).end.some((line) => line.startsWith(LEFT)));
    });
  }

  it("a stage that did not finish: not sent, though the runner is there and the switch on", () => {
    const run = atReview();
    run.call("start", "r1");
    run.fs.writeText(`${DIR}/report/stage1.1.md`, "OUTDATED | no-foo | the plan orders foo\n");
    run.call("stage1.1", "BLOCKED");
    assert.match(run.call("stage1.2", "BLOCKED"), /^END\nThe run is interrupted/);
  });

  it("a stop naming nothing at the check-writer: END, no step after it", () => {
    const run = sent();
    assert.equal(run.call("stop", ""), "STOP\nchecks.4\n");
    assert.match(run.call("checks.4", "STOPPED"), /^END\nThe run is interrupted and stays open\.\nThe user stopped the run\.\n/);
  });

  describe("on a resume in another session", () => {
    const DIR2 = `${ROOT}/.temp/viber/s2/simple`;
    const RULED = "ruled: no-foo | corrected | known: 0 | a\n";

    const session2 = ({ fs, git }: ReturnType<typeof atReview>) => (...args: string[]): string =>
      runSimple([at(OUTCOME.replace("outcome.md", "work/plan.md")), "s2", ...args], ROOT, { fs, git, runner: fakeRunner(fs), tree: { root: () => ROOT, files: () => [] }, now: () => new Date(2026, 10, 28, 15, 4, 5) }).stdout;

    it("the check-writer is judged against the checks from before its interrupted try, though another run cleared that session's directory", () => {
      const run = sent();
      run.fs.writeText(at(FOO), "half");
      run.call("stop", "");
      run.call("checks.4", "STOPPED");
      // As the start of another run in that session does.
      run.fs.remove(DIR);
      const again = session2(run);
      assert.deepEqual(again("start", "r2").match(/DISPATCH: .*/g), ["DISPATCH: viber:check-writer | id: checks.5"]);
      again("checks.5", "STOPPED");
      assert.equal(run.fs.readText(at(FOO)), "violated");
    });

    it("the corrected check of the interrupted try is committed", () => {
      const run = sent();
      run.fs.writeText(at(FOO), "allows foo");
      run.call("stop", "");
      run.call("checks.4", "STOPPED");
      const again = session2(run);
      again("start", "r2");
      run.fs.writeText(`${DIR2}/checks.md`, RULED);
      assert.match(again("checks.5", "DONE"), /id: finalize\.6\n/);
      assert.ok(again("finalize.6", "DONE").split(/\s/).includes(FOO));
    });

    it("interrupted in its correction it is handed the red log and its note, and a second red run undoes its work", () => {
      const run = sent();
      back(run, "checks.4", "violated a", RULED);
      run.call("stop", "");
      run.call("checks.5", "STOPPED");
      const again = session2(run);
      assert.ok(again("start", "r2").endsWith(`\nred: ${DIR2}/checks-red.log\n`));
      assert.match(run.fs.readText(`${DIR2}/checks-red.log`) ?? "", /check no-foo fails/);
      assert.equal(run.fs.readText(`${DIR2}/checks.md`), RULED);
      assert.match(again("checks.6", "DONE"), /id: finalize\.7\n/);
      assert.equal(run.fs.readText(at(FOO)), "violated");
    });

    /** Interrupted beside the memory writer once the check-writer had returned. */
    function returned() {
      const run = atReview();
      run.git.changesText = "M\tlib/x.ts\n";
      const out = run.call("review.3", "FOUND", "0 0");
      run.git.changesText = "";
      back({ ...run, out }, "checks.5", "allows foo", RULED);
      run.call("stop", "");
      run.call("memory.4", "STOPPED");
      return { ...run, again: session2(run) };
    }

    it("returned beside the interrupted memory writer it is not sent again and is judged after that one", () => {
      const run = returned();
      assert.deepEqual(run.again("start", "r2").match(/DISPATCH: .*/g), ["DISPATCH: viber:memory-writer | id: memory.6"]);
      assert.match(run.again("memory.6", "NONE"), /id: finalize\.7\n/);
      assert.ok(outcome(run).includes("- checks | corrected | no-foo | old violations: 0 | a\n"));
    });

    it("returned, and the copy of the checks gone with .temp/, it is sent again", () => {
      const run = returned();
      run.fs.remove(`${ROOT}/.temp`);
      assert.deepEqual(run.again("start", "r2").match(/DISPATCH: \S+/g), ["DISPATCH: viber:memory-writer", "DISPATCH: viber:check-writer"]);
    });
  });

  it("a lost check-writer is sent again, after a red run with its log; a second loss in a row interrupts the run", () => {
    const run = sent();
    assert.match(run.call("checks.4", "LOST"), /^DISPATCH: viber:check-writer \| id: checks\.5\nprompts: .*\nbrief: .*\n$/);
    assert.match(back(run, "checks.5", "violated a", "ruled: no-foo | corrected | known: 0 | a\n"), /id: checks\.6\n[^]*\nred: /);
    assert.match(run.call("checks.6", "LOST"), /id: checks\.7\n[^]*\nred: /);
    assert.match(run.call("checks.7", "LOST"), /^END\nThe run is interrupted and stays open\.\nThe step "checks" was not completed: its agent was lost twice in a row\.\n/);
  });

  it("corrected: the ruling with its old violations in the outcome, the file in the one commit after the finalizer, no command in END", () => {
    const run = sent();
    const out = back(run, "checks.4", "allows foo", "ruled: no-foo | corrected | known: 2 | the plan allows foo in lib\n");
    assert.ok(outcome(run).includes("- checks | corrected | no-foo | old violations: 2 | the plan allows foo in lib\n"));
    const { commit, end } = closed(run, out);
    assert.deepEqual(commit, [FOO, OUTCOME]);
    assert.ok(!end.some((line) => line.startsWith("The check no-foo")));
  });

  it("removed: the ruling in the outcome, the removal in the commit", () => {
    const run = sent();
    const out = back(run, "checks.4", null, "ruled: no-foo | removed | the plan ends the ban\n");
    assert.ok(outcome(run).includes("- checks | removed | no-foo | the plan ends the ban\n"));
    assert.deepEqual(closed(run, out).commit, [FOO, FOO_RULE, OUTCOME]);
  });

  it("kept although violated: not red, named in END, no gap", () => {
    const run = sent();
    const out = back(run, "checks.4", "violated", "ruled: no-foo | kept | foo still breaks the release\n");
    assert.ok(outcome(run).includes("- checks | kept although violated | no-foo | foo still breaks the release\n"));
    const { commit, end } = closed(run, out);
    assert.deepEqual(commit, [OUTCOME]);
    assert.ok(end.includes("The check no-foo was kept although the code violates it (foo still breaks the release)."));
    assert.ok(!end.some((line) => line.startsWith("/viber:intent")));
  });

  it("a red run: sent back once with its log, a green one after it stands", () => {
    const run = sent();
    const again = back(run, "checks.4", "violated still", "ruled: no-foo | corrected | known: 0 | a\n");
    assert.equal(again, `DISPATCH: viber:check-writer | id: checks.5\nprompts: ${DIR}/prompts/checks.5.md\nbrief: ${DIR}/checks-brief.md\nred: ${DIR}/checks-red.log\n`);
    assert.match(run.fs.readText(`${DIR}/checks-red.log`) ?? "", /check no-foo fails/);
    const out = back(run, "checks.5", "allows foo", "ruled: no-foo | corrected | known: 0 | b\n");
    assert.ok(outcome(run).includes("- checks | corrected | no-foo | old violations: 0 | b\n"));
    assert.deepEqual(closed(run, out).commit, [FOO, OUTCOME]);
  });

  it("red twice: its files as before its work, the user's own version of the check included, noted in the outcome and in END, the report left to the user", () => {
    const run = sent({ [at(FOO)]: "violated, the user's version" }, [FOO]);
    const added = ".claude/checks/data.json";
    run.fs.writeText(at(added), "{}");
    back(run, "checks.4", "violated a", "ruled: no-foo | corrected | known: 0 | a\n", "DONE", added);
    const out = back(run, "checks.5", "violated b", "ruled: no-foo | corrected | known: 0 | a\n");
    assert.equal(run.fs.readText(at(FOO)), "violated, the user's version");
    assert.equal(run.fs.readText(at(added)), null);
    assert.ok(outcome(run).includes(`the changes of the check-writer undone | ${added}, ${FOO} | failing: no-foo\n`));
    const { commit, end } = closed(run, out);
    assert.deepEqual(commit, [OUTCOME]);
    assert.ok(end.includes(`The checks failed after the correction of the check-writer too, so its changes were undone: ${added}, ${FOO}.`));
    assert.ok(end.some((line) => line.startsWith(LEFT)));
  });

  // Changed on purpose: what is red without its work is asked after it, so the check it breaks is one that needs its own.
  it("another check red without its work is not its fault; one it broke is", () => {
    const old = sent({ [at(BAR)]: "violated" });
    assert.match(back(old, "checks.4", "allows foo", "ruled: no-foo | corrected | known: 0 | a\n"), /viber:finalizer/);
    const broke = sent({ [at(BAR)]: "needs no-foo" });
    assert.match(back(broke, "checks.4", null, "ruled: no-foo | removed | a\n"), /viber:check-writer/);
  });

  it("what it changed without ruling so goes back before the run, the runner too", () => {
    const run = sent({ [at(BAR)]: "fine" });
    run.fs.writeText(at(RUNNER), "always green");
    run.fs.writeText(at(BAR), "weaker");
    back(run, "checks.4", "allows foo", "ruled: no-foo | kept | a\n", "DONE", BAR);
    assert.deepEqual([RUNNER, BAR, FOO].map((path) => run.fs.readText(at(path))), ["runner", "fine", "violated"]);
    assert.ok(outcome(run).includes("- checks | kept although violated | no-foo | a\n"));
  });

  it("a file of the user from before the build and one changed beside the writer stay out of the commit", () => {
    const run = sent({ [at(BAR)]: "fine" }, [FOO]);
    run.fs.writeText(at(BAR), "the user's parallel edit");
    const out = back(run, "checks.4", "allows foo", "ruled: no-foo | corrected | known: 0 | a\n");
    const { commit, end } = closed(run, out);
    assert.deepEqual(commit, [OUTCOME]);
    assert.equal(run.fs.readText(at(BAR)), "the user's parallel edit");
    assert.ok(end.includes(`Left uncommitted, changed before the run too: ${FOO}`));
  });

  it("stopped by the user: its files as before, the report left to the user, a gap as any stopped writer", () => {
    const run = sent();
    const out = back(run, "checks.4", "allows foo", "ruled: no-foo | corrected | known: 0 | a\n", "STOPPED");
    assert.equal(run.fs.readText(at(FOO)), "violated");
    assert.match(outcome(run), /\n- checks \| stopped by the user\n/);
    const { commit, end } = closed(run, out);
    assert.deepEqual(commit, [OUTCOME]);
    assert.ok(end.includes("- checks | stopped by the user") && end.some((line) => line.startsWith(LEFT)));
    assert.equal(end.at(-1), `/viber:intent ${OUTCOME}`);
  });

  describe("a check and its rule file", () => {
    const CORRECTED = "ruled: no-foo | corrected | known: 0 | a\n";
    const LONG = `Never ${"o".repeat(145)}`;

    it("a corrected check and its corrected rule file go into one commit, neither noted as outside", () => {
      const run = sent();
      run.fs.writeText(at(FOO_RULE), ruleText("Never foo.", "lib/**"));
      const out = back(run, "checks.4", "files: lib/**", CORRECTED, "DONE", `${FOO}, ${FOO_RULE}`);
      assert.doesNotMatch(outcome(run), /outside what this step may write/);
      const { commit, end } = closed(run, out);
      assert.deepEqual(commit, [FOO, FOO_RULE, OUTCOME]);
      assert.ok(!end.some((line) => line.includes("outside what this step may write")));
    });

    const wrongs: Array<[string, string | null, RegExp]> = [
      ["no rule file", null, /^check no-foo fails: it has no rule file/m],
      ["other `paths:` than its `files`", ruleText("Never foo.", "lib/**"), /^check no-foo fails: the `paths:` differ/m],
      ["a line of 151 bytes", ruleText(LONG), /^check no-foo fails: the text must be one line/m],
    ];
    for (const [name, rule, line] of wrongs) {
      it(`a corrected check with ${name} on a green runner: sent back once with the mismatch in its log, then committed`, () => {
        const run = sent();
        if (rule === null) run.fs.files.delete(at(FOO_RULE));
        else run.fs.writeText(at(FOO_RULE), rule);
        assert.match(back(run, "checks.4", "allows foo", CORRECTED), /^DISPATCH: viber:check-writer \| id: checks\.5\nprompts: .*\n.*\nred: /);
        assert.match(run.fs.readText(`${DIR}/checks-red.log`) ?? "", line);
        run.fs.writeText(at(FOO_RULE), ruleText("Never foo again."));
        assert.deepEqual(closed(run, back(run, "checks.5", "allows foo", CORRECTED)).commit, [FOO, FOO_RULE, OUTCOME]);
      });
    }

    it("a second mismatch puts both files of the pair back and commits neither", () => {
      const run = sent();
      run.fs.writeText(at(FOO_RULE), ruleText(LONG));
      back(run, "checks.4", "allows foo", CORRECTED);
      const out = back(run, "checks.5", "allows foo", CORRECTED);
      assert.deepEqual([FOO, FOO_RULE].map((path) => run.fs.readText(at(path))), ["violated", ruleText()]);
      assert.ok(outcome(run).includes(`the changes of the check-writer undone | ${FOO}, ${FOO_RULE} | failing: no-foo\n`));
      assert.deepEqual(closed(run, out).commit, [OUTCOME]);
    });

    it("a mismatch from before the writer on a check it does not settle sends nobody back", () => {
      const other = sent({ [at(BAR)]: "fine" });
      assert.match(back(other, "checks.4", "allows foo", CORRECTED), /DISPATCH: viber:finalizer/);
      const kept = sent({ [at(FOO_RULE)]: ruleText(LONG) });
      assert.match(back(kept, "checks.4", "violated", "ruled: no-foo | kept | a\n"), /DISPATCH: viber:finalizer/);
    });

    it("the rule file of a check it may not change goes back with that check, another viber rule it names is not committed", () => {
      const OTHER = ".claude/rules/viber/lib.md";
      const run = sent({ [at(BAR)]: "fine", [at(BAR_RULE)]: ruleText("Never bar."), [at(OTHER)]: "old" });
      run.fs.writeText(at(BAR), "weaker");
      run.fs.writeText(at(BAR_RULE), ruleText("Bar at will."));
      run.fs.writeText(at(OTHER), "new");
      const out = back(run, "checks.4", "allows foo", CORRECTED, "DONE", `${BAR_RULE}, ${OTHER}`);
      assert.deepEqual([BAR, BAR_RULE].map((path) => run.fs.readText(at(path))), ["fine", ruleText("Never bar.")]);
      assert.ok(outcome(run).includes(`- checks | not committed, outside what this step may write | ${OTHER}\n`));
      assert.deepEqual(closed(run, out).commit, [FOO, OUTCOME]);
    });

    it("a check whose rule file the user had changed before the run stays out of the commit with it", () => {
      const run = sent({}, [FOO_RULE]);
      const out = back(run, "checks.4", "allows foo", CORRECTED);
      assert.ok(outcome(run).includes(`- checks | not committed, the other file of its pair is the user's before the run | ${FOO}\n`));
      assert.deepEqual(closed(run, out).commit, [OUTCOME]);
    });
  });

  describe("on the findings of the review", () => {
    const REGISTER = ".claude/checks/findings.md";
    const THIS = "2026-11-28-15-04-05_only-P1";
    const WRONG = "- important | src/a.ts:3 | no await\n  Fix: await it.\n";
    const lineOf = (name: string): string => `- ${name} | a.ts | 2026-01-01 | old-P1`;
    const checkOf = (id: string): string => `.claude/checks/defs/${id}.mts`;
    const HELD = ["a", "b", "c"].map((name) => `${lineOf(name)}\n`).join("");

    /** A run with no check reported as outdated whose review wrote `review`; `review` awaited. */
    function reviewed(files: Record<string, string> = {}, review = WRONG) {
      const run = atReview(files, [], "");
      run.fs.writeText(`${ROOT}/.temp/viber/s1/code-review/review.md`, review);
      return run;
    }

    /** The same run past the fix, the check-writer awaited as `checks.5`. */
    function found(files: Record<string, string> = {}, review = WRONG) {
      const run = reviewed(files, review);
      run.call("review.3", "FOUND", "1 1");
      const out = run.call("fix.4", "DONE");
      assert.match(out, /DISPATCH: viber:check-writer \| id: checks\.5\n/);
      return { ...run, out };
    }

    /** One return of the writer with the checks `made` (id to text) in the tree, the rule file of each new one beside it and not named; no-foo is left alone. */
    function wrote(run: ReturnType<typeof found>, made: Record<string, string>, note: string, id = "checks.5"): string {
      for (const [check, text] of Object.entries(made)) {
        run.fs.writeText(at(checkOf(check)), text);
        if (!run.fs.exists(at(ruleFile(check)))) run.fs.writeText(at(ruleFile(check)), ruleText());
      }
      return back(run, id, "violated", note, "DONE", Object.keys(made).map(checkOf).join(","));
    }

    it("is sent with no report, each finding but the nits in its brief once, the register and the name of the build", () => {
      const run = found({}, `${WRONG}- nit | src/b.ts:1 | a name\n- pre_existing | - | no timeout\n${WRONG}`);
      assert.match(run.out, /\nin_progress \| Settle outdated checks\n/);
      const brief = (run.fs.readText(`${DIR}/checks-brief.md`) ?? "").split("\n");
      assert.deepEqual(brief.slice(4), [`findings: ${DIR}/checks-findings.md`, `register: ${at(REGISTER)}`, `build: ${THIS}`, `note: ${DIR}/checks.md`, ""]);
      assert.equal(run.fs.readText(`${DIR}/checks-findings.md`), `${WRONG}- pre_existing | - | no timeout\n`);
    });

    it("a review that gave no numbers: the findings of its file count all the same", () => {
      assert.match(reviewed().call("review.3", "FOUND"), /DISPATCH: viber:check-writer/);
    });

    it("nits alone: not sent", () => {
      assert.match(reviewed({}, "- nit | src/b.ts:1 | a name\n").call("review.3", "FOUND", "1 0"), /DISPATCH: viber:finalizer/);
    });

    it("a class named: its line in the register, in the one commit after the finalizer; a check for a class of no other build goes back", () => {
      const run = found();
      const out = wrote(run, { "no-a": "fine" }, "class: a | src/a.ts:3\nrecurring: a | written | no-a | known: 0\n");
      assert.match(run.fs.readText(at(REGISTER)) ?? "", new RegExp(`\n- a \\| src/a\\.ts \\| 2026-11-2\\d \\| ${THIS}\n$`));
      assert.equal(run.fs.readText(at(checkOf("no-a"))), null);
      assert.deepEqual(closed(run, out).commit, [REGISTER, OUTCOME]);
    });

    it("a class that recurs: its proven check is committed with the register its line left, and named in the outcome with its old violations", () => {
      const run = found({ [at(REGISTER)]: HELD });
      const out = wrote(run, { "no-a": "fine" }, "class: a | src/a.ts\nrecurring: a | written | no-a | known: 4\n");
      assert.equal(run.fs.readText(at(REGISTER)), `${lineOf("b")}\n${lineOf("c")}\n`);
      assert.ok(outcome(run).includes("- checks | written for a recurring problem | no-a | a | old violations: 4\n"));
      assert.deepEqual(closed(run, out).commit, [checkOf("no-a"), ruleFile("no-a"), REGISTER, OUTCOME]);
    });

    it("a line the writer put into the register itself makes no recurrence", () => {
      const run = found();
      run.fs.writeText(at(REGISTER), `${lineOf("a")}\n`);
      run.fs.writeText(at(checkOf("no-a")), "fine");
      back(run, "checks.5", "violated", "class: a | src/a.ts\nrecurring: a | written | no-a | known: 0\n", "DONE", `${REGISTER},${checkOf("no-a")}`);
      assert.equal(run.fs.readText(at(checkOf("no-a"))), null);
    });

    it("refused: the line stays, the outcome gives the reason", () => {
      const run = found({ [at(REGISTER)]: HELD });
      const out = wrote(run, {}, "class: a | src/a.ts\nrecurring: a | refused | a type already catches it\n");
      assert.equal(run.fs.readText(at(REGISTER)), HELD);
      assert.ok(outcome(run).includes("- checks | no check for a recurring problem | a | a type already catches it\n"));
      assert.deepEqual(closed(run, out).commit, [OUTCOME]);
    });

    it("a third new check goes back and its class keeps its line", () => {
      const run = found({ [at(REGISTER)]: HELD });
      wrote(run, { "no-a": "fine", "no-b": "fine", "no-c": "fine" }, ["a", "b", "c"].map((name) => `class: ${name} | src/a.ts\nrecurring: ${name} | written | no-${name} | known: 0\n`).join(""));
      assert.deepEqual(["no-a", "no-b", "no-c"].map((id) => run.fs.readText(at(checkOf(id)))), ["fine", "fine", null]);
      assert.equal(run.fs.readText(at(ruleFile("no-c"))), null);
      assert.equal(run.fs.readText(at(REGISTER)), `${lineOf("c")}\n`);
      assert.ok(outcome(run).includes("- checks | no check for a recurring problem | c | no-c taken back"));
    });

    it("red: sent back once; red again: the check goes back and the line stays", () => {
      const run = found({ [at(REGISTER)]: HELD });
      const note = "class: a | src/a.ts\nrecurring: a | written | no-a | known: 0\n";
      assert.match(wrote(run, { "no-a": "violated" }, note), /id: checks\.6\nprompts: .*\n.*\nred: /);
      wrote(run, { "no-a": "violated" }, note, "checks.6");
      assert.equal(run.fs.readText(at(checkOf("no-a"))), null);
      assert.equal(run.fs.readText(at(REGISTER)), HELD);
      assert.doesNotMatch(outcome(run), /written for a recurring problem/);
    });

    it("a check that was there and catches it, untouched: the line leaves", () => {
      const run = found({ [at(REGISTER)]: HELD, [at(BAR)]: "fine" });
      wrote(run, {}, "class: a | src/a.ts\nrecurring: a | covered | no-bar\n");
      assert.equal(run.fs.readText(at(REGISTER)), `${lineOf("b")}\n${lineOf("c")}\n`);
      assert.ok(outcome(run).includes("- checks | a recurring problem is already caught | no-bar | a\n"));
    });

    it("a check that was there, widened before a red run: it goes back and the line stays after the second return too", () => {
      const run = found({ [at(REGISTER)]: HELD, [at(BAR)]: "fine" });
      const note = "class: a | src/a.ts\nrecurring: a | covered | no-bar\nclass: b | src/a.ts\nrecurring: b | written | no-b | known: 0\n";
      wrote(run, { "no-bar": "wider", "no-b": "violated" }, note);
      wrote(run, { "no-b": "fine" }, note, "checks.6");
      assert.equal(run.fs.readText(at(BAR)), "fine");
      assert.equal(run.fs.readText(at(REGISTER)), `${lineOf("a")}\n${lineOf("c")}\n`);
      assert.ok(outcome(run).includes("- checks | no check for a recurring problem | a | the change to no-bar taken back"));
    });

    for (const [name, change] of unsent.slice(0, 2)) {
      it(`${name}: no writer, no register`, () => {
        const run = reviewed();
        change(run);
        run.call("review.3", "FOUND", "1 1");
        assert.match(run.call("fix.4", "DONE"), /DISPATCH: viber:finalizer/);
        assert.equal(run.fs.readText(at(REGISTER)), null);
      });
    }

    // Changed on purpose: the steps after a fix that did not finish run as ever.
    it("a fix that did not finish: the writer is sent all the same", () => {
      const run = reviewed();
      run.call("review.3", "FOUND", "1 1");
      run.call("fix.4", "BLOCKED");
      assert.match(run.call("fix.5", "BLOCKED"), /DISPATCH: viber:check-writer/);
    });
  });
});

describe("runSimple, the finished changes of before the year directories", () => {
  const A = "docs/specs/2026-01-01-00-00-00_a";
  const NEW = "docs/specs/2026/2026-01-01-00-00-00_a";
  const LINE = "Moved to the directory of their year: 1 changes.";
  const files = { [`${A}/P1/outcome.md`]: `Phases: ${A}/phases.md\n`, "docs/adr/1.md": `${A}\n`, "docs/adr/a b.md": `${A}\n` };
  const disk = Object.fromEntries(Object.entries(files).map(([path, text]) => [`${ROOT}/${path}`, text]));

  /** A run up to its finalizer; the outcome it wrote differs from HEAD. */
  function finalizing(before: string[] = []) {
    const ran = run({ files: Object.keys(files), disk, before });
    const id = /id: (finalize\.\d+)/.exec(ran.close())![1];
    ran.git.dirtyPaths.push(OUTCOME);
    return { ...ran, id };
  }

  it("move into the last commit as the one path docs/<specifications>, with the files outside it that name them; one the commit skill cannot take stays", () => {
    const { fs, git, call, end, id } = finalizing();
    const out = call(id, "DONE").stdout;
    assert.match(out, /^SKILL: viber:commit \| id: commit\.\d+\ndocs\/adr\/1\.md docs\/specs\n$/);
    assert.equal(fs.readText(`${ROOT}/${NEW}/P1/outcome.md`), `Phases: ${NEW}/phases.md\n`);
    assert.equal(fs.readText(`${ROOT}/docs/adr/1.md`), `${NEW}\n`);
    assert.equal(fs.readText(`${ROOT}/docs/adr/a b.md`), `${A}\n`);
    git.dirtyPaths = [];
    assert.ok(end(out).split("\n").includes(LINE));
  });

  it("stay while a file of nobody's lies uncommitted below docs/<specifications>", () => {
    const { fs, call, end, id } = finalizing(["docs/specs/mine.md"]);
    const out = call(id, "DONE").stdout;
    assert.match(out, new RegExp(`\\n${OUTCOME}\\n$`));
    assert.ok(fs.exists(`${ROOT}/${A}`));
    assert.ok(!end(out).includes(LINE));
  });

  it("stay when the run is interrupted: its work directory still lies below docs/<specifications>", () => {
    const { fs, call } = run({ files: Object.keys(files), disk });
    call("start", "r1");
    assert.match(call("stage1.1", "STOPPED").stdout, /^END\n/);
    assert.ok(fs.exists(`${ROOT}/${A}`));
  });

  it("a call killed after the first move: the finalizer's return taken again finishes them", () => {
    const { fs, git, call, id } = finalizing();
    const move = fs.move;
    fs.move = (from, to) => {
      move(from, to);
      throw new Error("killed");
    };
    assert.throws(() => call(id, "DONE"), /killed/);
    fs.move = move;
    git.dirtyPaths.push(`${A}/P1/outcome.md`, `${NEW}/P1/outcome.md`);
    assert.match(call(id, "DONE").stdout, /\ndocs\/adr\/1\.md docs\/specs\n$/);
    assert.equal(fs.readText(`${ROOT}/${NEW}/P1/outcome.md`), `Phases: ${NEW}/phases.md\n`);
  });
});
