/*
 * The entry branch.ts of the branch skill, run as a child process in a temporary
 * repository whose remote is a local bare repository.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { REPO, removeDir, runEntry, tempDir, writeFiles } from "../../../temp-repo.ts";

const ENTRY = "viber/skills/branch/scripts/branch.ts";
const YAML = ["branching:", "  types:", "    feature:", "      base: develop", "      name: feature/{issue}-{slug}", "      target: develop", ""].join("\n");

const env = { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1", GIT_DIR: undefined, GIT_WORK_TREE: undefined, GIT_INDEX_FILE: undefined };

/** Runs git in cwd as a throwaway identity; its trimmed stdout, the exit code beside it. */
function git(cwd: string, ...args: string[]): { out: string; status: number } {
  const done = spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "-c", "commit.gpgsign=false", ...args], { cwd, env, encoding: "utf-8" });
  return { out: done.stdout.trim(), status: done.status ?? 1 };
}

/** A repository on `develop` pushed to a bare remote, then the remote moved one commit ahead through a second clone: the local remote-tracking ref is stale. */
function arrange(): { dir: string; bare: string; other: string; tip: string } {
  const dir = tempDir();
  const bare = tempDir();
  const other = tempDir();
  git(bare, "init", "-q", "--bare", "-b", "develop");
  git(dir, "init", "-q", "-b", "develop");
  writeFiles(dir, { "a.txt": "a\n" });
  git(dir, "add", "a.txt");
  git(dir, "commit", "-q", "-m", "one");
  git(dir, "remote", "add", "origin", bare);
  git(dir, "push", "-q", "-u", "origin", "develop");
  fs.rmSync(other, { recursive: true });
  git(dir, "clone", "-q", bare, other);
  writeFiles(other, { "b.txt": "b\n" });
  git(other, "add", "b.txt");
  git(other, "commit", "-q", "-m", "two");
  git(other, "push", "-q", "origin", "develop");
  writeFiles(dir, { ".claude/viber.yml": YAML });
  return { dir, bare, other, tip: git(other, "rev-parse", "HEAD").out };
}

test("a type and a text make a local branch at the fetched tip of the remote base, with no upstream and no push", () => {
  const { dir, bare, other, tip } = arrange();
  try {
    const stale = git(dir, "rev-parse", "origin/develop").out;
    assert.notEqual(stale, tip);
    const lines = runEntry(ENTRY, ["feature", "Add", "login"], dir);
    assert.deepEqual(lines, ["branch: feature/add-login", "base: origin/develop", `start: ${tip}`]);
    assert.equal(git(dir, "rev-parse", "--abbrev-ref", "HEAD").out, "feature/add-login");
    assert.equal(git(dir, "rev-parse", "HEAD").out, tip);
    assert.equal(git(dir, "rev-parse", "refs/remotes/origin/develop").out, tip);
    assert.equal(git(dir, "config", "--get", "branch.feature/add-login.merge").status, 1);
    assert.equal(git(dir, "config", "--get", "branch.feature/add-login.remote").status, 1);
    assert.equal(git(bare, "rev-parse", "--verify", "--quiet", "refs/heads/feature/add-login").status, 1);
    // The local base branch stays where it was.
    assert.equal(git(dir, "rev-parse", "develop").out, stale);
    // The branch is untouched work for the user: nothing was committed or staged by the script.
    assert.equal(git(dir, "status", "--porcelain").out, "?? .claude/");
  } finally {
    for (const each of [dir, bare, other]) removeDir(each);
  }
});

test("another remote branch that only ends in the name is no such branch", () => {
  const { dir, bare, other } = arrange();
  try {
    git(other, "push", "-q", "origin", "develop:refs/heads/team/feature/add-login");
    assert.equal(runEntry(ENTRY, ["feature", "Add login"], dir)[0], "branch: feature/add-login");
  } finally {
    for (const each of [dir, bare, other]) removeDir(each);
  }
});

