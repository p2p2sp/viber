/*
 * The questions of setup on the runner of the checks and its action: the
 * directive lines of bootstrap.sh and the commands they carry, run by a shell
 * as the model runs them.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { REPO, removeDir, tempDir, writeFiles } from "../../../temp-repo.ts";

const SETUP = `${REPO.replaceAll("\\", "/")}/viber/skills/setup`;
const RESET = `"${SETUP}/scripts/reset-file.sh"`;
const RUNNER = ".claude/checks/run.test.mts";
const ACTION = ".github/actions/viber-checks/action.yml";
const REGISTRY = ".claude/checks/findings.md";
const OLD_WORKFLOW = ".github/workflows/viber-checks.yml";
const GITHUB = "https://github.com/acme/app.git";
const INSTALL_BOTH = `ASK: checks | install -> ${RESET} run.test.mts viber-checks | skip`;
const INSTALL_RUNNER = `ASK: checks | install -> ${RESET} run.test.mts | skip`;
// The user's insteadOf rules would rewrite the remote URL.
const ENV = { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" };

const template = (name: string): string => fs.readFileSync(`${SETUP}/templates/${name}`, "utf-8");
const read = (dir: string, path: string): string => fs.readFileSync(`${dir}/${path}`, "utf-8");
const shell = (dir: string, command: string) => spawnSync("bash", ["-c", command], { cwd: dir, env: ENV, encoding: "utf-8" });

/** Runs body in a repository with the remote and the files; its viber.yml carries the branching group, so no gh is run. */
function inProject(remote: string | null, files: Record<string, string>, body: (dir: string) => void): void {
  const dir = tempDir(true);
  try {
    if (remote !== null) spawnSync("git", ["remote", "add", "origin", remote], { cwd: dir, env: ENV });
    writeFiles(dir, { ".claude/viber.yml": "schema: 1\nbranching:\n  types:\n", ...files });
    body(dir);
  } finally {
    removeDir(dir);
  }
}

/** The output of a setup run in dir. */
function setup(dir: string): string {
  const done = spawnSync("bash", [`${SETUP}/scripts/bootstrap.sh`], { cwd: dir, env: ENV, encoding: "utf-8" });
  assert.equal(done.status, 0);
  return done.stdout;
}
const asks = (dir: string): string[] => setup(dir).split("\n").filter((line) => line.startsWith("ASK: "));
/** The `CI:` block that ends an output, "" without one. */
const ciBlock = (output: string): string => /^CI: [\s\S]*/m.exec(output)?.[0] ?? "";
const checksAsks = (dir: string): string[] => asks(dir).filter((line) => /^ASK: (checks|run\.test\.mts|viber-checks) /.test(line));

/** Runs the command of the line's first option. */
function choose(dir: string, line: string): string {
  const done = shell(dir, line.slice(line.indexOf(" -> ") + " -> ".length, line.lastIndexOf(" | ")));
  assert.equal(done.status, 0, done.stdout + done.stderr);
  return done.stdout;
}

test("setup asks one question for the runner and the action together, after the viber.yml one", () => {
  inProject(GITHUB, {}, (dir) => {
    const lines = asks(dir);
    assert.match(lines[0], /^ASK: viber\.yml \| /);
    assert.deepEqual(checksAsks(dir), [INSTALL_BOTH]);
  });
});

test("the install command writes both files on GitHub, leaves the workflows alone, and setup then asks nothing about them", () => {
  inProject(GITHUB, { ".github/workflows/ci.yml": "name: CI\n" }, (dir) => {
    choose(dir, checksAsks(dir)[0]);
    assert.equal(read(dir, RUNNER), template("run.test.mts"));
    assert.equal(read(dir, ACTION), template("viber-checks-action.yml"));
    assert.equal(read(dir, ".github/workflows/ci.yml"), "name: CI\n");
    assert.deepEqual(fs.readdirSync(`${dir}/.github/workflows`), ["ci.yml"]);
    assert.deepEqual(checksAsks(dir), []);
  });
});

test("without a GitHub remote the install command writes only the runner, and setup then asks nothing more", () => {
  inProject(null, {}, (dir) => {
    const lines = checksAsks(dir);
    assert.deepEqual(lines, [INSTALL_RUNNER]);
    choose(dir, lines[0]);
    assert.equal(read(dir, RUNNER), template("run.test.mts"));
    assert.equal(fs.existsSync(`${dir}/.github`), false);
    assert.deepEqual(checksAsks(dir), []);
  });
});

for (const [remote, line] of [
  ["git@github.com:acme/app.git", INSTALL_BOTH],
  ["ssh://git@ssh.github.com:443/acme/app.git", INSTALL_BOTH],
  ["git@github-work:acme/app.git", INSTALL_BOTH],
  ["https://acme.ghe.com/acme/app.git", INSTALL_BOTH],
  ["https://gitlab.com/github/app.git", INSTALL_RUNNER],
  ["git@gitlab.com:github/app.git", INSTALL_RUNNER],
  ["/srv/github/app.git", INSTALL_RUNNER],
]) {
  test(`the host of the remote ${remote} decides whether the action is offered`, () => {
    inProject(remote, {}, (dir) => assert.deepEqual(checksAsks(dir), [line]));
  });
}

