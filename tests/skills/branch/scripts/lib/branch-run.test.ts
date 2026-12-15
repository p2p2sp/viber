/*
 * The run of the branch skill, over a fake file system and a fake git.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { runBranch } from "../../../../../viber/skills/branch/scripts/lib/branch-run.ts";
import type { Fs, Git } from "../../../../../viber/skills/branch/scripts/lib/ports.ts";
import { fakeGh } from "../../../../fake-ports.ts";

const YAML = ["branching:", "  types:", "    feature:", "      base: develop", "      name: feature/{issue}-{slug}", "      target: develop", ""].join("\n");
const START = "a".repeat(40);

interface Fake extends Git {
  fetched: string[][];
  asked: string[][];
  created: string[][];
  configKeys: string[];
  /** The refs the commit count was asked between. */
  counted: string[][];
  /** The pushes asked, as [remote, branch]. */
  pushed: string[][];
  /** What the next push answers. */
  pushAnswer: { ok: boolean; err: string };
  /** The object ids `blob` answers, keyed `<ref>:<path>`. */
  blobs: Record<string, string>;
}

/** A git whose `branch.develop.remote` is `remote`, the remote head of the new name absent unless `lsExit` says otherwise. */
function fakeGit(remote: string, lsExit = 2, fetchOk = true, local: string[] = [], hasRef = true, ahead: number | null = 3): Fake {
  const fake: Fake = {
    fetched: [],
    asked: [],
    created: [],
    configKeys: [],
    counted: [],
    pushed: [],
    pushAnswer: { ok: true, err: "" },
    blobs: {},
    blob: (_root, ref, path) => fake.blobs[`${ref}:${path}`] ?? null,
    push(_root, rem, branch) {
      fake.pushed.push([rem, branch]);
      return fake.pushAnswer;
    },
    current: () => "develop",
    countAhead(_root, from, to) {
      fake.counted.push([from, to]);
      return ahead;
    },
    uncommitted: () => [],
    repoRoot: () => "/r",
    localBranch: (_root, name) => local.includes(name),
    config(_root, key) {
      fake.configKeys.push(key);
      return key === "branch.develop.remote" ? remote : "";
    },
    fetch(_root, rem, branch) {
      fake.fetched.push([rem, branch]);
      return fetchOk;
    },
    lsRemote(_root, rem, name) {
      fake.asked.push([rem, name]);
      return lsExit;
    },
    resolve: (_root, ref) => ((hasRef && (ref === "refs/remotes/origin/develop" || ref === "refs/remotes/upstream/develop")) || ref === "HEAD" ? START : null),
    createBranch(_root, name, start) {
      fake.created.push([name, start]);
      return { ok: true, err: "" };
    },
  };
  return fake;
}

const fakeFs = (yaml: string | null): Fs => ({ readText: (path) => (path === "/r/.claude/viber.yml" ? yaml : null) });

test("the remote is branch.<base>.remote and falls back to origin when it is empty or a dot", () => {
  for (const [remote, expected] of [["upstream", "upstream"], ["", "origin"], [".", "origin"]]) {
    const git = fakeGit(remote);
    const lines = runBranch(fakeFs(YAML), git, fakeGh(), "/r", ["feature", "Add", "login"]);
    assert.deepEqual(git.configKeys, ["branch.develop.remote"]);
    assert.deepEqual(git.fetched, [[expected, "develop"]]);
    assert.deepEqual(git.asked, [[expected, "feature/add-login"]]);
    assert.deepEqual(git.created, [["feature/add-login", `refs/remotes/${expected}/develop`]]);
    assert.deepEqual(lines, ["branch: feature/add-login", `base: ${expected}/develop`, `start: ${START}`]);
  }
});

test("the text words join into one slug", () => {
  const git = fakeGit("");
  assert.equal(runBranch(fakeFs(YAML), git, fakeGh(), "/r", ["feature", "Zażółć", "gęślą", "jaźń"])[0], "branch: feature/zazolc-gesla-jazn");
});

test("a branch already on the remote is not created", () => {
  const git = fakeGit("", 0);
  const lines = runBranch(fakeFs(YAML), git, fakeGh(), "/r", ["feature", "Add login"]);
  assert.deepEqual(git.created, []);
  assert.match(lines[0], /^STOP: .*feature\/add-login/);
  assert.equal(lines.length, 1);
});

