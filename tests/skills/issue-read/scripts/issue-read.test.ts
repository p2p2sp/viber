/*
 * issue-read.sh as a child process in a real temporary repository, with a
 * substituted `gh` and `curl` first on PATH: the text it prints, the images it
 * saves and its exits.
 */
import { afterEach, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { REPO, removeDir, tempDir, writeFiles } from "../../../temp-repo.ts";

const SCRIPT = `${REPO}/viber/skills/issue-read/scripts/issue-read.sh`;
const TOKEN = "eyJhbGciOi.eyJpc3Mi.c2lnbmF0dXJl";
const ISSUE_URL = "https://github.com/o/r/issues/7";

const PNG = "\x89PNG\r\n\x1a\nrest";
const JPG = "\xff\xd8\xff\xe0rest";
const SVG = "<svg xmlns='http://www.w3.org/2000/svg'/>";

const uuid = (n: number): string => `${String(n).repeat(8)}-aaaa-bbbb-cccc-dddddddddddd`;
const asset = (n: number): string => `https://github.com/user-attachments/assets/${uuid(n)}`;
const signed = (n: number, ext = "png"): string => `https://private-user-images.githubusercontent.com/1/2-${uuid(n)}.${ext}?jwt=${TOKEN}&amp;x=1`;
/** An image as body_html gives it: the signed link twice. */
const rendered = (n: number): string => `<p><a target="_blank" href="${signed(n)}"><img src="${signed(n)}" alt="a > b"></a></p>`;

let dir: string;
let bin: string;

beforeEach(() => {
  dir = tempDir(true);
  bin = tempDir();
  // `served/<uuid>` is the content of an upload; without it the answer is a 404.
  writeFiles(bin, {
    gh: [
      "#!/bin/sh",
      'here=$(dirname "$0")',
      'for a in "$@"; do case $a in',
      '  repos/*/comments*) f="$here/comments" ;;',
      '  repos/*) f="$here/issue" ;;',
      "esac; done",
      '[ -f "$f" ] || { echo "gh: Not Found (HTTP 404)" >&2; exit 1; }',
      'cat "$f"',
      "",
    ].join("\n"),
    curl: [
      "#!/bin/sh",
      'here=$(dirname "$0")',
      'while [ $# -gt 1 ]; do [ "$1" = --output ] && out=$2; shift; done',
      'echo "$1" >> "$here/requests"',
      'for f in "$here"/served/*; do case $1 in *"${f##*/}"*) cp "$f" "$out"; printf 200; exit 0 ;; esac; done',
      'echo "curl: failed for $1" >&2; printf 404; exit 22',
      "",
    ].join("\n"),
  });
  fs.chmodSync(`${bin}/gh`, 0o755);
  fs.chmodSync(`${bin}/curl`, 0o755);
});

afterEach(() => {
  removeDir(dir);
  removeDir(bin);
});

const issue = (body: string, html: string, more: object = {}): void =>
  writeFiles(bin, {
    issue: JSON.stringify({ number: 7, html_url: ISSUE_URL, title: "Broken page", state: "open", user: { login: "ann" }, labels: [{ name: "bug" }, { name: "ui" }], created_at: "2026-01-01T00:00:00Z", body, body_html: html, ...more }),
  });

const comments = (...list: { login: string; body: string; html: string }[]): void =>
  writeFiles(bin, {
    comments: list.map(({ login, body, html }, i) => `${JSON.stringify({ user: { login }, created_at: `2026-01-0${i + 2}T00:00:00Z`, body, body_html: html })}\n`).join(""),
  });

function serve(n: number, content: string): void {
  fs.mkdirSync(`${bin}/served`, { recursive: true });
  fs.writeFileSync(`${bin}/served/${uuid(n)}`, content, "latin1");
}

const run = (...args: string[]) =>
  spawnSync("sh", [SCRIPT, ...args], {
    cwd: dir,
    env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, GIT_DIR: undefined, GIT_WORK_TREE: undefined, GIT_INDEX_FILE: undefined },
    encoding: "utf-8",
  });

const requests = (): string => (fs.existsSync(`${bin}/requests`) ? fs.readFileSync(`${bin}/requests`, "utf-8") : "");
const saved = (n: number, ext: string): string => `${dir}/.temp/viber/s-1/issue-images/o/r/7/${uuid(n)}.${ext}`;

test("the images of the body and of a comment are saved by their content's type and their links become the local paths", () => {
  issue(`Before\n![shot](${asset(1)})\nAfter`, rendered(1));
  comments({ login: "bob", body: "first", html: "<p>first</p>" }, { login: "cid", body: `<img width="3" src="${asset(2)}" />`, html: rendered(2) });
  serve(1, PNG);
  serve(2, JPG);
  const done = run("#7", "s-1");
  assert.equal(done.status, 0, done.stderr);
  assert.equal(
    done.stdout,
    [
      "ISSUE=7",
      `URL=${ISSUE_URL}`,
      "TITLE=Broken page",
      "STATE=open",
      "AUTHOR=ann",
      "CREATED=2026-01-01T00:00:00Z",
      "LABELS=bug, ui",
      "COMMENTS=2",
      "IMAGES_SAVED=2",
      "",
      "## Body",
      "",
      `Before\n![shot](${saved(1, "png")})\nAfter`,
      "",
      "## Comment 1 of 2 - bob - 2026-01-02T00:00:00Z",
      "",
      "first",
      "",
      "## Comment 2 of 2 - cid - 2026-01-03T00:00:00Z",
      "",
      `<img width="3" src="${saved(2, "jpg")}" />`,
      "",
    ].join("\n"),
  );
  assert.equal(fs.readFileSync(saved(1, "png"), "latin1"), PNG);
  assert.equal(fs.readFileSync(saved(2, "jpg"), "latin1"), JPG);
});

