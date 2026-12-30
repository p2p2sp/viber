/*
 * pr-facts.sh as a child process in a real temporary repository, with a
 * substituted `gh` first on PATH: the block it prints for a branch of the
 * `branching:` group.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { REPO, removeDir, tempDir, writeFiles } from "../temp-repo.ts";

const SCRIPT = `${REPO}/viber/scripts/pr-facts.sh`;
const ENV = {
  ...process.env,
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_NOSYSTEM: "1",
  GIT_DIR: undefined,
  GIT_WORK_TREE: undefined,
  GIT_INDEX_FILE: undefined,
};

/** Runs the script under sh. On Windows each argument goes double-quoted and verbatim: the MSYS runtime reads a bare `'` in its command line as a quote and joins the words after it. */
const runScript = (args: string[], cwd: string, bin: string) =>
  process.platform === "win32"
    ? spawnSync("sh", [SCRIPT, ...args].map((arg) => `"${arg}"`), { cwd, env: { ...ENV, PATH: `${bin}:${process.env.PATH}` }, encoding: "utf-8", windowsVerbatimArguments: true })
    : spawnSync("sh", [SCRIPT, ...args], { cwd, env: { ...ENV, PATH: `${bin}:${process.env.PATH}` }, encoding: "utf-8" });

const git = (cwd: string, ...args: string[]) =>
  spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...args], { cwd, env: ENV, encoding: "utf-8" });

const type = (key: string, name: string, target: string) =>
  [`    ${key}:`, `      base: ${target}`, `      name: ${name}`, `      target: ${target}`];
const group = (...types: string[][]) => ["branching:", "  types:", ...types.flat(), ""].join("\n");

/** What the substituted `gh` answers for an issue number: its state and title, `fail` for a failed call. An absent number does not exist. */
type Issues = Record<string, { state: string; title: string } | "fail">;

/**
 * A repository on `main` with `develop` cut from it, then `branch` with one commit ahead of both, its message `message`;
 * a `gh` that finds the repository on `main` and no pull request and answers `issue view` from `issues`, as `api graphql`, which fails when one of them does.
 */
function setup(branch: string, yaml: string | null, issues: Issues = {}, message = "work"): { dir: string; bin: string } {
  const dir = tempDir(true);
  const bin = tempDir();
  git(dir, "checkout", "-q", "-b", "main");
  git(dir, "commit", "-q", "--allow-empty", "-m", "base");
  git(dir, "branch", "develop");
  git(dir, "checkout", "-q", "-b", branch);
  git(dir, "commit", "-q", "--allow-empty", "-m", message);
  if (yaml !== null) writeFiles(dir, { ".claude/viber.yml": yaml });
  fs.writeFileSync(
    `${bin}/gh`,
    [
      "#!/bin/sh",
      'echo "$*" >> "$(dirname "$0")/calls.log"',
      'case "$1 $2" in',
      '  "repo view") printf "https://github.com/o/r\\nmain\\n" ;;',
      '  "pr list") ;;',
      '  "api graphql")',
      "    for n in $(printf '%s' \"$*\" | grep -o 'number:[0-9]*' | tr -dc '0-9\\n'); do",
      '      case "$n" in',
      ...Object.entries(issues).flatMap(([n, issue]) => (issue === "fail" ? [] : [`      ${n}) printf '%s\\n' '${n} ${issue.state} ${issue.title}' ;;`])),
      "      *) exit 1 ;;",
      "      esac",
      "    done ;;",
      '  "issue view")',
      '    case "$3" in',
      ...Object.entries(issues).map(([n, issue]) =>
        issue === "fail"
          ? `      ${n}) echo "error connecting to api.github.com" >&2; exit 1 ;;`
          : `      ${n}) case "$5" in state) echo ${issue.state} ;; *) echo '${issue.title}' ;; esac ;;`,
      ),
      '      *) echo "GraphQL: Could not resolve to an issue or pull request with the number of $3. (repository.issue)" >&2; exit 1 ;;',
      "    esac ;;",
      "esac",
      "exit 0",
      "",
    ].join("\n"),
    { mode: 0o755 },
  );
  return { dir, bin };
}

function facts(dir: string, bin: string, args: string[] = []): string[] {
  const done = runScript(args, dir, bin);
  return done.stdout.split("\n").filter((line) => line !== "");
}