test("a failed existence check creates nothing", () => {
  const git = fakeGit("", 128);
  const lines = runBranch(fakeFs(YAML), git, fakeGh(), "/r", ["feature", "Add login"]);
  assert.deepEqual(git.created, []);
  assert.match(lines[0], /^STOP: /);
});

test("a failed fetch cuts the branch from the last known remote-tracking base, skips the remote check and says so", () => {
  const git = fakeGit("upstream", 0, false);
  const lines = runBranch(fakeFs(YAML), git, fakeGh(), "/r", ["feature", "Add login"]);
  assert.deepEqual(git.asked, []);
  assert.deepEqual(git.created, [["feature/add-login", "refs/remotes/upstream/develop"]]);
  assert.deepEqual(lines.slice(0, 3), ["branch: feature/add-login", "base: upstream/develop", `start: ${START}`]);
  assert.equal(lines.length, 4);
  assert.match(lines[3], /^note: .*not refreshed.*remote was not checked/);
});

test("a failed fetch with no remote-tracking base stops and creates nothing", () => {
  const git = fakeGit("", 2, false, [], false);
  const lines = runBranch(fakeFs(YAML), git, fakeGh(), "/r", ["feature", "Add login"]);
  assert.deepEqual(git.created, []);
  assert.deepEqual(git.asked, []);
  assert.equal(lines.length, 1);
  assert.match(lines[0], /^STOP: .*origin\/develop/);
});

test("a missing group or an empty slug stops before any git call that changes anything", () => {
  for (const [yaml, args] of [[null, ["feature", "x"]], [YAML, ["feature", "!!!"]]] as [string | null, string[]][]) {
    const git = fakeGit("");
    const lines = runBranch(fakeFs(yaml), git, fakeGh(), "/r", args);
    assert.match(lines[0], /^STOP: /);
    assert.deepEqual([git.fetched, git.created], [[], []]);
  }
});

test("a text with no a-z0-9 character stops with a line saying no slug came out of the text", () => {
  const git = fakeGit("");
  const gh = fakeGh();
  const lines = runBranch(fakeFs(YAML), git, gh, "/r", ["feature", "!!!", "---"]);
  assert.equal(lines.length, 1);
  assert.match(lines[0], /^STOP: no slug came out of the text/);
  assert.deepEqual([git.fetched, git.asked, git.created, gh.calls], [[], [], [], []]);
});

test("an issue, no text and a title with no a-z0-9 character stops the same way", () => {
  const git = fakeGit("");
  const lines = runBranch(fakeFs(YAML), git, fakeGh(TITLE("!!! ---")), "/r", ["feature", "#42"]);
  assert.equal(lines.length, 1);
  assert.match(lines[0], /^STOP: no slug came out of the text/);
  assert.deepEqual([git.fetched, git.asked, git.created], [[], [], []]);
});

test("a missing group stops with a pointer to /viber:setup", () => {
  for (const yaml of [null, "directories:\n  - a\n"]) {
    const git = fakeGit("");
    const lines = runBranch(fakeFs(yaml), git, fakeGh(), "/r", ["feature", "x"]);
    assert.equal(lines.length, 1);
    assert.match(lines[0], /^STOP: .*\/viber:setup/);
    assert.deepEqual([git.fetched, git.created], [[], []]);
  }
});

test("a chosen type lacking base, name or target stops and names the key", () => {
  for (const key of ["base", "name", "target"]) {
    const yaml = YAML.split("\n").filter((line) => !line.trim().startsWith(`${key}:`)).join("\n");
    const git = fakeGit("");
    const lines = runBranch(fakeFs(yaml), git, fakeGh(), "/r", ["feature", "x"]);
    assert.equal(lines.length, 1);
    assert.match(lines[0], new RegExp(`^STOP: .*\\b${key}\\b`));
    assert.deepEqual([git.fetched, git.created], [[], []]);
  }
});

test("a branch name already local stops and creates nothing", () => {
  const git = fakeGit("", 2, true, ["feature/add-login"]);
  const lines = runBranch(fakeFs(YAML), git, fakeGh(), "/r", ["feature", "Add login"]);
  assert.equal(lines.length, 1);
  assert.match(lines[0], /^STOP: .*feature\/add-login.*local/);
  assert.deepEqual(git.created, []);
});

