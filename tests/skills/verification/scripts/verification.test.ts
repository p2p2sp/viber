/*
 * verification.ts in a fresh repository: when it installs nothing, the state it
 * prints, the draft of the workflow, and the install with its copies.
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { afterEach, describe, it } from "node:test";
import { git, REPO, removeDir, runEntry, runShell, tempDir, writeFiles } from "../../../temp-repo.ts";

const ENTRY = "viber/skills/verification/scripts/verification.ts";
const WRAPPER = "viber/skills/verification/scripts/verification.sh";
const TEMPLATES = `${REPO}/viber/skills/verification/templates`;
const RUNNER = ".claude/verification/run.test.mts";
const WORKFLOW = ".github/workflows/viber-verification.yml";
const DRAFT = ".temp/viber/verification/viber-verification.yml";
const DEF = ".claude/verification/defs/fuzz-parser.mts";
const GITHUB = "git@github.com:acme/app.git";
const KINDS = "build:\n  verification:\n    - smoke\n    - fuzz\n";

let dir = "";
afterEach(() => removeDir(dir));

const read = (path: string): string => fs.readFileSync(`${dir}/${path}`, "utf-8");
const template = (name: string): string => fs.readFileSync(`${TEMPLATES}/${name}`, "utf-8");
const run = (...args: string[]): string[] => runEntry(ENTRY, args, dir);

/** A repository with the remote, the config and the files. */
function project(remote: string | null, yaml: string | null, files: Record<string, string> = {}): void {
  dir = tempDir(true);
  if (remote !== null) git(dir, "remote", "add", "origin", remote);
  writeFiles(dir, { ...(yaml === null ? {} : { ".claude/viber.yml": yaml }), ...files });
}

/** Drafts the workflow and edits it as the skill does: `change` gets the draft with the placeholder line gone. */
function drafted(change: (text: string) => string = (text) => text): string {
  assert.deepEqual(run("draft", "Europe/Warsaw", "main", "3"), ["STATUS=drafted", `DRAFT=${dir}/${DRAFT}`]);
  const text = change(read(DRAFT).replace("      # {{PREPARE}}\n\n", ""));
  fs.writeFileSync(`${dir}/${DRAFT}`, text);
  return text;
}

describe("nothing is installed", () => {
  for (const [name, yaml] of [
    ["no viber.yml", null],
    ["no key", "build:\n  qa: true\n"],
    ["an empty list", "build:\n  verification:\n"],
    ["unknown names only", "build:\n  verification:\n    - load\n"],
  ] as const) {
    it(`${name}: every call stops and writes nothing`, () => {
      project(GITHUB, yaml);
      for (const args of [[], ["draft", "UTC", "main", "3"], ["install"]]) assert.deepEqual(run(...args), ["STOP=no-kinds"]);
      assert.equal(fs.existsSync(`${dir}/.temp`), false);
      assert.equal(fs.existsSync(`${dir}/.github`), false);
    });
  }

  for (const remote of [null, "https://gitlab.com/github/app.git", "git@gitlab.com:github/app.git", "/srv/github/app.git"]) {
    it(`the remote ${remote} is not on GitHub: every call stops`, () => {
      project(remote, KINDS);
      for (const args of [[], ["draft", "UTC", "main", "3"], ["install"]]) assert.deepEqual(run(...args), ["STOP=no-github"]);
      assert.equal(fs.existsSync(`${dir}/.temp`), false);
    });
  }

  for (const remote of ["https://github.com/acme/app.git", "ssh://git@ssh.github.com:443/acme/app.git", "git@github-work:acme/app.git", "https://acme.ghe.com/acme/app.git"]) {
    it(`the remote ${remote} is on GitHub`, () => {
      project(remote, KINDS);
      assert.equal(run()[0], "KINDS=smoke, fuzz");
    });
  }

  it("with no `origin` the first remote decides", () => {
    project(null, KINDS);
    git(dir, "remote", "add", "upstream", GITHUB);
    assert.equal(run()[0], "KINDS=smoke, fuzz");
  });
});

