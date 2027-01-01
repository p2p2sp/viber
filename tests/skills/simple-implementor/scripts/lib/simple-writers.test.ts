/*
 * runSimple at its close: no rules writer, the change list it hands on, the
 * states an earlier version saved with its memory and rules writers, the
 * check-writer on the checks reported as outdated, and the findings log.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { runSimple } from "../../../../../viber/skills/simple-implementor/scripts/lib/simple-run.ts";
import { fakeFs, fakeGit, fakeRunner, ROOT } from "../../../../fake-ports.ts";

const PLAN = "/plans/plan.md";
const DIR = `${ROOT}/.temp/viber/s1/simple`;
const YAML = `${ROOT}/.claude/viber.yml`;
const RULE = ".claude/rules/viber/src.md";
const RULE_TEXT = '---\npaths:\n  - "src/**"\n---\n\n# Src\n';
const OUTCOME = "docs/specs/2026/2026-11-28-15-04-05_only/P1/outcome.md";
const WORK = `${ROOT}/${OUTCOME.replace("outcome.md", "work")}`;
const STATE = `${WORK}/state.json`;

/**
 * A one-stage run with `before` dirty at start; `close` returns the review with no finding above nit, so the last
 * steps are entered. With `made` each commit of a coder step is made; without, HEAD stays and the coder's files are still dirty there.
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

/** The state file as an earlier version left it: the fields it alone wrote, `more` over them. */
function age(fs: ReturnType<typeof fakeFs>, more: object = {}, file = STATE): void {
  fs.writeText(file, JSON.stringify({ ...JSON.parse(fs.readText(file) ?? ""), kept: [], gone: [], overruns: { memory: 0, rules: 0 }, ...more }));
}

/** The calls of session s2 that take the run on. */
const session2 = ({ fs, git }: Pick<ReturnType<typeof run>, "fs" | "git">) => (...args: string[]): string =>
  runSimple([`${WORK}/plan.md`, "s2", ...args], ROOT, { fs, git, runner: fakeRunner(fs), tree: { root: () => ROOT, files: () => [RULE] }, now: () => new Date(2026, 10, 28, 15, 4, 5) }).stdout;

const EXT = { [`${ROOT}/.claude/agents/ext-a.md`]: "agent", [YAML]: "build:\n  extensions:\n    ext-a:\n" };

describe("runSimple after the last coder step", () => {
  it("a changed file a rule matches: no memory and no rules writer and no entry for either, the extensions at once", () => {
    const { fs, call, close } = run({ files: [RULE], disk: { [`${ROOT}/${RULE}`]: RULE_TEXT, ...EXT } });
    const out = close("src/a.ts", ["src/a.ts"]);
    assert.equal(out.split("\n\n")[0], "TASKS\ncompleted | Code review\ncompleted | Fix review findings\nin_progress | Run extensions");
    assert.deepEqual(out.match(/DISPATCH: .*/g), ["DISPATCH: ext-a | id: ext.ext-a.5"]);
    assert.equal(fs.readText(`${DIR}/ext-changes.md`), "A\tsrc/a.ts\n");
    assert.match(call("ext.ext-a.5", "NONE").stdout, /DISPATCH: viber:finalizer/);
    assert.equal(fs.readText(`${DIR}/outcome-changes.md`), "A\tsrc/a.ts\n");
  });

  for (const value of ["true", "false", "nonsense"])
    it(`build.rules: ${value} changes nothing`, () => {
      const files = { [`${ROOT}/${RULE}`]: RULE_TEXT };
      const plain = run({ files: [RULE], disk: files }).close("src/a.ts", ["src/a.ts"]);
      const { close } = run({ files: [RULE], disk: { ...files, [YAML]: `build:\n  rules: ${value}\n` } });
      assert.equal(close("src/a.ts", ["src/a.ts"]), plain);
      assert.match(plain, /DISPATCH: viber:finalizer \| id: finalize\.5\n/);
    });

  it("the change list: not in before, or in before and reported in FILES; .temp/ dropped", () => {
    const { fs, git, close } = run({ before: ["mine.ts", "both.ts"] });
    git.heads.set("both.ts", 3);
    close("both.ts", ["both.ts", "src/a.ts", ".temp/viber/s1/x.md"]);
    assert.equal(fs.readText(`${DIR}/outcome-changes.md`), "A\tsrc/a.ts\nM\tboth.ts\n");
  });

  // Changed on purpose: the stages are committed before the list is taken, so it opens with what those commits hold.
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
    assert.equal(fs.readText(`${DIR}/outcome-changes.md`), "A\tsrc/a.ts\nA\tsrc/b.ts\nA\tsrc/c.ts\n");
  });
});

