/*
 * runDirect: the files kept as the user's at start, the paths handed to the
 * commit skill (only those the session record holds or a FILES value names),
 * the record opened and closed, the checks put back to HEAD, the checks reported as outdated, the END lines of a commit made, not made and
 * not needed, the code review asked for, skipped and counted, and a project with no git repository.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { runDirect } from "../../../../../viber/skills/direct-implementor/scripts/lib/direct-run.ts";
import { fakeFs, fakeGit, ROOT } from "../../../../fake-ports.ts";

const STATE = `${ROOT}/.temp/viber/s1/direct/state.json`;
const RECORD = `${ROOT}/.temp/viber/records/rec`;
const YAML = "branching:\n  types:\n    feature:\n      base: main\n      name: feature/{issue}-{slug}\n      target: main\n";
const SENTENCE = (branch: string) => `The branch ${branch} is ready for a pull request. Run:`;

function run(config: string | null = null, branch: string | null = null) {
  const fs = fakeFs(config === null ? {} : { [`${ROOT}/.claude/viber.yml`]: config });
  const git = fakeGit(["mine.ts", ".temp/x"]);
  git.branchName = branch;
  const clock = { at: Date.UTC(2026, 0, 1) };
  const call = (...args: string[]) => runDirect(["s1", ...args], ROOT, { fs, git, tree: { root: () => ROOT, files: () => [] }, now: () => new Date(clock.at) });
  return { fs, git, clock, call };
}

describe("runDirect", () => {
  it("start keeps what differs from HEAD as the user's files, .temp/ dropped", () => {
    const { fs, call } = run();
    assert.deepEqual(call("start", "rec"), { stdout: `STARTED\nprompts: ${ROOT}/.temp/viber/s1/direct/prompts/stage.md\nlogs: ${ROOT}/.temp/viber/s1/direct/logs\n`, stderr: "", exit: 0 });
    assert.deepEqual(JSON.parse(fs.readText(STATE) ?? "null").before, ["mine.ts"]);
  });

  // Changed on purpose: start takes the record's id, and the fixer leads to a plan, never to this flow, so no test path.
  it("start refuses no record id, a third argument and a record id that cannot name a file, and keeps no state", () => {
    const { fs, call } = run();
    // Changed on purpose: start takes the understanding after the record's id, so a third argument is the first one refused.
    for (const args of [[], ["rec", "docs/specs/c/P1/intent.md", "x"]]) {
      const { stdout, stderr, exit } = call("start", ...args);
      assert.deepEqual({ stdout, exit }, { stdout: "", exit: 2 });
      assert.match(stderr, /^usage: direct\.sh <session-id> start <record-id> \[MOCKUP\] \[<understanding>\]\n/);
    }
    assert.deepEqual(call("start", "a/b"), { stdout: "", stderr: "direct.sh: a/b is no session id\n", exit: 2 });
    assert.equal(fs.readText(STATE), null);
  });

  it("start begins the record anew, an END closes it", () => {
    const { fs, call } = run();
    fs.writeText(RECORD, `${ROOT}/left.ts\n`);
    call("start", "rec");
    assert.equal(fs.readText(RECORD), "");
    call("done");
    assert.equal(fs.exists(RECORD), false);
  });

  // Changed on purpose: only a file the session record holds or a FILES value names goes to the commit skill.
  it("done: the files the agents wrote or reported go to the commit skill, the rest stays; committed names the commit and what is left", () => {
    const { fs, git, clock, call } = run();
    call("start", "rec");
    clock.at += 3_725_000;
    fs.writeText(RECORD, `${ROOT}/src/c.ts\n${ROOT}/user.ts\n`);
    git.dirtyPaths.push("src/a.ts", "src/b.ts", "src/c.ts", "my file.ts", "stray.log");
    assert.equal(call("done", `src\\a.ts, ${ROOT}/src/b.ts, ./mine.ts, my file.ts, .temp/x, gone.ts`).stdout, "SKILL: viber:commit\nsrc/a.ts src/b.ts src/c.ts\n");
    git.dirtyPaths = ["mine.ts", ".temp/x", "my file.ts", "stray.log"];
    git.head = () => "1111111aaaa";
    assert.equal(
      call("committed").stdout,
      [
        "END",
        // Changed on purpose: END opens with the build time.
        "Build time: 1 h 2 min 5 s.",
        "The change is committed: 1111111.",
        "Left uncommitted: my file.ts",
        "Left uncommitted, changed before the run too: mine.ts",
        "Left uncommitted, written by no agent of this run: stray.log",
        "",
      ].join("\n"),
    );
  });

  it("the understanding handed to start is the build's: none of before, committed with the change, named when left", () => {
    const { fs, git, call } = run();
    const file = "docs/specs/c/P1/intent.md";
    git.dirtyPaths.push(file);
    call("start", "rec", `${ROOT}/${file}`);
    assert.deepEqual(JSON.parse(fs.readText(STATE) ?? "null").before, ["mine.ts"]);
    git.dirtyPaths.push("src/a.ts");
    assert.equal(call("done", "src/a.ts").stdout, `SKILL: viber:commit\n${file} src/a.ts\n`);
    assert.match(call("committed").stdout, new RegExp(`\nLeft uncommitted: ${file}, src/a\\.ts\n`));
  });

  it("committed with HEAD where it was: not committed, the files named", () => {
    const { git, call } = run();
    call("start", "rec");
    git.dirtyPaths.push("src/a.ts");
    call("done", "src/a.ts");
    assert.equal(call("committed").stdout, "END\nBuild time: 0 s.\nThe change is not committed.\nLeft uncommitted: src/a.ts\n");
  });

  it("done with no file that differs: END, nothing to commit", () => {
    const { call } = run();
    call("start", "rec");
    assert.equal(call("done").stdout, "END\nBuild time: 0 s.\nNothing to commit.\n");
    assert.equal(call("committed").stdout, "END\nBuild time: 0 s.\nNothing to commit.\n");
  });

  it("no git repository with a commit: start succeeds, done ends with no commit", () => {
    const { git, call } = run();
    git.head = () => null;
    assert.equal(call("start", "rec").stdout, `STARTED\nprompts: ${ROOT}/.temp/viber/s1/direct/prompts/stage.md\nlogs: ${ROOT}/.temp/viber/s1/direct/logs\n`);
    assert.equal(call("done", "src/a.ts").stdout, "END\nBuild time: 0 s.\nNo git repository with a commit: nothing is committed.\n");
  });

  it("refused: a call before start, a bad session id, a call of no form", () => {
    const { fs, git, call } = run();
    assert.deepEqual(call("done"), { stdout: "", stderr: "direct.sh: no build of this session: call 'direct.sh <session-id> start' first\n", exit: 2 });
    assert.equal(runDirect(["..", "start", "rec"], ROOT, { fs, git, tree: { root: () => ROOT, files: () => [] } }).stderr, "direct.sh: .. is no session id\n");
    assert.equal(call("start", "x", "y", "z").exit, 2);
    assert.equal(call("finish").exit, 2);
    // Changed on purpose: a build that could not finish is closed by `done` too, so its files are committed.
    assert.equal(call("stopped").exit, 2);
    assert.equal(runDirect([], ROOT, { fs, git, tree: { root: () => ROOT, files: () => [] } }).exit, 2);
  });

  describe("the code review", () => {
    const REVIEW = `${ROOT}/.temp/viber/s1/direct/code-review.md`;
    const COUNTS = (all: number, important: number) => `Review findings: ${all}, important: ${important}. Review file: ${REVIEW}`;
    const LOST = "The code review gave no result, so no finding was fixed.";
    const SKIPPED = "The code review was skipped: the build changed nothing but documentation or data.";

    /** A started build whose agents left these files. */
    function built(...paths: string[]) {
      const each = run();
      each.call("start", "rec");
      each.git.dirtyPaths.push(...paths);
      return each;
    }
    /** The END line on the review, once the build is done. */
    const ended = (call: ReturnType<typeof run>["call"], ...args: string[]) => call("done", "", ...args).stdout.split("\n")[2];

    it("with a gate listed in viber.yml the final dispatch names that file on a gates: line", () => {
      const each = run("build:\n  gates:\n    - npx knip\n");
      each.call("start", "rec");
      each.git.dirtyPaths.push("src/a.ts");
      assert.ok(each.call("review", "src/a.ts").stdout.split("\n").includes(`gates: ${ROOT}/.claude/viber.yml`));
      assert.ok(!built("src/a.ts").call("review", "src/a.ts").stdout.includes("gates:"));
    });

    it("asks for a review of what the agents wrote or reported, at the level low, the user's own and stray files left out", () => {
      const { fs, call } = built("src/a.ts", "src/new file.ts", "stray.ts");
      fs.writeText(RECORD, `${ROOT}/src/new file.ts\n`);
      const [head, line, ...more] = call("review", "src/a.ts").stdout.split("\n");
      assert.equal(head, "SKILL: code-review");
      assert.deepEqual(more, [
        "",
        "DISPATCH: viber:simple-coder",
        `prompts: ${ROOT}/.temp/viber/s1/direct/prompts/final.md`,
        "goal: fix every important finding, then do the final test run your prompt file sets and repair what the change broke",
        `findings: ${REVIEW}`,
        `before: ${ROOT}/.temp/viber/s1/direct/state.json`,
        `logs: ${ROOT}/.temp/viber/s1/direct/logs/final`,
        "",
      ]);
      assert.match(line, /^low /);
      assert.ok(line.includes(": src/a.ts, src/new file.ts;"));
      assert.ok(line.includes(REVIEW));
      assert.ok(line.includes("- <severity> | <path>:<line> | <problem>"));
      assert.doesNotMatch(line, /mine\.ts|stray\.ts/);
    });

    it("a build against a mockup: the final coder's prompts hold its rules with findings to fix, never after a skipped review, and no mockup line is printed", () => {
      const each = run();
      each.call("start", "rec", "MOCKUP");
      each.git.dirtyPaths.push("src/a.ts");
      assert.doesNotMatch(each.call("review", "src/a.ts").stdout, /mockup:/);
      const FINAL = `${ROOT}/.temp/viber/s1/direct/prompts/final.md`;
      assert.match(each.fs.readText(FINAL) ?? "", /^## Mockup$/m);
      const plain = built("src/a.ts");
      plain.call("review", "src/a.ts");
      assert.doesNotMatch(plain.fs.readText(FINAL) ?? "", /^## Mockup$/m);
      const docs = run();
      docs.call("start", "rec", "MOCKUP");
      docs.git.dirtyPaths.push("README.md");
      assert.equal(docs.call("review", "README.md").stdout.split("\n")[0], "SKIPPED");
      assert.doesNotMatch(docs.fs.readText(FINAL) ?? "", /^## Mockup$/m);
    });

    it("a file the user had changed before and the build changed too is reviewed, named as holding the user's change", () => {
      const { call } = built();
      assert.match(call("review", "mine.ts").stdout, /^SKILL: code-review\nlow .*: mine\.ts \(the user had changed these before the build, .*: mine\.ts\);/);
    });

    for (const [files, printed] of [
      [["README.md", "a.txt", "b.json", "c.yml", "d.yaml", "e.toml", "f.csv", "g.svg", "h.PNG"], "SKIPPED"],
      [["README.md", "src/a.ts"], "SKILL: code-review"],
      [["Makefile"], "SKILL: code-review"],
      [[], "SKIPPED"],
    ] as const)
      it(`a change of ${files.join(", ") || "no file"}: ${printed}`, () => {
        const { call } = built(...files);
        assert.equal(call("review", files.join(",")).stdout.split("\n")[0], printed);
      });

    for (const [what, text, line] of [
      ["findings", "- important | src/a.ts:1 | wrong\n  more\n- nit | - | name\n- pre_existing | src/b.ts:2 | old\n", COUNTS(3, 1)],
      ["no finding", "No findings.\n", COUNTS(0, 0)],
      ["a text off the format", "Two bugs in src/a.ts.\n", LOST],
      ["no file", null, LOST],
    ] as const)
      it(`a review that left ${what}: END says so, on done and on committed`, () => {
        const { fs, call } = built("src/a.ts");
        call("review", "src/a.ts");
        if (text !== null) fs.writeText(REVIEW, text);
        assert.equal(ended(call), line);
        assert.equal(call("committed").stdout.split("\n")[2], line);
      });

    it("done with LOST: no result, but the important findings its file held, which the coder was handed, are told", () => {
      const { fs, call } = built("src/a.ts");
      call("review", "src/a.ts");
      for (const text of ["No findings.\n", "- nit | - | name\n"]) {
        fs.writeText(REVIEW, text);
        assert.equal(ended(call, "LOST"), LOST);
      }
      fs.writeText(REVIEW, "- important | src/a.ts:1 | wrong\n");
      assert.equal(ended(call, "LOST"), `The code review did not finish. Important findings its file already held, handed to the final coder: 1. Review file: ${REVIEW}`);
    });

    it("a skipped review: END says so", () => {
      const { call } = built("README.md");
      call("review", "README.md");
      assert.equal(ended(call), SKIPPED);
    });

    it("the file an earlier build of the session left is no result, and gives no line to a build with no review call", () => {
      const { fs, call } = built("src/a.ts");
      fs.writeText(REVIEW, "- important | src/a.ts:1 | wrong\n");
      assert.equal(ended(call), "Nothing to commit.");
      call("review", "src/a.ts");
      assert.equal(ended(call), LOST);
    });

    it("no git repository with a commit: the files of the agents are reviewed whole, and END has the counts", () => {
      const { fs, git, call } = run();
      git.head = () => null;
      call("start", "rec");
      assert.match(call("review", "src/a.ts").stdout, /^SKILL: code-review\nlow review these files whole, .*: src\/a\.ts;/);
      fs.writeText(REVIEW, "No findings.\n");
      assert.equal(ended(call), COUNTS(0, 0));
    });

    it("refused before start", () => {
      assert.equal(run().call("review", "src/a.ts").exit, 2);
    });
  });

  describe("the build's changes to checks", () => {
    const C = ".claude/checks";
    const EDITED = `${C}/defs/edited.mts`;
    const NEW = `${C}/defs/new.mts`;
    const RESTORED = `Changes of a coder to checks restored to HEAD: ${EDITED}, ${NEW}.`;

    /** A started build whose coder changed src/a.ts, a check HEAD holds and a new one. */
    function built(before: string[] = []) {
      const each = run();
      const { fs, git, call } = each;
      git.dirtyPaths = [...before];
      git.heads.set(EDITED, 1);
      // As git does: a file HEAD holds is no longer dirty, one it lacks is gone.
      git.restore = (_root, paths) => {
        if (!git.restoreOk) return false;
        git.dirtyPaths = git.dirtyPaths.filter((path) => !paths.includes(path));
        for (const path of paths) if (git.sizeAtHead(ROOT, path) === null) fs.remove(`${ROOT}/${path}`);
        return true;
      };
      call("start", "rec");
      const written = ["src/a.ts", EDITED, NEW];
      for (const path of written) fs.writeText(`${ROOT}/${path}`, "x");
      git.dirtyPaths = [...new Set([...git.dirtyPaths, ...written])];
      return each;
    }

    it("done puts them back to HEAD, a new one removed, hands over none, and committed names each", () => {
      const { fs, git, call } = built();
      // Changed on purpose: a check is restored only when a FILES: value or the record names it.
      assert.equal(call("done", `src/a.ts, ${EDITED}, ${NEW}`).stdout, "SKILL: viber:commit\nsrc/a.ts\n");
      assert.deepEqual(git.dirtyPaths, ["src/a.ts"]);
      assert.equal(fs.exists(`${ROOT}/${NEW}`), false);
      git.dirtyPaths = [];
      git.head = () => "1111111aaaa";
      assert.equal(call("committed").stdout, `END\nBuild time: 0 s.\n${RESTORED}\nThe change is committed: 1111111.\n`);
    });

    it("a check no agent wrote is left in the tree and END names it", () => {
      const { fs, git, call } = built();
      call("done", `src/a.ts, ${EDITED}`);
      assert.deepEqual(git.dirtyPaths, ["src/a.ts", NEW]);
      assert.equal(fs.exists(`${ROOT}/${NEW}`), true);
      assert.ok(call("committed").stdout.includes(`\nLeft uncommitted, written by no agent of this run: ${NEW}\n`));
    });

    it("done with nothing else to commit names them in its own END", () => {
      const { git, call } = built();
      git.dirtyPaths = [EDITED, NEW];
      assert.equal(call("done", `${EDITED}, ${NEW}`, "BLOCKED").stdout, `END\nBuild time: 0 s.\n${RESTORED}\nNothing to commit.\n`);
    });

    it("the checks handed over as named by the plan are left and committed", () => {
      const { git, call } = built();
      assert.equal(call("done", `src/a.ts, ${EDITED}, ${NEW}`, "BLOCKED", `checks=./${EDITED}, ${ROOT}/${NEW}`, "#12").stdout, `SKILL: viber:commit\nsrc/a.ts ${EDITED} ${NEW}\n`);
      assert.deepEqual(git.dirtyPaths, ["src/a.ts", EDITED, NEW]);
    });

    it("a check that differed from HEAD at start is left, and not committed", () => {
      const { git, call } = built([EDITED]);
      assert.equal(call("done", `src/a.ts, ${EDITED}, ${NEW}`).stdout, "SKILL: viber:commit\nsrc/a.ts\n");
      assert.deepEqual(git.dirtyPaths, [EDITED, "src/a.ts"]);
    });

    it("a project document a coder changed is neither handed over nor restored, and END names it", () => {
      const { git, call } = built();
      git.dirtyPaths = ["src/a.ts", "PROJECT.PRODUCT.md"];
      assert.equal(call("done", "src/a.ts, PROJECT.PRODUCT.md").stdout, "SKILL: viber:commit\nsrc/a.ts\n");
      assert.ok(git.dirtyPaths.includes("PROJECT.PRODUCT.md"));
      assert.ok(call("committed").stdout.includes("\nLeft uncommitted, project documents only the user commits: PROJECT.PRODUCT.md\n"));
    });

    it("one git cannot restore is not handed over, and END names it", () => {
      const { git, call } = built();
      git.restoreOk = false;
      assert.equal(call("done", `src/a.ts, ${EDITED}, ${NEW}`).stdout, "SKILL: viber:commit\nsrc/a.ts\n");
      assert.ok(call("committed").stdout.includes(`\nChanges of a coder to checks git could not restore: ${EDITED}, ${NEW}.\n`));
    });
  });

  describe("a check reported as outdated", () => {
    const FOO = 'The check no-foo is outdated and was left as it is (the user ordered "foo"). To settle it, run: /viber:memory check "The check no-foo is outdated, correct or remove it: the user ordered \'foo\'"';
    const BAR = 'The check no-bar is outdated and was left as it is (bar is ordered). To settle it, run: /viber:memory check "The check no-bar is outdated, correct or remove it: bar is ordered"';
    const REPORTS = ['OUTDATED | no-foo | the user ordered "foo"', "OUTDATED | no-bar | bar is ordered", "OUTDATED | no-foo | said again"];

    it("the change is committed as without a report, and END names each check once with its first reason and the command, before the hint of the issues", () => {
      const { git, call } = run(YAML, "feature/12-login");
      call("start", "rec");
      git.dirtyPaths.push("src/a.ts");
      assert.equal(call("done", "src/a.ts", ...REPORTS, "#12").stdout, "SKILL: viber:commit\nsrc/a.ts\n");
      git.dirtyPaths = ["mine.ts"];
      git.head = () => "1111111aaaa";
      assert.equal(
        call("committed").stdout,
        ["END", "Build time: 0 s.", FOO, BAR, "The change is committed: 1111111.", SENTENCE("feature/12-login"), "/viber:pr-create #12", ""].join("\n"),
      );
    });

    it("a build with no git repository names it too", () => {
      const { git, call } = run();
      git.head = () => null;
      call("start", "rec");
      assert.equal(call("done", "", "BLOCKED", REPORTS[1]).stdout, `END\nBuild time: 0 s.\n${BAR}\nNo git repository with a commit: nothing is committed.\n`);
    });
  });

  describe("the pull request hint", () => {
    const BRANCH = "feature/12-login";
    const COMMIT_LINE = "SKILL: viber:commit\nsrc/a.ts\n";

    it("committed after a done on a branch of a type: the hint is the last two lines, after the lines on what is left", () => {
      const { git, call } = run(YAML, BRANCH);
      call("start", "rec");
      git.dirtyPaths.push("src/a.ts", "stray.log");
      // Changed on purpose: a file of no agent stays out of the commit.
      assert.equal(call("done", "src/a.ts", "#12").stdout, "SKILL: viber:commit\nsrc/a.ts\n");
      git.dirtyPaths = ["mine.ts", "left.ts"];
      git.head = () => "1111111aaaa";
      assert.equal(
        call("committed").stdout,
        ["END", "Build time: 0 s.", "The change is committed: 1111111.", "Left uncommitted, written by no agent of this run: left.ts", SENTENCE(BRANCH), "/viber:pr-create #12", ""].join("\n"),
      );
    });

    it("committed with HEAD where it was still ends on the hint", () => {
      const { git, call } = run(YAML, BRANCH);
      call("start", "rec");
      git.dirtyPaths.push("src/a.ts");
      call("done", "src/a.ts", "#12");
      assert.equal(call("committed").stdout, `END\nBuild time: 0 s.\nThe change is not committed.\nLeft uncommitted: src/a.ts\n${SENTENCE(BRANCH)}\n/viber:pr-create #12\n`);
    });

    it("done with nothing to commit prints the hint at the end of its own END, and committed after it too", () => {
      const { call } = run(YAML, BRANCH);
      call("start", "rec");
      const end = `END\nBuild time: 0 s.\nNothing to commit.\n${SENTENCE(BRANCH)}\n/viber:pr-create #12\n`;
      assert.equal(call("done", "", "#12").stdout, end);
      assert.equal(call("committed").stdout, end);
    });

    it("the hint names every issue handed over on its one command line, in the order handed over; none gives the bare command", () => {
      const link = "https://github.com/acme/app/issues/7";
      const { call } = run(YAML, BRANCH);
      call("start", "rec");
      assert.equal(call("done", "", "#15", link, "#12").stdout.split("\n").at(-2), `/viber:pr-create #15 ${link} #12`);
      call("start", "rec");
      assert.equal(call("done", "").stdout.split("\n").at(-2), "/viber:pr-create");
      call("start", "rec");
      assert.equal(call("done").stdout.split("\n").at(-2), "/viber:pr-create");
    });

    it("done with BLOCKED beside the files still hands the change to the commit skill, and neither committed nor done prints the hint", () => {
      const { git, call } = run(YAML, BRANCH);
      call("start", "rec");
      git.dirtyPaths.push("src/a.ts");
      assert.equal(call("done", "src/a.ts", "BLOCKED", "#12").stdout, COMMIT_LINE);
      git.head = () => "1111111aaaa";
      const end = call("committed").stdout;
      assert.equal(end, "END\nBuild time: 0 s.\nThe change is committed: 1111111.\nLeft uncommitted: src/a.ts\n");
      call("start", "rec");
      assert.equal(call("done", "", "BLOCKED").stdout, "END\nBuild time: 0 s.\nNothing to commit.\n");
    });

    it("no branching group, a branch of no type, a detached HEAD, no git repository: no line of the hint", () => {
      for (const [config, branch] of [
        [null, BRANCH],
        ["build:\n  qa: true\n", BRANCH],
        [YAML, "chore/x"],
        [YAML, null],
      ] as const) {
        const { call } = run(config, branch);
        call("start", "rec");
        assert.equal(call("done", "", "#12").stdout, "END\nBuild time: 0 s.\nNothing to commit.\n");
      }
      const { git, call } = run(YAML, BRANCH);
      git.head = () => null;
      call("start", "rec");
      assert.equal(call("done", "", "#12").stdout, "END\nBuild time: 0 s.\nNo git repository with a commit: nothing is committed.\n");
    });
  });
});