function run(branch: string, yaml: string | null, args: string[] = [], issues: Issues = {}, message = "work"): string[] {
  const { dir, bin } = setup(branch, yaml, issues, message);
  try {
    return facts(dir, bin, args);
  } finally {
    removeDir(dir);
    removeDir(bin);
  }
}

test("on a branch of a type the block carries that type's target, its commits ahead of it, and no question about the target", () => {
  const lines = run("feature/12-login", group(type("feature", "feature/{issue}-{slug}", "develop")));
  assert.ok(lines.includes("STATUS=ready"));
  assert.ok(lines.includes("TARGET=develop"));
  assert.ok(lines.some((line) => line.startsWith("COMMIT=") && line.endsWith(" work")));
  assert.equal(lines.some((line) => line.startsWith("ASK=") || line.startsWith("RERUN=")), false);
});

test("CLOSES is yes when the type's target is the default branch and no when it is another branch", () => {
  assert.ok(run("hotfix/x", group(type("hotfix", "hotfix/{slug}", "main"))).includes("CLOSES=yes"));
  assert.ok(run("feature/x", group(type("feature", "feature/{slug}", "develop"))).includes("CLOSES=no"));
});

test("of two types matching the branch the longer prefix gives the target", () => {
  const yaml = group(type("feature", "feature/{slug}", "develop"), type("sub", "feature/ui/{slug}", "main"));
  const lines = run("feature/ui/button", yaml);
  assert.ok(lines.includes("TARGET=main"));
  assert.ok(lines.includes("CLOSES=yes"));
});

test("a branch matching no type, or a repository with no settings file, still asks for the target", () => {
  for (const yaml of [group(type("feature", "feature/{slug}", "develop")), null]) {
    const lines = run("chore/x", yaml);
    assert.ok(lines.includes("TARGET="));
    assert.ok(lines.includes("ASK=target"));
    assert.ok(lines.some((line) => line.startsWith("RERUN=")));
  }
});

test("a longer matching type lacking base is skipped and the shorter complete type gives the target", () => {
  const yaml = group(type("feature", "feature/{slug}", "develop"), ["    sub:", "      name: feature/ui/{slug}", "      target: main"]);
  const lines = run("feature/ui/button", yaml);
  assert.ok(lines.includes("TARGET=develop"));
  assert.equal(lines.includes("ASK=target"), false);
});

test("the only matching type lacking base gives no target, so the target is asked", () => {
  const lines = run("feature/x", group(["    feature:", "      name: feature/{slug}", "      target: develop"]));
  assert.ok(lines.includes("TARGET="));
  assert.ok(lines.includes("CLOSES="));
  assert.ok(lines.includes("ASK=target"));
  assert.ok(lines.some((line) => line.startsWith("RERUN=")));
});

test("a pattern with no literal prefix matches no branch, so the target is asked", () => {
  const lines = run("anything", group(type("any", "{slug}", "develop")));
  assert.ok(lines.includes("TARGET="));
  assert.ok(lines.includes("ASK=target"));
});

const FEATURE = group(type("feature", "feature/{issue}-{slug}", "develop"));
const open = (title: string) => ({ state: "OPEN", title });
const issueLines = (lines: string[]) => lines.filter((line) => line.startsWith("ISSUE="));

test("an open issue standing in the branch name is the ISSUE, its title leads the TITLE and the footer follows CLOSES", () => {
  const lines = run("feature/12-login", FEATURE, [], { "12": open("Login") });
  assert.deepEqual(
    lines.filter((line) => /^(ISSUE=|ISSUE_TITLE=|TITLE=|FOOTER=)/.test(line)),
    ["ISSUE=12", "ISSUE_TITLE=Login", "TITLE=[12] Login", "FOOTER=Refs #12"],
  );
  const main = run("feature/12-login", group(type("feature", "feature/{issue}-{slug}", "main")), [], { "12": open("Login") });
  assert.ok(main.includes("FOOTER=Closes #12"));
});