describe("runSimple, a state an earlier version saved", () => {
  const NODE = "src/CLAUDE.md";

  /** A run with the memory writer awaited as memory.5 and the rules writer as rules.6, each file of theirs in the tree. */
  function awaiting(files: Record<string, string> = {}) {
    const each = run({ files: [RULE], disk: { [`${ROOT}/${RULE}`]: RULE_TEXT, ...files } });
    each.git.heads.set(RULE, RULE_TEXT.length);
    each.close("src/a.ts", ["src/a.ts"]);
    each.git.changesText = "";
    age(each.fs, { step: "writers", open: "", seq: 6, waiting: ["memory.5", "rules.6"], outcome: undefined });
    each.write(NODE, "m");
    each.write(RULE, "");
    return each;
  }

  /** The run from the finalizer in `out` on: the paths of its closing commit and END. */
  function closed(call: (...args: string[]) => string, out: string): { paths: string; end: string } {
    const [, id, paths] = /^SKILL: viber:commit \| id: (commit\.\d+)\n(.*)\n$/.exec(call(/id: (finalize\.\d+)\n/.exec(out)![1], "DONE"))!;
    return { paths, end: call(id, "DONE") };
  }

  const untouched = ({ fs, git }: ReturnType<typeof run>) => {
    assert.deepEqual(git.restores, []);
    assert.deepEqual([NODE, RULE].map((path) => fs.readText(`${ROOT}/${path}`)), ["m", ""]);
  };

  for (const word of ["UPDATED", "NONE", "LOST", "STOPPED"])
    it(`awaiting both writers, each back with ${word}: nothing is sent for them, their files stay in the tree, in no commit and named by END`, () => {
      const each = awaiting();
      const call = (...args: string[]) => each.call(...args).stdout;
      assert.equal(call("rules.6", word, RULE), "WAIT\n");
      const out = call("memory.5", word, NODE);
      assert.deepEqual(out.match(/DISPATCH: .*/g), ["DISPATCH: viber:finalizer | id: finalize.7"]);
      const { paths, end } = closed(call, out);
      assert.equal(paths, OUTCOME);
      assert.match(end, new RegExp(`^END\n[^]*\nLeft uncommitted: ${NODE}, ${RULE}\n`));
      assert.ok(!end.includes("/viber:intent"));
      untouched(each);
    });

  for (const died of [false, true])
    it(`awaiting both writers, ${died ? "its session died" : "interrupted"}: the resume sends neither, the run ends with their files in no commit`, () => {
      const each = awaiting();
      if (!died) {
        assert.equal(each.call("stop", "").stdout, "STOP\nmemory.5\nrules.6\n");
        each.call("memory.5", "STOPPED");
        assert.match(each.call("rules.6", "STOPPED").stdout, /^END\nThe run is interrupted/);
      }
      const again = session2(each);
      const out = again("start", "r2");
      assert.deepEqual(out.match(/DISPATCH: \S+/g), ["DISPATCH: viber:finalizer"]);
      const { paths, end } = closed(again, out);
      assert.equal(paths, OUTCOME);
      assert.match(end, new RegExp(`^END\n[^]*\nLeft uncommitted: ${NODE}, ${RULE}\n`));
      untouched(each);
    });

  it("the final test run repeated on that resume commits its repair and none of the files of the writers", () => {
    const each = awaiting();
    each.edit("src/b.ts", "edited");
    const state = JSON.parse(each.fs.readText(STATE) ?? "");
    age(each.fs, { testedOn: { head: each.git.head(ROOT), dirty: {} }, changed: [...state.changed, NODE], updated: [NODE] });
    const again = session2(each);
    const tests = /id: (tests\.\d+)\n/.exec(again("start", "r2"))![1];
    each.edit("src/a.ts", "repaired");
    const asked = again(tests, "DONE", "src/a.ts").trimEnd().split("\n");
    assert.deepEqual(asked.at(-1)?.split(" ").filter((path) => !path.startsWith("docs/")), ["src/a.ts"]);
    assert.match(again(/id: (commit\.\d+)/.exec(asked.join("\n"))![1], "DONE"), /DISPATCH: viber:finalizer/);
  });

  it("past the writers with the files they named, one an extension reported among them: that one alone is committed", () => {
    const each = awaiting(EXT);
    age(each.fs, { step: "extensions", waiting: ["ext.ext-a.7"], updated: [NODE, RULE] });
    const call = (...args: string[]) => each.call(...args).stdout;
    const { paths } = closed(call, call("ext.ext-a.7", "WRITTEN", NODE));
    assert.equal(paths, `${NODE} ${OUTCOME}`);
  });

  /** The closing commit of an earlier version awaited as commit.8, the files of the writers in it; its state and what it owes as that version wrote them. */
  function committing() {
    const each = awaiting();
    each.call("memory.5", "NONE");
    each.git.heads.set(STATE.slice(ROOT.length + 1), 1);
    const out = each.call("rules.6", "NONE").stdout;
    each.call(/id: (finalize\.\d+)\n/.exec(out)![1], "DONE");
    const paths = [NODE, RULE, OUTCOME, STATE.slice(ROOT.length + 1)];
    age(each.fs, { commit: paths }, `${DIR}/state.json`);
    const file = `${ROOT}/.temp/viber/${OUTCOME.split("/").slice(-3, -1).join("-")}/close.json`;
    each.fs.writeText(file, JSON.stringify({ ...JSON.parse(each.fs.readText(file) ?? ""), paths }));
    return each;
  }

  it("its closing commit asked for once more is without the files of the writers", () => {
    const { call } = committing();
    assert.equal(call("commit.8", "DONE").stdout, `SKILL: viber:commit | id: commit.8\n${OUTCOME} ${STATE.slice(ROOT.length + 1)}\n`);
  });

  it("its closing commit made by another session is without the files of the writers, which END names", () => {
    const each = committing();
    const end = session2(each)("start", "r2");
    assert.deepEqual(each.git.commits.map(({ paths }) => paths), [[OUTCOME, STATE.slice(ROOT.length + 1)]]);
    assert.match(end, new RegExp(`^END\n[^]*\nLeft uncommitted: ${NODE}, ${RULE}\n`));
  });

  it("interrupted while the commit of the fix was awaited: the resume goes on after the fix", () => {
    const each = run();
    for (const args of [["start", "r1"], ["stage1.1", "DONE"], ["tests.2", "DONE"], ["review.3", "FOUND", "1 1"]]) each.call(...args);
    each.write("src/a.ts", "fixed");
    assert.match(each.call("fix.4", "DONE").stdout, /id: commit\.5\n/);
    each.call("stop", "");
    each.call("commit.5", "DONE");
    age(each.fs, { step: "writers" });
    assert.deepEqual(session2(each)("start", "r2").match(/DISPATCH: \S+/g), ["DISPATCH: viber:finalizer"]);
  });

  it("resumed right after a commit it awaited: a file of `kept` still differing from HEAD is none of `before`", () => {
    const each = run();
    for (const args of [["start", "r1"], ["stage1.1", "DONE"], ["tests.2", "DONE"], ["review.3", "FOUND", "1 1"]]) each.call(...args);
    each.write("src/a.ts", "fixed");
    each.edit("mine.ts", "mine");
    assert.match(each.call("fix.4", "DONE").stdout, /id: commit\.5\n/);
    each.edit(NODE, "m");
    age(each.fs, { kept: [NODE] });
    each.git.dirtyPaths = each.git.dirtyPaths.filter((path) => path !== "src/a.ts");
    each.git.head = () => "2222222bbbb";
    assert.deepEqual(session2(each)("start", "r2").match(/DISPATCH: \S+/g), ["DISPATCH: viber:finalizer"]);
    assert.deepEqual(JSON.parse(each.fs.readText(STATE) ?? "").before, ["mine.ts"]);
  });

  for (const step of ["stage", "tests", "review", "fix", "extensions", "finalize", "commit"])
    it(`at the step ${step}, awaited or resumed: it is read and completed`, () => {
      for (const resumed of [false, true]) {
        const each = run({ disk: EXT });
        const word = (id: string): string[] => (id.startsWith("review.") ? [id, "FOUND", "1 1"] : [id, "DONE"]);
        const idOf = (out: string): string => /(?:DISPATCH|SKILL): .* \| id: (\S+)\n/.exec(out)?.[1] ?? "";
        let call = (...args: string[]) => each.call(...args).stdout;
        let out = call("start", "r1");
        const stateFile = () => (each.fs.exists(`${DIR}/state.json`) ? `${DIR}/state.json` : STATE);
        while (JSON.parse(each.fs.readText(stateFile()) ?? "").step !== step) out = call(...word(idOf(out)));
        age(each.fs, {}, stateFile());
        if (resumed) {
          call = session2(each);
          out = call("start", "r2");
        }
        while (!out.startsWith("END\n")) {
          assert.notEqual(idOf(out), "", out);
          out = call(...word(idOf(out)));
        }
        assert.match(out, /^END\nStages done: 1 of 1\.\n/);
      }
    });
});