describe("the state", () => {
  it("a fresh project: the machine's zone, no default branch, no workflow, no runner", () => {
    project(GITHUB, KINDS);
    assert.deepEqual(run(), ["KINDS=smoke, fuzz", `ZONE=${new Intl.DateTimeFormat().resolvedOptions().timeZone}`, "BRANCH=unknown", "WORKFLOWS=none", "WORKFLOW=absent", "RUNNER=absent"]);
  });

  it("the default branch of the remote, the other workflows sorted, an installed job and runner", () => {
    project(GITHUB, KINDS, { ".github/workflows/b.yaml": "", ".github/workflows/a.yml": "", ".github/workflows/notes.md": "", [WORKFLOW]: "", [RUNNER]: template("run.test.mts") });
    git(dir, "symbolic-ref", "refs/remotes/origin/HEAD", "refs/remotes/origin/release/next");
    assert.deepEqual(run().slice(2), ["BRANCH=release/next", "WORKFLOWS=.github/workflows/a.yml, .github/workflows/b.yaml", "WORKFLOW=present", "RUNNER=matches"]);
  });

  it("a runner that differs from the template", () => {
    project(GITHUB, KINDS, { [RUNNER]: "old\n" });
    assert.equal(run().at(-1), "RUNNER=differs");
  });
});

describe("draft", () => {
  it("fills the template: minute 17, the hours sorted and each once, the zone, the branch", () => {
    project(GITHUB, KINDS);
    assert.deepEqual(run("draft", "America/New_York", "release/next", "15", "3", "03", "0"), ["STATUS=drafted", `DRAFT=${dir}/${DRAFT}`]);
    const text = read(DRAFT);
    assert.equal(text, template("viber-verification.yml").replace("{{HOURS}}", "0,3,15").replace("{{ZONE}}", "America/New_York").replace("{{BRANCH}}", "release/next"));
    assert.match(text, /^ {4}- cron: "17 0,3,15 \* \* \*"\n {6}timezone: "America\/New_York"\n {2}workflow_dispatch:\n/m);
    assert.match(text, /^ {10}ref: "release\/next"\n/m);
  });

  for (const [args, line] of [
    [["UTC", "main"], "STATUS=invalid-hour"],
    [["UTC", "main", "3", "24"], "STATUS=invalid-hour 24"],
    [["UTC", "main", "-1"], "STATUS=invalid-hour -1"],
    [["UTC", "main", "3.5"], "STATUS=invalid-hour 3.5"],
    [["Mars/Olympus", "main", "3"], "STATUS=invalid-zone Mars/Olympus"],
    [['UTC"', "main", "3"], 'STATUS=invalid-zone UTC"'],
    [["UTC", "a b", "3"], "STATUS=invalid-branch a b"],
    [["UTC", "${{ x }}", "3"], "STATUS=invalid-branch ${{ x }}"],
  ] as const) {
    it(`${args.join(" ")}: ${line}, no draft`, () => {
      project(GITHUB, KINDS);
      assert.deepEqual(run("draft", ...args), [line]);
      assert.equal(fs.existsSync(`${dir}/${DRAFT}`), false);
    });
  }
});

