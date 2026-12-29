/*
 * understanding.sh as a child process in a real temporary repository, with a
 * substituted `gh` first on PATH: the comment posted, edited or left alone, the
 * decision added to the file, and the exits.
 */
import { afterEach, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { dirname } from "node:path";
import { REPO, removeDir, tempDir, writeFiles } from "../../../temp-repo.ts";

const SCRIPT = `${REPO}/viber/skills/intent/scripts/understanding.sh`;
const FILE = "docs/specs/2026-01-01-00-00-00_a/P1/understanding.md";
const MARKER = `<!-- viber:understanding ${FILE} -->`;
const ISSUE_URL = "https://github.com/o/r/issues/7";
const TEXT = "# Ustalenia\n\n- `@ann` decyduje\n";

let dir: string;
let bin: string;

beforeEach(() => {
  dir = tempDir(true);
  bin = tempDir();
  writeFiles(dir, { [FILE]: TEXT });
  // `view` is the answer of `issue view`; without it gh fails. The body handed over is kept in `sent`.
  writeFiles(bin, {
    gh: [
      "#!/bin/sh",
      'here=$(dirname "$0")',
      'echo "$*" >> "$here/calls"',
      'if [ "$2" = view ]; then',
      '  [ -f "$here/view" ] || { echo "HTTP 404" >&2; exit 1; }',
      '  cat "$here/view"; exit 0',
      "fi",
      'for last in "$@"; do :; done',
      'cp "${last#body=@}" "$here/sent"',
      `[ "$1" = issue ] && echo "${ISSUE_URL}#issuecomment-9"`,
      "exit 0",
      "",
    ].join("\n"),
  });
  fs.chmodSync(`${bin}/gh`, 0o755);
});

afterEach(() => {
  removeDir(dir);
  removeDir(bin);
});

const view = (comments: object[], url = ISSUE_URL): void => writeFiles(bin, { view: JSON.stringify({ comments, url }) });
const comment = (id: number, body: string, viewerDidAuthor: boolean) => ({ body, url: `${ISSUE_URL}#issuecomment-${id}`, viewerDidAuthor });
const read = (path: string): string => (fs.existsSync(path) ? fs.readFileSync(path, "utf-8") : "");
const run = (args: string[], path = `${bin}:${process.env.PATH}`) => {
  const { stdout, stderr, status } = spawnSync("/bin/bash", [SCRIPT, ...args], { cwd: dir, env: { ...process.env, PATH: path, GIT_DIR: undefined, GIT_WORK_TREE: undefined }, encoding: "utf-8" });
  return { stdout, stderr, status };
};

test("post: a new comment, the marker then the file verbatim, nothing left under .temp", () => {
  view([comment(1, "hello", true)]);
  assert.deepEqual(run(["post", `${dir}/${FILE}`, "#7", "7"]), { stdout: `POSTED=${ISSUE_URL}#issuecomment-9\n`, stderr: "", status: 0 });
  assert.equal(read(`${bin}/sent`), `${MARKER}\n${TEXT}`);
  assert.equal(read(`${bin}/calls`).trim().split("\n").length, 2);
  assert.equal(fs.existsSync(`${dir}/.temp/viber/2026-01-01-00-00-00_a-P1`), false);
});

test("post: the user's own comment with the marker is edited, one of anyone else is left", () => {
  view([comment(1, `${MARKER}\nold`, false), comment(2, `${MARKER}\nold`, true)]);
  assert.equal(run(["post", FILE, ISSUE_URL]).stdout, `UPDATED=${ISSUE_URL}#issuecomment-2\n`);
  assert.match(read(`${bin}/calls`), /\napi --hostname github\.com -X PATCH repos\/o\/r\/issues\/comments\/2 -F body=@/);
  assert.equal(read(`${bin}/sent`), `${MARKER}\n${TEXT}`);
});

test("post: only another author's comment holds the marker: a new one is posted", () => {
  view([comment(1, `${MARKER}\nold`, false)]);
  assert.equal(run(["post", FILE, "7"]).stdout, `POSTED=${ISSUE_URL}#issuecomment-9\n`);
});

test("add: a separator before the first decision only, a repeated one not added, a bare @name in backticks, the comment updated", () => {
  view([comment(2, `${MARKER}\nold`, true)]);
  assert.deepEqual(run(["add", FILE, "First\n one by @bob, a@b.pl"]), { stdout: "", stderr: "", status: 0 });
  assert.equal(run(["add", FILE, "Second", "7"]).stdout, `UPDATED=${ISSUE_URL}#issuecomment-2\n`);
  assert.equal(run(["add", FILE, "Second"]).status, 0);
  const text = `${TEXT}\n---\n\n- First one by \`@bob\`, a@b.pl\n- Second\n`;
  assert.equal(read(`${dir}/${FILE}`), text);
  assert.equal(read(`${bin}/sent`), `${MARKER}\n${text}`);
});

test("gh failing: one ERROR line, exit 1, the decision stays in the file", () => {
  assert.deepEqual(run(["add", FILE, "Kept", "7"]), { stdout: "", stderr: "ERROR understanding.sh: issue 7: gh could not read its comments: HTTP 404\n", status: 1 });
  assert.match(read(`${dir}/${FILE}`), /- Kept\n$/);
});

test("no gh on PATH: one ERROR line, exit 1", () => {
  const only = tempDir();
  const git = spawnSync("which", ["git"], { encoding: "utf-8" }).stdout.trim();
  fs.symlinkSync(process.execPath, `${only}/node`);
  fs.symlinkSync(git, `${only}/git`);
  try {
    assert.deepEqual(run(["post", FILE, "7"], only), { stdout: "", stderr: "ERROR understanding.sh: issue 7: gh is not installed\n", status: 1 });
  } finally {
    removeDir(only);
  }
});

test("a pull request is refused, by its link and by a number gh resolves to one", () => {
  view([], "https://github.com/o/r/pull/7");
  assert.equal(run(["post", FILE, "https://github.com/o/r/pull/7"]).status, 2);
  assert.equal(read(`${bin}/calls`), "");
  assert.deepEqual(run(["post", FILE, "7"]), { stdout: "", stderr: "ERROR understanding.sh: issue 7: it is a pull request, not an issue\n", status: 1 });
  assert.equal(read(`${bin}/sent`), "");
});

test("bad usage, a file of another name or a missing one: exit 2, nothing sent", () => {
  writeFiles(dir, { "secret.md": "x" });
  for (const args of [[], ["post", FILE], ["add", FILE, " "], ["post", "secret.md", "7"], ["post", `${dirname(FILE)}/gone/understanding.md`, "7"], ["post", FILE, "x"]]) assert.equal(run(args).status, 2, args.join(" "));
  assert.equal(read(`${bin}/calls`), "");
});