test("a viber.yml of an earlier schema is offered its migration first, and none once migrated", () => {
  inProject(GITHUB, { ".claude/viber.yml": "schema: 3\nbuild:\n  # Rules after a build.\n  rules: false\n  qa: true\ndirectories:\n  specifications: changes\nbranching:\n  types:\n" }, (dir) => {
    const line = asks(dir)[0];
    assert.equal(line, `ASK: viber.yml | migrate -> "${SETUP}/scripts/migrate.sh" | reset -> ${RESET} viber.yml | keep`);
    const done = shell(dir, `"${SETUP}/scripts/migrate.sh"`);
    assert.equal(done.stdout, "viber.yml: migrated to schema 8 (previous file saved to .temp/viber/setup/viber.yml.bak)\n");
    assert.equal(read(dir, ".claude/viber.yml"), "schema: 8\nbuild:\n  specifications: changes\n  qa: true\nbranching:\n  types:\n");
    assert.match(read(dir, ".temp/viber/setup/viber.yml.bak"), /^schema: 3\n/);
    assert.equal(asks(dir)[0], `ASK: viber.yml | reset -> ${RESET} viber.yml | keep`);
  });
});

test("a findings registry beside an up-to-date viber.yml is offered its removal, which keeps a copy, and none once removed", () => {
  const config = `${template("viber.yml")}branching:\n  types:\n`;
  inProject(GITHUB, { ".claude/viber.yml": config, [REGISTRY]: "- a finding\n" }, (dir) => {
    const line = asks(dir)[0];
    assert.equal(line, `ASK: viber.yml | migrate -> "${SETUP}/scripts/migrate.sh" | keep`);
    choose(dir, line);
    assert.equal(fs.existsSync(`${dir}/${REGISTRY}`), false);
    assert.equal(read(dir, ".temp/viber/setup/findings.md.bak"), "- a finding\n");
    assert.equal(read(dir, ".claude/viber.yml"), config);
    assert.deepEqual(asks(dir).filter((ask) => ask.startsWith("ASK: viber.yml ")), []);
  });
});

test("a skipped install is asked again by the next setup, which wrote nothing", () => {
  inProject(GITHUB, {}, (dir) => {
    checksAsks(dir);
    assert.equal(fs.existsSync(`${dir}/.claude/checks`), false);
    assert.equal(fs.existsSync(`${dir}/.github`), false);
    assert.deepEqual(checksAsks(dir), [INSTALL_BOTH]);
  });
});

test("an action missing beside an installed runner is offered alone", () => {
  inProject(GITHUB, { [RUNNER]: template("run.test.mts") }, (dir) => {
    assert.deepEqual(checksAsks(dir), [`ASK: checks | install -> ${RESET} viber-checks | skip`]);
  });
});

for (const [name, path, source, other, otherSource] of [
  ["run.test.mts", RUNNER, "run.test.mts", ACTION, "viber-checks-action.yml"],
  ["viber-checks", ACTION, "viber-checks-action.yml", RUNNER, "run.test.mts"],
]) {
  test(`an installed ${name} that differs from its template is asked about alone, and replacing it keeps the old one`, () => {
    inProject(GITHUB, { [path]: "old\n", [other]: template(otherSource) }, (dir) => {
      const lines = checksAsks(dir);
      assert.deepEqual(lines, [`ASK: ${name} | replace -> ${RESET} ${name} | keep`]);
      assert.equal(ciBlock(choose(dir, lines[0])), "");
      assert.equal(read(dir, path), template(source));
      assert.equal(read(dir, `.temp/viber/setup/${name}.bak`), "old\n");
      assert.deepEqual(checksAsks(dir), []);
    });
  });
}

const JOB = "      - uses: ./.github/actions/viber-checks\n";
const INSTALLED = { [RUNNER]: template("run.test.mts"), [ACTION]: template("viber-checks-action.yml") };

test("the job to add is printed by the install and by every later setup, not by one that installed nothing", () => {
  inProject(GITHUB, { ".github/workflows/ci.yml": `jobs:\n#${JOB}` }, (dir) => {
    assert.equal(ciBlock(setup(dir)), "");
    const block = ciBlock(choose(dir, checksAsks(dir)[0]));
    assert.ok(block.includes(JOB));
    assert.equal(block.includes(OLD_WORKFLOW), false);
    assert.equal(ciBlock(setup(dir)), block);
  });
});

for (const [name, line] of [
  ["ci.yml", JOB],
  ["build.yaml", "      - run: node --test .claude/checks/run.test.mts\n"],
]) {
  test(`no job is printed once ${name} runs the checks`, () => {
    inProject(GITHUB, { ...INSTALLED, [`.github/workflows/${name}`]: line }, (dir) => assert.equal(ciBlock(setup(dir)), ""));
  });
}

test("the workflow of an earlier setup stays, is no connected CI, and is named for deletion", () => {
  const old = "      - run: node --test .claude/checks/run.test.mts\n";
  inProject(GITHUB, { ...INSTALLED, [OLD_WORKFLOW]: old }, (dir) => {
    const block = ciBlock(setup(dir));
    assert.ok(block.includes(JOB) && block.includes(`delete ${OLD_WORKFLOW}`));
    writeFiles(dir, { ".github/workflows/ci.yml": JOB });
    assert.equal(ciBlock(setup(dir)), `CI: delete ${OLD_WORKFLOW}, another workflow already runs the checks\n`);
    assert.equal(read(dir, OLD_WORKFLOW), old);
  });
});