test("a name already on the remote stops the script and creates nothing", () => {
  const { dir, bare, other } = arrange();
  try {
    git(other, "push", "-q", "origin", "develop:refs/heads/feature/add-login");
    const lines = runEntry(ENTRY, ["feature", "Add login"], dir);
    assert.equal(lines.length, 1);
    assert.match(lines[0], /^STOP: .*feature\/add-login/);
    assert.equal(git(dir, "rev-parse", "--abbrev-ref", "HEAD").out, "develop");
    assert.equal(git(dir, "rev-parse", "--verify", "--quiet", "refs/heads/feature/add-login").status, 1);
  } finally {
    for (const each of [dir, bare, other]) removeDir(each);
  }
});

test("a fetch that fails cuts from the last known remote base, runs no remote check and says so", () => {
  const { dir, bare, other } = arrange();
  try {
    const stale = git(dir, "rev-parse", "origin/develop").out;
    git(dir, "remote", "set-url", "origin", `${bare}-gone`);
    const lines = runEntry(ENTRY, ["feature", "Add login"], dir);
    assert.deepEqual(lines.slice(0, 3), ["branch: feature/add-login", "base: origin/develop", `start: ${stale}`]);
    assert.equal(lines.length, 4);
    assert.match(lines[3], /^note: .*not refreshed.*remote was not checked/);
    assert.equal(git(dir, "rev-parse", "--abbrev-ref", "HEAD").out, "feature/add-login");
    assert.equal(git(dir, "rev-parse", "HEAD").out, stale);
  } finally {
    for (const each of [dir, bare, other]) removeDir(each);
  }
});

test("a fetch that fails with no remote-tracking base stops and creates nothing", () => {
  const { dir, bare, other } = arrange();
  try {
    git(dir, "update-ref", "-d", "refs/remotes/origin/develop");
    git(dir, "remote", "set-url", "origin", `${bare}-gone`);
    const before = branches(dir);
    const lines = runEntry(ENTRY, ["feature", "Add login"], dir);
    assert.equal(lines.length, 1);
    assert.match(lines[0], /^STOP: .*origin\/develop/);
    assert.equal(branches(dir), before);
  } finally {
    for (const each of [dir, bare, other]) removeDir(each);
  }
});

/** The branch list and the checked-out branch of dir. */
const branches = (dir: string): string => `${git(dir, "branch", "--list").out}|${git(dir, "rev-parse", "--abbrev-ref", "HEAD").out}`;

test("no viber.yml or no branching group stops with a pointer to /viber:setup and creates nothing", () => {
  const { dir, bare, other } = arrange();
  try {
    const before = branches(dir);
    fs.rmSync(`${dir}/.claude`, { recursive: true });
    for (const setup of [() => {}, () => writeFiles(dir, { ".claude/viber.yml": "directories:\n  - a\n" })]) {
      setup();
      const lines = runEntry(ENTRY, ["feature", "Add login"], dir);
      assert.equal(lines.length, 1);
      assert.match(lines[0], /^STOP: .*\/viber:setup/);
      assert.equal(branches(dir), before);
    }
  } finally {
    for (const each of [dir, bare, other]) removeDir(each);
  }
});

test("a type lacking a key stops and names it", () => {
  const { dir, bare, other } = arrange();
  try {
    const before = branches(dir);
    writeFiles(dir, { ".claude/viber.yml": YAML.replace("      target: develop\n", "") });
    const lines = runEntry(ENTRY, ["feature", "Add login"], dir);
    assert.equal(lines.length, 1);
    assert.match(lines[0], /^STOP: .*\btarget\b/);
    assert.equal(branches(dir), before);
  } finally {
    for (const each of [dir, bare, other]) removeDir(each);
  }
});

test("a name already a local branch stops and leaves the current branch and the list as they were", () => {
  const { dir, bare, other } = arrange();
  try {
    git(dir, "branch", "feature/add-login");
    const before = branches(dir);
    const lines = runEntry(ENTRY, ["feature", "Add login"], dir);
    assert.equal(lines.length, 1);
    assert.match(lines[0], /^STOP: .*feature\/add-login/);
    assert.equal(branches(dir), before);
  } finally {
    for (const each of [dir, bare, other]) removeDir(each);
  }
});