describe("install", () => {
  it("no draft", () => {
    project(GITHUB, KINDS);
    assert.deepEqual(run("install"), ["STATUS=no-draft"]);
  });

  it("a draft with its placeholder left is refused", () => {
    project(GITHUB, KINDS);
    run("draft", "UTC", "main", "3");
    assert.deepEqual(run("install"), ["STATUS=invalid-draft a {{NAME}} is left"]);
    assert.equal(fs.existsSync(`${dir}/${WORKFLOW}`), false);
    assert.equal(fs.existsSync(`${dir}/${RUNNER}`), false);
  });

  for (const [from, to, lost] of [
    ["          GITHUB_TOKEN: ${{ github.token }}\n", "", "GITHUB_TOKEN: ${{ github.token }}"],
    ["  issues: write\n", "", "issues: write"],
    ["  group: viber-verification\n", "", "group: viber-verification"],
    ["  workflow_dispatch:\n", "", "workflow_dispatch:"],
    ['"17 3 * * *"', '"0 3 * * *"', '- cron: "17 {{HOURS}} * * *"'],
    ['      timezone: "Europe/Warsaw"\n', "", 'timezone: "{{ZONE}}"'],
    ["^22.18.0", "20", "node-version: ^22.18.0"],
    ["    runs-on: ubuntu-latest\n", "", "runs-on: ubuntu-latest"],
    ["        run: node --test .claude/verification/run.test.mts\n", "        run: npm test\n", "run: node --test .claude/verification/run.test.mts"],
    // The checkout moved below the runner.
    [/( {6}- uses: actions\/checkout@v7\n {8}with:\n {10}ref: "main"\n)([\s\S]*)$/, "$2$1", "- uses: actions/setup-node@v7"],
  ] as const) {
    it(`a draft that lost \`${lost}\` is refused`, () => {
      project(GITHUB, KINDS);
      const text = drafted((draft) => draft.replace(from, to));
      assert.notEqual(text, template("viber-verification.yml"));
      assert.deepEqual(run("install"), [`STATUS=invalid-draft this line is missing or out of order: ${lost}`]);
      assert.equal(fs.existsSync(`${dir}/${WORKFLOW}`), false);
      assert.equal(fs.existsSync(`${dir}/${RUNNER}`), false);
    });
  }

  it("writes the runner and the completed draft, CRLF kept, and leaves defs/ alone", () => {
    project(GITHUB, KINDS, { [DEF]: "mine\n", ".github/workflows/ci.yml": "name: CI\n" });
    const text = drafted((draft) =>
      draft
        .replace("ubuntu-latest", "[self-hosted, linux]")
        .replace("      - name: Run the verification\n", "      - run: npm ci\n\n      - name: Run the verification\n")
        .replace("        env:\n", "        env:\n          BASE_URL: ${{ vars.STAGING_URL }}\n")
        .replaceAll("\n", "\r\n"),
    );
    assert.deepEqual(run("install"), [`${RUNNER}: created`, `${WORKFLOW}: created`]);
    assert.equal(read(WORKFLOW), text);
    assert.equal(read(RUNNER), template("run.test.mts"));
    assert.equal(read(DEF), "mine\n");
    assert.equal(read(".github/workflows/ci.yml"), "name: CI\n");
    assert.deepEqual(fs.readdirSync(`${dir}/.temp/viber/verification`), []);
    assert.deepEqual(run().slice(4), ["WORKFLOW=present", "RUNNER=matches"]);
  });

  it("a second run replaces the workflow and keeps its copy, a matching runner stays", () => {
    project(GITHUB, KINDS, { [WORKFLOW]: "old job\n", [RUNNER]: template("run.test.mts") });
    const text = drafted();
    assert.deepEqual(run("install"), [`${RUNNER}: matches the template (left untouched)`, `${WORKFLOW}: replaced (previous file saved to .temp/viber/verification/viber-verification.yml.bak)`]);
    assert.equal(read(WORKFLOW), text);
    assert.equal(read(".temp/viber/verification/viber-verification.yml.bak"), "old job\n");
  });

  it("a runner that differs stays without `runner` and is replaced with it, its copy kept", () => {
    project(GITHUB, KINDS, { [RUNNER]: "old runner\n", [DEF]: "mine\n" });
    drafted();
    assert.deepEqual(run("install"), [`${RUNNER}: differs from the template (left untouched)`, `${WORKFLOW}: created`]);
    assert.equal(read(RUNNER), "old runner\n");
    drafted();
    assert.deepEqual(run("install", "runner"), [
      `${RUNNER}: replaced (previous file saved to .temp/viber/verification/run.test.mts.bak)`,
      `${WORKFLOW}: replaced (previous file saved to .temp/viber/verification/viber-verification.yml.bak)`,
    ]);
    assert.equal(read(RUNNER), template("run.test.mts"));
    assert.equal(read(".temp/viber/verification/run.test.mts.bak"), "old runner\n");
    assert.equal(read(DEF), "mine\n");
  });

  it("a workflow whose copy cannot be made stays as it was", () => {
    project(GITHUB, KINDS, { [WORKFLOW]: "old job\n", [RUNNER]: template("run.test.mts"), ".temp/viber/verification/viber-verification.yml.bak/in-the-way": "" });
    drafted();
    assert.deepEqual(run("install"), [`${RUNNER}: matches the template (left untouched)`, `${WORKFLOW}: backup failed - left untouched`]);
    assert.equal(read(WORKFLOW), "old job\n");
    assert.equal(fs.existsSync(`${dir}/${DRAFT}`), true);
  });

  it("a runner that cannot be written leaves the workflow unwritten and the draft in place", () => {
    project(GITHUB, KINDS, { ".claude/verification": "a file, no directory\n" });
    drafted();
    assert.deepEqual(run("install"), [`${RUNNER}: write failed`]);
    assert.equal(fs.existsSync(`${dir}/${WORKFLOW}`), false);
    assert.equal(fs.existsSync(`${dir}/${DRAFT}`), true);
  });
});

describe("verification.sh", () => {
  it("prints what verification.ts prints and exits 0", () => {
    project(GITHUB, null);
    const done = runShell(WRAPPER, [], dir);
    assert.deepEqual([done.status, done.stdout], [0, "STOP=no-kinds\n"]);
  });

  it("with no node on PATH it exits 0 on an ERROR line", { skip: process.platform === "win32" }, () => {
    dir = tempDir();
    const done = spawnSync("/bin/bash", [`${REPO}/${WRAPPER}`], { cwd: dir, env: { PATH: dir }, encoding: "utf-8" });
    assert.deepEqual([done.status, done.stdout], [0, "ERROR=node is missing on PATH (22.18 or newer)\n"]);
  });
});