test("git's refusal to create the branch is printed as it is and no other line follows", () => {
  const git = fakeGit("");
  git.createBranch = (_root, name, start) => {
    git.created.push([name, start]);
    return { ok: false, err: "error: Your local changes to the following files would be overwritten by checkout:\n\ta.txt" };
  };
  const lines = runBranch(fakeFs(YAML), git, fakeGh(), "/r", ["feature", "Add login"]);
  assert.deepEqual(lines, ["STOP: error: Your local changes to the following files would be overwritten by checkout:\n\ta.txt"]);
});

test("an issue given as #N or as an issue link after the type fills {issue}; the rest is the text", () => {
  for (const args of [["feature", "#42", "Add", "login"], ["feature", "#42 Add login"], ["feature", "https://github.com/acme/app/issues/42", "Add login"], ["feature", "https://git.example.com:8443/acme/app/issues/42", "Add", "login"]]) {
    const git = fakeGit("");
    const lines = runBranch(fakeFs(YAML), git, fakeGh(), "/r", args);
    assert.deepEqual(git.created, [["feature/42-add-login", "refs/remotes/origin/develop"]]);
    assert.equal(lines[0], "branch: feature/42-add-login");
  }
});

test("a bare number after the type is text, not an issue", () => {
  const git = fakeGit("");
  const yaml = YAML.replace("feature/{issue}-{slug}", "feature/{slug}-{issue}");
  assert.equal(runBranch(fakeFs(yaml), git, fakeGh(), "/r", ["feature", "42", "add", "login"])[0], "branch: feature/42-add-login-");
});

test("a #N that is not first after the type, or a link that is not an issue link, stays text", () => {
  const git = fakeGit("");
  assert.equal(runBranch(fakeFs(YAML), git, fakeGh(), "/r", ["feature", "Add", "#42", "login"])[0], "branch: feature/add-42-login");
  const other = fakeGit("");
  assert.equal(runBranch(fakeFs(YAML), other, fakeGh(), "/r", ["feature", "https://github.com/acme/app/pull/42", "x"])[0], "branch: feature/https-github-com-acme-app-pull-42-x");
});

const TITLE = (title: string) => (args: string[]) => (args[0] === "issue" && args[1] === "view" && args[2] === "42" ? { out: `${title}\n` } : { exit: 1, err: "unexpected call" });

test("an issue and no text take the slug from the issue's title, asked of gh", () => {
  const git = fakeGit("");
  const gh = fakeGh(TITLE("Add the login page!"));
  const lines = runBranch(fakeFs(YAML), git, gh, "/r", ["feature", "#42"]);
  assert.deepEqual(gh.calls, [["issue", "view", "42", "--json", "title", "--jq", ".title"]]);
  assert.deepEqual(git.created, [["feature/42-add-the-login-page", "refs/remotes/origin/develop"]]);
  assert.equal(lines[0], "branch: feature/42-add-the-login-page");
});

test("an issue and a text take the slug from the text and look no title up", () => {
  const git = fakeGit("");
  const gh = fakeGh(TITLE("Something else"));
  assert.equal(runBranch(fakeFs(YAML), git, gh, "/r", ["feature", "#42", "Add", "login"])[0], "branch: feature/42-add-login");
  assert.deepEqual(gh.calls, []);
});

test("a failed title lookup stops with a message and changes nothing", () => {
  for (const answer of [{ exit: 1, err: "HTTP 404" }, { exit: 127 }, { out: "  \n" }]) {
    const git = fakeGit("");
    const lines = runBranch(fakeFs(YAML), git, fakeGh(() => answer), "/r", ["feature", "#42"]);
    assert.equal(lines.length, 1);
    assert.match(lines[0], /^STOP: .*42/);
    assert.deepEqual([git.fetched, git.asked, git.created], [[], [], []]);
  }
});