test("a closed, absent or failing issue of the branch name is left out with a silent exit 0", () => {
  const cases: Issues[] = [{ "12": { state: "CLOSED", title: "Login" } }, {}, { "12": "fail" }];
  for (const issues of cases) {
    const { dir, bin } = setup("feature/12-login", FEATURE, issues);
    try {
      const done = runScript([], dir, bin);
      assert.equal(done.status, 0);
      assert.equal(done.stderr, "");
      assert.ok(done.stdout.includes("STATUS=ready"));
      assert.equal(issueLines(done.stdout.split("\n")).length, 0);
    } finally {
      removeDir(dir);
      removeDir(bin);
    }
  }
});

test("the number of the branch name leads the ISSUE lines, then the footer numbers ascending, and title and footers follow that order", () => {
  const message = "work\n\nResolves #30, resolves #5\nResolves #12";
  const lines = run("feature/20-login", FEATURE, [], { "20": open("Twenty"), "5": open("Five"), "12": open("Twelve"), "30": open("Thirty") }, message);
  assert.deepEqual(issueLines(lines), ["ISSUE=20", "ISSUE=5", "ISSUE=12", "ISSUE=30"]);
  // Changed on purpose: two or more issues leave TITLE empty and print every title, in the order of the list (R21).
  assert.deepEqual(
    lines.filter((line) => /^(ISSUE_TITLE=|TITLE=)/.test(line)),
    ["ISSUE_TITLE=#20 Twenty", "ISSUE_TITLE=#5 Five", "ISSUE_TITLE=#12 Twelve", "ISSUE_TITLE=#30 Thirty", "TITLE="],
  );
  assert.deepEqual(
    lines.filter((line) => line.startsWith("FOOTER=")),
    ["FOOTER=Refs #20", "FOOTER=Refs #5", "FOOTER=Refs #12", "FOOTER=Refs #30"],
  );
});

test("two issues with one failing title lookup print both titles in order, the failed one as not read, and an empty TITLE", () => {
  const lines = run("feature/20-login", FEATURE, [], { "20": open("Twenty"), "5": { state: "OPEN", title: "" } }, "work\n\nResolves #5");
  assert.deepEqual(issueLines(lines), ["ISSUE=20", "ISSUE=5"]);
  assert.deepEqual(
    lines.filter((line) => /^(ISSUE_TITLE=|TITLE=)/.test(line)),
    ["ISSUE_TITLE=#20 Twenty", "ISSUE_TITLE=#5 (not read)", "TITLE="],
  );
});

test("a footer repeating the number of the branch name appears once, at the first place", () => {
  const lines = run("feature/20-login", FEATURE, [], { "20": open("Twenty") }, "work\n\nResolves #20");
  assert.deepEqual(issueLines(lines), ["ISSUE=20"]);
});

test("--target wins over the type's target, CLOSES follows it and the number of the branch name still leads", () => {
  const lines = run("feature/20-login", FEATURE, ["--target", "main"], { "20": open("Twenty"), "3": open("Three") }, "work\n\nResolves #3");
  assert.ok(lines.includes("TARGET=main"));
  assert.ok(lines.includes("CLOSES=yes"));
  assert.deepEqual(issueLines(lines), ["ISSUE=20", "ISSUE=3"]);
  assert.ok(lines.includes("FOOTER=Closes #20"));
});

test("a number of the branch name standing in a Resolves footer stays first, once, with no state check, whatever its state", () => {
  const { dir, bin } = setup("feature/20-login", FEATURE, { "20": { state: "CLOSED", title: "Twenty" }, "3": open("Three") }, "work\n\nResolves #20\nResolves #3");
  try {
    const lines = facts(dir, bin);
    assert.deepEqual(issueLines(lines), ["ISSUE=20", "ISSUE=3"]);
    assert.deepEqual(
      lines.filter((line) => line.startsWith("FOOTER=")),
      ["FOOTER=Refs #20", "FOOTER=Refs #3"],
    );
    const calls = fs.readFileSync(`${bin}/calls.log`, "utf-8").split("\n");
    assert.equal(calls.some((call) => /^issue view 20 --json state/.test(call)), false);
  } finally {
    removeDir(dir);
    removeDir(bin);
  }
});

