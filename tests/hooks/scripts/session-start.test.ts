import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
import { after, before, it } from "node:test";
import { REPO, removeDir, runShell, tempDir, writeFiles } from "../../temp-repo.ts";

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
  ["schema: 3\n", " - .claude/viber.yml is at schema 3, this version expects 4: run /viber:setup to migrate it"],
  ["build:\n", " - .claude/viber.yml is at schema 0, this version expects 4: run /viber:setup to migrate it"],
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

/** The manifest the hook injects for the payload. */
function injected(payload: object): string {
  const done = spawnSync("bash", [`${REPO}/viber/hooks/scripts/session-start.sh`], {
    cwd: dir,
    env: { ...process.env, CLAUDE_PLUGIN_ROOT: `${REPO}/viber`, CLAUDE_PROJECT_DIR: dir },
    input: JSON.stringify(payload),
    encoding: "utf-8",
  });
  assert.equal(done.status, 0);
  return JSON.parse(done.stdout).hookSpecificOutput.additionalContext;
}
const idOf = (manifest: string): string | undefined => /`<session-id>`: `(\d{17})`/.exec(manifest)?.[1];

it("a new session gets a time stamp as its id, no placeholder left", () => {
  const manifest = injected({ source: "startup", transcript_path: `${dir}/none.jsonl` });
  assert.match(idOf(manifest) ?? "", /^20\d{15}$/);
  assert.ok(!manifest.includes("{{"));
});

it("after a compaction the id of the earlier injection stays, one quoted in a message does not count", () => {
  const first = injected({ source: "startup" });
  const quoted = JSON.stringify({ type: "hook_additional_context", content: ["`<session-id>`: `11111111111111111`"] });
  const records = [{ attachment: { type: "hook_additional_context", content: [first] } }, { type: "user", message: { content: quoted } }];
  writeFiles(dir, { "t.jsonl": records.map((record) => `${JSON.stringify(record)}\n`).join("") });
  assert.equal(idOf(injected({ source: "compact", transcript_path: `${dir}/t.jsonl` })), idOf(first));
});