test("a type whose name has no {issue} keeps the number out, still takes the slug from the title and prints a line saying so", () => {
  const yaml = YAML.replace("feature/{issue}-{slug}", "feature/{slug}");
  for (const args of [["feature", "#42"], ["feature", "#42", "Add", "login"]]) {
    const git = fakeGit("");
    const gh = fakeGh(TITLE("Add login"));
    const lines = runBranch(fakeFs(yaml), git, gh, "/r", args);
    assert.deepEqual(git.created, [["feature/add-login", "refs/remotes/origin/develop"]]);
    assert.deepEqual(lines.slice(0, 3), ["branch: feature/add-login", "base: origin/develop", `start: ${START}`]);
    assert.equal(lines.length, 4);
    assert.match(lines[3], /^issue: .*feature.*no \{issue\}/);
  }
  const plain = runBranch(fakeFs(yaml), fakeGit(""), fakeGh(), "/r", ["feature", "Add", "login"]);
  assert.equal(plain.length, 3);
});

test("the no {issue} line follows the failed-fetch note", () => {
  const yaml = YAML.replace("feature/{issue}-{slug}", "feature/{slug}");
  const lines = runBranch(fakeFs(yaml), fakeGit("", 2, false), fakeGh(), "/r", ["feature", "#42", "Add", "login"]);
  assert.equal(lines.length, 5);
  assert.match(lines[3], /^note: /);
  assert.match(lines[4], /^issue: /);
});

const MANY = ["branching:", "  types:", ...["feature", "bugfix", "hotfix", "chore", "docs", "release"].flatMap((key) => [`    ${key}:`, "      base: develop", "      name: x/{slug}", "      target: develop"]), ""].join("\n");

test("a first word that is no type's key creates nothing and lists the keys in file order with the whole argument as text", () => {
  for (const args of [["Add", "login", "page"], ["Add login page"], ["hotfix2", "x"]]) {
    const git = fakeGit("");
    const lines = runBranch(fakeFs(MANY), git, fakeGh(), "/r", args);
    assert.deepEqual([git.fetched, git.asked, git.created], [[], [], []]);
    assert.deepEqual(lines, ["ask: type", ...["feature", "bugfix", "hotfix", "chore", "docs", "release"].map((key) => `type: ${key}`), `text: ${args.join(" ")}`]);
  }
});

test("an issue first, or no argument at all, also asks for the type with the whole argument as text", () => {
  for (const args of [["#12", "Add", "login"], []]) {
    const git = fakeGit("");
    const lines = runBranch(fakeFs(YAML), git, fakeGh(), "/r", args);
    assert.deepEqual(lines, ["ask: type", "type: feature", `text: ${args.join(" ")}`]);
    assert.deepEqual(git.created, []);
  }
});

test("a first word equals a key only on an exact match", () => {
  const git = fakeGit("");
  const lines = runBranch(fakeFs(YAML), git, fakeGh(), "/r", ["Feature", "login"]);
  assert.deepEqual(lines, ["ask: type", "type: feature", "text: Feature login"]);
  assert.deepEqual(git.created, []);
  assert.equal(runBranch(fakeFs(YAML), fakeGit(""), fakeGh(), "/r", ["feature login"])[0], "branch: feature/login");
});

test("a type with neither text nor issue creates nothing and prints a line saying the text is missing", () => {
  for (const args of [["feature"], ["feature", "  "]]) {
    const git = fakeGit("");
    const gh = fakeGh();
    const lines = runBranch(fakeFs(YAML), git, gh, "/r", args);
    assert.deepEqual(lines, ["ask: text"]);
    assert.deepEqual([git.fetched, git.asked, git.created], [[], [], []]);
  }
});

const TWO = ["branching:", "  types:", "    feature:", "      base: develop", "      name: feature/{slug}", "      target: develop", "    bugfix:", "      base: develop", "      name: bugfix/{slug}", "      target: develop", "    hotfix:", "      base: main", "      name: hotfix/{slug}", "      target: main", "    broken:", "      base: develop", "      name: broken/{slug}", ""].join("\n");

test("state prints the branch, the complete types based on it in file order, the unpushed count and each uncommitted path", () => {
  const git = fakeGit("upstream");
  git.uncommitted = () => ["a b.txt", "c,d.txt", "it's.txt", "dir/new.txt"];
  const lines = runBranch(fakeFs(TWO), git, fakeGh(), "/r", ["state"]);
  assert.deepEqual(lines, ["branch: develop", "type: feature", "type: bugfix", "unpushed: 3", "changed: a b.txt", "changed: c,d.txt", "changed: it's.txt", "changed: dir/new.txt"]);
  // The remote is found as a create finds it, and the base is counted against its remote-tracking branch.
  assert.deepEqual(git.counted, [["refs/remotes/upstream/develop", "refs/heads/develop"]]);
  assert.deepEqual([git.fetched, git.asked, git.created], [[], [], []]);
});