test("a type's target resolving to no ref is asked for as with no match, and the number of the branch name still joins", () => {
  const yaml = group(type("feature", "feature/{issue}-{slug}", "nowhere"));
  const lines = run("feature/12-login", yaml, [], { "12": open("Login") });
  assert.ok(lines.includes("STATUS=ready"));
  assert.ok(lines.includes("TARGET="));
  assert.ok(lines.includes("CLOSES="));
  assert.equal(lines.some((line) => line.startsWith("COMMIT=")), false);
  assert.ok(lines.includes("ASK=target"));
  assert.ok(lines.some((line) => line.startsWith("RERUN=")));
  assert.deepEqual(issueLines(lines), ["ISSUE=12"]);
  assert.ok(lines.includes("FOOTER=Refs #12"));
});

/** The block of a branch with no usable node part: no target, no number of the branch name, the question about the target. */
const NO_NODE_BLOCK = [
  "STATUS=ready",
  "REPO=https://github.com/o/r",
  "BRANCH=feature/12-login",
  "DEFAULT=main",
  "TARGET=",
  "CLOSES=",
  "TYPE=feat",
  "ISSUE_TITLE=",
  "TEMPLATE=",
  "TITLE=",
];
const withoutVolatile = (lines: string[]) => lines.filter((line) => !/^(BODY_FILE|RERUN)=/.test(line));
const closedBlock = (lines: string[]) => {
  assert.ok(lines.some((line) => line.startsWith("RERUN=")));
  const [ask, ...rest] = [...withoutVolatile(lines)].reverse();
  assert.equal(ask, "ASK=target");
  return rest.reverse();
};

/** `runWithNode` needs symlinks, `/bin/sh` and a `:`-separated PATH: on Windows its tests are skipped. */
const NO_POSIX = process.platform === "win32" && "needs symlinks, /bin/sh and a POSIX PATH";

/** Runs the script in the repository of `setup` with `bin` holding a `node` of `nodeScript`, or with a PATH of sh, git and the basic tools and no node at all. */
function runWithNode(nodeScript: string | null): { status: number | null; stderr: string; lines: string[] } {
  const { dir, bin } = setup("feature/12-login", FEATURE, { "12": open("Login") });
  try {
    let path = `${bin}:${process.env.PATH}`;
    if (nodeScript === null) {
      const tools = tempDir();
      const dirs = (process.env.PATH ?? "").split(":");
      for (const tool of ["sh", "git", "dirname", "tr", "sed", "grep", "sort", "date", "pwd"]) {
        const found = dirs.map((d) => `${d}/${tool}`).find((p) => fs.existsSync(p));
        if (found) fs.symlinkSync(found, `${tools}/${tool}`);
      }
      fs.symlinkSync(`${bin}/gh`, `${tools}/gh`);
      path = tools;
    } else {
      fs.writeFileSync(`${bin}/node`, `#!/bin/sh\n${nodeScript}\n`, { mode: 0o755 });
    }
    const done = spawnSync("/bin/sh", [SCRIPT], { cwd: dir, env: { ...ENV, PATH: path }, encoding: "utf-8" });
    return { status: done.status, stderr: done.stderr, lines: done.stdout.split("\n").filter((line) => line !== "") };
  } finally {
    removeDir(dir);
    removeDir(bin);
  }
}

test("with no node on the PATH the block is today's: no target, no number from the branch name, the question about the target, no message", { skip: NO_POSIX }, () => {
  const { status, stderr, lines } = runWithNode(null);
  assert.equal(status, 0);
  assert.equal(stderr, "");
  assert.deepEqual(closedBlock(lines).filter((line) => !line.startsWith("COMMIT=")), NO_NODE_BLOCK);
  assert.equal(lines.some((line) => line.startsWith("ISSUE=")), false);
});

test("a node that writes to stderr and exits non-zero, as one older than 22.18 does on a .ts file, gives the same block with no message", { skip: NO_POSIX }, () => {
  const { status, stderr, lines } = runWithNode('echo "SyntaxError: Unexpected token" >&2\nexit 9');
  assert.equal(status, 0);
  assert.equal(stderr, "");
  assert.deepEqual(closedBlock(lines).filter((line) => !line.startsWith("COMMIT=")), NO_NODE_BLOCK);
});

test("a node that prints a target and a number and then exits non-zero is a failed node part: the same block", { skip: NO_POSIX }, () => {
  const { status, stderr, lines } = runWithNode("echo develop\necho 12\nexit 1");
  assert.equal(status, 0);
  assert.equal(stderr, "");
  assert.deepEqual(closedBlock(lines).filter((line) => !line.startsWith("COMMIT=")), NO_NODE_BLOCK);
});

