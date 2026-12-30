/*
 * The merge of the settings template into the user's settings.json and its
 * reset, over a file system held in a map.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { runMergeSettings } from "../../../../../viber/skills/setup/scripts/lib/merge-settings.ts";
import type { Fs } from "../../../../../viber/skills/setup/scripts/lib/ports.ts";

const TARGET = "/r/.claude/settings.json";
const BACKUP = "/r/.temp/viber/setup/settings.json.bak";
const TEMPLATE = { permissions: { allow: ["Edit(**/*)", "WebSearch"], ask: ["Bash(git push:*)"], deny: ["Read(**/*.pem)"] } };

/** Files in a map; a write to a path of `refused` fails. */
function io(files: Record<string, string>, refused: string[] = []): { files: Map<string, string>; fs: Fs } {
  const held = new Map(Object.entries({ "/t.json": JSON.stringify(TEMPLATE), ...files }));
  const fs: Fs = {
    readText: (path) => held.get(path) ?? null,
    readBytes: (path) => (held.has(path) ? new TextEncoder().encode(held.get(path)) : null),
    kind: (path) => (held.has(path) ? "file" : null),
    makeDir: () => true,
    writeBytes: (path, bytes) => {
      if (refused.includes(path)) return false;
      held.set(path, new TextDecoder().decode(bytes));
      return true;
    },
    replace: (from, to) => {
      const text = held.get(from);
      if (text === undefined) return false;
      held.delete(from);
      held.set(to, text);
      return true;
    },
    remove: (path) => {
      held.delete(path);
      return true;
    },
  };
  return { files: held, fs };
}

const run = (fs: Fs, ...args: string[]) => runMergeSettings([...args, "/t.json"], "/r", { fs, git: { repoRoot: () => "/r" } });

describe("merge", () => {
  it("keeps the user's rules, moves a deny the template asks for and adds no covered rule", () => {
    const { files, fs } = io({ [TARGET]: JSON.stringify({ mine: 1, permissions: { allow: ["Edit"], deny: ["Read(**/.env)", "Bash(git push:*)"] } }) });
    const done = run(fs);
    assert.equal(done.exit, 0);
    assert.match(done.stdout, /moved 1 deny to ask/);
    assert.deepEqual(JSON.parse(files.get(TARGET) ?? ""), {
      mine: 1,
      permissions: { allow: ["Edit", "WebSearch"], deny: ["Read(**/.env)", "Read(**/*.pem)"], ask: ["Bash(git push:*)"] },
    });
  });

  it("run again changes nothing", () => {
    const { files, fs } = io({ [TARGET]: JSON.stringify({ permissions: { deny: ["Read(**/.env)"] } }) });
    run(fs);
    const merged = files.get(TARGET);
    assert.equal(run(fs).stdout, "settings.json: already up to date\n");
    assert.equal(files.get(TARGET), merged);
  });

  it("leaves a file that is no JSON untouched", () => {
    const { files, fs } = io({ [TARGET]: "{ // mine\n}" });
    const done = run(fs);
    assert.equal(done.exit, 2);
    assert.match(done.stdout, /not valid JSON - left untouched/);
    assert.equal(files.get(TARGET), "{ // mine\n}");
  });
});

describe("reset", () => {
  it("saves the old file, then writes the template", () => {
    const { files, fs } = io({ [TARGET]: "old\n" });
    const done = run(fs, "--reset");
    assert.equal(done.exit, 0);
    assert.match(done.stdout, /reset from template/);
    assert.equal(files.get(BACKUP), "old\n");
    assert.equal(files.get(TARGET), JSON.stringify(TEMPLATE));
  });

  it("leaves the file untouched when its copy cannot be written", () => {
    const { files, fs } = io({ [TARGET]: "old\n" }, [BACKUP]);
    const done = run(fs, "--reset");
    assert.equal(done.exit, 2);
    assert.match(done.stdout, /backup failed - left untouched/);
    assert.equal(files.get(TARGET), "old\n");
  });
});