test("the entry's Contract header states the three lines it prints", () => {
  const header = fs.readFileSync(`${REPO}/${ENTRY}`, "utf-8").split("\n").filter((line) => line.startsWith("//")).join("\n");
  for (const label of ["branch: <name>", "base: <remote>/<base>", "start: <commit>", "/viber:setup", "`target`", "exists locally", "not refreshed", "remote was not checked"]) assert.ok(header.includes(label), label);
});

test("an uncommitted change to a file the base does not change is on the new branch, still uncommitted", () => {
  const { dir, bare, other } = arrange();
  try {
    writeFiles(dir, { "a.txt": "a changed\n" });
    const lines = runEntry(ENTRY, ["feature", "Add login"], dir);
    assert.equal(lines[0], "branch: feature/add-login");
    assert.equal(git(dir, "rev-parse", "--abbrev-ref", "HEAD").out, "feature/add-login");
    assert.equal(fs.readFileSync(`${dir}/a.txt`, "utf-8"), "a changed\n");
    assert.equal(git(dir, "status", "--porcelain").out, "M a.txt\n?? .claude/");
  } finally {
    for (const each of [dir, bare, other]) removeDir(each);
  }
});

test("an uncommitted change that conflicts with the base prints git's error, keeps the change and creates no branch", () => {
  const { dir, bare, other } = arrange();
  try {
    writeFiles(other, { "a.txt": "a from the remote\n" });
    git(other, "commit", "-q", "-am", "three");
    git(other, "push", "-q", "origin", "develop");
    writeFiles(dir, { "a.txt": "a changed\n" });
    const before = branches(dir);
    const lines = runEntry(ENTRY, ["feature", "Add login"], dir);
    assert.match(lines[0], /^STOP: error: .*local changes/);
    assert.match(lines.join("\n"), /a\.txt/);
    assert.ok(lines.every((line) => !line.startsWith("branch:")));
    assert.equal(branches(dir), before);
    assert.equal(git(dir, "rev-parse", "--abbrev-ref", "HEAD").out, "develop");
    assert.equal(git(dir, "rev-parse", "--verify", "--quiet", "refs/heads/feature/add-login").status, 1);
    assert.equal(fs.readFileSync(`${dir}/a.txt`, "utf-8"), "a changed\n");
  } finally {
    for (const each of [dir, bare, other]) removeDir(each);
  }
});

test("the entry's Contract header states git's error line and the kept changes", () => {
  const header = fs.readFileSync(`${REPO}/${ENTRY}`, "utf-8").split("\n").filter((line) => line.startsWith("//")).join("\n");
  for (const label of ["git's own error", "uncommitted changes", "conflict"]) assert.ok(header.toLowerCase().includes(label.toLowerCase()), label);
});

test("an issue #N before the text puts its number into the branch name", () => {
  const { dir, bare, other, tip } = arrange();
  try {
    const lines = runEntry(ENTRY, ["feature", "#42", "Add login"], dir);
    assert.deepEqual(lines, ["branch: feature/42-add-login", "base: origin/develop", `start: ${tip}`]);
    assert.equal(git(dir, "rev-parse", "--abbrev-ref", "HEAD").out, "feature/42-add-login");
    // With the number last, a number taken as text would give another name.
    git(dir, "switch", "-q", "develop");
    writeFiles(dir, { ".claude/viber.yml": YAML.replace("feature/{issue}-{slug}", "feature/{slug}-{issue}") });
    assert.equal(runEntry(ENTRY, ["feature", "#42", "Add login"], dir)[0], "branch: feature/add-login-42");
  } finally {
    for (const each of [dir, bare, other]) removeDir(each);
  }
});

test("the entry's Contract header states the issue forms", () => {
  const header = fs.readFileSync(`${REPO}/${ENTRY}`, "utf-8").split("\n").filter((line) => line.startsWith("//")).join("\n");
  for (const label of ["#<N>", "/issues/<N>", "bare number"]) assert.ok(header.includes(label), label);
});

