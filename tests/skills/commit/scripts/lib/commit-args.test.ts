import assert from "node:assert/strict";
import { after, before, it } from "node:test";
import { nodeFs } from "../../../../../viber/skills/commit/scripts/lib/adapters/fs.ts";
import { gitCommand } from "../../../../../viber/skills/commit/scripts/lib/adapters/git.ts";
import { readSelector } from "../../../../../viber/skills/commit/scripts/lib/commit-args.ts";
import { commitAll, git, removeDir, tempDir, writeFiles } from "../../../../temp-repo.ts";

let dir = "";
before(() => {
  dir = tempDir(true);
  writeFiles(dir, { "a.ts": "a\n", "sub/b.ts": "b\n", "sub/two words.md": "x\n", "gone.ts": "x\n" });
  commitAll(dir);
  git(dir, "rm", "-q", "gone.ts");
});
after(() => removeDir(dir));

// [the selector, the directory it is read in, its mode, paths, missing, refs]
for (const [raw, below, mode, paths, missing, refs] of [
  ["", "", "all", [], "", []],
  ["ALL", "", "all", [], "", []],
  ["the login fix", "", "all", [], "", []],
  ["#12", "", "all", [], "", ["12"]],
  ["src/gone.ts", "", "missing", [], "src/gone.ts", []],
  ["src/gone.ts sub/none.ts", "", "missing", [], "src/gone.ts sub/none.ts", []],
  ["src/gone.ts a.ts", "", "paths", ["a.ts"], "", []],
  ["a.ts, sub/b.ts #12", "", "paths", ["a.ts", "sub/b.ts"], "", ["12"]],
  ["sub/two words.md", "", "paths", ["sub/two words.md"], "", []],
  ["gone.ts", "", "paths", ["gone.ts"], "", []],
  ["sub", "", "paths", ["sub"], "", []],
  ["b.ts", "/sub", "paths", ["sub/b.ts"], "", []],
  ["a.ts", "/sub", "paths", ["a.ts"], "", []],
] as Array<[string, string, string, string[], string, string[]]>) {
  it(`"${raw}"${below === "" ? "" : ` in ${below}`} selects ${mode} ${paths.join(", ")}`, () => {
    const found = readSelector(raw, `${dir}${below}`, { fs: nodeFs, git: gitCommand });
    assert.deepEqual({ ...found, root: "" }, { root: "", mode, paths, missing, refs });
  });
}

it("read from the root alone, a path below the current directory is not found", () => {
  assert.equal(readSelector("./b.ts", `${dir}/sub`, { fs: nodeFs, git: gitCommand }, "root").mode, "missing");
});