test("state prints no number when the remote-tracking branch of the base is unknown", () => {
  const lines = runBranch(fakeFs(TWO), fakeGit("", 2, true, [], false), fakeGh(), "/r", ["state"]);
  assert.deepEqual(lines, ["branch: develop", "type: feature", "type: bugfix"]);
});

test("state prints a count of 0 as a number", () => {
  assert.ok(runBranch(fakeFs(TWO), fakeGit("", 2, true, [], true, 0), fakeGh(), "/r", ["state"]).includes("unpushed: 0"));
});

test("state prints no type and no STOP on a detached HEAD, with no group and on a branch that is no base", () => {
  const detached = fakeGit("");
  detached.current = () => null;
  detached.uncommitted = () => ["x.txt"];
  const feature = fakeGit("");
  feature.current = () => "feature/add-login";
  for (const [yaml, git] of [[TWO, detached], [null, fakeGit("")], ["directories:\n  - a\n", fakeGit("")], [TWO, feature]] as [string | null, Fake][]) {
    const lines = runBranch(fakeFs(yaml), git, fakeGh(), "/r", ["state"]);
    assert.ok(lines.every((line) => !line.startsWith("type:") && !line.startsWith("STOP:") && !line.startsWith("unpushed:")), lines.join("|"));
    assert.deepEqual(git.counted, []);
  }
  assert.deepEqual(runBranch(fakeFs(TWO), detached, fakeGh(), "/r", ["state"]), ["detached", "changed: x.txt"]);
  assert.deepEqual(runBranch(fakeFs(null), fakeGit(""), fakeGh(), "/r", ["state"]), ["branch: develop"]);
});

test("state is the call only as the whole argument: with other words it is a type and a text, as today", () => {
  const yaml = YAML.replace("feature:", "state:");
  const git = fakeGit("");
  assert.equal(runBranch(fakeFs(yaml), git, fakeGh(), "/r", ["state", "Add login"])[0], "branch: feature/add-login");
  assert.deepEqual(runBranch(fakeFs(YAML), fakeGit(""), fakeGh(), "/r", ["state", "Add login"]), ["ask: type", "type: feature", "text: state Add login"]);
  assert.deepEqual(runBranch(fakeFs(YAML), fakeGit(""), fakeGh(), "/r", ["Add state"]), ["ask: type", "type: feature", "text: Add state"]);
});

test("push-base pushes the current base to the branch of the same name on its remote and prints one line", () => {
  for (const [remote, expected] of [["upstream", "upstream"], ["", "origin"], [".", "origin"]]) {
    const git = fakeGit(remote);
    assert.deepEqual(runBranch(fakeFs(TWO), git, fakeGh(), "/r", ["push-base"]), [`pushed: ${expected}/develop`]);
    assert.deepEqual(git.pushed, [[expected, "develop"]]);
    assert.deepEqual([git.fetched, git.asked, git.created], [[], [], []]);
  }
});

test("a refused push prints one STOP with git's reason and creates nothing", () => {
  const git = fakeGit("");
  git.pushAnswer = { ok: false, err: "! [remote rejected] develop -> develop (protected branch hook declined)" };
  assert.deepEqual(runBranch(fakeFs(TWO), git, fakeGh(), "/r", ["push-base"]), ["STOP: ! [remote rejected] develop -> develop (protected branch hook declined)"]);
  assert.deepEqual([git.fetched, git.asked, git.created], [[], [], []]);
  git.pushAnswer = { ok: false, err: "" };
  const lines = runBranch(fakeFs(TWO), git, fakeGh(), "/r", ["push-base"]);
  assert.equal(lines.length, 1);
  assert.match(lines[0], /^STOP: /);
});