test("an issue with no text and a failed title lookup stops and creates no branch", () => {
  const { dir, bare, other } = arrange();
  try {
    const before = branches(dir);
    const lines = runEntry(ENTRY, ["feature", "#42"], dir);
    assert.equal(lines.length, 1);
    assert.match(lines[0], /^STOP: .*42/);
    assert.equal(branches(dir), before);
  } finally {
    for (const each of [dir, bare, other]) removeDir(each);
  }
});

test("an issue given to a type whose name has no {issue} stays out of the name and a last line says so", () => {
  const { dir, bare, other, tip } = arrange();
  try {
    writeFiles(dir, { ".claude/viber.yml": YAML.replace("feature/{issue}-{slug}", "feature/{slug}") });
    const lines = runEntry(ENTRY, ["feature", "#42", "Add login"], dir);
    assert.deepEqual(lines.slice(0, 3), ["branch: feature/add-login", "base: origin/develop", `start: ${tip}`]);
    assert.equal(lines.length, 4);
    assert.match(lines[3], /^issue: .*no \{issue\}/);
  } finally {
    for (const each of [dir, bare, other]) removeDir(each);
  }
});

test("the entry's Contract header states the title lookup and the no {issue} line", () => {
  const header = fs.readFileSync(`${REPO}/${ENTRY}`, "utf-8").split("\n").filter((line) => line.startsWith("//")).join("\n");
  for (const label of ["gh issue view <N> --json title", "no title is looked up", "failed lookup", "issue: <...>", "has no {issue}"]) assert.ok(header.includes(label), label);
});

test("a first word that is no type's key creates no branch and lists the types with the whole argument", () => {
  const { dir, bare, other } = arrange();
  try {
    const before = branches(dir);
    assert.deepEqual(runEntry(ENTRY, ["Feature", "Add", "login"], dir), ["ask: type", "type: feature", "text: Feature Add login"]);
    assert.deepEqual(runEntry(ENTRY, ["Add login"], dir), ["ask: type", "type: feature", "text: Add login"]);
    assert.equal(branches(dir), before);
    assert.equal(git(dir, "rev-parse", "--abbrev-ref", "HEAD").out, "develop");
  } finally {
    for (const each of [dir, bare, other]) removeDir(each);
  }
});

test("the entry's Contract header states the type question and SKILL.md asks for the type through AskUserQuestion", () => {
  const header = fs.readFileSync(`${REPO}/${ENTRY}`, "utf-8").split("\n").filter((line) => line.startsWith("//")).join("\n");
  for (const label of ["ask: type", "type: <key>", "text: <argument>", "exact match", "file order"]) assert.ok(header.includes(label), label);
  const skill = fs.readFileSync(`${REPO}/viber/skills/branch/SKILL.md`, "utf-8");
  for (const label of ["AskUserQuestion", "ask: type", "first 4", "free text", "file order"]) assert.ok(skill.includes(label), label);
});

test("a type alone creates no branch and prints the missing-text line; the Contract header and SKILL.md carry it", () => {
  const { dir, bare, other } = arrange();
  try {
    const before = branches(dir);
    assert.deepEqual(runEntry(ENTRY, ["feature"], dir), ["ask: text"]);
    assert.equal(branches(dir), before);
    assert.equal(git(dir, "rev-parse", "--abbrev-ref", "HEAD").out, "develop");
  } finally {
    for (const each of [dir, bare, other]) removeDir(each);
  }
  const header = fs.readFileSync(`${REPO}/${ENTRY}`, "utf-8").split("\n").filter((line) => line.startsWith("//")).join("\n");
  for (const label of ["ask: text", "the text is missing"]) assert.ok(header.includes(label), label);
  const skill = fs.readFileSync(`${REPO}/viber/skills/branch/SKILL.md`, "utf-8");
  for (const label of ["ask: text", "in prose", "what the branch is for", "again"]) assert.ok(skill.includes(label), label);
});

