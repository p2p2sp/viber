/*
 * pr-reply.sh with a substituted `gh`: which remarks get a reply, and what
 * --list and --all read from review.md.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import { afterEach, beforeEach, describe, it } from "node:test";
import { removeDir, runShell, tempDir, writeFiles } from "../temp-repo.ts";

const SCRIPT = "viber/scripts/pr-reply.sh";
const PR = "https://github.com/o/r/pull/5";
const WORK = ".temp/viber/pr-feedback/5";
let dir = "";
beforeEach(() => {
  dir = tempDir(true);
  writeFiles(dir, { "reply.md": "Done.\n" });
});
afterEach(() => removeDir(dir));

/** A gh answering the comments of the pull request with `comments`, a POST with `posted`. */
const ghOf = (comments: string[], posted: string): string => `case "$*" in
  *"-X POST"*) echo "${posted}" ;;
  *--paginate*) cat <<'END'
${comments.join("\n")}
END
  ;;
  *issues/comments/7*) printf '%s\\n%s\\n' "${PR}#issuecomment-7" "Why this?" ;;
esac`;
const THREAD_URL = `${PR}#discussion_r200`;
const posts = (calls: string[]): number => calls.filter((call) => call.includes("-X POST")).length;

describe("one reply", () => {
  it("a thread whose newest reply is viber's gets no second one", () => {
    const done = runShell(SCRIPT, ["5", "100", "reply.md"], dir, ghOf(["null first", "100 <!-- viber:pr-feedback 100 -->", "101 other"], THREAD_URL));
    assert.equal(done.stdout, "STATUS=skip\nREASON=exists\nSAY=The item already holds a viber reply.\n");
    assert.equal(posts(done.calls), 0);
  });

  it("a thread the reviewer answered after viber's reply gets one", () => {
    const done = runShell(SCRIPT, ["5", "100", "reply.md"], dir, ghOf(["100 <!-- viber:pr-feedback 100 -->", "100 but why"], THREAD_URL));
    assert.equal(done.stdout, `STATUS=posted\nREPLY_URL=${THREAD_URL}\n`);
    assert.equal(posts(done.calls), 1);
    assert.equal(fs.readFileSync(`${dir}/${WORK}/posted/100.md`, "utf-8"), "<!-- viber:pr-feedback 100 -->\n\nDone.\n");
  });

  it("a conversation comment is quoted with its link, once", () => {
    const url = `${PR}#issuecomment-9`;
    const done = runShell(SCRIPT, ["5", "comment-7", "reply.md"], dir, ghOf(["Why this?"], url));
    assert.equal(done.stdout, `STATUS=posted\nREPLY_URL=${url}\n`);
    assert.equal(fs.readFileSync(`${dir}/${WORK}/posted/comment-7.md`, "utf-8"), `<!-- viber:pr-feedback comment-7 -->\n\n> Why this?\n\n${PR}#issuecomment-7\n\nDone.\n`);
    const again = runShell(SCRIPT, ["5", "comment-7", "reply.md"], dir, ghOf(["Why this?", "<!-- viber:pr-feedback comment-7 -->"], url));
    assert.match(again.stdout, /^STATUS=skip\nREASON=exists\n/);
    assert.equal(posts(again.calls), 0);
  });

  it("a post that returns no reply link is an error", () => {
    const done = runShell(SCRIPT, ["5", "100", "reply.md"], dir, ghOf(["null first"], "no link"));
    assert.deepEqual([done.status, done.stdout], [1, ""]);
    assert.match(done.stderr, /^ERROR pr-reply\.sh: gh api reply failed: no link/);
  });
});

describe("the items of review.md", () => {
  const section = (k: number, key: string): string => `## ${k} - problem - src/a.ts:${k}\n\n- Comment: ${key}\n- Reply file: ${dir}/r${k}.md\n\n> please rename this`;

  it("the last one counts although the file has no final newline", () => {
    writeFiles(dir, { [`${WORK}/review.md`]: `${section(1, "100")}\n\n${section(2, "101")}`, "r2.md": "Done.\n" });
    const done = runShell(SCRIPT, ["--list", "5"], dir);
    assert.deepEqual(done.stdout.split("\n").slice(0, 3), ["STATUS=ready", "READY=2 - src/a.ts:2 - 101", "MISSING=1 - src/a.ts:1 - 100"]);
  });

  it("--all posts each ready one and counts the others", () => {
    writeFiles(dir, { [`${WORK}/review.md`]: `${section(1, "100")}\n\n${section(2, "101")}\n`, "r1.md": "Done.\n" });
    const done = runShell(SCRIPT, ["--all", "5"], dir, ghOf(["null first"], THREAD_URL));
    assert.equal(done.stdout, `POSTED=100 ${THREAD_URL}\nMISSING_COUNT=1\n`);
    assert.equal(posts(done.calls), 1);
  });

  it("--all reads each list of comments once, and only one an item needs", () => {
    writeFiles(dir, { [`${WORK}/review.md`]: `${section(1, "100")}\n\n${section(2, "101")}\n`, "r1.md": "Done.\n", "r2.md": "Done.\n" });
    const threads = runShell(SCRIPT, ["--all", "5"], dir, ghOf(["null first", "101 <!-- viber:pr-feedback 101 -->"], THREAD_URL));
    assert.equal(threads.stdout, `POSTED=100 ${THREAD_URL}\nSKIPPED=101 The item already holds a viber reply.\nMISSING_COUNT=0\n`);
    assert.equal(threads.calls.filter((call) => call.includes("--paginate")).length, 1);
    writeFiles(dir, { [`${WORK}/review.md`]: `${section(1, "comment-7")}\n\n${section(2, "101")}\n` });
    const both = runShell(SCRIPT, ["--all", "5"], dir, ghOf(["null first"], THREAD_URL));
    assert.equal(both.calls.filter((call) => call.includes("--paginate")).length, 2);
  });

  it("--all posts nothing when the comments cannot be read, each item named", () => {
    writeFiles(dir, { [`${WORK}/review.md`]: `${section(1, "100")}\n\n${section(2, "101")}\n`, "r1.md": "Done.\n", "r2.md": "Done.\n" });
    const done = runShell(SCRIPT, ["--all", "5"], dir, "echo down >&2; exit 1");
    assert.equal(done.stdout, "FAILED=100 gh api comments failed: down\nFAILED=101 gh api comments failed: down\nMISSING_COUNT=0\n");
    assert.equal(posts(done.calls), 0);
  });
});
