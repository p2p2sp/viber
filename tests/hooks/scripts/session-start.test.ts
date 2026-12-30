import assert from "node:assert/strict";
import { after, before, it } from "node:test";
import { removeDir, runShell, tempDir, writeFiles } from "../../temp-repo.ts";

let dir = "";
before(() => {
  dir = tempDir();
  writeFiles(dir, {
    "plugin/.claude-plugin/plugin.json": '{ "version": "9.8.7" }\n',
    "plugin/skills/setup/templates/viber.yml": "schema: 4\n",
    "plugin/hooks/content/manifest.md": 'Say "hi"\n',
  });
});
after(() => removeDir(dir));

// [the settings file of the project, the note after the version]
for (const [yaml, note] of [
  ["schema: 3\n", " - .claude/viber.yml is at schema 3, this version expects 4: align it with the setup template"],
  ["build:\n", " - .claude/viber.yml is at schema 0, this version expects 4: align it with the setup template"],
  ["schema: 4 # current\n", ""],
  ["schema: 10\n", " - .claude/viber.yml is at schema 10, newer than this version's 4: update the viber plugin"],
  [null, ""],
] as const) {
  it(`${yaml === null ? "no settings file" : JSON.stringify(yaml)}: ${note === "" ? "no note" : "a note"}`, () => {
    const project = `${dir}/project`;
    removeDir(project);
    writeFiles(project, yaml === null ? { "a.txt": "" } : { ".claude/viber.yml": yaml });
    const done = runShell("viber/hooks/scripts/session-start.sh", [], project, "exit 1", { CLAUDE_PLUGIN_ROOT: `${dir}/plugin`, CLAUDE_PROJECT_DIR: project });
    assert.equal(done.status, 0);
    assert.deepEqual(JSON.parse(done.stdout), { systemMessage: `viber 9.8.7${note}`, hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: 'Say "hi"' } });
  });
}