test("a node that exits 0 with an empty output gives the same block with no message", { skip: NO_POSIX }, () => {
  const { status, stderr, lines } = runWithNode("exit 0");
  assert.equal(status, 0);
  assert.equal(stderr, "");
  assert.deepEqual(closedBlock(lines).filter((line) => !line.startsWith("COMMIT=")), NO_NODE_BLOCK);
});

test("a group whose types the branch does not match, a settings file with no branching group, and no settings file give the same block", () => {
  const yamls = [group(type("hotfix", "hotfix/{issue}-{slug}", "main")), "other:\n  key: value\n", null];
  for (const yaml of yamls) {
    const lines = run("feature/12-login", yaml, [], { "12": open("Login") });
    assert.deepEqual(closedBlock(lines).filter((line) => !line.startsWith("COMMIT=")), NO_NODE_BLOCK);
    assert.equal(lines.some((line) => line.startsWith("ISSUE=")), false);
  }
});

const leftOut = (lines: string[]) => lines.filter((line) => line.startsWith("LEFT_OUT="));

test("issue arguments of any form, at any place among other words, join after the branch number and before the footers, each once", () => {
  const issues: Issues = { "20": open("Twenty"), "7": open("Seven"), "9": open("Nine"), "3": open("Three") };
  const args = ["now", "12", "#7", "https://github.com/o/r/issues/9", "it's", "https://github.com/x/y/issues/4", "#7", "--target", "main", "#20"];
  const { dir, bin } = setup("feature/20-login", FEATURE, issues, "work\n\nResolves #3");
  try {
    const done = runScript(args, dir, bin);
    const lines = done.stdout.split("\n").filter((line) => line !== "");
    assert.equal(done.status, 0);
    assert.equal(done.stderr, "");
    assert.ok(lines.includes("STATUS=ready"));
    assert.ok(lines.includes("TARGET=main"));
    assert.deepEqual(issueLines(lines), ["ISSUE=20", "ISSUE=7", "ISSUE=9", "ISSUE=3"]);
    assert.deepEqual(
      lines.filter((line) => line.startsWith("FOOTER=")),
      ["FOOTER=Closes #20", "FOOTER=Closes #7", "FOOTER=Closes #9", "FOOTER=Closes #3"],
    );
    // A link to another repository is in no ISSUE, TITLE or FOOTER line: it is named as left out.
    assert.deepEqual(leftOut(lines), ["LEFT_OUT=https://github.com/x/y/issues/4 | another repository"]);
    assert.equal(lines.some((line) => /^(ISSUE|ISSUE_TITLE|TITLE|FOOTER)=.*\b4\b/.test(line)), false);
  } finally {
    removeDir(dir);
    removeDir(bin);
  }
});

test("an argument issue no footer names joins only while open: a closed, missing or unreadable one is named with its reason and the block stays ready", () => {
  const issues: Issues = { "5": { state: "CLOSED", title: "Five" }, "8": "fail", "7": open("Seven") };
  const lines = run("chore/x", null, ["#5", "#6", "#8", "#7"], issues);
  assert.ok(lines.includes("STATUS=ready"));
  assert.deepEqual(issueLines(lines), ["ISSUE=7"]);
  assert.deepEqual(leftOut(lines), ["LEFT_OUT=#5 | closed", "LEFT_OUT=#6 | does not exist", "LEFT_OUT=#8 | could not be read"]);
  assert.deepEqual(
    lines.filter((line) => line.startsWith("FOOTER=")),
    ["FOOTER=Refs #7"],
  );
});

test("an argument issue a footer also names stays at the argument's place with no state check and no line, closed, missing or unreadable", () => {
  const issues: Issues = { "20": open("Twenty"), "5": { state: "CLOSED", title: "Five" }, "8": "fail" };
  const { dir, bin } = setup("feature/20-login", FEATURE, issues, "work\n\nResolves #5\nResolves #6\nResolves #8");
  try {
    const lines = facts(dir, bin, ["#8", "#5"]);
    assert.deepEqual(issueLines(lines), ["ISSUE=20", "ISSUE=8", "ISSUE=5", "ISSUE=6"]);
    assert.deepEqual(leftOut(lines), []);
    const calls = fs.readFileSync(`${bin}/calls.log`, "utf-8").split("\n");
    assert.equal(calls.some((call) => /^issue view [58] --json state/.test(call)), false);
  } finally {
    removeDir(dir);
    removeDir(bin);
  }
});

