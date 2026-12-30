import assert from "node:assert/strict";
import { it } from "node:test";
import { callEntry, removeDir, runEntry, tempDir, writeFiles } from "../../../temp-repo.ts";

it("a block inside a longer fence is neither heading nor prose", () => {
  const dir = tempDir();
  try {
    const block = "````markdown\n```\n## Example\n```\nan *italic word* here\n````\n";
    writeFiles(dir, {
      "s/SKILL.md": "---\nname: s\ndescription: x\n---\n\nRead `references/a.md`.\n",
      "s/references/a.md": `# A\n\n## Contents\n\n- One\n\n## One\n\n${block}${"text\n".repeat(100)}`,
    });
    const out = runEntry("viber/skills/skill-designer/scripts/lint_skill.ts", ["s"], dir).join("\n");
    assert.match(out, /FAIL=\d+ WARN=\d+/);
    assert.doesNotMatch(out, /table of contents|italics/);
  } finally {
    removeDir(dir);
  }
});

for (const [chars, fails] of [[1024, false], [1025, true]] as const) {
  it(`a description of ${chars} characters ${fails ? "fails" : "passes"}`, () => {
    const dir = tempDir();
    try {
      const description = "Checks a file. Use when asked to check one. ".repeat(30).slice(0, chars - 1) + "x";
      writeFiles(dir, { "s/SKILL.md": `---\nname: s\ndescription: ${description}\n---\n\nRead it.\n` });
      const done = callEntry("viber/skills/skill-designer/scripts/lint_skill.ts", ["s"], dir);
      const found = done.stdout.split("\n").filter((line) => line.startsWith("FAIL") && !line.startsWith("FAIL="));
      assert.equal(found.length, fails ? 1 : 0, done.stdout);
      if (fails) assert.match(found[0], /description has 1025 chars/);
      assert.equal(done.status, fails ? 1 : 0);
    } finally {
      removeDir(dir);
    }
  });
}
