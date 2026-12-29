import assert from "node:assert/strict";
import { it } from "node:test";
import { removeDir, runEntry, tempDir, writeFiles } from "../../../temp-repo.ts";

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