test("RERUN carries the references of the call and the rerun with the target gives the same list and the same left-out issues", () => {
  const issues: Issues = { "7": open("Seven"), "9": { state: "CLOSED", title: "Nine" } };
  const refs = ["#7", "https://github.com/o/r/issues/9", "#6", "https://github.com/x/y/issues/4"];
  const { dir, bin } = setup("chore/x", null, issues);
  try {
    const first = facts(dir, bin, ["see", ...refs]);
    const rerun = first.find((line) => line.startsWith("RERUN="));
    assert.ok(rerun?.endsWith('--target "<branch>" "#7" "https://github.com/o/r/issues/9" "#6" "https://github.com/x/y/issues/4"'));
    const second = facts(dir, bin, ["--target", "develop", ...refs]);
    assert.deepEqual(issueLines(second), issueLines(first));
    assert.deepEqual(issueLines(first), ["ISSUE=7"]);
    assert.deepEqual(leftOut(second), leftOut(first));
    assert.equal(leftOut(first).length, 3);
  } finally {
    removeDir(dir);
    removeDir(bin);
  }
});

test("the states and titles of all issues come from one request, and from one each only when it fails", () => {
  for (const [refs, views] of [[["#7", "#9"], 0], [["#7", "#9", "#6"], 6]] as const) {
    const { dir, bin } = setup("feature/20-login", FEATURE, { "20": open("Twenty"), "7": open("Seven"), "9": { state: "CLOSED", title: "Nine" } });
    try {
      const lines = facts(dir, bin, [...refs]);
      assert.deepEqual(lines.filter((line) => line.startsWith("ISSUE_TITLE=")), ["ISSUE_TITLE=#20 Twenty", "ISSUE_TITLE=#7 Seven"]);
      assert.ok(leftOut(lines).includes("LEFT_OUT=#9 | closed"));
      const calls = fs.readFileSync(`${bin}/calls.log`, "utf-8").split("\n");
      assert.equal(calls.filter((call) => call.startsWith("api graphql --hostname github.com ")).length, 1);
      // The state of 20, 7, 9 and 6 and the title of 20 and 7.
      assert.equal(calls.filter((call) => call.startsWith("issue view")).length, views);
    } finally {
      removeDir(dir);
      removeDir(bin);
    }
  }
});

test("--target with a missing or empty value ends with exit 2 and nothing on stdout, wherever it stands among the arguments", () => {
  const { dir, bin } = setup("chore/x", null);
  try {
    for (const args of [["--target"], ["#7", "--target"], ["--target", ""], ["word", "--target", "", "#7"]]) {
      const done = runScript(args, dir, bin);
      assert.equal(done.status, 2);
      assert.equal(done.stdout, "");
      assert.match(done.stderr, /^ERROR pr-facts\.sh: usage/);
    }
  } finally {
    removeDir(dir);
    removeDir(bin);
  }
});

test("a backslash in an issue title or a commit subject is printed as it stands", () => {
  const yaml = group(type("feature", "feature/{issue}-{slug}", "develop"));
  const title = "Escape \\n in C:\\code";
  // The substituted gh prints the title with printf, as the real one prints it raw.
  const { dir, bin } = setup("feature/12-x", yaml, { 12: { state: "OPEN", title } }, "fix \\t and \\c here");
  try {
    const gh = fs.readFileSync(`${bin}/gh`, "utf-8");
    fs.writeFileSync(`${bin}/gh`, gh.replace(`echo '${title}'`, () => `printf '%s\\n' '${title}'`));
    const lines = facts(dir, bin);
    assert.ok(lines.includes(`ISSUE_TITLE=${title}`));
    assert.ok(lines.includes(`TITLE=[12] ${title}`));
    assert.ok(lines.some((line) => line.startsWith("COMMIT=") && line.endsWith(" fix \\t and \\c here")));
  } finally {
    removeDir(dir);
    removeDir(bin);
  }
});
