import assert from "node:assert/strict";
import { it } from "node:test";
import { callEntry, REPO } from "../../../temp-repo.ts";

// [the arguments, whether the pair passes AA for its type]
for (const [args, passes] of [
  [["#767676", "#fff"], true],
  [["#777", "#fff"], false],
  [["#777", "#fff", "large"], true],
  [["#949494", "#ffffff", "ui"], true],
  [["#959595", "#ffffff", "ui"], false],
  [["rgb(0,0,0)", "#fff"], true],
] as Array<[string[], boolean]>) {
  it(`${args.join(" ")}: ${passes ? "passes" : "fails"}`, () => {
    const done = callEntry("viber/skills/ui-designer/scripts/check_contrast.ts", args, REPO);
    assert.match(done.stdout, passes ? /AA\(need [\d.]+\): PASS/ : /AA\(need [\d.]+\): FAIL/);
    assert.equal(done.status, passes ? 0 : 1);
  });
}