test("push-base on a detached HEAD, on a branch that is no base, with no group or on a base of no complete type stops and pushes nothing", () => {
  const detached = fakeGit("");
  detached.current = () => null;
  const feature = fakeGit("");
  feature.current = () => "feature/add-login";
  const incomplete = fakeGit("");
  incomplete.current = () => "main";
  const onlyBroken = ["branching:", "  types:", "    broken:", "      base: main", "      name: broken/{slug}", ""].join("\n");
  for (const [yaml, git] of [[TWO, detached], [TWO, feature], [null, fakeGit("")], ["directories:\n  - a\n", fakeGit("")], [onlyBroken, incomplete]] as [string | null, Fake][]) {
    const lines = runBranch(fakeFs(yaml), git, fakeGh(), "/r", ["push-base"]);
    assert.equal(lines.length, 1, lines.join("|"));
    assert.match(lines[0], /^STOP: /);
    assert.deepEqual(git.pushed, []);
  }
});

test("push-base is the call only as the whole argument, and a create pushes nothing and prints what it printed", () => {
  const git = fakeGit("");
  assert.deepEqual(runBranch(fakeFs(YAML), git, fakeGh(), "/r", ["push-base", "Add login"]), ["ask: type", "type: feature", "text: push-base Add login"]);
  assert.deepEqual(runBranch(fakeFs(YAML), git, fakeGh(), "/r", ["feature", "Add", "login"]), ["branch: feature/add-login", "base: origin/develop", `start: ${START}`]);
  assert.deepEqual(git.pushed, []);
});

const OUT = "docs/_specs/x/outcome.md";
const withBlobs = (head: string | null, remote: string | null, hasRef = true): Fake => {
  const git = fakeGit("", 2, true, [], hasRef);
  if (head !== null) git.blobs[`HEAD:${OUT}`] = head;
  if (remote !== null) git.blobs[`refs/remotes/origin/develop:${OUT}`] = remote;
  return git;
};

test("state followed by one outcome.md path prints, after the unpushed line and before the changed lines, that the file is on the remote base", () => {
  const git = withBlobs("b1", "b1");
  git.uncommitted = () => ["x.txt"];
  assert.deepEqual(runBranch(fakeFs(TWO), git, fakeGh(), "/r", ["state", OUT]), ["branch: develop", "type: feature", "type: bugfix", "unpushed: 3", "outcome: on remote base", "changed: x.txt"]);
});

test("an outcome.md committed on the local base only, or changed since the remote base, is not on the remote base", () => {
  for (const git of [withBlobs("b1", null), withBlobs("b2", "b1"), withBlobs(null, null)]) {
    assert.ok(runBranch(fakeFs(TWO), git, fakeGh(), "/r", ["state", OUT]).includes("outcome: not on remote base"));
  }
});

test("with no known remote-tracking base the outcome.md is not on the remote base and no number is printed", () => {
  const lines = runBranch(fakeFs(TWO), withBlobs("b1", "b1", false), fakeGh(), "/r", ["state", OUT]);
  assert.deepEqual(lines, ["branch: develop", "type: feature", "type: bugfix", "outcome: not on remote base"]);
});

test("the path is read absolute or relative to the repository, with / or \\", () => {
  for (const given of [OUT, `./${OUT}`, `/r/${OUT}`, OUT.replaceAll("/", "\\"), `\\r\\${OUT.replaceAll("/", "\\")}`, `/r/${OUT.replaceAll("/", "\\")}`]) {
    assert.ok(runBranch(fakeFs(TWO), withBlobs("b1", "b1"), fakeGh(), "/r", ["state", given]).includes("outcome: on remote base"), given);
  }
  assert.ok(runBranch(fakeFs(TWO), withBlobs("b1", "b1"), fakeGh(), "/r", [`state ${OUT}`]).includes("outcome: on remote base"));
  assert.ok(runBranch(fakeFs(TWO), withBlobs("b1", "b1"), fakeGh(), "/r", ["state", "/elsewhere/" + OUT]).includes("outcome: not on remote base"));
});

test("the outcome call changes nothing and uses no network", () => {
  const git = withBlobs("b1", "b1");
  runBranch(fakeFs(TWO), git, fakeGh(), "/r", ["state", OUT]);
  assert.deepEqual([git.fetched, git.asked, git.created, git.pushed], [[], [], [], []]);
});