test("a text with no a-z0-9 character stops with the no-slug line and creates no branch; the Contract header and SKILL.md carry it", () => {
  const { dir, bare, other } = arrange();
  try {
    const before = branches(dir);
    const lines = runEntry(ENTRY, ["feature", "!!! ---"], dir);
    assert.equal(lines.length, 1);
    assert.match(lines[0], /^STOP: no slug came out of the text/);
    assert.equal(branches(dir), before);
    assert.equal(git(dir, "rev-parse", "--abbrev-ref", "HEAD").out, "develop");
  } finally {
    for (const each of [dir, bare, other]) removeDir(each);
  }
  const header = fs.readFileSync(`${REPO}/${ENTRY}`, "utf-8").split("\n").filter((line) => line.startsWith("//")).join("\n");
  for (const label of ["no slug came out of the text", "no a-z0-9"]) assert.ok(header.includes(label), label);
  const skill = fs.readFileSync(`${REPO}/viber/skills/branch/SKILL.md`, "utf-8");
  for (const label of ["no slug came out of the text", "another text", "in prose", "again"]) assert.ok(skill.includes(label), label);
});

/** Everything state must leave as it was: every ref, the index file and the work tree status. */
const snapshot = (dir: string): string => [git(dir, "for-each-ref").out, git(dir, "rev-parse", "HEAD").out, fs.readFileSync(`${dir}/.git/index`).toString("hex"), git(dir, "status", "--porcelain", "--untracked-files=all").out].join("|");

test("state reads the real repository: branch, unpushed count, every uncommitted path whole, a detached HEAD, with an unreachable remote and nothing changed", () => {
  const { dir, bare, other } = arrange();
  try {
    git(dir, "add", ".claude/viber.yml");
    git(dir, "commit", "-q", "-m", "config");
    writeFiles(dir, { "a.txt": "changed\n", "a b.txt": "x\n", "c,d.txt": "x\n", "it's.txt": "x\n", "newdir/in side/f.txt": "x\n" });
    git(dir, "mv", "a.txt", "renamed.txt");
    git(dir, "remote", "set-url", "origin", `${bare}-gone`);
    const before = snapshot(dir);
    const lines = runEntry(ENTRY, ["state"], dir);
    assert.deepEqual(lines.slice(0, 3), ["branch: develop", "type: feature", "unpushed: 1"]);
    assert.deepEqual(lines.slice(3).sort(), ["changed: a b.txt", "changed: a.txt", "changed: c,d.txt", "changed: it's.txt", "changed: newdir/in side/f.txt", "changed: renamed.txt"].sort());
    assert.equal(snapshot(dir), before);
    git(dir, "switch", "-q", "--detach");
    assert.deepEqual(runEntry(ENTRY, ["state"], dir).filter((line) => !line.startsWith("changed:")), ["detached"]);
  } finally {
    for (const each of [dir, bare, other]) removeDir(each);
  }
});

test("state prints no number when the base has no known remote-tracking branch", () => {
  const { dir, bare, other } = arrange();
  try {
    git(dir, "update-ref", "-d", "refs/remotes/origin/develop");
    assert.deepEqual(runEntry(ENTRY, ["state"], dir).slice(0, 2), ["branch: develop", "type: feature"]);
    assert.ok(runEntry(ENTRY, ["state"], dir).every((line) => !line.startsWith("unpushed:")));
  } finally {
    for (const each of [dir, bare, other]) removeDir(each);
  }
});

test("the entry's Contract header and branch.sh state the state call and its output lines", () => {
  const header = fs.readFileSync(`${REPO}/${ENTRY}`, "utf-8").split("\n").filter((line) => line.startsWith("//")).join("\n");
  for (const label of ["branch.sh state", "read-only", "no network", "branch: <name>", "type: <key>", "unpushed: <n>", "changed: <path>", "detached", "whole argument"]) assert.ok(header.includes(label), label);
  const wrapper = fs.readFileSync(`${REPO}/viber/skills/branch/scripts/branch.sh`, "utf-8").split("\n").find((line) => line.includes("argv")) ?? "";
  assert.ok(wrapper.includes("state"));
});

test("the rule on when the script runs counts the answer New branch to before-build.md as the user's explicit request", () => {
  const rule = fs.readFileSync(`${REPO}/viber/skills/branch/SKILL.md`, "utf-8").split("\n").find((line) => line.startsWith("- Run the script only on")) ?? "";
  for (const label of ["New branch", "references/before-build.md", "explicit request"]) assert.ok(rule.includes(label), label);
});