describe("runSimple, the check-writer on the checks reported as outdated", () => {
  const RUNNER = ".claude/checks/run.test.mts";
  const FOO = ".claude/checks/defs/no-foo.mts";
  const BAR = ".claude/checks/defs/no-bar.mts";
  const LEFT = "The check no-foo is outdated and was left as it is";
  const at = (path: string): string => `${ROOT}/${path}`;
  /** What an earlier version wrote beside the check no-foo. */
  const FOO_RULE = ".claude/rules/viber/check-no-foo.md";

  /** A one-stage run whose stage wrote `report`, that no-foo is outdated by default, which the code violates; `review` awaited. */
  function atReview(files: Record<string, string> = {}, before: string[] = [], report = "OUTDATED | no-foo | the plan orders foo\n") {
    const fs = fakeFs({ [PLAN]: "Facts.\n\n## 1. Only\n", [at(RUNNER)]: "runner", [at(FOO)]: "violated", ...files });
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

  /** One return of the writer, which left `text` in no-foo (null: removed) and `note` in its note. */
  function back(run: ReturnType<typeof sent>, id: string, text: string | null, note: string, word = "DONE", ...named: string[]): string {
    if (text === null) run.fs.files.delete(at(FOO));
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

  describe("beside the memory writer of an earlier version", () => {
    /** That writer awaited as `memory.4`, the check-writer as `checks.5`; the extension `ext-a` follows them. */
    function beside() {
      const run = atReview({ ...EXT, [at(".claude/rules/viber/a.md")]: "---\npaths:\n  - lib/**\n---\nA rule.\n" });
      run.git.changesText = "M\tlib/x.ts\n";
      const out = run.call("review.3", "FOUND", "0 0");
      assert.deepEqual(out.match(/DISPATCH: .*/g), ["DISPATCH: viber:check-writer | id: checks.4"]);
      age(run.fs, { step: "writers", open: "", seq: 5, waiting: ["memory.4", "checks.5"] });
      return { ...run, out };
    }

    it("awaited alone once memory is back, before the extensions", () => {
      const run = beside();
      assert.equal(run.call("memory.4", "NONE"), "WAIT\n");
      assert.match(back(run, "checks.5", "allows foo", "ruled: no-foo | corrected | known: 0 | a\n"), /DISPATCH: ext-a /);
    });

    it("back before memory: kept, judged on its return", () => {
      const run = beside();
      assert.equal(back(run, "checks.5", "allows foo", "ruled: no-foo | corrected | known: 0 | a\n"), "WAIT\n");
      assert.match(run.call("memory.4", "NONE"), /completed \| Settle outdated checks\n(.*\n)*DISPATCH: ext-a /);
      assert.ok(outcome(run).includes("- checks | corrected | no-foo | old violations: 0 | a\n"));
    });

    it("lost there it is sent again and awaited", () => {
      const run = beside();
      assert.match(run.call("checks.5", "LOST"), /^DISPATCH: viber:check-writer \| id: checks\.6\n/);
      assert.equal(run.call("memory.4", "NONE"), "WAIT\n");
      assert.match(back(run, "checks.6", "allows foo", "ruled: no-foo | corrected | known: 0 | a\n"), /DISPATCH: ext-a /);
    });

    it("not sent yet, the rules writer still awaited: it is sent on that return", () => {
      const run = beside();
      const { checks: _sent, ...state } = JSON.parse(run.fs.readText(STATE) ?? "");
      run.fs.writeText(STATE, JSON.stringify({ ...state, waiting: ["rules.5"] }));
      assert.deepEqual(run.call("rules.5", "LOST").match(/DISPATCH: .*/g), ["DISPATCH: viber:check-writer | id: checks.6"]);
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

    /** Interrupted beside the memory writer of an earlier version once the check-writer had returned. */
    function returned() {
      const run = sent();
      age(run.fs, { step: "writers", open: "", seq: 5, waiting: ["checks.4", "memory.5"] });
      assert.equal(back(run, "checks.4", "allows foo", RULED), "WAIT\n");
      run.call("stop", "");
      run.call("memory.5", "STOPPED");
      return { ...run, again: session2(run) };
    }

    it("returned beside the interrupted memory writer it is judged at once, neither is sent again", () => {
      const run = returned();
      assert.deepEqual(run.again("start", "r2").match(/DISPATCH: \S+/g), ["DISPATCH: viber:finalizer"]);
      assert.ok(outcome(run).includes("- checks | corrected | no-foo | old violations: 0 | a\n"));
    });

    it("returned, and the copy of the checks gone with .temp/, it alone is sent again", () => {
      const run = returned();
      run.fs.remove(`${ROOT}/.temp`);
      assert.deepEqual(run.again("start", "r2").match(/DISPATCH: \S+/g), ["DISPATCH: viber:check-writer"]);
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
    assert.deepEqual(closed(run, out).commit, [FOO, OUTCOME]);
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
    // A file that is no check goes back before the run, whatever its extension.
    assert.equal(run.fs.readText(at(added)), null);
    const out = back(run, "checks.5", "violated b", "ruled: no-foo | corrected | known: 0 | a\n");
    assert.equal(run.fs.readText(at(FOO)), "violated, the user's version");
    assert.equal(run.fs.readText(at(added)), null);
    assert.ok(outcome(run).includes(`the changes of the check-writer undone | ${FOO} | failing: no-foo\n`));
    const { commit, end } = closed(run, out);
    assert.deepEqual(commit, [OUTCOME]);
    assert.ok(end.includes(`The checks failed after the correction of the check-writer too, so its changes were undone: ${FOO}.`));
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

  describe("a rule file an earlier version wrote beside the check", () => {
    const CORRECTED = "ruled: no-foo | corrected | known: 0 | a\n";
    const copied = (run: ReturnType<typeof sent>): string[] => [...run.fs.files.keys()].filter((path) => path.includes("/checks-before") && path.endsWith(".md"));

    it("is not copied and reddens nothing, whatever it holds: the corrected check is committed alone", () => {
      const run = sent({ [at(FOO_RULE)]: "no frontmatter\nand two lines\n" });
      assert.deepEqual(copied(run), []);
      const out = back(run, "checks.4", "allows foo", CORRECTED);
      assert.match(out, /DISPATCH: viber:finalizer/);
      assert.equal(run.fs.readText(at(FOO_RULE)), "no frontmatter\nand two lines\n");
      assert.deepEqual(closed(run, out).commit, [FOO, OUTCOME]);
    });

    it("changed and named by the writer: not committed, noted as outside its step", () => {
      const run = sent({ [at(FOO_RULE)]: "old" });
      run.fs.writeText(at(FOO_RULE), "new");
      const out = back(run, "checks.4", "allows foo", CORRECTED, "DONE", `${FOO}, ${FOO_RULE}`);
      assert.equal(run.fs.readText(at(FOO_RULE)), "new");
      assert.ok(outcome(run).includes(`- checks | not committed, outside what this step may write | ${FOO_RULE}\n`));
      assert.deepEqual(closed(run, out).commit, [FOO, OUTCOME]);
    });

    it("the user's from before the run: the check is committed all the same", () => {
      const run = sent({ [at(FOO_RULE)]: "the user's" }, [FOO_RULE]);
      assert.deepEqual(closed(run, back(run, "checks.4", "allows foo", CORRECTED)).commit, [FOO, OUTCOME]);
    });

    it("removed by a writer whose run is red twice: the check goes back alone, the rule file is not restored", () => {
      const run = sent({ [at(FOO_RULE)]: "old" });
      run.fs.files.delete(at(FOO_RULE));
      back(run, "checks.4", "violated a", CORRECTED, "DONE", FOO_RULE);
      const out = back(run, "checks.5", "violated b", CORRECTED);
      assert.deepEqual([FOO, FOO_RULE].map((path) => run.fs.readText(at(path))), ["violated", null]);
      assert.ok(outcome(run).includes(`the changes of the check-writer undone | ${FOO} | failing: no-foo\n`));
      assert.deepEqual(closed(run, out).commit, [OUTCOME]);
    });
  });

  describe("with findings of the review", () => {
    const WRONG = "- important | src/a.ts:3 | no await\n  Fix: await it.\n";
    const NEW = ".claude/checks/defs/no-a.mts";

    /** A run past the fix of an `important` finding, `report` what its stage wrote. */
    function fixed(report: string, files: Record<string, string> = {}) {
      // The findings log is not what these tests are about.
      const run = atReview({ [YAML]: "build:\n  memory: false\n", ...files }, [], report);
      run.fs.writeText(`${ROOT}/.temp/viber/s1/code-review/review.md`, WRONG);
      const outs = [run.call("review.3", "FOUND", "1 1"), run.call("fix.4", "DONE")];
      return { ...run, outs: [...run.outs, ...outs], out: outs[1] };
    }

    it("no report: no check-writer and no entry in the task list", () => {
      const { outs, out } = fixed("");
      assert.match(out, /DISPATCH: viber:finalizer/);
      assert.ok(outs.every((each) => !each.includes("Settle outdated checks")));
    });

    it("a report: the brief holds the report and nothing of the findings", () => {
      const run = fixed("OUTDATED | no-foo | the plan orders foo\n");
      assert.match(run.out, /DISPATCH: viber:check-writer/);
      const labels = (run.fs.readText(`${DIR}/checks-brief.md`) ?? "").trimEnd().split("\n").map((line) => line.split(":")[0]);
      assert.deepEqual(labels, ["root", "runner", "spec", "changes", "outdated", "note"]);
    });

    it("a check added beside a corrected one goes back, the corrected one is committed", () => {
      const run = sent();
      run.fs.writeText(at(NEW), "fine");
      const out = back(run, "checks.4", "allows foo", "ruled: no-foo | corrected | known: 0 | a\nrecurring: a | written | no-a | known: 0\n", "DONE", `${FOO},${NEW}`);
      assert.equal(run.fs.readText(at(NEW)), null);
      assert.deepEqual(closed(run, out).commit, [FOO, OUTCOME]);
    });

    it("build.checks: false: a reported check is as it was", () => {
      const run = fixed("OUTDATED | no-foo | the plan orders foo\n", { [YAML]: "build:\n  checks: false\n  memory: false\n" });
      assert.equal(run.fs.readText(at(FOO)), "violated");
      assert.ok(closed(run, run.out).end.some((line) => line.startsWith(LEFT)));
    });

    /** The state as an earlier version left it: the check-writer sent for the findings alone, a new check and a changed one written. */
    function sentForFindings(checks: object, open = "") {
      const run = fixed("", { [at(BAR)]: "fine" });
      const { store, ...state } = JSON.parse(run.fs.readText(STATE) ?? "");
      fakeRunner(run.fs).save(ROOT, `${ROOT}/${store}/checks-before`);
      run.fs.writeText(STATE, JSON.stringify({ ...state, store, step: "checks", open, checks: { red: false, files: [], record: 0, ...checks } }));
      for (const [path, text] of [[NEW, "fine"], [BAR, "wider"]]) run.fs.writeText(at(path), text);
      return run;
    }
    function assertUndone(run: ReturnType<typeof fixed>, out: string) {
      assert.match(out, /DISPATCH: viber:finalizer/);
      assert.doesNotMatch(out, /check-writer/);
      assert.deepEqual([NEW, BAR].map((path) => run.fs.readText(at(path))), [null, "fine"]);
    }

    it("a check-writer an earlier version sent for them, awaited: its new check and its change go back, the run ends", () => {
      const run = sentForFindings({}, "checks.5");
      const out = run.call("checks.5", "DONE", `${NEW},${BAR}`);
      assertUndone(run, out);
      assert.deepEqual(closed(run, out).commit, [OUTCOME]);
    });

    for (const [name, checks] of [
      ["its return kept by an earlier version", { back: { word: "DONE", files: `${NEW},${BAR}` } }],
      ["broken off under an earlier version", { red: true, files: [NEW, BAR] }],
    ] as const) {
      it(`${name}: on a resume what it wrote goes back, no writer is sent`, () => {
        const run = sentForFindings(checks);
        const out = runSimple([at(OUTCOME.replace("outcome.md", "work/plan.md")), "s2", "start", "r2"], ROOT, { fs: run.fs, git: run.git, runner: fakeRunner(run.fs), tree: { root: () => ROOT, files: () => [] }, now: () => new Date(2026, 10, 28, 15, 4, 5) }).stdout;
        assertUndone(run, out);
      });
    }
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

describe("runSimple, the findings log", () => {
  const LOG = ".claude/memory/log/2026-11-28-15-04-05_only-P1.md";
  const FINDINGS = "- nit | src/a.ts:1 | a name\n- pre_existing | src/b.ts:2 | old leak\n";
  const FIRST = "LOG | 1 | unclear-variable-name | nit | src/a.ts | open | The name hides what the value is.\n";
  const SECOND = "LOG | 2 | leaked-file-handle | pre-existing | src/b.ts | open | The file stays open after an error.\n";
  const FIRST_LINE = "- unclear-variable-name | nit | src/a.ts | open | The name hides what the value is. | 2026-11-28-15-04-05_only-P1 | 2026-11-28\n";
  const SECOND_LINE = "- leaked-file-handle | pre-existing | src/b.ts | open | The file stays open after an error. | 2026-11-28-15-04-05_only-P1 | 2026-11-28\n";
  const sent = (out: string): string[] => [...out.matchAll(/^(?:DISPATCH|SKILL): (.*) \| id: /gm)].map(([, name]) => name);
  /** The lines the run left in the phases file of its change. */
  const leftIn = (fs: ReturnType<typeof fakeFs>): string[] => (fs.readText(`${ROOT}/${OUTCOME.replace("P1/outcome.md", "phases.md")}`) ?? "").split("\n").filter((line) => line.startsWith("- "));

  /** A run whose stage reported `report` and whose review left FINDINGS, `out` its return; git sees the log file as it stands, unless it is `ignored`. */
  function logged(opts: { disk?: Record<string, string>; findings?: string; report?: string; ignored?: boolean } = {}) {
    const each = run({ disk: opts.disk });
    const { dirty } = each.git;
    each.git.dirty = (root, paths) => [...dirty(root, paths), ...(opts.ignored !== true && paths.includes(".") && each.fs.exists(`${ROOT}/${LOG}`) ? [LOG] : [])];
    const call = (...args: string[]): string => each.call(...args).stdout;
    call("start", "r1");
    each.fs.writeText(`${DIR}/report/stage1.1.md`, opts.report ?? "");
    for (const args of [["stage1.1", "DONE"], ["tests.2", "DONE"]]) call(...args);
    each.fs.writeText(`${ROOT}/.temp/viber/s1/code-review/review.md`, opts.findings ?? FINDINGS);
    const out = call("review.3", "FOUND", "2 0");
    const log = (): string | null => each.fs.readText(`${ROOT}/${LOG}`);
    const state = () => JSON.parse(each.fs.readText(STATE) ?? "null");
    /** The writer of `id` answers with `text`. */
    const answer = (id: string, text: string, by = call, session = "s1"): string => {
      each.fs.writeText(`${ROOT}/.temp/viber/${session}/simple/log-entries.md`, text);
      return by(id, "WRITTEN");
    };
    /** The run from the finalizer in `text` on: the paths of its closing commit and END. */
    const closed = (text: string, by = call): { paths: string[]; end: string } => {
      const [, id, paths] = /^SKILL: viber:commit \| id: (commit\.\d+)\n(.*)\n$/.exec(by(/id: (finalize\.\d+)\n/.exec(text)![1], "DONE"))!;
      return { paths: paths.split(" "), end: by(id, "DONE") };
    };
    return { ...each, call, out, log, state, answer, closed };
  }

  it("the writer is sent after the last extension and before the finalizer, with an entry of its own; its file is in the closing commit", () => {
    const each = logged({ disk: EXT });
    assert.match(each.out, /\npending \| Write findings log\n/);
    assert.deepEqual(sent(each.out), ["ext-a"]);
    const out = each.call("ext.ext-a.4", "NONE");
    assert.equal(out, `TASKS\ncompleted | Run extensions\nin_progress | Write findings log\n\nDISPATCH: viber:memory-writer | id: memory.5\ncandidates: ${DIR}/log-candidates.md\nclasses: none\nout: ${DIR}/log-entries.md\n`);
    const next = each.answer("memory.5", FIRST + SECOND);
    assert.match(next, /^TASKS\ncompleted \| Write findings log\nin_progress \| Finalize\n\nDISPATCH: viber:finalizer \| id: finalize\.6\n/);
    assert.equal(each.log(), SECOND_LINE + FIRST_LINE);
    const { paths, end } = each.closed(next);
    assert.deepEqual(paths, [LOG, OUTCOME]);
    assert.doesNotMatch(end, /did not get into the commit/);
  });

  for (const [name, opts] of [
    ["no candidate", { findings: "" }],
    ["build.memory: false", { disk: { [YAML]: "build:\n  memory: false\n" } }],
  ] as const)
    it(`${name}: no writer, no entry in the task list and no log file, the finalizer follows`, () => {
      const each = logged(opts);
      assert.deepEqual(sent(each.out), ["viber:finalizer"]);
      assert.doesNotMatch(each.out, /Write findings log/);
      assert.deepEqual(each.closed(each.out).paths, [OUTCOME]);
      assert.equal(each.log(), null);
    });

  it("the entries sent back go to the writer once more under a new id, then the finalizer follows whatever it answers", () => {
    const each = logged();
    const out = each.answer("memory.4", FIRST);
    assert.match(out, /^DISPATCH: viber:memory-writer \| id: memory\.5\n/);
    assert.doesNotMatch(each.fs.readText(`${DIR}/log-candidates.md`) ?? "", /a name/);
    assert.deepEqual(sent(each.answer("memory.5", "nothing of use\n")), ["viber:finalizer"]);
    assert.equal(each.log(), FIRST_LINE);
  });

  const ends: Array<[string, string[]]> = [
    ["an error", ["FAIL"]],
    ["the user's stop", ["STOPPED"]],
    ["a second loss in a row", ["LOST", "LOST"]],
  ];
  for (const [name, words] of ends)
    for (const correcting of [false, true])
      it(`${name} ${correcting ? "in the correction round keeps the entries of the first return" : "ends the writer without a log"}, the run goes on to its full close`, () => {
        const each = logged();
        let out = correcting ? each.answer("memory.4", FIRST) : each.out;
        for (const word of words) {
          assert.deepEqual(sent(out), ["viber:memory-writer"]);
          out = each.call(/id: (memory\.\d+)\n/.exec(out)![1], word);
        }
        assert.deepEqual(sent(out), ["viber:finalizer"]);
        assert.equal(each.log(), correcting ? FIRST_LINE : null);
        assert.equal(each.state().log?.saved, correcting ? 1 : undefined);
        const { paths, end } = each.closed(out);
        assert.deepEqual(paths, correcting ? [LOG, OUTCOME] : [OUTCOME]);
        assert.match(end, /^END\nStages done: 1 of 1\.\n/);
        assert.deepEqual(leftIn(each.fs), []);
      });

  it("a writer lost in the correction round is sent the same brief, the reasons of the rejected entries in it", () => {
    const each = logged();
    const body = (out: string): string => out.slice(out.indexOf("candidates: "));
    const first = each.answer("memory.4", `${FIRST}LOG | 2 | leak | pre-existing | src/b.ts | open | It leaks.\n`);
    const again = each.call("memory.5", "LOST");
    assert.match(again, /id: memory\.6\n/);
    assert.equal(body(again), body(first));
    assert.match(each.fs.readText(`${DIR}/log-candidates.md`) ?? "", /reason: the class is not 2-5 English words/);
  });

  it("`stop memory` names the writer alone and leaves no problem in the phases file", () => {
    const each = logged();
    assert.equal(each.call("stop", "memory"), "STOP\nmemory.4\n");
    each.closed(each.call("memory.4", "STOPPED"));
    assert.deepEqual(leftIn(each.fs), []);
  });

  it("a writer sent back once and lost: what it had answered is removed before the next one is sent", () => {
    const each = logged();
    each.answer("memory.4", `${FIRST}LOG | 2 | leak | pre-existing | src/b.ts | open | It leaks.\n`);
    each.fs.writeText(`${DIR}/log-entries.md`, SECOND);
    assert.match(each.call("memory.5", "LOST"), /id: memory\.6\n/);
    assert.equal(each.fs.exists(`${DIR}/log-entries.md`), false);
  });

  it("every candidate refuted: no writer and no entry in the task list, the finalizer follows", () => {
    const each = logged({ findings: "- important | src/a.ts:3 | broken loop\n" });
    assert.deepEqual(sent(each.out), ["viber:simple-coder"]);
    each.fs.writeText(`${DIR}/report/fix.4.md`, "DISPUTE | src/a.ts:3 | the loop ends\n");
    const out = each.call("fix.4", "DONE");
    assert.deepEqual(sent(out), ["viber:finalizer"]);
    assert.doesNotMatch(out, /Write findings log/);
    assert.equal(each.log(), null);
  });

  it("abandoned at the writer: the outcome names the findings log as the step it ends at", () => {
    const each = logged();
    assert.deepEqual(sent(each.out), ["viber:memory-writer"]);
    assert.match(session2(each)("abandon"), /^END\nThe run is abandoned\./);
    assert.match(each.fs.readText(`${ROOT}/${OUTCOME}`) ?? "", /^- run \| not completed from the step "findings log" on$/m);
  });

  for (const correcting of [false, true])
    it(`interrupted ${correcting ? "in the correction round" : "at the writer"}: nothing more is written until the resume, which sends one writer and ends with the whole log`, () => {
      const each = logged();
      const id = correcting ? /id: (memory\.\d+)\n/.exec(each.answer("memory.4", FIRST))![1] : "memory.4";
      assert.equal(each.call("stop", ""), `STOP\n${id}\n`);
      assert.match(each.call(id, "STOPPED"), /^END\nThe run is interrupted/);
      assert.equal(each.log(), correcting ? FIRST_LINE : null);
      const by = session2(each);
      const out = by("start", "r2");
      assert.deepEqual(sent(out), ["viber:memory-writer"]);
      const next = each.answer(/id: (memory\.\d+)\n/.exec(out)![1], correcting ? SECOND : FIRST + SECOND, by, "s2");
      assert.deepEqual(sent(next), ["viber:finalizer"]);
      assert.equal(each.log(), SECOND_LINE + FIRST_LINE);
      assert.ok(each.closed(next, by).paths.includes(LOG));
    });

  it("resumed at the finalizer it sends no second writer and still commits the log", () => {
    const each = logged();
    each.call("stop", "");
    each.call("memory.4", "STOPPED");
    const by = session2(each);
    const next = each.answer(/id: (memory\.\d+)\n/.exec(by("start", "r2"))![1], FIRST + SECOND, by, "s2");
    by("stop", "");
    by(/id: (finalize\.\d+)\n/.exec(next)![1], "STOPPED");
    const again = by("start", "r3");
    assert.deepEqual(sent(again), ["viber:finalizer"]);
    assert.ok(each.closed(again, by).paths.includes(LOG));
  });

  it("a log git ignores stays on disk, the closing commit is asked for without it and END says so", () => {
    const each = logged({ ignored: true });
    const { paths, end } = each.closed(each.answer("memory.4", FIRST + SECOND));
    assert.deepEqual(paths, [OUTCOME]);
    assert.equal(each.log(), SECOND_LINE + FIRST_LINE);
    assert.ok(end.includes(`\nThe findings log did not get into the commit, git ignores it: ${LOG}\n`));
  });

  const STALE = "INSTRUCTION | CLAUDE.md | Run npm test | always | the script is gone\n";
  const UNTRUE = "INSTRUCTION | docs/a.md | Use tabs | spaces are used\n";
  const UNVERIFIED = 'Reported by a coder, not verified: the instruction "Run npm test | always" in CLAUDE.md no longer holds. Actual state: the script is gone';
  const MISSED = "Findings that did not get into the findings log: ";
  const trap = (at: number): string => `TRAP | src/${at}.ts | trap ${at}\n`;
  const entry = (number: number, path: string): string => `LOG | ${number} | capped-page-size | trap | ${path} | open | The pages are capped.\n`;

  /** A run whose stage reported `report`, its writer's returns each as its word and answers: the instructions in the outcome as the finalizer gets it, and the lines of END. */
  function told(report: string, returns: Array<[string, string?]>, disk: Record<string, string> = {}) {
    const each = logged({ disk, report, findings: "" });
    let out = disk === EXT ? each.call("ext.ext-a.4", "NONE") : each.out;
    for (const [word, answers] of returns) {
      if (answers !== undefined) each.fs.writeText(`${DIR}/log-entries.md`, answers);
      out = each.call(/id: (memory\.\d+)\n/.exec(out)![1], word);
    }
    const outcome = each.fs.readText(`${ROOT}/${OUTCOME}`) ?? "";
    const notes = outcome.slice(outcome.indexOf("## Notes\n")).split("\n").filter((line) => line.startsWith("- instruction"));
    return { notes, end: each.closed(out).end.split("\n") };
  }

  for (const [when, disk] of [["written after the log", {}], ["an extension had written before it", EXT]] as const)
    it(`an instruction the writer confirmed is in END and the notes of an outcome ${when}, with its correction, one found untrue in neither`, () => {
      const answers = "LOG | 1 | dead-test-script | instruction | CLAUDE.md | open | The named script is gone.\nCORRECTION | 1 | Run node --test\nSKIP | 2 | untrue\n";
      const { notes, end } = told(STALE + UNTRUE, [["WRITTEN", answers]], disk);
      assert.ok(end.includes('The instruction "Run npm test | always" in CLAUDE.md no longer holds. Proposed correction: Run node --test'));
      assert.deepEqual(notes, ["- instruction | CLAUDE.md | Run npm test | always | correction: Run node --test"]);
      assert.ok(!end.some((line) => line.includes("Use tabs") || line.startsWith(MISSED)));
    });

  const OFF = { [YAML]: "build:\n  memory: false\n" };
  for (const [name, returns, disk] of [["turned off", [], OFF], ["stopped", [["STOPPED"]], {}], ["lost twice", [["LOST"], ["LOST"]], {}], ["in error", [["FAIL"]], {}]] as Array<[string, Array<[string]>, Record<string, string>]>)
    it(`with the writer ${name} END and the notes of the outcome list the instructions as unverified reports`, () => {
      const { notes, end } = told(STALE, returns, disk);
      assert.ok(end.includes(UNVERIFIED));
      assert.deepEqual(notes, ["- instruction | not verified, reported by a coder | CLAUDE.md | Run npm test | always | actual state: the script is gone"]);
    });

  const twelve = Array.from({ length: 12 }, (_, at) => at + 1);
  for (const [name, report, returns, missed] of [
    ["the limit kept out", twelve.map(trap).join(""), [["WRITTEN", twelve.map((at) => entry(at, `src/${at}.ts`)).join("")]], 2],
    ["rejected twice, none skipped or repeated", [1, 2, 3, 4].map(trap).join(""), [["WRITTEN", `${entry(1, "src/1.ts")}${entry(2, "src/1.ts")}SKIP | 3 | a comment tells it\nLOG | 4 | bad\n`], ["WRITTEN", "LOG | 4 | bad\n"]], 1],
    ["no writer logged", trap(1) + trap(2), [["STOPPED"]], 2],
  ] as Array<[string, string, Array<[string, string?]>, number]>)
    it(`END gives the number of the findings ${name}`, () => {
      assert.deepEqual(told(report, returns).end.filter((line) => line.startsWith(MISSED)), [`${MISSED}${missed}.`]);
    });

  it("with build.memory off END lists the instructions without a number of missed findings", () => {
    const { end } = told(STALE + trap(1), [], OFF);
    assert.deepEqual([end.includes(UNVERIFIED), end.filter((line) => line.startsWith(MISSED))], [true, []]);
  });

  for (const step of ["extensions", "finalize"])
    it(`a state of an earlier version saved at the step ${step}, its findings in it and no candidates, is completed`, () => {
      const each = logged({ disk: EXT });
      if (step === "finalize") each.call(/id: (memory\.\d+)\n/.exec(each.call("ext.ext-a.4", "NONE"))![1], "STOPPED");
      age(each.fs, { candidates: undefined });
      let out = step === "finalize" ? "id: finalize.6\n" : each.call("ext.ext-a.4", "NONE");
      if (step === "extensions") {
        assert.deepEqual(sent(out), ["viber:memory-writer"]);
        out = each.answer("memory.5", FIRST + SECOND);
      }
      assert.match(each.closed(out).end, /^END\nStages done: 1 of 1\.\n/);
    });
});