test("state followed by any other words, or by a path that is no outcome.md, is read as a type and a text, as today", () => {
  for (const args of [["state", OUT, "more"], ["state", "docs/notes.md"], ["state", "my-outcome.md"], ["state", "Add", "login"]]) {
    const lines = runBranch(fakeFs(YAML), withBlobs("b1", "b1"), fakeGh(), "/r", args);
    assert.deepEqual(lines, ["ask: type", "type: feature", `text: ${args.join(" ")}`]);
  }
  const yaml = YAML.replace("feature:", "state:");
  assert.equal(runBranch(fakeFs(yaml), fakeGit(""), fakeGh(), "/r", ["state", "Add", "login"])[0], "branch: feature/add-login");
});

test("base-ahead counts the commits of the remote-tracking base that are not on the local base, with the remote found as a create finds it", () => {
  for (const [remote, expected] of [["upstream", "upstream"], ["", "origin"], [".", "origin"]]) {
    const git = fakeGit(remote, 2, true, ["develop"], true, 4);
    assert.deepEqual(runBranch(fakeFs(TWO), git, fakeGh(), "/r", ["base-ahead", "develop"]), ["4"]);
    assert.deepEqual(git.counted, [["refs/heads/develop", `refs/remotes/${expected}/develop`]]);
    assert.deepEqual(git.configKeys, ["branch.develop.remote"]);
    assert.deepEqual([git.fetched, git.asked, git.created, git.pushed], [[], [], [], []]);
  }
});

test("base-ahead takes the base from its argument, not from the current branch, and needs no branching group", () => {
  const git = fakeGit("", 2, true, ["main"], true, 2);
  git.current = () => "feature/add-login";
  git.resolve = (_root, ref) => (ref === "refs/remotes/origin/main" ? START : null);
  assert.deepEqual(runBranch(fakeFs(null), git, fakeGh(), "/r", ["base-ahead", "main"]), ["2"]);
  assert.deepEqual(git.counted, [["refs/heads/main", "refs/remotes/origin/main"]]);
});

test("base-ahead prints 0 when the local base holds every commit", () => {
  assert.deepEqual(runBranch(fakeFs(TWO), fakeGit("", 2, true, ["develop"], true, 0), fakeGh(), "/r", ["base-ahead", "develop"]), ["0"]);
});

test("base-ahead prints no number when the local base, its remote-tracking branch or the count is not known", () => {
  const noLocal = fakeGit("", 2, true, [], true, 4);
  const noRemote = fakeGit("", 2, true, ["develop"], false, 4);
  const noCount = fakeGit("", 2, true, ["develop"], true, null);
  for (const git of [noLocal, noRemote, noCount]) assert.deepEqual(runBranch(fakeFs(TWO), git, fakeGh(), "/r", ["base-ahead", "develop"]), []);
  assert.deepEqual(noLocal.counted, []);
  assert.deepEqual(noRemote.counted, []);
});

test("base-ahead is the call only with exactly one word after it: with other words it is a type and a text, as today", () => {
  const yaml = YAML.replace("feature:", "base-ahead:");
  assert.equal(runBranch(fakeFs(yaml), fakeGit(""), fakeGh(), "/r", ["base-ahead", "Add login"])[0], "branch: feature/add-login");
  assert.deepEqual(runBranch(fakeFs(YAML), fakeGit(""), fakeGh(), "/r", ["base-ahead", "develop", "more"]), ["ask: type", "type: feature", "text: base-ahead develop more"]);
  assert.deepEqual(runBranch(fakeFs(YAML), fakeGit(""), fakeGh(), "/r", ["base-ahead"]), ["ask: type", "type: feature", "text: base-ahead"]);
  assert.deepEqual(runBranch(fakeFs(YAML), fakeGit("", 2, true, ["develop"], true, 3), fakeGh(), "/r", ["base-ahead develop"]), ["3"]);
});

test("a create prints no line for a newer base, whatever the remote is ahead by", () => {
  const git = fakeGit("", 2, true, [], true, 9);
  assert.deepEqual(runBranch(fakeFs(YAML), git, fakeGh(), "/r", ["feature", "Add", "login"]), ["branch: feature/add-login", "base: origin/develop", `start: ${START}`]);
  assert.deepEqual(git.counted, []);
});