test("a public asset link that the HTML leaves unsigned is downloaded too", () => {
  issue(`![shot](${asset(1)})`, `<img src="${asset(1)}">`);
  comments();
  serve(1, PNG);
  assert.ok(run(`${ISSUE_URL}?a=b#issuecomment-1`, "s-1").stdout.includes(`![shot](${saved(1, "png")})`));
});

test("a failed download keeps the link with the reason beside it, and the issue is still printed with exit 0", () => {
  issue(`![shot](${asset(1)}) and ![two](${asset(2)})`, rendered(1) + rendered(2));
  comments({ login: "bob", body: `<img src="${asset(1)}" /> tail`, html: rendered(1) });
  serve(2, PNG);
  const done = run("7", "s-1");
  assert.equal(done.status, 0);
  assert.ok(done.stdout.includes(`![shot](${asset(1)}) (image not downloaded: HTTP 404) and ![two](${saved(2, "png")})`));
  assert.ok(done.stdout.includes(`<img src="${asset(1)}" /> (image not downloaded: HTTP 404) tail`));
  assert.ok(done.stdout.includes("IMAGES_SAVED=1\n"));
  assert.ok(done.stdout.includes(`NOT_SAVED=${asset(1)} | image not downloaded: HTTP 404\n`));
});

test("no token is printed, neither for a failed download nor for a signed link pasted into the text", () => {
  issue(`![shot](${asset(1)}) ${signed(3).replace("&amp;", "&")}`, rendered(1));
  comments();
  const done = run("7", "s-1");
  assert.equal(done.status, 0);
  assert.equal(`${done.stdout}${done.stderr}`.includes("eyJ"), false);
});

test("an image on another host is not requested and stays a plain link", () => {
  const body = "![badge](https://example.com/a.png)";
  issue(body, '<a href="https://camo.githubusercontent.com/x"><img src="https://camo.githubusercontent.com/x" data-canonical-src="https://example.com/a.png"></a>');
  comments();
  const done = run("7", "s-1");
  assert.equal(requests(), "");
  assert.ok(done.stdout.includes(`\n${body}\n`));
  assert.ok(done.stdout.includes("NOT_SAVED=https://example.com/a.png | image on another host"));
});

test("a type that is not saved, a video and an attached file stay links and leave no file", () => {
  const file = "https://github.com/user-attachments/files/5/log.txt";
  const body = `![svg](${asset(1)})\n${asset(2)}\n[log.txt](${file})`;
  issue(body, `${rendered(1)}<video src="${signed(2, "mp4")}" controls="controls"></video><a href="${file}">log.txt</a>`);
  comments();
  serve(1, SVG);
  const done = run("7", "s-1");
  assert.equal(done.status, 0);
  assert.ok(done.stdout.includes(`\n${body}\n`));
  assert.ok(done.stdout.includes("IMAGES_SAVED=0\n"));
  for (const link of [asset(1), asset(2), file]) assert.ok(done.stdout.includes(`NOT_SAVED=${link} | `), link);
  assert.equal(requests().includes(uuid(2)), false);
  assert.deepEqual(fs.readdirSync(`${dir}/.temp/viber/s-1/issue-images/o/r/7`), []);
});

test("an issue or comments that cannot be fetched exit 1 with one ERROR line and an empty stdout", () => {
  for (const prepare of [() => {}, () => issue("text", "<p>text</p>")]) {
    prepare();
    const done = run("7", "s-1");
    assert.equal(done.status, 1);
    assert.equal(done.stdout, "");
    assert.match(done.stderr, /^ERROR issue-read\.sh: [^\n]*HTTP 404[^\n]*\n$/);
  }
});

test("a pull request, by its link or by its number, exits 2 and downloads nothing", () => {
  issue(`![shot](${asset(1)})`, rendered(1), { pull_request: { url: "x" }, html_url: "https://github.com/o/r/pull/7" });
  comments();
  for (const ref of ["7", "https://github.com/o/r/pull/7#discussion_r1"]) {
    const done = run(ref, "s-1");
    assert.equal(done.status, 2);
    assert.equal(done.stdout, "");
    assert.match(done.stderr, /^ERROR [^\n]*pull request[^\n]*\n$/);
  }
  assert.equal(requests(), "");
});

test("an argument that names no issue, or a session id that would leave its directory, exits 2", () => {
  issue("text", "<p>text</p>");
  comments();
  for (const args of [["x7", "s-1"], ["https://github.com/o/r/issues/7x", "s-1"], ["7", "a/b"], ["7", ".."], ["7"]]) {
    const done = run(...args);
    assert.equal(done.status, 2, args.join(" "));
    assert.equal(done.stdout, "");
  }
});