/** A repository on develop with one commit of its own on top of the remote's develop, the remote not ahead of it. */
function arrangeAhead(): { dir: string; bare: string; other: string; own: string } {
  const made = arrange();
  git(made.dir, "pull", "-q", "--ff-only");
  git(made.dir, "add", ".claude/viber.yml");
  git(made.dir, "commit", "-q", "-m", "own");
  return { dir: made.dir, bare: made.bare, other: made.other, own: git(made.dir, "rev-parse", "HEAD").out };
}

test("push-base pushes the base to its remote with no upstream change, and a branch created afterwards holds the pushed commits", () => {
  const { dir, bare, other, own } = arrangeAhead();
  try {
    assert.notEqual(git(bare, "rev-parse", "develop").out, own);
    assert.deepEqual(runEntry(ENTRY, ["push-base"], dir), ["pushed: origin/develop"]);
    assert.equal(git(bare, "rev-parse", "develop").out, own);
    assert.equal(git(dir, "rev-parse", "--abbrev-ref", "HEAD").out, "develop");
    assert.equal(git(dir, "rev-parse", "HEAD").out, own);
    const lines = runEntry(ENTRY, ["feature", "Add", "login"], dir);
    assert.deepEqual(lines, ["branch: feature/add-login", "base: origin/develop", `start: ${own}`]);
    assert.equal(git(dir, "rev-parse", "HEAD").out, own);
    assert.equal(git(bare, "rev-parse", "--verify", "--quiet", "refs/heads/feature/add-login").status, 1);
  } finally {
    for (const each of [dir, bare, other]) removeDir(each);
  }
});

test("a push the remote refuses prints a STOP, never forces and leaves the local branch as it was", () => {
  const { dir, bare, other } = arrange();
  try {
    writeFiles(dir, { "own.txt": "own\n" });
    git(dir, "add", "own.txt");
    git(dir, "commit", "-q", "-m", "diverged");
    const local = git(dir, "rev-parse", "HEAD").out;
    const remote = git(bare, "rev-parse", "develop").out;
    const lines = runEntry(ENTRY, ["push-base"], dir);
    assert.match(lines[0], /^STOP: \S/);
    assert.ok(lines.every((line) => !line.startsWith("pushed:")));
    assert.equal(git(bare, "rev-parse", "develop").out, remote);
    assert.equal(git(dir, "rev-parse", "HEAD").out, local);
    assert.equal(git(dir, "rev-parse", "--abbrev-ref", "HEAD").out, "develop");
  } finally {
    for (const each of [dir, bare, other]) removeDir(each);
  }
});

test("the entry's Contract header and branch.sh state the push-base call, and the skill's rule on pushing allows only the push the user chose", () => {
  const header = fs.readFileSync(`${REPO}/${ENTRY}`, "utf-8").split("\n").filter((line) => line.startsWith("//")).join("\n");
  for (const label of ["branch.sh push-base", "whole argument", "never by force", "pushed: <remote>/<branch>", "STOP:", "detached"]) assert.ok(header.includes(label), label);
  const wrapper = fs.readFileSync(`${REPO}/viber/skills/branch/scripts/branch.sh`, "utf-8").split("\n").find((line) => line.includes("argv")) ?? "";
  assert.ok(wrapper.includes("push-base"));
  const skill = fs.readFileSync(`${REPO}/viber/skills/branch/SKILL.md`, "utf-8");
  const rule = skill.split("\n").find((line) => line.includes("Never push the branch")) ?? "";
  for (const label of ["Never push the branch", "push-base", "references/before-build.md", "the user chose"]) assert.ok(rule.includes(label), label);
  assert.ok(!skill.split("\n").some((line) => /push/i.test(line) && !line.includes("push-base") && !line.includes("Never push the branch") && !line.includes("pushed")), "no other line allows a push");
});

