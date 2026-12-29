import assert from "node:assert/strict";
import { it } from "node:test";
import { runArgKind } from "../../../viber/scripts/lib/arg-kind.ts";

const URL = "https://ghe.x/o/r/pull/7";
it("a pull request reference is accepted and taken apart by the same shapes", () => {
  for (const word of ["7", "#7", URL, `#${URL}`, `${URL}#discussion_r1`, `${URL}?w=1`]) {
    const [host, repo] = word.includes("https") ? ["ghe.x", "o/r"] : ["", ""];
    assert.equal(runArgKind(["pr", word]).stdout, `NEXT: pr | ref: ${word}\n`);
    assert.equal(runArgKind(["pr-parts", word]).stdout, `NUMBER=7\nHOST=${host}\nREPO=${repo}\n`);
  }
  for (const word of ["", "x", "https://ghe.x/o/r/issues/7", `${URL}/files`, "https://ghe.x/a/o/r/pull/7", "https://ghe.x//r/pull/7"]) {
    for (const kind of ["pr", "pr-parts"]) assert.equal(runArgKind([kind, word]).stdout, "STOP: usage\n");
  }
});
