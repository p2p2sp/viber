/*
 * pr-threads.sh with a substituted `gh` that answers what the --jq filter of
 * the script gives: which threads and remarks are listed.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import { it } from "node:test";
import { git, removeDir, runShell, tempDir } from "../temp-repo.ts";

/** One thread as the filter prints it: its state, then each comment as id, author and first line. */
const thread = (resolved: boolean, line: string, ...comments: Array<[number, string, string]>): string[] => [
  `T\t${resolved}\tfalse\t${line}\t9\tsrc/a.ts`,
  ...comments.flatMap(([id, author, body]) => [`C\t${id}\t${author}\t2026-01-01`, `B\t${body}`]),
];
const REPLY = (id: number): string => `<!-- viber:pr-feedback ${id} -->`;

it("lists the open threads and remarks, leaves the resolved ones out and counts the answered ones", () => {
  const dir = tempDir(true);
  try {
    git(dir, "checkout", "-q", "-b", "feature/x");
    git(dir, "commit", "-q", "--allow-empty", "-m", "x");
    const answer = [
      "URL=https://github.com/o/r/pull/5", "HEAD=feature/x", `OID=${git(dir, "rev-parse", "HEAD").trim()}`, "MORE=false", "CMORE=false", "RMORE=false", "AUTH=me",
      "R\tconversation\t70\tann\tfalse\t2026-01-01\t", "Q\tPlease split this",
      "R\tconversation\t71\tme\tfalse\t2026-01-01\t", "Q\tMy own remark",
      ...thread(false, "4", [100, "ann", "Rename it"]),
      ...thread(true, "5", [110, "ann", "Old"]),
      ...thread(false, "6", [120, "ann", "Why"], [121, "me", REPLY(120)]),
      ...thread(false, "", [130, "bob", "And here"], [131, "me", REPLY(130)], [132, "bob", "Still"]),
    ];
    const done = runShell("viber/scripts/pr-threads.sh", ["5"], dir, `cat <<'END'\n${answer.join("\n")}\nEND`);
    const lines = done.stdout.trimEnd().split("\n");
    assert.deepEqual(lines.slice(0, 2), ["STATUS=ready", "PR=5"]);
    assert.ok(lines.includes("PUSHED=yes"));
    assert.deepEqual(lines.slice(-5), [
      "SKIPPED=2",
      "TRUNCATED=no",
      "THREAD=1 | 100 | src/a.ts:4 | ann | current",
      "THREAD=2 | 130 | src/a.ts:9 | bob | current",
      "REMARK=3 | comment-70 | ann | conversation",
    ]);
    const file = fs.readFileSync(`${dir}/.temp/viber/pr-feedback/5/threads.md`, "utf-8");
    assert.deepEqual(file.split("\n").filter((line) => line.startsWith("comment-id: ")), ["comment-id: 100", "comment-id: 130", "comment-id: comment-70"]);
  } finally {
    removeDir(dir);
  }
});