test("state with an outcome.md path reports it not on the remote base while it is committed on the local base only, and on it once pushed, changing nothing", () => {
  const { dir, bare, other } = arrangeAhead();
  try {
    writeFiles(dir, { "docs/run/outcome.md": "outcome\n" });
    git(dir, "add", "docs/run/outcome.md");
    git(dir, "commit", "-q", "-m", "outcome");
    const absolute = `${git(dir, "rev-parse", "--show-toplevel").out}/docs/run/outcome.md`;
    const before = snapshot(dir);
    for (const given of ["docs/run/outcome.md", absolute]) {
      const lines = runEntry(ENTRY, ["state", given], dir);
      assert.deepEqual(lines.slice(0, 4), ["branch: develop", "type: feature", "unpushed: 2", "outcome: not on remote base"], given);
    }
    assert.equal(snapshot(dir), before);
    assert.deepEqual(runEntry(ENTRY, ["push-base"], dir), ["pushed: origin/develop"]);
    for (const given of ["docs/run/outcome.md", absolute]) {
      assert.deepEqual(runEntry(ENTRY, ["state", given], dir), ["branch: develop", "type: feature", "unpushed: 0", "outcome: on remote base"], given);
    }
    assert.deepEqual(runEntry(ENTRY, ["state", "docs/run/missing/outcome.md"], dir).slice(3), ["outcome: not on remote base"]);
  } finally {
    for (const each of [dir, bare, other]) removeDir(each);
  }
});

test("the entry's Contract header and branch.sh state the outcome.md path and its output line", () => {
  const header = fs.readFileSync(`${REPO}/${ENTRY}`, "utf-8").split("\n").filter((line) => line.startsWith("//")).join("\n");
  for (const label of ["branch.sh state [<path of an outcome.md>]", "outcome: on remote base", "outcome: not on remote base", "outcome.md", "relative to the", "remote-tracking"]) assert.ok(header.includes(label), label);
  const wrapper = fs.readFileSync(`${REPO}/viber/skills/branch/scripts/branch.sh`, "utf-8").split("\n").find((line) => line.includes("argv")) ?? "";
  assert.ok(wrapper.includes("outcome.md"));
});

test("base-ahead gives the commits that came with the fetch of a create, 0 once the local base holds them, and changes nothing", () => {
  const { dir, bare, other, tip } = arrange();
  try {
    git(dir, "remote", "set-url", "origin", `${bare}-gone`);
    assert.deepEqual(runEntry(ENTRY, ["base-ahead", "develop"], dir), ["0"]);
    git(dir, "remote", "set-url", "origin", bare);
    assert.deepEqual(runEntry(ENTRY, ["feature", "Add", "login"], dir).slice(0, 2), ["branch: feature/add-login", "base: origin/develop"]);
    git(dir, "switch", "-q", "develop");
    git(dir, "remote", "set-url", "origin", `${bare}-gone`);
    const before = snapshot(dir);
    assert.deepEqual(runEntry(ENTRY, ["base-ahead", "develop"], dir), ["1"]);
    assert.equal(snapshot(dir), before);
    assert.equal(git(dir, "rev-parse", "--verify", "--quiet", "refs/remotes/origin/develop").out, tip);
    git(dir, "merge", "-q", "--ff-only", "origin/develop");
    assert.deepEqual(runEntry(ENTRY, ["base-ahead", "develop"], dir), ["0"]);
  } finally {
    for (const each of [dir, bare, other]) removeDir(each);
  }
});

test("the entry's Contract header and branch.sh state the base-ahead call and its output line", () => {
  const header = fs.readFileSync(`${REPO}/${ENTRY}`, "utf-8").split("\n").filter((line) => line.startsWith("//")).join("\n");
  for (const label of ["branch.sh base-ahead <base>", "exactly one word", "no network", "remote-tracking", "not on the local base", "0 when", "no line"]) assert.ok(header.includes(label), label);
  const wrapper = fs.readFileSync(`${REPO}/viber/skills/branch/scripts/branch.sh`, "utf-8").split("\n").find((line) => line.includes("argv")) ?? "";
  assert.ok(wrapper.includes("base-ahead"));
});
